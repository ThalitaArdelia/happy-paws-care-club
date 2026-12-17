import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  ADMIN_PAGE_SIZE,
  adminBookingsInputSchema,
  adminClientsInputSchema,
  bookingInputSchema,
  canClientCancel,
  idInputSchema,
  nextStatuses,
  petInputSchema,
  profileInputSchema,
  serviceInputSchema,
  statusInputSchema,
} from "./petcare";
import { noStore } from "./no-store";
import { assertAdmin, createPublicClient, fail, isAdmin } from "./petcare.server";

const SERVICE_COLUMNS =
  "id, name, category, description, price_idr, duration_minutes, is_active" as const;
const PET_COLUMNS = "id, name, species, breed, birth_date, weight_kg, notes" as const;
const BOOKING_COLUMNS =
  "id, user_id, scheduled_at, status, notes, created_at, pets(id, name, species), services(id, name, category, price_idr, duration_minutes)" as const;

// ---------- Public ----------

export const listPublicServices = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("services")
    .select(SERVICE_COLUMNS)
    .eq("is_active", true)
    .order("category")
    .order("price_idr")
    .order("id");
  if (error) fail("listPublicServices", error, "Daftar layanan tidak bisa dimuat");
  return data;
});

// ---------- Account ----------

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [admin, profile] = await Promise.all([
      isAdmin(supabase, userId),
      supabase
        .from("profiles")
        .select("display_name, email, phone")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);
    if (profile.error) fail("getMyAccount", profile.error, "Profil tidak bisa dimuat");
    return {
      userId,
      isAdmin: admin,
      displayName: profile.data?.display_name ?? null,
      email: profile.data?.email ?? null,
      phone: profile.data?.phone ?? null,
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => profileInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const email = typeof claims["email"] === "string" ? claims["email"] : null;
    const { error } = await supabase.from("profiles").upsert(
      {
        user_id: userId,
        display_name: data.display_name,
        phone: data.phone,
        ...(email ? { email } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) fail("updateMyProfile", error, "Profil tidak bisa disimpan");
    return { ok: true };
  });

// ---------- Pets ----------

export const listMyPets = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("pets")
      .select(PET_COLUMNS)
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(200);
    if (error) fail("listMyPets", error, "Daftar hewan tidak bisa dimuat");
    return data;
  });

export const savePet = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => petInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { id, ...fields } = data;
    if (id) {
      const { data: rows, error } = await supabase
        .from("pets")
        .update(fields)
        .eq("id", id)
        .eq("owner_id", userId)
        .select("id");
      if (error) fail("savePet update", error, "Data hewan tidak bisa disimpan");
      if (rows.length === 0) throw new Error("Hewan tidak ditemukan");
      return { id };
    }
    const { data: row, error } = await supabase
      .from("pets")
      .insert({ ...fields, owner_id: userId })
      .select("id")
      .single();
    if (error) fail("savePet insert", error, "Data hewan tidak bisa disimpan");
    return { id: row.id };
  });

export const deletePet = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => idInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { count, error: countError } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("pet_id", data.id)
      .in("status", ["pending", "confirmed"]);
    if (countError) fail("deletePet count", countError, "Hewan tidak bisa dihapus");
    if ((count ?? 0) > 0) {
      throw new Error("Batalkan dulu booking aktif hewan ini sebelum menghapusnya");
    }
    const { error } = await supabase.from("pets").delete().eq("id", data.id).eq("owner_id", userId);
    if (error) fail("deletePet", error, "Hewan tidak bisa dihapus");
    return { ok: true };
  });

// ---------- Bookings (client) ----------

export const listMyBookings = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("bookings")
      .select(BOOKING_COLUMNS)
      .eq("user_id", context.userId)
      .order("scheduled_at", { ascending: false })
      .order("id")
      .limit(100);
    if (error) fail("listMyBookings", error, "Daftar booking tidak bisa dimuat");
    return data;
  });

export const createBooking = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => bookingInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (new Date(data.scheduled_at).getTime() <= Date.now()) {
      throw new Error("Pilih jadwal di waktu yang akan datang");
    }
    const { data: pet, error: petError } = await supabase
      .from("pets")
      .select("id")
      .eq("id", data.pet_id)
      .eq("owner_id", userId)
      .maybeSingle();
    if (petError) fail("createBooking pet", petError, "Booking tidak bisa dibuat");
    if (!pet) throw new Error("Pilih salah satu hewan Anda");

    const { data: clash, error: clashError } = await supabase
      .from("bookings")
      .select("id")
      .eq("pet_id", data.pet_id)
      .eq("scheduled_at", data.scheduled_at)
      .in("status", ["pending", "confirmed"])
      .limit(1);
    if (clashError) fail("createBooking clash", clashError, "Booking tidak bisa dibuat");
    if (clash.length > 0) throw new Error("Hewan ini sudah punya booking di jam tersebut");

    const { data: row, error } = await supabase
      .from("bookings")
      .insert({
        user_id: userId,
        pet_id: data.pet_id,
        service_id: data.service_id,
        scheduled_at: data.scheduled_at,
        notes: data.notes,
      })
      .select("id")
      .single();
    if (error) fail("createBooking", error, "Booking tidak bisa dibuat. Periksa layanan dan jadwal.");
    return { id: row.id };
  });

export const cancelMyBooking = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => idInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: booking, error: readError } = await supabase
      .from("bookings")
      .select("status")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (readError) fail("cancelMyBooking read", readError, "Booking tidak bisa dibatalkan");
    if (!booking) throw new Error("Booking tidak ditemukan");
    if (!canClientCancel(booking.status)) {
      throw new Error("Booking yang sudah selesai atau dibatalkan tidak bisa diubah");
    }
    const { error } = await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) fail("cancelMyBooking", error, "Booking tidak bisa dibatalkan");
    return { ok: true };
  });

