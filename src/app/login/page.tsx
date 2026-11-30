import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-ink px-6 py-12">
      {/* brilho sutil de fundo */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.07]"
        style={{ background: "radial-gradient(closest-side, #ffffff, transparent)" }}
      />
      <LoginForm />
      <p className="absolute bottom-6 left-0 right-0 text-center text-[11px] uppercase tracking-[0.3em] text-white/25">
        Acesso restrito
      </p>
    </main>
  );
}
