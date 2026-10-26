import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingPage } from "@/components/catalog/listing-page";
import { ListingSkeleton } from "@/components/catalog/listing-skeleton";
import { getCuisines } from "@/lib/catalog";
import { loadListing } from "@/lib/listing";

type Props = PageProps<"/[locale]/cuisine/[cuisine]">;

export async function generateStaticParams() {
  return (await getCuisines()).map((c) => ({ cuisine: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cuisine } = await params;
  return (await loadListing({ cuisine })).metadata;
}

export default function CuisinePage({ params }: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Props["params"] }) {
  const { cuisine } = await params;
  const { props } = await loadListing({ cuisine });
  return <ListingPage {...props} />;
}
