export default function Loading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Carregando">
      <div className="h-3 w-32 rounded-full bg-line" />
      <div className="h-10 w-64 rounded-xl bg-line" />
      <div className="h-44 rounded-[22px] bg-line/80" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-24 rounded-2xl bg-line/70" />
        <div className="h-24 rounded-2xl bg-line/70" />
        <div className="h-24 rounded-2xl bg-line/70" />
      </div>
    </div>
  );
}
