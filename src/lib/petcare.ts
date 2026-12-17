import { z } from "zod";

export const APP_LOCALE = "id";

export const CATEGORIES = ["grooming", "dokter", "penitipan"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  grooming: "Grooming",
  dokter: "Dokter Hewan",
  penitipan: "Penitipan",
};
export const CATEGORY_BLURBS: Record<Category, string> = {
  grooming: "Mandi, potong bulu, dan perawatan kuku oleh groomer berpengalaman.",
  dokter: "Pemeriksaan, vaksinasi, dan tindakan oleh dokter hewan.",
  penitipan: "Tempat menginap yang nyaman saat Anda bepergian.",
};

export const SPECIES = ["anjing", "kucing", "kelinci", "burung", "lainnya"] as const;
export type Species = (typeof SPECIES)[number];
export const SPECIES_LABELS: Record<Species, string> = {
  anjing: "Anjing",
  kucing: "Kucing",
  kelinci: "Kelinci",
  burung: "Burung",
  lainnya: "Lainnya",
};

export const BOOKING_STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Menunggu konfirmasi",
  confirmed: "Dikonfirmasi",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

/** Jam buka: slot per jam, 08.00 sampai 17.00. */
export const TIME_SLOTS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
] as const;

export function isCategory(value: string): value is Category {
  return CATEGORIES.some((c) => c === value);
}
export function isSpecies(value: string): value is Species {
  return SPECIES.some((s) => s === value);
}
export function isBookingStatus(value: string): value is BookingStatus {
  return BOOKING_STATUSES.some((s) => s === value);
}

export function categoryLabel(value: string): string {
  return isCategory(value) ? CATEGORY_LABELS[value] : value;
}
export function speciesLabel(value: string): string {
  return isSpecies(value) ? SPECIES_LABELS[value] : value;
}

/** A client may cancel only bookings that have not finished. */
export function canClientCancel(status: BookingStatus): boolean {
  return status === "pending" || status === "confirmed";
}

/** Statuses an admin may move a booking to from its current one. */
export function nextStatuses(status: BookingStatus): BookingStatus[] {
  switch (status) {
    case "pending":
      return ["confirmed", "cancelled"];
    case "confirmed":
      return ["completed", "cancelled"];
    case "completed":
    case "cancelled":
      return [];
  }
}

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
export function formatRupiah(amount: number): string {
  return rupiah.format(amount);
}

export function formatDuration(minutes: number): string {
  if (minutes >= 1440 && minutes % 1440 === 0) return `${minutes / 1440} malam`;
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`;
}

const dateTime = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatAge(birthDate: string | null, now: Date): string | null {
  if (!birthDate) return null;
  const birth = new Date(birthDate);
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) return null;
  if (months < 12) return `${months} bulan`;
  return `${Math.floor(months / 12)} tahun`;
}

/** Combines a local date (yyyy-mm-dd) and slot (HH:mm) into an ISO instant. */
export function toScheduledAt(date: string, time: string): string | null {
  const parsed = new Date(`${date}T${time}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

// ---- Input schemas (shared by forms and server functions) ----

const idSchema = z.guid();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable();

export const petInputSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Nama hewan wajib diisi").max(60),
  species: z.enum(SPECIES),
  breed: optionalText(80),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  weight_kg: z.number().positive("Berat harus lebih dari 0").max(200).nullable(),
  notes: optionalText(500),
});
export type PetInput = z.input<typeof petInputSchema>;

export const bookingInputSchema = z.object({
  pet_id: idSchema,
  service_id: idSchema,
  scheduled_at: z.iso.datetime(),
  notes: optionalText(500),
});

export const serviceInputSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Nama layanan wajib diisi").max(80),
  category: z.enum(CATEGORIES),
  description: z.string().trim().max(400),
  price_idr: z.number().int().min(0, "Harga tidak boleh negatif").max(100_000_000),
  duration_minutes: z.number().int().min(5, "Durasi minimal 5 menit").max(20160),
  is_active: z.boolean(),
});
export type ServiceInput = z.input<typeof serviceInputSchema>;

export const profileInputSchema = z.object({
  display_name: z.string().trim().min(1, "Nama wajib diisi").max(80),
  phone: optionalText(30),
});

export const idInputSchema = z.object({ id: idSchema });

export const statusInputSchema = z.object({
  id: idSchema,
  status: z.enum(BOOKING_STATUSES),
});

export const adminBookingsInputSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  page: z.number().int().min(1).max(10_000),
});

export const adminClientsInputSchema = z.object({
  search: z.string().trim().max(80),
});

export const ADMIN_PAGE_SIZE = 8;
