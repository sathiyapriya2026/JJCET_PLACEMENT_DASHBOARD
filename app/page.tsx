import Image from "next/image";
import Link from "next/link";

// Logged-in users are sent to their portal by the proxy; everyone else lands here.
export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-brand-800 to-brand-950 p-6">
      <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white text-center shadow-xl">
        <div className="h-1.5 bg-jjred-600" />
        <div className="flex flex-col items-center gap-4 p-8">
          <Image src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={410} height={103} priority className="h-auto w-full max-w-sm" />
          <h1 className="text-2xl font-semibold tracking-tight text-brand-900">Placement Dashboard</h1>
          <p className="max-w-md text-slate-600">Admin, department staff and student portal for placements.</p>
          <Link href="/login" className="rounded-md bg-brand-700 px-6 py-2 font-medium text-white hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700">
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
}
