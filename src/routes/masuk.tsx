import { createFileRoute, redirect } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";

import { PawMark } from "@/components/petcare/Logo";
import { Button } from "@/components/ui/button";
import { useAuthActions } from "@/hooks/use-auth-actions";

type MasukSearch = { redirect?: string; error?: string; error_description?: string };

function safePath(value: unknown): string | undefined {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : undefined;
}

export const Route = createFileRoute("/masuk")({
  validateSearch: (search: Record<string, unknown>): MasukSearch => {
    const result: MasukSearch = {};
    const target = safePath(search["redirect"]);
    if (target) result.redirect = target;
    const error = search["error"];
    if (typeof error === "string" && error) result.error = error;
    const description = search["error_description"];
    if (typeof description === "string" && description) result.error_description = description;
    return result;
  },
  beforeLoad: ({ context, search }) => {
    if (context.session && !search.error) {
      if (search.redirect) throw redirect({ href: search.redirect });
      throw redirect({ to: "/dasbor" });
    }
  },
  head: () => ({
    meta: [
      { title: "Masuk — PETCARE" },
      { name: "description", content: "Masuk atau buat akun PETCARE untuk booking layanan hewan Anda." },
      { property: "og:title", content: "Masuk — PETCARE" },
      { property: "og:description", content: "Masuk atau buat akun PETCARE untuk booking layanan hewan Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MasukPage,
});

function MasukPage() {
  const search = Route.useSearch();
  const auth = useAuthActions();
  const target = search.redirect ?? "/dasbor";
  const denied = search.error === "access_denied";

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:py-24">
      <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-soft">
        <PawMark className="mx-auto size-14" />
        <h1 className="mt-5 text-3xl font-semibold text-foreground">Masuk ke PETCARE</h1>
        <p className="mt-2 text-muted-foreground">
          Masuk untuk booking layanan dan memantau jadwal hewan Anda.
        </p>

        {search.error ? (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-left"
          >
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-medium text-foreground">
                {denied ? "Akun ini tidak diizinkan masuk" : "Proses masuk belum selesai"}
              </p>
              <p className="mt-1 text-muted-foreground">
                {search.error_description ?? "Silakan coba masuk sekali lagi."}
              </p>
            </div>
          </div>
        ) : null}

        <div className="mt-7 flex flex-col gap-3">
          <Button size="lg" className="h-12 rounded-full text-base" onClick={() => auth.signIn(target)}>
            {search.error ? "Coba masuk lagi" : "Masuk"}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 rounded-full text-base"
            onClick={() => auth.signUp(target)}
          >
            Buat akun baru
          </Button>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Anda bisa masuk dengan Google atau dengan kode yang dikirim ke email Anda.
        </p>
      </div>
    </div>
  );
}
