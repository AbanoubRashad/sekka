import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionaries";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

// Rendered behind a role guard, so it cannot be prerendered for instant navigation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.sections.courier, robots: { index: false } };
}

export default async function CourierPage() {
  const dict = await getDictionary();
  return <SectionPlaceholder title={dict.sections.courier} dark />;
}
