import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingPage } from "@/components/catalog/listing-page";
import { ListingSkeleton } from "@/components/catalog/listing-skeleton";
import { getZoneCuisinePairs } from "@/lib/catalog";
import { loadListing } from "@/lib/listing";

type Props = PageProps<"/[locale]/area/[zone]/[cuisine]">;

export async function generateStaticParams() {
  return getZoneCuisinePairs();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zone, cuisine } = await params;
  return (await loadListing({ zone, cuisine })).metadata;
}

export default function AreaCuisinePage({ params }: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Props["params"] }) {
  const { zone, cuisine } = await params;
  const { props } = await loadListing({ zone, cuisine });
  return <ListingPage {...props} />;
}
