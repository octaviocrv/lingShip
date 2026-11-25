import type { Metadata } from "next";
import { StudentMaterials } from "@/features/platform/contents/student-contents";

export const metadata: Metadata = { title: "Materiais" };

export default function Page() {
  return <StudentMaterials />;
}
