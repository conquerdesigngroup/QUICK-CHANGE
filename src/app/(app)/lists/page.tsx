import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getLists } from "@/lib/data";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import { ListsManager } from "./lists-manager";

export const metadata: Metadata = { title: "Manage Lists" };

export default function ListsPage() {
  return (
    <PageFrame>
      <>
        <PageHeader title="Manage Lists" description="The options behind every picker. Renaming updates it everywhere." />
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Lists />
        </Suspense>
      </>
    </PageFrame>
  );
}

async function Lists() {
  const me = await requireUser();
  const entries = await getLists();
  return <ListsManager entries={entries} isAdmin={me.role === "admin"} />;
}
