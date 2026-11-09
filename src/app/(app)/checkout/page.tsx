import type { Metadata } from "next";
import { ArrowLeftRight } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/page";

export const metadata: Metadata = { title: "Check-Out" };

export default function CheckoutPage() {
  return (
    <>
      <PageHeader title="Check-Out" description="Costumes out with dancers and classes." />
      <EmptyState icon={ArrowLeftRight} title="Nothing checked out">
        Check-out and check-in arrive in build step 9. The database already tracks partial returns.
      </EmptyState>
    </>
  );
}
