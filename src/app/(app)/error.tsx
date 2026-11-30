"use client";

import { RotateCcw } from "lucide-react";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <p className="eyebrow mb-3">Algo saiu do lugar</p>
      <h1 className="font-serif text-[32px] font-medium">Não foi possível carregar</h1>
      <p className="mt-2 max-w-sm text-[14px] text-muted">
        Verifique a conexão e tente novamente. Seus dados continuam salvos com segurança.
      </p>
      <button onClick={reset} className="btn-primary mt-6">
        <RotateCcw className="h-4 w-4" strokeWidth={1.75} /> Tentar novamente
      </button>
    </div>
  );
}
