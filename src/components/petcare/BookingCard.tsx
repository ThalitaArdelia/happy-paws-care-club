import { CalendarClock } from "lucide-react";
import type { ReactNode } from "react";

import { formatDateTime, formatRupiah, speciesLabel, type BookingStatus } from "@/lib/petcare";

import { StatusBadge } from "./shared";

export type BookingView = {
  id: string;
  scheduled_at: string;
  status: BookingStatus;
  notes: string | null;
  pets: { name: string; species: string };
  services: { name: string; price_idr: number };
};

export function BookingCard({
  booking,
  meta,
  actions,
}: {
  booking: BookingView;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-sans text-base font-semibold text-foreground">
            {booking.services.name}
          </h3>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {booking.pets.name} · {speciesLabel(booking.pets.species)}
          </p>
        </div>
        <StatusBadge status={booking.status} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <CalendarClock className="size-4 text-primary" aria-hidden="true" />
          {formatDateTime(booking.scheduled_at)}
        </span>
        <span className="font-semibold text-foreground">
          {formatRupiah(booking.services.price_idr)}
        </span>
      </div>
      {meta ? <div className="mt-2 text-sm text-muted-foreground">{meta}</div> : null}
      {booking.notes ? (
        <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
          Catatan: {booking.notes}
        </p>
      ) : null}
      {actions ? <div className="mt-4 flex flex-wrap gap-2">{actions}</div> : null}
    </article>
  );
}
