import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { BookingCard } from "@/components/petcare/BookingCard";
import { EmptyState, errorMessage, ListSkeleton, PageHeading, QueryError } from "@/components/petcare/shared";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ADMIN_PAGE_SIZE,
  BOOKING_STATUSES,
  formatRupiah,
  isBookingStatus,
  nextStatuses,
  STATUS_LABELS,
  type BookingStatus,
} from "@/lib/petcare";
import { adminGetStats, adminListBookings, adminSetBookingStatus } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  status: z.string().optional().catch(undefined),
  page: z.number().int().default(1).catch(1),
});

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Booking masuk — Admin PETCARE" },
      { name: "description", content: "Kelola booking klien PETCARE." },
      { property: "og:title", content: "Booking masuk — Admin PETCARE" },
      { property: "og:description", content: "Kelola booking klien PETCARE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminBookingsPage,
});

const ACTION_LABELS: Record<BookingStatus, string> = {
  pending: "Kembalikan ke menunggu",
  confirmed: "Konfirmasi",
  completed: "Tandai selesai",
  cancelled: "Batalkan",
};

function StatCard({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <p className="text-sm text-muted-foreground">{label}</p>
      {value === undefined ? (
        <Skeleton className="mt-2 h-8 w-20" />
      ) : (
        <p className="mt-1 font-display text-3xl font-semibold text-foreground">{value}</p>
      )}
    </div>
  );
}

function AdminBookingsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const getStats = useServerFn(adminGetStats);
  const listBookings = useServerFn(adminListBookings);
  const setStatus = useServerFn(adminSetBookingStatus);

  const status = search.status && isBookingStatus(search.status) ? search.status : undefined;
  const page = Math.max(1, search.page);

  const stats = useQuery({ queryKey: queryKeys.adminStats, queryFn: () => getStats() });
  const bookings = useQuery({
    queryKey: [...queryKeys.adminBookings, status ?? "all", page],
    queryFn: () => listBookings({ data: { page, ...(status ? { status } : {}) } }),
    placeholderData: keepPreviousData,
  });

  const statusMutation = useMutation({
    mutationFn: setStatus,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminBookings });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
      toast.success("Status booking diperbarui");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const totalPages = bookings.data ? Math.max(1, Math.ceil(bookings.data.total / ADMIN_PAGE_SIZE)) : 1;
  const filters: { value: BookingStatus | undefined; label: string }[] = [
    { value: undefined, label: "Semua" },
    ...BOOKING_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
  ];

  return (
    <>
      <PageHeading
        title="Booking masuk"
        description="Konfirmasi booking baru dan tandai layanan yang sudah selesai."
      />

      {stats.isError ? (
        <QueryError error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Menunggu konfirmasi" value={stats.data ? String(stats.data.pending) : undefined} />
          <StatCard label="Dikonfirmasi" value={stats.data ? String(stats.data.confirmed) : undefined} />
          <StatCard label="Selesai" value={stats.data ? String(stats.data.completed) : undefined} />
          <StatCard
            label="Pendapatan dari booking selesai"
            value={stats.data ? formatRupiah(stats.data.revenue_idr) : undefined}
          />
        </div>
      )}

      <div className="mt-10 flex flex-wrap gap-2" role="group" aria-label="Saring menurut status">
        {filters.map((filter) => {
          const selected = filter.value === status;
          return (
            <Button
              key={filter.label}
              variant={selected ? "default" : "outline"}
              size="sm"
              className="rounded-full"
              aria-pressed={selected}
              onClick={() =>
                void navigate({
                  to: ".",
                  search: filter.value ? { status: filter.value, page: 1 } : { page: 1 },
                })
              }
            >
              {filter.label}
            </Button>
          );
        })}
      </div>

      <div className="mt-6">
        {bookings.isPending ? (
          <ListSkeleton rows={4} />
        ) : bookings.isError ? (
          <QueryError error={bookings.error} onRetry={() => void bookings.refetch()} />
        ) : bookings.data.rows.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Tidak ada booking"
            description="Belum ada booking dengan status ini."
          />
        ) : (
          <>
            <div className={cn("grid gap-4 md:grid-cols-2", bookings.isPlaceholderData && "opacity-60")}>
              {bookings.data.rows.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  meta={
                    <>
                      Klien:{" "}
                      <span className="font-medium text-foreground">
                        {booking.client_name ?? "Tanpa nama"}
                      </span>
                      {booking.client_phone ? ` · ${booking.client_phone}` : ""}
                    </>
                  }
                  actions={nextStatuses(booking.status).map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant={next === "cancelled" ? "outline" : "default"}
                      className="rounded-full"
                      disabled={statusMutation.isPending}
                      onClick={() => statusMutation.mutate({ data: { id: booking.id, status: next } })}
                    >
                      {ACTION_LABELS[next]}
                    </Button>
                  ))}
                />
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Halaman {page} dari {totalPages} · {bookings.data.total} booking
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={page <= 1}
                  onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, page: page - 1 }) })}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={page >= totalPages}
                  onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, page: page + 1 }) })}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
