"use client";

import { useActionState, useEffect, useState } from "react";
import { KeyRound, Loader2, Pencil, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createUser, resetUserPassword, updateUser, type UserFormState } from "./actions";

type Mode = { kind: "create" } | { kind: "edit"; user: Profile } | { kind: "password"; user: Profile } | null;

export function UsersManager({ users, currentUserId }: { users: Profile[]; currentUserId: string }) {
  const [mode, setMode] = useState<Mode>(null);
  const close = () => setMode(null);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {users.filter((u) => u.active).length} active · {users.filter((u) => !u.active).length} deactivated
        </p>
        <Button onClick={() => setMode({ kind: "create" })}>
          <UserPlus className="size-4" /> Add team member
        </Button>
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
        {users.map((u) => (
          <li key={u.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap", !u.active && "opacity-60")}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-3 text-sm font-semibold">
              {(u.full_name || u.email).slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {u.full_name || "Unnamed"}
                {u.id === currentUserId && <span className="ml-2 text-xs text-subtle">(you)</span>}
              </p>
              <p className="truncate text-sm text-muted">{u.email}</p>
            </div>
            <div className="flex items-center gap-2">
              {u.is_super_admin ? <Badge tone="primary">Super admin</Badge> : u.role === "admin" ? <Badge tone="primary">Admin</Badge> : <Badge>Team member</Badge>}
              {!u.active && <Badge tone="danger">Deactivated</Badge>}
            </div>
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon" aria-label={`Reset password for ${u.full_name || u.email}`} onClick={() => setMode({ kind: "password", user: u })}>
                <KeyRound className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Edit ${u.full_name || u.email}`} onClick={() => setMode({ kind: "edit", user: u })}>
                <Pencil className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={mode?.kind === "create"} onClose={close} title="Add team member">
        <CreateUserForm onDone={close} />
      </Dialog>
      <Dialog open={mode?.kind === "edit"} onClose={close} title="Edit user">
        {mode?.kind === "edit" && <EditUserForm key={mode.user.id} user={mode.user} isSelf={mode.user.id === currentUserId} onDone={close} />}
      </Dialog>
      <Dialog open={mode?.kind === "password"} onClose={close} title="Reset password">
        {mode?.kind === "password" && <ResetPasswordForm key={mode.user.id} user={mode.user} />}
      </Dialog>
    </>
  );
}

function useCloseOnOk(state: UserFormState, onDone: () => void) {
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
}

function CreateUserForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(createUser, undefined);
  useCloseOnOk(state, onDone);
  return (
    <form action={action} className="space-y-4">
      <Field label="Name" htmlFor="new-name">
        <Input id="new-name" name="full_name" autoComplete="off" required />
      </Field>
      <Field label="Email" htmlFor="new-email">
        <Input id="new-email" name="email" type="email" autoComplete="off" required />
      </Field>
      <Field label="Password" htmlFor="new-password" hint="At least 8 characters. They can change it in Settings.">
        <Input id="new-password" name="password" type="text" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Role" htmlFor="new-role">
        <Select id="new-role" name="role" defaultValue="team_member">
          <option value="team_member">Team member</option>
          <option value="admin">Admin</option>
        </Select>
      </Field>
      <FormMessage error={state?.error} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Create account
      </Button>
    </form>
  );
}

function EditUserForm({ user, isSelf, onDone }: { user: Profile; isSelf: boolean; onDone: () => void }) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(updateUser, undefined);
  useCloseOnOk(state, onDone);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={user.id} />
      <Field label="Name" htmlFor="edit-name">
        <Input id="edit-name" name="full_name" defaultValue={user.full_name} required />
      </Field>
      <Field label="Email" htmlFor="edit-email">
        <Input id="edit-email" name="email" type="email" defaultValue={user.email} required />
      </Field>
      <Field label="Role" htmlFor="edit-role" hint={isSelf ? "You can't change your own role." : undefined}>
        <Select id="edit-role" name="role" defaultValue={user.role} disabled={isSelf}>
          <option value="team_member">Team member</option>
          <option value="admin">Admin</option>
        </Select>
      </Field>
      {isSelf && <input type="hidden" name="role" value={user.role} />}
      <label className={cn("flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface-2 px-4", isSelf && "opacity-60")}>
        <span>
          <span className="block text-sm font-medium">Active</span>
          <span className="block text-xs text-muted">Deactivated users can&apos;t sign in. Their history is kept.</span>
        </span>
        <input
          type="checkbox"
          name="active"
          defaultChecked={user.active}
          disabled={isSelf}
          className="size-5 accent-[var(--primary)]"
        />
      </label>
      {isSelf && <input type="hidden" name="active" value="on" />}
      <FormMessage error={state?.error} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Save changes
      </Button>
    </form>
  );
}

function ResetPasswordForm({ user }: { user: Profile }) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(resetUserPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={user.id} />
      <p className="text-sm text-muted">
        Set a new password for <span className="font-medium text-text">{user.full_name || user.email}</span>.
      </p>
      <Field label="New password" htmlFor="reset-password">
        <Input id="reset-password" name="password" type="text" autoComplete="new-password" minLength={8} required />
      </Field>
      <FormMessage error={state?.error} success={state?.success} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Reset password
      </Button>
    </form>
  );
}
