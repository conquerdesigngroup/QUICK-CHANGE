import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoMark } from "@/components/shell/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-12">
      {/* soft neon glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--primary-soft),transparent)] blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 right-[-10%] h-[420px] w-[520px] rounded-full bg-[radial-gradient(closest-side,var(--accent-soft),transparent)] blur-2xl"
      />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="size-14 rounded-2xl [&_svg]:size-8" />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">Quick Change</h1>
          <p className="mt-1 text-sm text-muted">Sign in to the costume closet</p>
        </div>
        <div className="rounded-3xl border border-border bg-surface/90 p-6 shadow-card backdrop-blur">
          <Suspense fallback={<LoginForm next="" />}>
            <LoginFormWithParams searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-subtle">
          Accounts are created by your studio admin.
        </p>
      </div>
    </main>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "";
  const notice =
    sp.error === "inactive" ? "This account has been deactivated. Ask an admin to restore access." : undefined;
  return <LoginForm next={next} notice={notice} />;
}
