import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Scissors, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ServiceDialog, type ServiceView } from "@/components/petcare/ServiceDialog";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { categoryLabel, formatDuration, formatRupiah } from "@/lib/petcare";
import { adminDeleteService, adminListServices } from "@/lib/petcare.functions";
import { publicServicesQuery, queryKeys } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/layanan")({
  head: () => ({
    meta: [
      { title: "Kelola layanan — Admin PETCARE" },
      { name: "description", content: "Tambah, ubah, dan nonaktifkan layanan PETCARE." },
      { property: "og:title", content: "Kelola layanan — Admin PETCARE" },
      { property: "og:description", content: "Tambah, ubah, dan nonaktifkan layanan PETCARE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminServicesPage,
});

function AdminServicesPage() {
  const queryClient = useQueryClient();
  const list = useServerFn(adminListServices);
  const remove = useServerFn(adminDeleteService);
  const services = useQuery({ queryKey: queryKeys.adminServices, queryFn: () => list() });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceView | null>(null);
  const [deleting, setDeleting] = useState<ServiceView | null>(null);

  const removeMutation = useMutation({
    mutationFn: remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminServices });
      await queryClient.invalidateQueries({ queryKey: publicServicesQuery.queryKey });
      toast.success("Layanan dihapus");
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
        title="Kelola layanan"
        description="Atur layanan, harga, dan durasi yang ditawarkan ke klien."
        action={
          <Button className="rounded-full" onClick={openNew}>
            <Plus aria-hidden="true" />
            Tambah layanan
          </Button>
        }
      />

      {services.isPending ? (
        <ListSkeleton rows={5} />
      ) : services.isError ? (
        <QueryError error={services.error} onRetry={() => void services.refetch()} />
      ) : services.data.length === 0 ? (
        <EmptyState
          icon={Scissors}
          title="Belum ada layanan"
          description="Tambahkan layanan pertama agar klien bisa mulai booking."
          action={
            <Button className="rounded-full" onClick={openNew}>
              Tambah layanan
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {services.data.map((service) => (
            <li
              key={service.id}
              className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-sans text-base font-semibold text-foreground">{service.name}</h2>
                  <Badge variant="secondary">{categoryLabel(service.category)}</Badge>
                  {service.is_active ? null : <Badge variant="outline">Nonaktif</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{service.description}</p>
                <p className="mt-2 text-sm text-foreground">
                  <span className="font-semibold">{formatRupiah(service.price_idr)}</span>
                  <span className="text-muted-foreground"> · {formatDuration(service.duration_minutes)}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => {
                    setEditing(service);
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
                  onClick={() => setDeleting(service)}
                >
                  <Trash2 aria-hidden="true" />
                  Hapus
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ServiceDialog service={editing} open={dialogOpen} onOpenChange={setDialogOpen} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => (open ? undefined : setDeleting(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Layanan yang sudah pernah dibooking tidak bisa dihapus; nonaktifkan saja dari tombol Ubah.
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
