"use client";
import { usePathname } from "next/navigation";
import { PageSkeleton, skeletonKindFor } from "./PageSkeleton";
import { usePendingPath } from "@/lib/navPending";

/** هيكل التحميل اللي بيظهر من السيرفر أو أثناء التنقل، بشكل الصفحة اللي رايحين لها. */
export function RouteSkeleton() {
  const committed = usePathname();
  const path = usePendingPath() ?? committed;
  return <PageSkeleton kind={skeletonKindFor(path)} />;
}
