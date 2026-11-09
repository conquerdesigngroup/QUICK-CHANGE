import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/page";

export const metadata: Metadata = { title: "Manage Lists" };

export default function ListsPage() {
  return (
    <>
      <PageHeader title="Manage Lists" description="Categories, styles, sizes, colors, and every other picker." />
      <EmptyState icon={ListChecks} title="Lists editor coming next">
        Sizes, size fields, and conditions are already seeded. The tabbed editor is build step 4.
      </EmptyState>
    </>
  );
}
