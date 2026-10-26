"use client";

import { useFormStatus } from "react-dom";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StartDemoButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="h-16 px-8 text-xl">
      <Play aria-hidden="true" className="size-6" />
      {pending ? pendingLabel : label}
    </Button>
  );
}
