import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  isCategory,
  serviceInputSchema,
  type Category,
} from "@/lib/petcare";
import { adminSaveService } from "@/lib/petcare.functions";
import { publicServicesQuery, queryKeys } from "@/lib/queries";

import { errorMessage } from "./shared";

export type ServiceView = {
  id: string;
  name: string;
  category: string;
  description: string;
  price_idr: number;
  duration_minutes: number;
  is_active: boolean;
};

type Props = {
  service: ServiceView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ServiceDialog({ service, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{service ? "Ubah layanan" : "Tambah layanan"}</DialogTitle>
          <DialogDescription>
            Layanan aktif langsung tampil di halaman layanan dan formulir booking.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ServiceForm key={service?.id ?? "new"} service={service} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ServiceForm({ service, onDone }: { service: ServiceView | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const save = useServerFn(adminSaveService);
  const [name, setName] = useState(service?.name ?? "");
  const [category, setCategory] = useState<Category>(
    service && isCategory(service.category) ? service.category : "grooming",
  );
  const [description, setDescription] = useState(service?.description ?? "");
  const [price, setPrice] = useState(service ? String(service.price_idr) : "");
  const [duration, setDuration] = useState(service ? String(service.duration_minutes) : "");
  const [isActive, setIsActive] = useState(service?.is_active ?? true);
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminServices });
      await queryClient.invalidateQueries({ queryKey: publicServicesQuery.queryKey });
      toast.success(service ? "Layanan diperbarui" : "Layanan ditambahkan");
      onDone();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = {
      ...(service ? { id: service.id } : {}),
      name,
      category,
      description,
      price_idr: Number(price),
      duration_minutes: Number(duration),
      is_active: isActive,
    };
    const parsed = serviceInputSchema.safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      setFormError(
        field === "price_idr" && issue?.code === "invalid_type"
          ? "Harga harus berupa angka bulat"
          : field === "duration_minutes" && issue?.code === "invalid_type"
            ? "Durasi harus berupa angka bulat"
            : (issue?.message ?? "Periksa kembali isian Anda"),
      );
      return;
    }
    setFormError(null);
    mutation.mutate({ data: input });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="service-name">Nama layanan</Label>
        <Input id="service-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="service-category">Kategori</Label>
        <Select value={category} onValueChange={(v) => (isCategory(v) ? setCategory(v) : undefined)}>
          <SelectTrigger id="service-category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="service-description">Deskripsi</Label>
        <Textarea
          id="service-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={400}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="service-price">Harga (Rp)</Label>
          <Input
            id="service-price"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
            placeholder="75000"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-duration">Durasi (menit)</Label>
          <Input
            id="service-duration"
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value.replace(/\D/g, ""))}
            placeholder="60"
            required
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
        <Label htmlFor="service-active" className="font-normal">
          Tampilkan ke klien
        </Label>
        <Switch id="service-active" checked={isActive} onCheckedChange={setIsActive} />
      </div>
      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Menyimpan…" : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
