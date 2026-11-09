import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Shirt } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/page";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <>
      <PageHeader
        title="Inventory"
        description="Every costume, piece, and size in the closet."
        actions={
          <Link href="/inventory/new" className={buttonClasses("primary", "md", "hidden lg:inline-flex")}>
            <Plus className="size-4" /> Add costume
          </Link>
        }
      />
      <EmptyState icon={Shirt} title="No costumes yet">
        The photo-first costume grid, search, and filters land here in the next build steps.
      </EmptyState>
    </>
  );
}
