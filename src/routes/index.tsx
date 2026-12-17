import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck, Home, PawPrint, Scissors, Stethoscope } from "lucide-react";

import heroAsset from "@/assets/petcare-hero.jpg.asset.json";
import { Button } from "@/components/ui/button";
import { CATEGORIES, CATEGORY_BLURBS, CATEGORY_LABELS, formatRupiah, type Category } from "@/lib/petcare";
import { publicServicesQuery } from "@/lib/queries";

const DESCRIPTION =
  "Booking grooming, dokter hewan, dan penitipan untuk anjing, kucing, dan hewan kesayangan lain. Pilih layanan, pilih jadwal, selesai.";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicServicesQuery),
  head: () => ({
    meta: [
      { title: "PETCARE — Grooming, dokter hewan, dan penitipan" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "PETCARE — Grooming, dokter hewan, dan penitipan" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: () => <p className="p-10 text-center">Halaman tidak ditemukan.</p>,
});

const CATEGORY_ICONS: Record<Category, typeof Scissors> = {
  grooming: Scissors,
  dokter: Stethoscope,
  penitipan: Home,
};

const STEPS = [
  {
    icon: PawPrint,
    title: "Daftarkan hewan Anda",
    text: "Buat akun, lalu tambahkan nama, jenis, dan catatan khusus tiap hewan.",
  },
  {
    icon: CalendarCheck,
    title: "Pilih layanan dan jadwal",
    text: "Tentukan layanan, tanggal, dan jam yang cocok. Buka setiap hari 08.00–17.00.",
  },
  {
    icon: Scissors,
    title: "Datang, kami yang rawat",
    text: "Tim kami mengonfirmasi booking Anda. Pantau statusnya kapan saja dari dasbor.",
  },
] as const;

function IndexError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Beranda gagal dimuat</h1>
      <p className="mt-2 text-muted-foreground">Coba muat ulang halaman ini sebentar lagi.</p>
    </div>
  );
}

function Index() {
  const { data: services } = useSuspenseQuery(publicServicesQuery);

  const categories = CATEGORIES.map((category) => {
    const items = services.filter((s) => s.category === category);
    const lowest = items.reduce<number | null>(
      (min, s) => (min === null || s.price_idr < min ? s.price_idr : min),
      null,
    );
    return { category, count: items.length, lowest };
  });

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 overflow-x-clip px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary">
            <PawPrint className="size-4" aria-hidden="true" />
            Grooming · Dokter hewan · Penitipan
          </p>
          <h1 className="mt-5 text-4xl leading-[1.08] font-semibold text-balance text-foreground sm:text-5xl lg:text-6xl">
            Perawatan sepenuh hati untuk <span className="text-coral">sahabat berbulu</span> Anda
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Booking layanan untuk anjing, kucing, dan hewan kesayangan lain dalam beberapa
            langkah. Tanpa telepon, tanpa antre.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-12 rounded-full px-7 text-base">
              <Link to="/booking">
                Booking sekarang
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-full px-7 text-base">
              <Link to="/layanan">Lihat layanan</Link>
            </Button>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-3 -z-10 rotate-2 rounded-[2.5rem] bg-primary-soft" aria-hidden="true" />
          <img
            src={heroAsset.url}
            alt="Anjing golden retriever dan kucing Persia duduk berdampingan di meja grooming"
            width={1200}
            height={1096}
            fetchPriority="high"
            className="aspect-[12/11] w-full rounded-[2rem] object-cover shadow-lift"
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" aria-labelledby="layanan-kami">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="layanan-kami" className="text-3xl font-semibold text-foreground">
              Tiga layanan, satu tempat
            </h2>
            <p className="mt-2 text-muted-foreground">
              Semua kebutuhan hewan Anda ditangani tim yang sama.
            </p>
          </div>
          <Link to="/layanan" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            Semua layanan dan harga
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {categories.map(({ category, count, lowest }) => {
            const Icon = CATEGORY_ICONS[category];
            return (
              <Link
                key={category}
                to="/layanan"
                hash={category}
                className="group rounded-3xl border border-border bg-card p-6 shadow-soft transition-transform hover:-translate-y-1"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-semibold text-foreground">
                  {CATEGORY_LABELS[category]}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">{CATEGORY_BLURBS[category]}</p>
                <p className="mt-5 text-sm text-muted-foreground">
                  {lowest === null ? (
                    "Segera hadir"
                  ) : (
                    <>
                      {count} pilihan, mulai{" "}
                      <span className="font-semibold text-foreground">{formatRupiah(lowest)}</span>
                    </>
                  )}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" aria-labelledby="cara-kerja">
        <div className="rounded-[2rem] bg-primary px-6 py-12 text-primary-foreground sm:px-12">
          <h2 id="cara-kerja" className="text-3xl font-semibold">
            Cara booking
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="flex size-11 items-center justify-center rounded-full bg-primary-foreground/15">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">
                  {index + 1}. {step.title}
                </h3>
                <p className="mt-2 text-sm text-primary-foreground/80">{step.text}</p>
              </li>
            ))}
          </ol>
          <Button
            asChild
            size="lg"
            className="mt-10 h-12 rounded-full bg-coral px-7 text-base text-coral-foreground hover:bg-coral/90"
          >
            <Link to="/booking">Mulai booking</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
