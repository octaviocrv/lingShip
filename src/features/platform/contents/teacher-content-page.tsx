import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { routes } from "@/config/routes";
import { contentTypeLabel, type ContentType } from "@/domain/types";
import { getContent, listAudienceStudents, listDeliveries } from "@/server/repositories/contents";
import { createClient } from '@/server/supabase/server';
import { AudienceCard } from "./audience-card";
import { ContentAttachments, ContentForm } from "./content-editor";
import { DeliveriesCard } from "./deliveries-card";
import { ContentStatusPill } from "./teacher-contents";

/** Edição de um material ou atividade. Nas atividades, lista também as entregas dos alunos. */
export async function TeacherContentPage({ type, contentId, inStudentDialog = false, fromStudentId }: { type: ContentType; contentId: string; inStudentDialog?: boolean; /** aluno da ficha de onde veio (a volta e a etiqueta usam) */ fromStudentId?: string }) {
  const [item, students] = await Promise.all([getContent(type, contentId), listAudienceStudents()]);
  if (!item) notFound();
  const deliveries = type === "activity" ? await listDeliveries(contentId) : [];
  const db = await createClient();
  // o encontro só pode ser ligado quando há um único destinatário (o vínculo é com os encontros dele)
  const {data:sessions} = item.studentId ? await db.from('sessions').select('id,held_on,title').eq('student_id',item.studentId).order('held_on',{ascending:false}) : {data:[]};
  const backStudent = inStudentDialog ? (fromStudentId ?? item.studentId ?? null) : null;
  const audienceLabel = item.audience === "all" ? "para todos os alunos" : item.recipientIds.length === 1 ? "só para 1 aluno" : `só para ${item.recipientIds.length} alunos`;

  return (
    <div>
      <Link replace={inStudentDialog} scroll={!inStudentDialog} href={backStudent ? routes.platform.teacher.studentDetails(backStudent, "materiais") : routes.platform.teacher.contents} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        {backStudent ? 'Voltar à ficha do aluno' : 'Conteúdos'}
      </Link>

      <div className="mb-7 max-w-3xl">
        <div className="mb-2 flex items-center gap-3">
          <p className="text-[0.78rem] font-semibold text-purple">{contentTypeLabel[type]} · {audienceLabel}</p>
          <ContentStatusPill status={item.status} />
        </div>
        <h1 className="font-serif text-[clamp(1.5rem,1.15rem+1vw,2rem)] font-semibold leading-tight text-midnight">{item.title}</h1>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <ContentForm item={item} sessions={(sessions ?? []).map(s=>({id:s.id,label:`${s.held_on} ${s.title ?? ''}`}))} />
        <div className="space-y-6">
          <AudienceCard key={`${item.audience}:${item.recipientIds.join(",")}`} item={item} students={students} />
          <ContentAttachments item={item} />
        </div>
      </div>

      {type === "activity" && <div className="mt-8"><DeliveriesCard deliveries={deliveries} /></div>}
    </div>
  );
}
