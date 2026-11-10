import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getCostume, getShows } from "@/lib/costumes";
import { getLists } from "@/lib/data";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import { CostumeForm } from "../../costume-form";

export const metadata: Metadata = { title: "Edit costume" };

export default function EditCostumePage({ params }: PageProps<"/inventory/[id]/edit">) {
  return (
    <PageFrame>
      <>
        <div className="mx-auto max-w-3xl">
          <PageHeader title="Edit costume" />
        </div>
        <Suspense fallback={<ListSkeleton rows={5} />}>
          <EditForm params={params} />
        </Suspense>
      </>
    </PageFrame>
  );
}

async function EditForm({ params }: { params: PageProps<"/inventory/[id]/edit">["params"] }) {
  await requireUser();
  const { id } = await params;
  const [costume, lists, shows] = await Promise.all([getCostume(id), getLists(), getShows()]);
  if (!costume) notFound();
  return <CostumeForm key={costume.updated_at} costume={costume} lists={lists} shows={shows} />;
}
