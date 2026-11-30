/* eslint-disable @next/next/no-img-element */
type Props = {
  variant?: "black" | "white";
  kind?: "full" | "mark";
  className?: string;
};

/** Logo Abatti vetorizada (SVG estático em /public, carregada uma vez e cacheada). */
export function Logo({ variant = "black", kind = "full", className }: Props) {
  return (
    <img
      src={`/${kind === "full" ? "logo" : "mark"}-${variant}.svg`}
      alt="Abatti"
      className={className}
      draggable={false}
    />
  );
}
