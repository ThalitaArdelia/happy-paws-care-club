import { Link, useRouteContext } from "@tanstack/react-router";
import { LogOut, Menu, UserCog } from "lucide-react";
import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuthActions } from "@/hooks/use-auth-actions";
import { lovable } from "@/integrations/lovable-client";

import { Logo } from "./Logo";

const PUBLIC_LINKS = [{ to: "/layanan", label: "Layanan" }] as const;
const CLIENT_LINKS = [
  { to: "/dasbor", label: "Dasbor" },
  { to: "/hewan", label: "Hewan saya" },
  { to: "/booking", label: "Booking" },
  { to: "/layanan", label: "Layanan" },
] as const;
const ADMIN_LINKS = [
  { to: "/admin", label: "Booking masuk" },
  { to: "/admin/layanan", label: "Kelola layanan" },
  { to: "/admin/klien", label: "Klien" },
] as const;

const linkClass =
  "rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground data-[status=active]:bg-primary-soft data-[status=active]:text-primary";

export function SiteHeader() {
  const { data: session } = lovable.auth.useSession();
  // Loaded by the root route for the signed-in user, so server and browser render the same menu.
  const { account: loaded } = useRouteContext({ from: "__root__" });
  const auth = useAuthActions();
  const [menuOpen, setMenuOpen] = useState(false);

  const user = session?.user;
  const account = loaded && loaded.userId === user?.id ? loaded : null;
  const isAdmin = account?.isAdmin === true;
  const links = !user ? PUBLIC_LINKS : isAdmin ? ADMIN_LINKS : CLIENT_LINKS;
  const displayName = account?.displayName ?? user?.name ?? user?.email ?? "Akun";
  const initial = displayName.trim().charAt(0).toUpperCase() || "A";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link to="/" aria-label="PETCARE, ke beranda" className="shrink-0">
            <Logo />
          </Link>
          <nav aria-label="Utama" className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={linkClass}
                activeOptions={{ exact: link.to === "/admin" }}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-10 gap-2 rounded-full px-2">
                  <Avatar className="size-8">
                    {user.image ? <AvatarImage src={user.image} alt="" /> : null}
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
                    {displayName}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate font-medium text-foreground">{displayName}</p>
                  {user.email ? (
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isAdmin ? "Admin" : "Klien"}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => auth.openAccount()}>
                  <UserCog aria-hidden="true" />
                  Kelola akun
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => auth.signOut()}>
                  <LogOut aria-hidden="true" />
                  Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" className="rounded-full" onClick={() => auth.signIn()}>
                Masuk
              </Button>
              <Button className="hidden rounded-full sm:inline-flex" onClick={() => auth.signUp()}>
                Buat akun
              </Button>
            </>
          )}

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="rounded-full md:hidden">
                <Menu aria-hidden="true" />
                <span className="sr-only">Buka menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav aria-label="Menu" className="mt-4 flex flex-col gap-1 px-4">
                {links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={linkClass}
                    activeOptions={{ exact: link.to === "/admin" }}
                    onClick={() => setMenuOpen(false)}
                  >
                    {link.label}
                  </Link>
                ))}
                {!user ? (
                  <Button className="mt-3 rounded-full" onClick={() => auth.signUp()}>
                    Buat akun
                  </Button>
                ) : null}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-secondary/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo />
        <p>Grooming, dokter hewan, dan penitipan dalam satu tempat.</p>
      </div>
    </footer>
  );
}
