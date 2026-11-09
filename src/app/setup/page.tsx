import type { Metadata } from "next";
import { LogoMark } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Setup" };

export default function SetupPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-surface p-8 shadow-card">
        <LogoMark />
        <h1 className="mt-5 text-xl font-semibold">Connect Supabase</h1>
        <p className="mt-2 text-sm text-muted">
          Quick Change needs its Supabase settings before anyone can sign in. Copy <code className="font-mono text-text">.env.example</code> to{" "}
          <code className="font-mono text-text">.env.local</code> (or add the same variables in Vercel) and restart.
        </p>
        <ul className="mt-4 space-y-1.5 font-mono text-xs text-muted">
          <li>NEXT_PUBLIC_SUPABASE_URL</li>
          <li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li>
          <li>SUPABASE_SECRET_KEY</li>
        </ul>
      </div>
    </main>
  );
}
