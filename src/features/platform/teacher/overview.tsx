import Link from "next/link";
import { BookOpen, ChevronRight, CircleUserRound, ClipboardCheck, Library, Link2, Plus, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { localDate } from "@/lib/lessons";
import type { PendingReview } from "@/server/repositories/contents";
import type { AgendaItem } from "@/server/repositories/lessons";
import { btnClass, BtnLink } from "../components/ui";
import { AgendaBoard, AgendaError } from "../lessons/agenda-board";
import { firstName, longDay, startHour, summarizeAgenda } from "../lessons/agenda-summary";

/*
 * Visão geral da professora (layout de 09/12/2026). As cores desta tela seguem os tokens do
 * layout aprovado e ficam só aqui; o resto da plataforma continua com os tokens de globals.css.
 */

const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";
const panel = "rounded-[20px] border border-[#e6e1f0] bg-white p-6";

function Stat({ label, value, hint, alert = false }: { label: string; value: number | null; hint: string; alert?: boolean }) {
  return (
    <div className={cn("rounded-[20px] border px-5 py-4", alert ? "border-[#f1c7a6] bg-[#fff6ef]" : "border-[#e6e1f0] bg-white")}>
      <p className={cn("flex items-center gap-1.5 text-[0.8rem] font-semibold", alert ? "text-[#9a3412]" : "text-[#5a5370]")}>
        {alert && <TriangleAlert aria-hidden className="size-4" />}
        {label}
      </p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className={cn("text-[2rem] font-bold leading-none", alert ? "text-[#9a3412]" : "text-[#241b3a]")}>{value ?? "–"}</span>
        <span className="text-[0.82rem] text-[#5a5370]">{hint}</span>
      </p>
    </div>
  );
}

function Shortcut({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: string }) {
  return (
    <Link href={href} className={cn("flex min-h-11 items-center gap-3 rounded-[12px] px-1 text-[0.92rem] font-medium text-[#241b3a] transition-colors hover:text-[#4c1fb0]", focus)}>
      <Icon aria-hidden className="size-[18px] text-[#5b2bd0]" strokeWidth={1.9} />
      <span className="flex-1">{children}</span>
      <ChevronRight aria-hidden className="size-4 text-[#5a5370]" />
    </Link>
  );
}

function Attention({ pending, reviews, now, unavailable = false }: { pending: AgendaItem[]; reviews: { total: number; items: PendingReview[] }; now: number; unavailable?: boolean }) {
  const [first, ...others] = pending;
  const otherNames = [...new Set(others.map((i) => firstName(i.studentName)))];
  const namesText = otherNames.length > 1 ? `${otherNames.slice(0, -1).join(", ")} e ${otherNames.at(-1)}` : (otherNames[0] ?? "");
  const startsToday = !first
    ? ""
    : new Date(first.start).getTime() <= now
      ? "está em andamento"
      : localDate(first.start) === localDate(now)
        ? `começa às ${startHour(first.start)}`
        : `amanhã às ${startHour(first.start)}`;

  return (
    <section aria-labelledby="atencao-titulo" className={panel}>
      <h2 id="atencao-titulo" className="text-[1.1rem] font-semibold text-[#241b3a]">Precisa da sua atenção</h2>

      {first && (
        <div className="mt-4 rounded-[14px] border border-[#f1c7a6] bg-[#fff6ef] p-4">
          <p className="text-[0.95rem] font-semibold text-[#241b3a]">{firstName(first.studentName)} {startsToday}</p>
          <p className="mt-1 text-[0.82rem] leading-snug text-[#5a5370]">A aula ainda não tem link cadastrado.</p>
          <Link href={routes.platform.teacher.schedule(first.studentId, "link")} replace scroll={false} className={btnClass("primary", "md", "mt-3 w-full")}>
            <Link2 aria-hidden />
            Cadastrar link
          </Link>
        </div>
      )}

      {others.length > 0 && (
        <div className="mt-3 rounded-[14px] border border-[#ece8f5] bg-[#f8f6fc] p-4">
          <p className="text-[0.92rem] font-semibold text-[#241b3a]">{others.length === 1 ? "1 outra aula sem link" : `${others.length} outras aulas sem link`}</p>
          <p className="mt-1 text-[0.82rem] leading-snug text-[#5a5370]">{namesText}.</p>
          {/* TODO: não existe cadastro de links em lote; abre o primeiro aluno da lista, um por vez. */}
          <Link href={routes.platform.teacher.schedule(others[0].studentId, "link")} replace scroll={false} className={cn("mt-1 inline-flex min-h-11 items-center text-[0.86rem] font-semibold text-[#4c1fb0] hover:underline", focus)}>
            Cadastrar todos
          </Link>
        </div>
      )}

      {reviews.total > 0 && (
        <Link href={routes.platform.teacher.contents} className={cn("mt-3 flex min-h-11 items-center gap-3 rounded-[14px] border border-[#ece8f5] bg-[#f8f6fc] p-4 transition-colors hover:border-[#cdbdf5]", focus)}>
          <ClipboardCheck aria-hidden className="size-[18px] shrink-0 text-[#5b2bd0]" />
          <span className="flex-1 text-[0.9rem] font-semibold text-[#241b3a]">
            {reviews.total === 1 ? "1 entrega para corrigir" : `${reviews.total} entregas para corrigir`}
          </span>
          <ChevronRight aria-hidden className="size-4 text-[#5a5370]" />
        </Link>
      )}

      {unavailable && <p className="mt-3 text-[0.88rem] leading-snug text-[#5a5370]">Não foi possível verificar os links das aulas agora. Use o botão de tentar novamente na agenda.</p>}
      {!unavailable && !first && reviews.total === 0 && <p className="mt-3 text-[0.88rem] leading-snug text-[#5a5370]">Tudo certo: as aulas de hoje e amanhã têm link e não há entregas esperando devolutiva.</p>}
    </section>
  );
}

/** Painel da professora: exclusivamente acompanhamento e operação pedagógica. */
export function TeacherOverview({ agenda, reviews }: { agenda: { now: number; items: AgendaItem[]; failed?: boolean }; reviews: { total: number; items: PendingReview[] } }) {
  const { now } = agenda;
  // Números derivados no servidor, da mesma lista de aulas e do campo de link (joinHref).
  // Se a leitura da agenda falhou, não há números (mostrar zero seria mentir).
  const s = agenda.failed ? null : summarizeAgenda(agenda.items, now);
  const pendingCount = s?.pendingLinks.length ?? 0;

  return (
    <div className="font-sans text-[#241b3a]">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-sans text-[2rem] font-bold leading-[1.15] tracking-[-0.015em] text-[#241b3a]">Visão pedagógica</h1>
          <p className="mt-1.5 text-[0.95rem] text-[#5a5370]">{longDay(localDate(now))} · aulas, alunos e conteúdos num só lugar</p>
        </div>
        <BtnLink size="lg" href={routes.platform.teacher.schedule()} replace scroll={false} aria-haspopup="dialog">
          <Plus aria-hidden />
          Agendar aula
        </BtnLink>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Aulas hoje" value={s?.todayCount ?? null} hint={!s ? "indisponível agora" : s.nextToday ? `próxima às ${startHour(s.nextToday.start)}, com ${firstName(s.nextToday.studentName)}` : s.todayCount ? "todas já começaram" : "nenhuma aula hoje"} />
        <Stat label="Aulas amanhã" value={s?.tomorrowCount ?? null} hint={!s ? "indisponível agora" : s.firstTomorrow ? `primeira às ${startHour(s.firstTomorrow.start)}, com ${firstName(s.firstTomorrow.studentName)}` : "nenhuma aula amanhã"} />
        <Stat alert={pendingCount > 0} label="Links pendentes" value={s ? pendingCount : null} hint={s ? `de ${s.totalCount} ${s.totalCount === 1 ? "aula" : "aulas"} nos próximos 2 dias` : "indisponível agora"} />
      </div>

      <div className="mt-6 grid items-start gap-6 min-[1340px]:grid-cols-[minmax(0,1fr)_clamp(300px,16vw,380px)]">
        {s ? <AgendaBoard today={s.today} tomorrow={s.tomorrow} now={now} /> : <AgendaError />}
        <div className="space-y-6">
          <Attention pending={s?.pendingLinks ?? []} reviews={reviews} now={now} unavailable={!s} />
          <section aria-labelledby="atalhos-titulo" className={panel}>
            <h2 id="atalhos-titulo" className="text-[1.1rem] font-semibold text-[#241b3a]">Atalhos</h2>
            <div className="mt-2">
              {/* só destinos que já existem no menu lateral */}
              <Shortcut href={routes.platform.teacher.contents} icon={Library}>Conteúdos</Shortcut>
              <Shortcut href={routes.platform.teacher.courses} icon={BookOpen}>Cursos</Shortcut>
              <Shortcut href={routes.platform.teacher.students} icon={Users}>Alunos</Shortcut>
              <Shortcut href={routes.platform.student.home} icon={CircleUserRound}>Ver como aluno</Shortcut>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
