import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingPage } from "@/components/catalog/listing-page";
import { ListingSkeleton } from "@/components/catalog/listing-skeleton";
import { getZones } from "@/lib/catalog";
import { loadListing } from "@/lib/listing";

type Props = PageProps<"/[locale]/area/[zone]">;

export async function generateStaticParams() {
  return (await getZones()).map((z) => ({ zone: z.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zone } = await params;
  return (await loadListing({ zone })).metadata;
}

export default function AreaPage({ params }: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Props["params"] }) {
  const { zone } = await params;
  const { props } = await loadListing({ zone });
  return <ListingPage {...props} />;
}
