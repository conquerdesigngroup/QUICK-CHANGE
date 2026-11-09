import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/page";

export const metadata: Metadata = { title: "Add costume" };

export default function NewCostumePage() {
  return (
    <>
      <PageHeader title="Add costume" />
      <EmptyState icon={Plus} title="Costume form coming soon">
        The mobile-first add form with fast list pickers is part of build step 5.
      </EmptyState>
    </>
  );
}
