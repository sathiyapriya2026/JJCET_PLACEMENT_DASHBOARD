"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/Components/api/apiFetch";
import type { ApiData, User } from "@/lib/types";

const ROLE_LABEL: Record<User["role"], string> = { admin: "Admin", staff: "Staff", student: "Student" };

export function UserMenu() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    apiFetch<ApiData<User>>("/api/me")
      .then((res) => setUser(res.data))
      .catch(() => setUser(null));
  }, []);

  async function logout() {
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      {user && (
        <span className="hidden text-right leading-tight text-blue-50 sm:block">
          <span className="block font-medium text-white">{user.name}</span>
          <span className="block text-xs">
            {ROLE_LABEL[user.role]}
            {user.department ? ` · ${user.department.code}` : ""}
          </span>
        </span>
      )}
      <button
        type="button"
        onClick={logout}
        disabled={signingOut}
        className="rounded-md border border-white/40 px-3 py-1.5 font-medium text-white hover:bg-white/10 disabled:opacity-60"
      >
        {signingOut ? "Logging out…" : "Log out"}
      </button>
    </div>
  );
}
