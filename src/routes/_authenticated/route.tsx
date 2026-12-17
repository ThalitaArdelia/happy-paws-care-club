import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { accountQuery } from "@/lib/queries";

// Everything under this folder needs a signed-in user. The server functions check access again.
export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    if (!context.session) {
      throw redirect({ to: "/masuk", search: { redirect: location.href } });
    }
    // The root route already loaded the account; fetch it here only if that read failed.
    const account =
      context.account ??
      (await context.queryClient.fetchQuery(accountQuery(context.session.user.id)));
    return { account };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <Outlet />
    </div>
  );
}
