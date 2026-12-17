import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Mail, Phone, Search, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { EmptyState, ListSkeleton, PageHeading, QueryError } from "@/components/petcare/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { speciesLabel } from "@/lib/petcare";
import { adminListClients } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";

const searchSchema = z.object({ q: z.string().optional().catch(undefined) });

export const Route = createFileRoute("/_authenticated/admin/klien")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Klien — Admin PETCARE" },
      { name: "description", content: "Daftar klien PETCARE dan hewan mereka." },
      { property: "og:title", content: "Klien — Admin PETCARE" },
      { property: "og:description", content: "Daftar klien PETCARE dan hewan mereka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminClientsPage,
});

function AdminClientsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const list = useServerFn(adminListClients);
  const term = (search.q ?? "").slice(0, 80);
  const [draft, setDraft] = useState(term);
  const clients = useQuery({
    queryKey: [...queryKeys.adminClients, term],
    queryFn: () => list({ data: { search: term } }),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = draft.trim();
    void navigate({ to: ".", search: value ? { q: value } : {} });
  };

  return (
    <>
      <PageHeading title="Klien" description="Semua akun klien beserta hewan yang mereka daftarkan." />

      <form onSubmit={submit} className="mb-6 flex max-w-md gap-2" role="search">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Cari nama atau email klien"
            placeholder="Cari nama atau email"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="rounded-full pl-9"
            maxLength={80}
          />
        </div>
        <Button type="submit" className="rounded-full">
          Cari
        </Button>
      </form>

      {clients.isPending ? (
        <ListSkeleton rows={4} />
      ) : clients.isError ? (
        <QueryError error={clients.error} onRetry={() => void clients.refetch()} />
      ) : clients.data.rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Klien tidak ditemukan"
          description={term ? "Coba kata kunci lain." : "Belum ada klien yang mendaftar."}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            Menampilkan {clients.data.rows.length} dari {clients.data.total} klien
            {clients.data.total > clients.data.rows.length ? ". Gunakan pencarian untuk mempersempit." : "."}
          </p>
          <ul className="grid gap-4 md:grid-cols-2">
            {clients.data.rows.map((client) => (
              <li key={client.user_id} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
                <h2 className="truncate font-sans text-base font-semibold text-foreground">
                  {client.display_name ?? "Tanpa nama"}
                </h2>
                <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <p className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
                    <Mail className="size-4" aria-hidden="true" />
                    <span className="truncate">{client.email ?? "Email tidak tersedia"}</span>
                  </p>
                  <p className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
                    <Phone className="size-4" aria-hidden="true" />
                    <span className="truncate">{client.phone ?? "Telepon belum diisi"}</span>
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {client.pets.length === 0 ? (
                    <span className="text-sm text-muted-foreground">Belum mendaftarkan hewan</span>
                  ) : (
                    client.pets.map((pet) => (
                      <Badge key={pet.id} variant="secondary" className="font-medium">
                        {pet.name} · {speciesLabel(pet.species)}
                      </Badge>
                    ))
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
