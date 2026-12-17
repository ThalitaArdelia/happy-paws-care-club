import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PawPrint, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PetDialog, type PetView } from "@/components/petcare/PetDialog";
import { EmptyState, errorMessage, ListSkeleton, PageHeading, QueryError } from "@/components/petcare/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatAge, speciesLabel } from "@/lib/petcare";
import { deletePet, listMyPets } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/hewan")({
  head: () => ({
    meta: [
      { title: "Hewan saya — PETCARE" },
      { name: "description", content: "Kelola data hewan kesayangan Anda di PETCARE." },
      { property: "og:title", content: "Hewan saya — PETCARE" },
      { property: "og:description", content: "Kelola data hewan kesayangan Anda di PETCARE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PetsPage,
});

function PetsPage() {
  const { account } = Route.useRouteContext();
  const userId = account.userId;
  const queryClient = useQueryClient();
  const now = useNow();
  const list = useServerFn(listMyPets);
  const remove = useServerFn(deletePet);
  const pets = useQuery({ queryKey: queryKeys.pets(userId), queryFn: () => list() });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PetView | null>(null);
  const [deleting, setDeleting] = useState<PetView | null>(null);

  const removeMutation = useMutation({
    mutationFn: remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.pets(userId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings(userId) });
      toast.success("Hewan dihapus");
      setDeleting(null);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      setDeleting(null);
    },
  });

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <>
      <PageHeading
        title="Hewan saya"
        description="Simpan data hewan Anda sekali, lalu pakai setiap kali booking."
        action={
          <Button className="rounded-full" onClick={openNew}>
            <Plus aria-hidden="true" />
            Tambah hewan
          </Button>
        }
      />

      {pets.isPending ? (
        <ListSkeleton />
      ) : pets.isError ? (
        <QueryError error={pets.error} onRetry={() => void pets.refetch()} />
      ) : pets.data.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title="Belum ada hewan"
          description="Tambahkan hewan pertama Anda untuk mulai booking layanan."
          action={
            <Button className="rounded-full" onClick={openNew}>
              Tambah hewan
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pets.data.map((pet) => {
            const age = now ? formatAge(pet.birth_date, now) : null;
            const facts = [
              speciesLabel(pet.species),
              pet.breed,
              age,
              pet.weight_kg == null ? null : `${String(pet.weight_kg).replace(".", ",")} kg`,
            ].filter((v): v is string => Boolean(v));
            return (
              <li key={pet.id} className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-soft">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft font-display text-xl font-semibold text-primary">
                    {pet.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-semibold text-foreground">{pet.name}</h2>
                    <p className="truncate text-sm text-muted-foreground">{facts.join(" · ")}</p>
                  </div>
                </div>
                <p className="mt-4 flex-1 text-sm text-muted-foreground">
                  {pet.notes ?? "Tidak ada catatan khusus."}
                </p>
                <div className="mt-5 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => {
                      setEditing(pet);
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil aria-hidden="true" />
                    Ubah
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setDeleting(pet)}
                  >
                    <Trash2 aria-hidden="true" />
                    Hapus
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <PetDialog userId={userId} pet={editing} open={dialogOpen} onOpenChange={setDialogOpen} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => (open ? undefined : setDeleting(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Data hewan dan riwayat booking-nya akan dihapus dan tidak bisa dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={removeMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) removeMutation.mutate({ data: { id: deleting.id } });
              }}
            >
              {removeMutation.isPending ? "Menghapus…" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
