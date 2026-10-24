import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-6xl font-extrabold text-violet">٤٠٤</p>
      <p className="text-lg text-muted">الصفحة دي مش موجودة · Page not found</p>
      <Link href="/" className="font-bold underline underline-offset-4">
        سكة · Sekka
      </Link>
    </main>
  );
}
