import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getShows } from "@/lib/costumes";
import { getLists } from "@/lib/data";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import { CostumeForm } from "../costume-form";

export const metadata: Metadata = { title: "Add costume" };

export default function NewCostumePage() {
  return (
    <PageFrame>
      <>
        <div className="mx-auto max-w-3xl">
          <PageHeader title="Add costume" />
        </div>
        <Suspense fallback={<ListSkeleton rows={5} />}>
          <NewForm />
        </Suspense>
      </>
    </PageFrame>
  );
}

async function NewForm() {
  await requireUser();
  const [lists, shows] = await Promise.all([getLists(), getShows()]);
  return <CostumeForm lists={lists} shows={shows} />;
}
