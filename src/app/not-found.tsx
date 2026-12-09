import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="font-display text-4xl font-bold uppercase">Not found</h1>
      <Link href="/" className="btn">
        RƎALIZE.
      </Link>
    </main>
  );
}
