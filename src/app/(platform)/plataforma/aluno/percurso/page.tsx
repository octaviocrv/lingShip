import type { Metadata } from "next";
import { isDemo } from "@/config/env";
import { Journey } from "@/features/platform/student/journey";
import { isJourneyView, JourneyLive } from "@/features/platform/student/journey-live";
import { requireRole } from "@/server/auth/session";
import { getMyJourney } from "@/server/repositories/journey";

export const metadata: Metadata = { title: "Meu percurso" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("student");
  if (isDemo) return <Journey />;
  const params = await searchParams;
  const ver = one(params.ver);
  return (
    <JourneyLive
      journey={await getMyJourney(session.studentId)}
      view={isJourneyView(ver) ? ver : "visao"}
      filters={{ tipo: one(params.tipo), tema: one(params.tema), a: one(params.a), b: one(params.b) }}
    />
  );
}
