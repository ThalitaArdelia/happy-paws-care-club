import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";

import { BookingCard } from "@/components/petcare/BookingCard";
import { BookingForm } from "@/components/petcare/BookingForm";
import { EmptyState, errorMessage, ListSkeleton, PageHeading, QueryError } from "@/components/petcare/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { canClientCancel } from "@/lib/petcare";
import { cancelMyBooking, listMyBookings, listMyPets } from "@/lib/petcare.functions";
import { publicServicesQuery, queryKeys } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/booking")({
  validateSearch: (search: Record<string, unknown>): { layanan?: string } => {
    const value = search["layanan"];
    return typeof value === "string" && value ? { layanan: value } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(publicServicesQuery),
  head: () => ({
    meta: [
      { title: "Booking — PETCARE" },
      { name: "description", content: "Buat booking baru dan pantau jadwal layanan hewan Anda." },
      { property: "og:title", content: "Booking — PETCARE" },
      { property: "og:description", content: "Buat booking baru dan pantau jadwal layanan hewan Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BookingPage,
  errorComponent: BookingError,
  notFoundComponent: () => <p className="p-10 text-center">Halaman tidak ditemukan.</p>,
});

function BookingError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="py-16 text-center">
      <h1 className="text-3xl font-semibold">Halaman booking gagal dimuat</h1>
      <p className="mt-2 text-muted-foreground">Coba muat ulang halaman ini sebentar lagi.</p>
    </div>
  );
}

function BookingPage() {
  const { account } = Route.useRouteContext();
  const userId = account.userId;
  const search = Route.useSearch();
  const queryClient = useQueryClient();
  const { data: services } = useSuspenseQuery(publicServicesQuery);
  const listPets = useServerFn(listMyPets);
  const listBookings = useServerFn(listMyBookings);
  const cancel = useServerFn(cancelMyBooking);

  const pets = useQuery({ queryKey: queryKeys.pets(userId), queryFn: () => listPets() });
  const bookings = useQuery({ queryKey: queryKeys.bookings(userId), queryFn: () => listBookings() });

  const cancelMutation = useMutation({
    mutationFn: cancel,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings(userId) });
      toast.success("Booking dibatalkan");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const active = (bookings.data ?? []).filter((b) => canClientCancel(b.status)).toReversed();
  const history = (bookings.data ?? []).filter((b) => !canClientCancel(b.status));

  return (
    <>
      <PageHeading
        title="Booking"
        description="Pilih hewan, layanan, dan jadwal. Tim kami akan mengonfirmasi booking Anda."
      />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {pets.isPending ? (
          <ListSkeleton rows={1} />
        ) : pets.isError ? (
          <QueryError error={pets.error} onRetry={() => void pets.refetch()} />
        ) : (
          <BookingForm
            userId={userId}
            pets={pets.data}
            services={services}
            initialServiceId={search.layanan}
          />
        )}

        <section aria-label="Booking saya">
          {bookings.isPending ? (
            <ListSkeleton />
          ) : bookings.isError ? (
            <QueryError error={bookings.error} onRetry={() => void bookings.refetch()} />
          ) : (
            <Tabs defaultValue="aktif">
              <TabsList>
                <TabsTrigger value="aktif">Aktif ({active.length})</TabsTrigger>
                <TabsTrigger value="riwayat">Riwayat ({history.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="aktif" className="mt-4 space-y-3">
                {active.length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="Belum ada booking aktif"
                    description="Booking yang menunggu konfirmasi atau sudah dikonfirmasi muncul di sini."
                  />
                ) : (
                  active.map((booking) => (
                    <BookingCard
                      key={booking.id}
                      booking={booking}
                      actions={
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full"
                          disabled={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate({ data: { id: booking.id } })}
                        >
                          Batalkan booking
                        </Button>
                      }
                    />
                  ))
                )}
              </TabsContent>
              <TabsContent value="riwayat" className="mt-4 space-y-3">
                {history.length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="Riwayat masih kosong"
                    description="Booking yang selesai atau dibatalkan tersimpan di sini."
                  />
                ) : (
                  history.map((booking) => <BookingCard key={booking.id} booking={booking} />)
                )}
              </TabsContent>
            </Tabs>
          )}
        </section>
      </div>
    </>
  );
}
