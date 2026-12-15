import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { routes } from "@/config/routes";
import { contentTypeLabel, type ContentType } from "@/domain/types";
import { getContent, listDeliveries } from "@/server/repositories/contents";
import { createClient } from '@/server/supabase/server';
import { ContentAttachments, ContentForm } from "./content-editor";
import { DeliveriesCard } from "./deliveries-card";
import { ContentStatusPill } from "./teacher-contents";

/** Edição de um material ou atividade. Nas atividades, lista também as entregas dos alunos. */
export async function TeacherContentPage({ type, contentId, inStudentDialog = false }: { type: ContentType; contentId: string; inStudentDialog?: boolean }) {
  const item = await getContent(type, contentId);
  if (!item) notFound();
  const deliveries = type === "activity" ? await listDeliveries(contentId) : [];
  const db = await createClient();
  const {data:sessions} = item.studentId ? await db.from('sessions').select('id,held_on,title').eq('student_id',item.studentId).order('held_on',{ascending:false}) : {data:[]};

  return (
    <div>
      <Link replace={inStudentDialog} scroll={!inStudentDialog} href={item.studentId ? routes.platform.teacher.studentDetails(item.studentId, "materiais") : routes.platform.teacher.contents} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        {item.studentId ? 'Voltar à ficha do aluno' : 'Conteúdos'}
      </Link>

      <div className="mb-7 max-w-3xl">
        <div className="mb-2 flex items-center gap-3">
          <p className="text-[0.78rem] font-semibold text-purple">{contentTypeLabel[type]} · {item.studentId ? 'exclusivo deste aluno' : 'para todos os alunos'}</p>
          <ContentStatusPill status={item.status} />
        </div>
        <h1 className="font-serif text-[clamp(1.5rem,1.15rem+1vw,2rem)] font-semibold leading-tight text-midnight">{item.title}</h1>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <ContentForm item={item} sessions={(sessions ?? []).map(s=>({id:s.id,label:`${s.held_on} ${s.title ?? ''}`}))} />
        <div className="space-y-6">
          <ContentAttachments item={item} />
        </div>
      </div>

      {type === "activity" && <div className="mt-8"><DeliveriesCard deliveries={deliveries} /></div>}
    </div>
  );
}
