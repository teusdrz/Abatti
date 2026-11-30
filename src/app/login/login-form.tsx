"use client";

import { useActionState, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, UserRound } from "lucide-react";
import { loginAction, type LoginState } from "@/app/actions/auth";
import { Logo } from "@/components/logo";

const ease = [0.22, 1, 0.36, 1] as const;

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  const [show, setShow] = useState(false);
  const [username, setUsername] = useState("");

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease }}
      className="relative z-10 w-full max-w-[380px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.1, ease, delay: 0.1 }}
        className="mb-12 flex flex-col items-center"
      >
        <Logo variant="white" className="h-auto w-[220px] sm:w-[250px]" />
        <span className="mt-6 h-px w-10 bg-white/25" />
        <span className="mt-5 text-[11px] uppercase tracking-[0.35em] text-white/50">
          Faturamento
        </span>
      </motion.div>

      <form action={action} className="space-y-3.5" noValidate>
        <label className="group relative block">
          <span className="sr-only">Usuário</span>
          <UserRound className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 transition-colors group-focus-within:text-white" strokeWidth={1.5} />
          <input
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Usuário"
            required
            className="h-14 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-12 pr-4 text-white placeholder:text-white/35 transition-all focus:border-white/50 focus:bg-white/[0.07] focus:outline-none"
          />
        </label>

        <label className="group relative block">
          <span className="sr-only">Senha</span>
          <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 transition-colors group-focus-within:text-white" strokeWidth={1.5} />
          <input
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Senha"
            required
            className="h-14 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-12 pr-12 text-white placeholder:text-white/35 transition-all focus:border-white/50 focus:bg-white/[0.07] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-white/45 transition-colors hover:text-white"
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          >
            {show ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.5} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={1.5} />}
          </button>
        </label>

        <div className="min-h-[22px] px-1" aria-live="polite">
          {state?.error && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-[13px] text-red-300/90"
            >
              {state.error}
            </motion.p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-medium tracking-wide text-ink transition-all hover:bg-white/90 active:scale-[0.99] disabled:opacity-70"
        >
          {pending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              Entrar
              <ArrowRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}
