import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { lovable } from "@/integrations/lovable-client";
import { APP_LOCALE } from "@/lib/petcare";

const ERROR_ROUTE = "/masuk";

/** Sign-in controls. Each action must be called straight from a click handler. */
export function useAuthActions() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const settle = async (
    pending: Promise<{ error?: { message?: string } | null }>,
    failure: string,
    after: () => Promise<void>,
  ) => {
    try {
      const { error } = await pending;
      if (error) {
        toast.error(failure, error.message ? { description: error.message } : undefined);
        return;
      }
      queryClient.clear();
      await router.invalidate();
      await after();
    } catch (error) {
      console.error(error);
      toast.error(failure);
    }
  };

  const goTo = (callbackURL: string) => async () => {
    if (callbackURL === "/dasbor") await router.navigate({ to: "/dasbor" });
    else await router.navigate({ href: callbackURL });
  };

  return {
    signIn: (callbackURL = "/dasbor") =>
      void settle(
        lovable.auth.signIn({ callbackURL, errorCallbackURL: ERROR_ROUTE, locale: APP_LOCALE }),
        "Masuk belum berhasil",
        goTo(callbackURL),
      ),
    signUp: (callbackURL = "/dasbor") =>
      void settle(
        lovable.auth.signUp({ callbackURL, errorCallbackURL: ERROR_ROUTE, locale: APP_LOCALE }),
        "Pendaftaran belum berhasil",
        goTo(callbackURL),
      ),
    signOut: () =>
      void settle(lovable.auth.signOut({ callbackURL: "/" }), "Keluar belum berhasil", async () => {
        await router.navigate({ to: "/" });
      }),
    openAccount: () => {
      const { error } = lovable.auth.openAccount({ locale: APP_LOCALE });
      if (error) toast.error("Halaman akun tidak bisa dibuka", { description: error.message });
    },
  };
}
