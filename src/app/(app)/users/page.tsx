import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import type { Profile } from "@/lib/types";
import { UsersManager } from "./users-manager";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage() {
  return (
    <PageFrame>
      <>
        <PageHeader title="Users" description="Create accounts for your team. There is no public sign-up." />
        <Suspense fallback={<ListSkeleton />}>
          <UsersList />
        </Suspense>
      </>
    </PageFrame>
  );
}

async function UsersList() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, theme, active, is_super_admin, created_at, updated_at")
    .order("active", { ascending: false })
    .order("full_name");
  if (error) {
    return <p className="rounded-xl bg-danger-soft p-4 text-sm text-danger">Couldn&apos;t load users: {error.message}</p>;
  }
  return <UsersManager users={(data ?? []) as Profile[]} currentUserId={me.id} />;
}