// ---------- Admin ----------

const statsSchema = z.object({
  pending: z.number(),
  confirmed: z.number(),
  completed: z.number(),
  cancelled: z.number(),
  revenue_idr: z.number(),
  clients: z.number(),
  pets: z.number(),
});

export const adminGetStats = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { data, error } = await supabase.rpc("booking_stats");
    if (error) fail("adminGetStats", error, "Ringkasan tidak bisa dimuat");
    return statsSchema.parse(data);
  });

export const adminListBookings = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => adminBookingsInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const from = (data.page - 1) * ADMIN_PAGE_SIZE;
    let query = supabase
      .from("bookings")
      .select(BOOKING_COLUMNS, { count: "exact" })
      .order("scheduled_at", { ascending: false })
      .order("id")
      .range(from, from + ADMIN_PAGE_SIZE - 1);
    if (data.status) query = query.eq("status", data.status);
    const { data: rows, error, count } = await query;
    if (error) fail("adminListBookings", error, "Daftar booking tidak bisa dimuat");

    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const names = new Map<string, { name: string | null; phone: string | null }>();
    if (userIds.length > 0) {
      const { data: profiles, error: profileError } = await supabase
        .from("profiles")
        .select("user_id, display_name, email, phone")
        .in("user_id", userIds);
      if (profileError) fail("adminListBookings profiles", profileError, "Data klien tidak bisa dimuat");
      for (const p of profiles) {
        names.set(p.user_id, { name: p.display_name ?? p.email, phone: p.phone });
      }
    }
    return {
      total: count ?? 0,
      rows: rows.map((r) => ({
        ...r,
        client_name: names.get(r.user_id)?.name ?? null,
        client_phone: names.get(r.user_id)?.phone ?? null,
      })),
    };
  });

export const adminSetBookingStatus = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => statusInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { data: booking, error: readError } = await supabase
      .from("bookings")
      .select("status")
      .eq("id", data.id)
      .maybeSingle();
    if (readError) fail("adminSetBookingStatus read", readError, "Status tidak bisa diubah");
    if (!booking) throw new Error("Booking tidak ditemukan");
    if (!nextStatuses(booking.status).includes(data.status)) {
      throw new Error("Perubahan status ini tidak diperbolehkan");
    }
    const { error } = await supabase
      .from("bookings")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) fail("adminSetBookingStatus", error, "Status tidak bisa diubah");
    return { ok: true };
  });

export const adminListServices = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { data, error } = await supabase
      .from("services")
      .select(SERVICE_COLUMNS)
      .order("category")
      .order("price_idr")
      .order("id")
      .limit(500);
    if (error) fail("adminListServices", error, "Daftar layanan tidak bisa dimuat");
    return data;
  });

export const adminSaveService = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => serviceInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { id, ...fields } = data;
    if (id) {
      const { data: rows, error } = await supabase
        .from("services")
        .update(fields)
        .eq("id", id)
        .select("id");
      if (error) fail("adminSaveService update", error, "Layanan tidak bisa disimpan");
      if (rows.length === 0) throw new Error("Layanan tidak ditemukan");
      return { id };
    }
    const { data: row, error } = await supabase
      .from("services")
      .insert(fields)
      .select("id")
      .single();
    if (error) fail("adminSaveService insert", error, "Layanan tidak bisa disimpan");
    return { id: row.id };
  });

export const adminDeleteService = createServerFn({ method: "POST" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => idInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { count, error: countError } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("service_id", data.id);
    if (countError) fail("adminDeleteService count", countError, "Layanan tidak bisa dihapus");
    if ((count ?? 0) > 0) {
      throw new Error("Layanan ini sudah pernah dibooking. Nonaktifkan saja agar riwayat tetap ada.");
    }
    const { error } = await supabase.from("services").delete().eq("id", data.id);
    if (error) fail("adminDeleteService", error, "Layanan tidak bisa dihapus");
    return { ok: true };
  });

export const adminListClients = createServerFn({ method: "GET" })
  .middleware([noStore, requireSupabaseAuth])
  .inputValidator((d) => adminClientsInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    // Keep only characters that are safe inside a filter expression.
    const term = data.search.replace(/[^\p{L}\p{N}\s@.\-_]/gu, "").trim();
    let query = supabase
      .from("profiles")
      .select("user_id, display_name, email, phone, created_at", { count: "exact" })
      .order("display_name")
      .order("user_id")
      .limit(50);
    if (term) query = query.or(`display_name.ilike.%${term}%,email.ilike.%${term}%`);
    const { data: profiles, error, count } = await query;
    if (error) fail("adminListClients", error, "Daftar klien tidak bisa dimuat");

    const ids = profiles.map((p) => p.user_id);
    const petsByOwner = new Map<string, { id: string; name: string; species: string; breed: string | null }[]>();
    if (ids.length > 0) {
      const { data: pets, error: petError } = await supabase
        .from("pets")
        .select("id, owner_id, name, species, breed")
        .in("owner_id", ids)
        .order("name")
        .limit(1000);
      if (petError) fail("adminListClients pets", petError, "Data hewan tidak bisa dimuat");
      for (const pet of pets) {
        const list = petsByOwner.get(pet.owner_id) ?? [];
        list.push({ id: pet.id, name: pet.name, species: pet.species, breed: pet.breed });
        petsByOwner.set(pet.owner_id, list);
      }
    }
    return {
      total: count ?? 0,
      rows: profiles.map((p) => ({ ...p, pets: petsByOwner.get(p.user_id) ?? [] })),
    };
  });
