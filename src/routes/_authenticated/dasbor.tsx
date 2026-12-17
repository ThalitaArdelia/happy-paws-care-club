import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, CalendarPlus, PawPrint, Phone } from "lucide-react";
import { useState } from "react";

import { BookingCard } from "@/components/petcare/BookingCard";
import { ProfileDialog } from "@/components/petcare/ProfileDialog";
import { EmptyState, ListSkeleton, PageHeading, QueryError } from "@/components/petcare/shared";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { canClientCancel, speciesLabel } from "@/lib/petcare";
import { listMyBookings, listMyPets } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dasbor")({
  beforeLoad: ({ context }) => {
    if (context.account.isAdmin) throw redirect({ to: "/admin" });
  },
  head: () => ({
    meta: [
      { title: "Dasbor — PETCARE" },
      { name: "description", content: "Ringkasan booking dan hewan Anda di PETCARE." },
      { property: "og:title", content: "Dasbor — PETCARE" },
      { property: "og:description", content: "Ringkasan booking dan hewan Anda di PETCARE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { account } = Route.useRouteContext();
  const userId = account.userId;
  const { data: session } = lovable.auth.useSession();
  const listPets = useServerFn(listMyPets);
  const listBookings = useServerFn(listMyBookings);
  const pets = useQuery({ queryKey: queryKeys.pets(userId), queryFn: () => listPets() });
  const bookings = useQuery({ queryKey: queryKeys.bookings(userId), queryFn: () => listBookings() });
  const [profileOpen, setProfileOpen] = useState(false);

  const displayName = account.displayName ?? session?.user.name ?? "";
  const firstName = displayName.trim().split(/\s+/)[0] ?? "";
  const active = (bookings.data ?? []).filter((b) => canClientCancel(b.status)).toReversed();

  return (
    <>
      <PageHeading
        title={firstName ? `Halo, ${firstName}` : "Halo"}
        description="Ini ringkasan jadwal dan hewan Anda."
        action={
          <Button asChild className="rounded-full">
            <Link to="/booking">
              <CalendarPlus aria-hidden="true" />
              Booking baru
            </Link>
          </Button>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="jadwal-aktif">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="jadwal-aktif" className="text-2xl font-semibold text-foreground">
              Jadwal aktif
            </h2>
            <Link to="/booking" className="text-sm font-medium text-primary hover:underline">
              Semua booking
            </Link>
          </div>
          {bookings.isPending ? (
            <ListSkeleton />
          ) : bookings.isError ? (
            <QueryError error={bookings.error} onRetry={() => void bookings.refetch()} />
          ) : active.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Belum ada jadwal"
              description="Booking grooming, dokter hewan, atau penitipan untuk hewan Anda."
              action={
                <Button asChild className="rounded-full">
                  <Link to="/booking">Buat booking</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {active.slice(0, 4).map((booking) => (
                <BookingCard key={booking.id} booking={booking} />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-border bg-card p-6 shadow-soft" aria-labelledby="hewan-ringkas">
            <div className="flex items-center justify-between gap-3">
              <h2 id="hewan-ringkas" className="text-xl font-semibold text-foreground">
                Hewan saya
              </h2>
              <Link to="/hewan" className="text-sm font-medium text-primary hover:underline">
                Kelola
              </Link>
            </div>
            {pets.isPending ? (
              <p className="mt-4 text-sm text-muted-foreground">Memuat…</p>
            ) : pets.isError ? (
              <div className="mt-4">
                <QueryError error={pets.error} onRetry={() => void pets.refetch()} />
              </div>
            ) : pets.data.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Belum ada hewan. Tambahkan di halaman Hewan saya.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {pets.data.map((pet) => (
                  <li key={pet.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <PawPrint className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{pet.name}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {[speciesLabel(pet.species), pet.breed].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-border bg-card p-6 shadow-soft" aria-labelledby="kontak">
            <h2 id="kontak" className="text-xl font-semibold text-foreground">
              Kontak saya
            </h2>
            <p className="mt-3 truncate font-medium text-foreground">{displayName || "Nama belum diisi"}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Phone className="size-4" aria-hidden="true" />
              {account.phone ?? "Nomor telepon belum diisi"}
            </p>
            <div>
              <Button variant="outline" size="sm" className="mt-4 rounded-full" onClick={() => setProfileOpen(true)}>
                Ubah kontak
              </Button>
            </div>
          </section>
        </aside>
      </div>

      <ProfileDialog
        userId={userId}
        displayName={displayName}
        phone={account.phone ?? ""}
        open={profileOpen}
        onOpenChange={setProfileOpen}
      />
    </>
  );
}
