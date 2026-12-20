import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Signed links (1 hour) for private files. Callers must already have checked the viewer may see the student. */
export async function signedUrl(bucket: "photos" | "resumes", path: string | null | undefined) {
  if (!path) return null;
  const { data } = await createAdminClient().storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function signedUrls(bucket: "photos" | "resumes", paths: (string | null)[]) {
  const real = paths.filter((p): p is string => !!p);
  const map = new Map<string, string>();
  if (!real.length) return map;
  const { data } = await createAdminClient().storage.from(bucket).createSignedUrls(real, 3600);
  data?.forEach((d) => { if (d.path && d.signedUrl) map.set(d.path, d.signedUrl); });
  return map;
}
