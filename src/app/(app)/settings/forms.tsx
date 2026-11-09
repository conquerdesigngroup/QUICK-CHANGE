"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { changeMyPassword, updateMyName, type FormState } from "./actions";

export function NameForm({ fullName, email }: { fullName: string; email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateMyName, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Name" htmlFor="full_name">
        <Input id="full_name" name="full_name" defaultValue={fullName} autoComplete="name" required />
      </Field>
      <Field label="Email" htmlFor="email" hint="Ask an admin to change your email.">
        <Input id="email" value={email} disabled readOnly />
      </Field>
      <FormMessage {...state} />
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Save
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changeMyPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <FormMessage {...state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Update password
      </Button>
    </form>
  );
}
