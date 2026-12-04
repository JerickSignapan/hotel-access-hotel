"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/panel";
import { changeOwnPassword } from "@/server/user-actions";

const inputClass =
  "border-input text-ink focus-visible:border-ring focus-visible:ring-ring/40 h-10.5 w-full rounded-lg border bg-white px-3 text-[14px] outline-none focus-visible:ring-[3px]";

export function ChangePasswordForm({ minLength, mustChange }: { minLength: number; mustChange: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (next !== confirm) {
      setMessage({ tone: "error", text: "The new passwords don’t match." });
      return;
    }
    start(async () => {
      const res = await changeOwnPassword({ current, next });
      if (res.ok) {
        setCurrent("");
        setNext("");
        setConfirm("");
        setMessage({ tone: "ok", text: "Password changed. Other browsers signed in as you were signed out." });
        router.refresh();
      } else {
        setMessage({ tone: "error", text: res.error });
      }
    });
  }

  return (
    <Panel className="max-w-130 p-5">
      <h2 className="text-ink text-[17px] font-bold">Change password</h2>
      {mustChange && (
        <p className="bg-info-soft text-info mt-3 rounded-lg px-3 py-2 text-[13px] font-medium">
          You’re using a temporary password. Choose your own to continue.
        </p>
      )}
      <form onSubmit={submit} className="mt-4 space-y-4">
        <Field id="pw-current" label="Current password">
          <input id="pw-current" type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
        </Field>
        <Field id="pw-new" label={`New password (at least ${minLength} characters)`}>
          <input id="pw-new" type="password" required minLength={minLength} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
        </Field>
        <Field id="pw-confirm" label="Confirm new password">
          <input id="pw-confirm" type="password" required minLength={minLength} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        </Field>
        {message && (
          <p
            role={message.tone === "error" ? "alert" : "status"}
            className={message.tone === "error" ? "text-risk-high text-[13px] font-medium" : "text-ok text-[13px] font-medium"}
          >
            {message.text}
          </p>
        )}
        <Button type="submit" disabled={pending} className="bg-teal hover:bg-teal-hover h-10 rounded-lg px-4 text-[14px] font-semibold">
          {pending ? "Saving…" : "Change password"}
        </Button>
      </form>
    </Panel>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ink-soft text-[12.5px] font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}
