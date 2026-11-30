"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  House,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Wallet,
  X,
  CirclePlus,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./logo";
import { logoutAction } from "@/app/actions/auth";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { href: "/", label: "Início", icon: House },
  { href: "/pedidos", label: "Pedidos", icon: ReceiptText },
  { href: "/pedidos/novo", label: "Novo pedido", icon: CirclePlus },
  { href: "/faturamento", label: "Faturamento", icon: Wallet },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/pedidos") return pathname.startsWith("/pedidos") && pathname !== "/pedidos/novo";
  return pathname.startsWith(href);
}

const REFRESH_MS = 20_000;

/** Mantém os números atualizados em tempo real (sem recarregar a página). */
function useLiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = setInterval(tick, REFRESH_MS);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router]);
}

function NavList({ pathname, onNavigate, layoutId }: { pathname: string; onNavigate?: () => void; layoutId: string }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`relative flex h-11 items-center gap-3 rounded-xl px-3.5 text-[15px] transition-colors ${
              active ? "text-white" : "text-neutral-500 hover:bg-black/[0.035] hover:text-ink"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-xl bg-ink"
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
              />
            )}
            <Icon className="relative h-[18px] w-[18px]" strokeWidth={1.6} />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function UserBlock({ username }: { username: string }) {
  const [pending, start] = useTransition();
  const display = username.replace(/^Abatti/i, "") || username;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line/80 bg-mist/60 p-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink font-serif text-[17px] text-white">
        {display.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium leading-tight">{display}</p>
        <p className="truncate text-[11px] text-muted">Administradora</p>
      </div>
      <button
        onClick={() => start(() => logoutAction())}
        disabled={pending}
        aria-label="Sair"
        title="Sair"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white hover:text-ink"
      >
        <LogOut className="h-[17px] w-[17px]" strokeWidth={1.6} />
      </button>
    </div>
  );
}

export function AppShell({ username, children }: { username: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useLiveRefresh();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <div className="min-h-[100dvh]">
      {/* Sidebar — desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line/80 bg-white px-5 pb-5 pt-7 lg:flex">
        <Link href="/" className="mb-10 block px-2" aria-label="Início">
          <Logo className="h-9 w-auto" />
        </Link>
        <p className="eyebrow mb-3 px-3.5">Menu</p>
        <NavList pathname={pathname} layoutId="nav-desktop" />
        <div className="mt-auto">
          <UserBlock username={username} />
        </div>
      </aside>

      {/* Topo — celular/tablet */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line/70 bg-white/85 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" aria-label="Início">
          <Logo className="h-7 w-auto" />
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-ink transition-colors hover:bg-black/[0.04]"
        >
          <Menu className="h-[22px] w-[22px]" strokeWidth={1.5} />
        </button>
      </header>

      {/* Gaveta lateral — celular/tablet */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              key="drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="pb-safe fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-[300px] flex-col bg-white px-5 pt-5 shadow-lift lg:hidden"
            >
              <div className="mb-10 flex items-center justify-between pl-2">
                <Logo className="h-8 w-auto" />
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Fechar menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-black/[0.04]"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>
              <p className="eyebrow mb-3 px-3.5">Menu</p>
              <NavList pathname={pathname} layoutId="nav-mobile" onNavigate={() => setOpen(false)} />
              <div className="mt-auto">
                <UserBlock username={username} />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="overflow-x-clip lg:pl-[264px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
          {/* Transição suave a cada troca de tela (não reanima em filtros/busca) */}
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* Botão flutuante — novo pedido (celular) */}
      <AnimatePresence>
        {pathname !== "/pedidos/novo" && (
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-30 lg:hidden"
          >
            <Link
              href="/pedidos/novo"
              aria-label="Novo pedido"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white shadow-lift transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={1.6} />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
