import Link from "next/link";
import { requireHr } from "@/lib/hr-pin";
import HrForm from "@/components/HrForm";

export default async function NewHr({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireHr();
  const { error } = await searchParams;
  return (
    <>
      <p><Link href="/admin/hr">← HR Connect</Link></p>
      <h1>Add HR contact</h1>
      {error && <div className="msg err">{error}</div>}
      <HrForm />
    </>
  );
}
