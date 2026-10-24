import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionaries";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.sections.demo };
}

export default async function DemoPage() {
  const dict = await getDictionary();
  return <SectionPlaceholder title={dict.sections.demo} />;
}
