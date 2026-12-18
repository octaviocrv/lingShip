import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: {
    template: `%s · ${siteConfig.name}`,
    default: `Plataforma · ${siteConfig.name}`,
  },
  description: `Plataforma de ensino ${siteConfig.name}.`,
};

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return children;
}
