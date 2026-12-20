import Link from "next/link";

// Logged-in users are sent to their portal by the proxy; everyone else lands here.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-gradient-to-b from-blue-800 to-blue-950 p-8 text-center text-white">
      <h1 className="text-3xl font-semibold tracking-tight">JJCET Placement Dashboard</h1>
      <p className="max-w-md text-blue-100">Admin, department staff and student portal for placements.</p>
      <Link href="/login" className="rounded-md bg-white px-5 py-2 font-medium text-blue-800 hover:bg-blue-50">
        Log in
      </Link>
    </main>
  );
}
