"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Check, Copy, KeyRound, Pencil, UserPlus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/shared/panel";
import { roleLabels, roles, type Role } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import type { UserRow } from "@/server/repo";
import { createUser, resetUserPassword, setUserActive, updateUser } from "@/server/user-actions";

const inputClass =
  "border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-9.5 w-full rounded-lg border bg-white px-3 text-[13.5px] outline-none focus-visible:ring-[3px]";
const th = "text-ink-soft bg-surface-muted h-12 px-3 text-[12.5px] font-semibold";

type Draft = { name: string; email: string; role: Role };
type Secret = { name: string; email: string; password: string };

export function UsersView({ initialUsers, meId }: { initialUsers: UserRow[]; meId: string }) {
  const [users, setUsers] = useState(initialUsers);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function run<T>(action: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, done: (data: T) => void) {
    setError(null);
    start(async () => {
      const res = await action();
      if (res.ok) done(res.data);
      else setError(res.error);
    });
  }

  function add(d: Draft) {
    run(
      () => createUser(d),
      ({ id, tempPassword }) => {
        setUsers((u) => [
          ...u,
          { id, ...d, active: true, locked: false, mustChangePassword: true, lastLogin: null },
        ]);
        setSecret({ name: d.name, email: d.email, password: tempPassword });
        setAdding(false);
      }
    );
  }

  function save(id: string, d: Draft) {
    run(
      () => updateUser(id, d),
      () => {
        setUsers((u) => u.map((x) => (x.id === id ? { ...x, ...d } : x)));
        setEditing(null);
      }
    );
  }

  function reset(u: UserRow) {
    if (!window.confirm(`Reset the password for ${u.name}? They will be signed out and must use the new temporary password.`)) return;
    run(
      () => resetUserPassword(u.id),
      ({ tempPassword }) => {
        setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, mustChangePassword: true, locked: false } : x)));
        setSecret({ name: u.name, email: u.email, password: tempPassword });
      }
    );
  }

  function toggleActive(u: UserRow) {
    if (u.active && !window.confirm(`Disable ${u.name}? They will be signed out and can’t sign in until enabled again.`)) return;
    run(
      () => setUserActive(u.id, !u.active),
      () => setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, active: !u.active, locked: false } : x)))
    );
  }

  return (
    <div className="space-y-4.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-soft max-w-170 text-[14px] leading-normal">
          People who can sign in. Administrators manage settings and users; investigators upload
          reports and review findings; viewers can only look.
        </p>
        <Button
          onClick={() => {
            setAdding(true);
            setEditing(null);
          }}
          disabled={adding}
          className="bg-teal hover:bg-teal-hover h-10 gap-2 rounded-lg px-4 text-[14px] font-semibold"
        >
          <UserPlus className="size-4" />
          Add user
        </Button>
      </div>

      {error && (
        <p role="alert" className="bg-risk-high-soft text-risk-high rounded-lg px-4 py-3 text-[13.5px] font-medium">
          {error}
        </p>
      )}

      {secret && <TempPasswordNotice secret={secret} onClose={() => setSecret(null)} />}

      {adding && (
        <Panel className="p-5">
          <h2 className="text-ink text-[16px] font-bold">New user</h2>
          <UserForm
            initial={{ name: "", email: "", role: "investigator" }}
            submitLabel="Create user"
            busy={pending}
            onSubmit={add}
            onCancel={() => setAdding(false)}
          />
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-215 text-[13.5px]">
            <TableHeader className="[&_tr]:border-hairline">
              <TableRow className="hover:bg-transparent">
                <TableHead className={th}>Name</TableHead>
                <TableHead className={th}>Email</TableHead>
                <TableHead className={th}>Role</TableHead>
                <TableHead className={th}>Status</TableHead>
                <TableHead className={th}>Last sign-in</TableHead>
                <TableHead className={cn(th, "pr-4 text-right")}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) =>
                editing === u.id ? (
                  <TableRow key={u.id} className="border-hairline bg-surface-muted hover:bg-surface-muted">
                    <TableCell colSpan={6} className="px-4 py-4 whitespace-normal">
                      <UserForm
                        initial={{ name: u.name, email: u.email, role: u.role }}
                        submitLabel="Save changes"
                        busy={pending}
                        lockRole={u.id === meId}
                        onSubmit={(d) => save(u.id, d)}
                        onCancel={() => setEditing(null)}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  <TableRow key={u.id} className={cn("border-hairline", !u.active && "opacity-60")}>
                    <TableCell className="text-ink px-3 py-3 font-semibold">
                      {u.name}
                      {u.id === meId && <span className="text-subtle ml-1.5 text-[12px] font-normal">(you)</span>}
                    </TableCell>
                    <TableCell className="text-ink-soft px-3">{u.email}</TableCell>
                    <TableCell className="text-ink px-3">{roleLabels[u.role]}</TableCell>
                    <TableCell className="px-3">
                      <StatusBadge user={u} />
                    </TableCell>
                    <TableCell className="text-ink-soft px-3">{u.lastLogin ?? "Never"}</TableCell>
                    <TableCell className="px-3 pr-4">
                      <div className="flex justify-end gap-1.5">
                        <IconButton
                          label={`Edit ${u.name}`}
                          onClick={() => {
                            setEditing(u.id);
                            setAdding(false);
                          }}
                          disabled={pending}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </IconButton>
                        {u.id !== meId && (
                          <>
                            <IconButton label={`Reset password for ${u.name}`} onClick={() => reset(u)} disabled={pending || !u.active}>
                              <KeyRound className="size-3.5" />
                              Reset password
                            </IconButton>
                            <IconButton label={`${u.active ? "Disable" : "Enable"} ${u.name}`} onClick={() => toggleActive(u)} disabled={pending}>
                              {u.active ? "Disable" : "Enable"}
                            </IconButton>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              )}
            </TableBody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function StatusBadge({ user }: { user: UserRow }) {
  const [label, tone] = !user.active
    ? ["Disabled", "bg-secondary text-subtle"]
    : user.locked
      ? ["Locked (too many tries)", "bg-risk-high-soft text-risk-high"]
      : user.mustChangePassword
        ? ["Temporary password", "bg-info-soft text-info"]
        : ["Active", "bg-ok-soft text-ok"];
  return <Badge className={cn("h-6 px-2.5 text-[12px] font-semibold", tone)}>{label}</Badge>;
}

function IconButton({
  label,
  children,
  ...props
}: { label: string; children: React.ReactNode } & React.ComponentProps<"button">) {
  return (
    <Button
      variant="outline"
      aria-label={label}
      className="border-input text-ink h-8 gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold shadow-none"
      {...props}
    >
      {children}
    </Button>
  );
}

function UserForm({
  initial,
  submitLabel,
  busy,
  lockRole = false,
  onSubmit,
  onCancel,
}: {
  initial: Draft;
  submitLabel: string;
  busy: boolean;
  lockRole?: boolean;
  onSubmit: (d: Draft) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState(initial);
  const id = initial.email || "new";

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({ ...d, name: d.name.trim(), email: d.email.trim() });
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3">
      <label className="flex w-full flex-col gap-1.5 sm:w-55">
        <span className="text-ink-soft text-[12.5px] font-semibold">Full name</span>
        <input
          required
          maxLength={80}
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
          className={inputClass}
          autoComplete="off"
          name={`name-${id}`}
        />
      </label>
      <label className="flex w-full flex-col gap-1.5 sm:w-65">
        <span className="text-ink-soft text-[12.5px] font-semibold">Email (used to sign in)</span>
        <input
          required
          type="email"
          value={d.email}
          onChange={(e) => setD({ ...d, email: e.target.value })}
          className={inputClass}
          autoComplete="off"
          name={`email-${id}`}
        />
      </label>
      <label className="flex w-full flex-col gap-1.5 sm:w-42.5">
        <span className="text-ink-soft text-[12.5px] font-semibold">Role</span>
        <NativeSelect
          value={d.role}
          disabled={lockRole}
          title={lockRole ? "You can’t change your own role" : undefined}
          onChange={(e) => setD({ ...d, role: e.target.value as Role })}
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {roleLabels[r]}
            </option>
          ))}
        </NativeSelect>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy} className="bg-teal hover:bg-teal-hover h-9.5 rounded-lg px-4 text-[13.5px] font-semibold">
          {submitLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} className="border-input h-9.5 rounded-lg px-4 text-[13.5px] shadow-none">
          Cancel
        </Button>
      </div>
    </form>
  );
}

function TempPasswordNotice({ secret, onClose }: { secret: Secret; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Panel className="border-teal/40 bg-[#eef7f4] p-5">
      <div role="status" className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-ink text-[15px] font-bold">Temporary password for {secret.name}</h2>
          <p className="text-ink-soft mt-1 text-[13px]">
            Give this to {secret.email} privately. It is shown only once; they’ll be asked to change it
            after signing in.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="text-subtle hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="text-ink rounded-lg border bg-white px-3 py-2 font-mono text-[15px] tracking-wide select-all">
          {secret.password}
        </code>
        <Button
          variant="outline"
          className="border-input h-9 gap-1.5 rounded-lg px-3 text-[13px] shadow-none"
          onClick={async () => {
            await navigator.clipboard.writeText(secret.password);
            setCopied(true);
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </Panel>
  );
}
