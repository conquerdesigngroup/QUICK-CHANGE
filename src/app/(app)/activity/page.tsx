import type { Metadata } from "next";
import { Suspense } from "react";
import { History } from "lucide-react";
import { AdminGate } from "@/components/admin-gate";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/ui/page";

export const metadata: Metadata = { title: "Activity Log" };

export default function ActivityPage() {
  return (
    <>
      <PageHeader title="Activity Log" description="Every change, check-out, and sign-in." />
      <Suspense fallback={<ListSkeleton />}>
        <AdminGate>
          <EmptyState icon={History} title="Recording already">
            Database triggers log every change from day one. The filterable feed with field-level diffs is build step 10.
          </EmptyState>
        </AdminGate>
      </Suspense>
    </>
  );
}
