"use client";

import { useState } from "react";
import { Alert } from "@/Components/ui/Alert";
import { Button } from "@/Components/ui/Button";

/** Shows a temporary password once, with a copy button. It cannot be shown again after closing. */
export function TempPasswordNotice({ who, login, password, onDone }: { who: string; login: string; password: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(`Login: ${login}\nTemporary password: ${password}`);
    setCopied(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <Alert tone="warning">This password is shown only once. Share it with {who} now. They must change it at first login.</Alert>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md bg-slate-50 p-4 text-sm">
        <dt className="text-slate-500">Login</dt>
        <dd className="font-medium break-all">{login}</dd>
        <dt className="text-slate-500">Temporary password</dt>
        <dd className="font-mono text-base font-semibold tracking-wider">{password}</dd>
      </dl>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
        <Button onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}
