import { routes } from "@/config/routes";
import { PlatformNotFound } from "@/features/platform/components/boundaries";

export default function NotFound() {
  return <PlatformNotFound homeHref={routes.platform.management.home} />;
}
