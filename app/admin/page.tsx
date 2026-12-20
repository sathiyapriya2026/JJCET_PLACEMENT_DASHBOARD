import Link from "next/link";
import { ComingSoon } from "@/Components/layout/ComingSoon";
import { PageHeader } from "@/Components/layout/PageHeader";

const TILES = [
  { href: "/admin/departments", title: "Departments", text: "Add departments and set each HOD's name and email." },
  { href: "/admin/staff", title: "Staff accounts", text: "Create department staff logins and reset passwords." },
];

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Admin overview" description="Set up departments and staff first. Staff then upload their students." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        {TILES.map((t) => (
          <Link key={t.href} href={t.href} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-400 hover:shadow">
            <h2 className="font-semibold text-brand-800">{t.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{t.text}</p>
          </Link>
        ))}
      </div>
      <ComingSoon items={["Post job descriptions with eligibility rules", "Email HODs, staff and eligible students", "Applicant lists with Excel download", "Audit log and placement statistics"]} />
    </>
  );
}
