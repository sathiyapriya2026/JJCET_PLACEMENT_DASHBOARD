import { requireProfile } from "@/lib/auth";
import { Nav } from "@/components/Nav";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("admin");
  return (
    <>
      <Nav profile={profile} />
      <main>{children}</main>
    </>
  );
}
