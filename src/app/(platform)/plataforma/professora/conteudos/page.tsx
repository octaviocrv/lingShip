import type { Metadata } from "next";
import { routes } from "@/config/routes";
import { AudienceCard } from "@/features/platform/contents/audience-card";
import { ContentEditDialog } from "@/features/platform/contents/content-edit-dialog";
import { ContentAttachments, ContentForm } from "@/features/platform/contents/content-editor";
import { DeliveriesCard } from "@/features/platform/contents/deliveries-card";
import { TeacherContents } from "@/features/platform/contents/teacher-contents";
import { getContent, listAudienceStudents, listDeliveries } from "@/server/repositories/contents";

export const metadata: Metadata = { title: "Conteúdos" };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Page({ searchParams }: { searchParams: Promise<{ tipo?: string; q?: string; editar?: string }> }) {
  const { tipo, q, editar } = await searchParams;
  const filter = tipo === "material" || tipo === "atividade" ? tipo : "todos";

  // ?editar=material:<id> ou ?editar=atividade:<id>: edição em modal sobre a lista
  const [kind, id] = (editar ?? "").split(":");
  const type = kind === "material" ? "material" : kind === "atividade" ? "activity" : null;
  const item = type && uuid.test(id ?? "") ? await getContent(type, id) : null;
  const [students, deliveries] = await Promise.all([
    item ? listAudienceStudents() : Promise.resolve([]),
    item && type === "activity" ? listDeliveries(item.id) : Promise.resolve([]),
  ]);

  const params = new URLSearchParams();
  if (filter !== "todos") params.set("tipo", filter);
  if (q) params.set("q", q);
  const closeHref = `${routes.platform.teacher.contents}${params.size ? `?${params}` : ""}`;

  return (
    <>
      <TeacherContents filter={filter} query={q ?? ""} />
      {item && (
        <ContentEditDialog key={item.id} type={item.type} title={item.title} published={item.status === "published"} closeHref={closeHref}>
          <AudienceCard key={`${item.audience}:${item.recipientIds.join(",")}`} item={item} students={students} />
          <ContentForm item={item} />
          <ContentAttachments item={item} />
          {item.type === "activity" && <DeliveriesCard deliveries={deliveries} />}
        </ContentEditDialog>
      )}
    </>
  );
}
