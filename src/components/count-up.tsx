"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";
import { formatBRL } from "@/lib/money";

/** Valor em reais com animação suave quando muda (atualização em tempo real). */
export function CountUp({ cents, className }: { cents: number; className?: string }) {
  const [value, setValue] = useState(cents);
  const from = useRef(cents);
  const first = useRef(true);

  useEffect(() => {
    const start = first.current ? 0 : from.current;
    first.current = false;
    const controls = animate(start, cents, {
      duration: start === cents ? 0 : 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(Math.round(v)),
    });
    from.current = cents;
    return () => controls.stop();
  }, [cents]);

  return (
    <span className={className} aria-label={formatBRL(cents)}>
      {formatBRL(value)}
    </span>
  );
}
