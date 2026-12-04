"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string; email?: string } | undefined;

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const banned = /banned/i.test(error.message);
    return {
      email,
      error: banned ? "This account has been deactivated. Ask an admin to restore access." : "That email and password don't match.",
    };
  }

  const { data: profile } = await supabase.from("profiles").select("active").maybeSingle();
  if (profile && !profile.active) {
    await supabase.auth.signOut();
    return { email, error: "This account has been deactivated. Ask an admin to restore access." };
  }

  await supabase.rpc("log_login");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/inventory");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.rpc("log_account_event", { kind: "logout" });
  await supabase.auth.signOut();
  redirect("/login");
}
