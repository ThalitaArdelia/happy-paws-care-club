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
import { Textarea } from "@/components/ui/textarea";
import { isSpecies, petInputSchema, SPECIES, SPECIES_LABELS, type Species } from "@/lib/petcare";
import { savePet } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";

import { errorMessage } from "./shared";

export type PetView = {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  birth_date: string | null;
  weight_kg: number | null;
  notes: string | null;
};

type Props = {
  userId: string;
  pet: PetView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PetDialog({ userId, pet, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{pet ? "Ubah data hewan" : "Tambah hewan"}</DialogTitle>
          <DialogDescription>
            Data ini membantu tim kami menyiapkan perawatan yang tepat.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <PetForm key={pet?.id ?? "new"} userId={userId} pet={pet} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PetForm({ userId, pet, onDone }: { userId: string; pet: PetView | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const save = useServerFn(savePet);
  const [name, setName] = useState(pet?.name ?? "");
  const [species, setSpecies] = useState<Species>(
    pet && isSpecies(pet.species) ? pet.species : "anjing",
  );
  const [breed, setBreed] = useState(pet?.breed ?? "");
  const [birthDate, setBirthDate] = useState(pet?.birth_date ?? "");
  const [weight, setWeight] = useState(pet?.weight_kg == null ? "" : String(pet.weight_kg));
  const [notes, setNotes] = useState(pet?.notes ?? "");
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.pets(userId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings(userId) });
      toast.success(pet ? "Data hewan diperbarui" : "Hewan ditambahkan");
      onDone();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const weightValue = weight.trim() === "" ? null : Number(weight.replace(",", "."));
    const parsed = petInputSchema.safeParse({
      ...(pet ? { id: pet.id } : {}),
      name,
      species,
      breed,
      birth_date: birthDate === "" ? null : birthDate,
      weight_kg: weightValue,
      notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Periksa kembali isian Anda");
      return;
    }
    setFormError(null);
    mutation.mutate({
      data: {
        ...(pet ? { id: pet.id } : {}),
        name,
        species,
        breed,
        birth_date: birthDate === "" ? null : birthDate,
        weight_kg: weightValue,
        notes,
      },
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="pet-name">Nama</Label>
        <Input id="pet-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="pet-species">Jenis</Label>
          <Select value={species} onValueChange={(v) => (isSpecies(v) ? setSpecies(v) : undefined)}>
            <SelectTrigger id="pet-species">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SPECIES.map((s) => (
                <SelectItem key={s} value={s}>
                  {SPECIES_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="pet-breed">Ras (opsional)</Label>
          <Input id="pet-breed" value={breed} onChange={(e) => setBreed(e.target.value)} maxLength={80} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="pet-birth">Tanggal lahir (opsional)</Label>
          <Input id="pet-birth" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pet-weight">Berat, kg (opsional)</Label>
          <Input
            id="pet-weight"
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="4,5"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="pet-notes">Catatan khusus (opsional)</Label>
        <Textarea
          id="pet-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
          placeholder="Alergi, sifat, atau hal lain yang perlu kami tahu"
        />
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
