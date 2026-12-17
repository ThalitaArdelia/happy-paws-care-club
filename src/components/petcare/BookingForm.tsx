import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useNow } from "@/hooks/use-now";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatDuration,
  formatRupiah,
  speciesLabel,
  TIME_SLOTS,
  toScheduledAt,
} from "@/lib/petcare";
import { createBooking } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";

import { errorMessage } from "./shared";

type ServiceOption = {
  id: string;
  name: string;
  category: string;
  price_idr: number;
  duration_minutes: number;
};
type PetOption = { id: string; name: string; species: string };

function localDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function BookingForm({
  userId,
  pets,
  services,
  initialServiceId,
}: {
  userId: string;
  pets: PetOption[];
  services: ServiceOption[];
  initialServiceId: string | undefined;
}) {
  const queryClient = useQueryClient();
  const now = useNow();
  const create = useServerFn(createBooking);
  const [petId, setPetId] = useState(pets.length === 1 ? (pets[0]?.id ?? "") : "");
  const [serviceId, setServiceId] = useState(
    services.some((s) => s.id === initialServiceId) ? (initialServiceId ?? "") : "",
  );
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const selected = services.find((s) => s.id === serviceId);

  const mutation = useMutation({
    mutationFn: create,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings(userId) });
      toast.success("Booking terkirim", {
        description: "Kami akan mengonfirmasi jadwal Anda secepatnya.",
      });
      setDate("");
      setTime("");
      setNotes("");
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!petId) return setFormError("Pilih hewan yang akan dirawat");
    if (!serviceId) return setFormError("Pilih layanan");
    if (!date || !time) return setFormError("Pilih tanggal dan jam");
    const scheduledAt = toScheduledAt(date, time);
    if (!scheduledAt) return setFormError("Tanggal atau jam tidak valid");
    if (new Date(scheduledAt).getTime() <= Date.now()) {
      return setFormError("Pilih jadwal di waktu yang akan datang");
    }
    setFormError(null);
    mutation.mutate({
      data: { pet_id: petId, service_id: serviceId, scheduled_at: scheduledAt, notes },
    });
    return undefined;
  };

  if (pets.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card p-6 text-center">
        <h2 className="text-xl font-semibold text-foreground">Tambahkan hewan dulu</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Booking dibuat untuk hewan yang sudah terdaftar di akun Anda.
        </p>
        <Button asChild className="mt-5 rounded-full">
          <Link to="/hewan">Tambah hewan</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-soft">
      <h2 className="text-xl font-semibold text-foreground">Booking baru</h2>
      <div className="space-y-2">
        <Label htmlFor="booking-pet">Hewan</Label>
        <Select value={petId} onValueChange={setPetId}>
          <SelectTrigger id="booking-pet">
            <SelectValue placeholder="Pilih hewan" />
          </SelectTrigger>
          <SelectContent>
            {pets.map((pet) => (
              <SelectItem key={pet.id} value={pet.id}>
                {pet.name} ({speciesLabel(pet.species)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="booking-service">Layanan</Label>
        <Select value={serviceId} onValueChange={setServiceId}>
          <SelectTrigger id="booking-service">
            <SelectValue placeholder="Pilih layanan" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((category) => {
              const items = services.filter((s) => s.category === category);
              if (items.length === 0) return null;
              return (
                <SelectGroup key={category}>
                  <SelectLabel>{CATEGORY_LABELS[category]}</SelectLabel>
                  {items.map((service) => (
                    <SelectItem key={service.id} value={service.id}>
                      {service.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              );
            })}
          </SelectContent>
        </Select>
        {selected ? (
          <p className="text-sm text-muted-foreground">
            {formatRupiah(selected.price_idr)} · {formatDuration(selected.duration_minutes)}
          </p>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="booking-date">Tanggal</Label>
          <Input
            id="booking-date"
            type="date"
            value={date}
            {...(now ? { min: localDate(now) } : {})}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="booking-time">Jam</Label>
          <Select value={time} onValueChange={setTime}>
            <SelectTrigger id="booking-time">
              <SelectValue placeholder="Pilih jam" />
            </SelectTrigger>
            <SelectContent>
              {TIME_SLOTS.map((slot) => (
                <SelectItem key={slot} value={slot}>
                  {slot.replace(":", ".")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="booking-notes">Catatan (opsional)</Label>
        <Textarea
          id="booking-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
          placeholder="Permintaan khusus untuk tim kami"
        />
      </div>
      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="h-11 w-full rounded-full" disabled={mutation.isPending}>
        {mutation.isPending ? "Mengirim…" : "Kirim booking"}
      </Button>
    </form>
  );
}
