import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, History, ListChecks, LogOut, Settings, UserCog, type LucideIcon } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";
import { PageHeader, Skeleton } from "@/components/ui/page";

export const metadata: Metadata = { title: "More" };

function Row({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 transition-colors hover:bg-surface-2">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-[18px]" />
      </span>
      <span className="flex-1 font-medium">{label}</span>
      <ChevronRight className="size-4 text-subtle" />
    </Link>
  );
}

export default function MorePage() {
  return (
    <PageFrame>
      <div className="mx-auto max-w-xl">
        <PageHeader title="More" />
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          <Row href="/lists" icon={ListChecks} label="Manage Lists" />
          <Suspense fallback={<Skeleton className="m-3 h-10" />}>
            <AdminRows />
          </Suspense>
          <Row href="/settings" icon={Settings} label="Account & Settings" />
        </div>
        <form action={signOut} className="mt-4">
          <button
            type="submit"
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-danger transition-colors hover:bg-danger-soft"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-danger-soft">
              <LogOut className="size-[18px]" />
            </span>
            <span className="font-medium">Sign out</span>
          </button>
        </form>
      </div>
    </PageFrame>
  );
}

async function AdminRows() {
  const profile = await getCurrentProfile();
  if (profile?.role !== "admin") return null;
  return (
    <>
      {profile.is_super_admin ? <Row href="/activity" icon={History} label="Audit Log" /> : null}
      <Row href="/users" icon={UserCog} label="Users" />
    </>
  );
}
