"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Renderiza fora da árvore animada (barras fixas não "pulam" durante transições). */
export function Portal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? createPortal(children, document.body) : null;
}
