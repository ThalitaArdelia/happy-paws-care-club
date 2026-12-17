import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { Clock } from "lucide-react";

import { PageHeading } from "@/components/petcare/shared";
import { Button } from "@/components/ui/button";
import {
  CATEGORIES,
  CATEGORY_BLURBS,
  CATEGORY_LABELS,
  formatDuration,
  formatRupiah,
} from "@/lib/petcare";
import { publicServicesQuery } from "@/lib/queries";

const DESCRIPTION =
  "Daftar layanan dan harga PETCARE: grooming, dokter hewan, dan penitipan untuk anjing, kucing, dan hewan lain.";

export const Route = createFileRoute("/layanan")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicServicesQuery),
  head: () => ({
    meta: [
      { title: "Layanan dan harga — PETCARE" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Layanan dan harga — PETCARE" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ServicesPage,
  errorComponent: ServicesError,
  notFoundComponent: () => <p className="p-10 text-center">Halaman tidak ditemukan.</p>,
});

function ServicesError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Layanan gagal dimuat</h1>
      <p className="mt-2 text-muted-foreground">Coba muat ulang halaman ini sebentar lagi.</p>
    </div>
  );
}

function ServicesPage() {
  const { data: services } = useSuspenseQuery(publicServicesQuery);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <PageHeading
        title="Layanan dan harga"
        description="Pilih layanan yang dibutuhkan hewan Anda, lalu booking jadwalnya. Buka setiap hari 08.00–17.00."
      />
      <div className="space-y-14">
        {CATEGORIES.map((category) => {
          const items = services.filter((s) => s.category === category);
          return (
            <section key={category} id={category} className="scroll-mt-24">
              <h2 className="text-2xl font-semibold text-foreground">{CATEGORY_LABELS[category]}</h2>
              <p className="mt-1 text-muted-foreground">{CATEGORY_BLURBS[category]}</p>
              {items.length === 0 ? (
                <p className="mt-6 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                  Belum ada layanan di kategori ini.
                </p>
              ) : (
                <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((service) => (
                    <li
                      key={service.id}
                      className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-soft"
                    >
                      <h3 className="text-lg font-semibold text-foreground">{service.name}</h3>
                      <p className="mt-2 flex-1 text-sm text-muted-foreground">
                        {service.description}
                      </p>
                      <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Clock className="size-4" aria-hidden="true" />
                        {formatDuration(service.duration_minutes)}
                      </p>
                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                        <p className="text-xl font-semibold text-foreground">
                          {formatRupiah(service.price_idr)}
                        </p>
                        <Button asChild className="rounded-full">
                          <Link to="/booking" search={{ layanan: service.id }}>
                            Booking
                          </Link>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
