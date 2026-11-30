import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-mist px-6 text-center">
      <img src="/mark-black.svg" alt="Abatti" className="mb-8 h-20 w-auto opacity-90" />
      <p className="eyebrow mb-3">Página não encontrada</p>
      <h1 className="font-serif text-[32px] font-medium">Esse endereço não existe</h1>
      <Link href="/" className="btn-primary mt-8">Voltar ao início</Link>
    </main>
  );
}
