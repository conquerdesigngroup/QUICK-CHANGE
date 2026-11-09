import type { Metadata } from "next";
import { Users } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/page";

export const metadata: Metadata = { title: "Dancers & Classes" };

export default function DancersPage() {
  return (
    <>
      <PageHeader title="Dancers & Classes" description="The people and groups costumes go out to." />
      <EmptyState icon={Users} title="No dancers yet">
        Dancer and class management arrives in build step 8.
      </EmptyState>
    </>
  );
}
