import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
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
import { profileInputSchema } from "@/lib/petcare";
import { updateMyProfile } from "@/lib/petcare.functions";
import { queryKeys } from "@/lib/queries";

import { errorMessage } from "./shared";

type Props = {
  userId: string;
  displayName: string;
  phone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ProfileDialog({ userId, displayName, phone, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Kontak saya</DialogTitle>
          <DialogDescription>
            Nama dan nomor telepon dipakai tim kami untuk menghubungi Anda soal booking.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ProfileForm
            userId={userId}
            displayName={displayName}
            phone={phone}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ProfileForm({
  userId,
  displayName,
  phone,
  onDone,
}: {
  userId: string;
  displayName: string;
  phone: string;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const save = useServerFn(updateMyProfile);
  const [name, setName] = useState(displayName);
  const [phoneValue, setPhoneValue] = useState(phone);
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.account(userId) });
      await router.invalidate();
      toast.success("Kontak disimpan");
      onDone();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = profileInputSchema.safeParse({ display_name: name, phone: phoneValue });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Periksa kembali isian Anda");
      return;
    }
    setFormError(null);
    mutation.mutate({ data: { display_name: name, phone: phoneValue } });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="profile-name">Nama</Label>
        <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-phone">Nomor telepon (opsional)</Label>
        <Input
          id="profile-phone"
          type="tel"
          value={phoneValue}
          onChange={(e) => setPhoneValue(e.target.value)}
          maxLength={30}
          placeholder="0812-0000-0000"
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
