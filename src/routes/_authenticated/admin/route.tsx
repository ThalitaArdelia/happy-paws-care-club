import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: ({ context }) => {
    if (!context.account.isAdmin) throw redirect({ to: "/dasbor" });
  },
  component: AdminLayout,
});

function AdminLayout() {
  return <Outlet />;
}
