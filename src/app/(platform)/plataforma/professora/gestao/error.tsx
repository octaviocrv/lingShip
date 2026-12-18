"use client";

import { routes } from "@/config/routes";
import { PlatformError } from "@/features/platform/components/boundaries";

export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <PlatformError {...props} homeHref={routes.platform.management.home} />;
}
