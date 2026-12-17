'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Check, ChevronRight, FileText, ImageIcon, Mic, Pencil, Plus } from 'lucide-react';
import type { ContentItem } from '@/domain/types';
import { productionKindLabel, referenceKindLabel, studentStatusLabel } from '@/domain/types';
import { routes } from '@/config/routes';
import { cn } from '@/lib/cn';
import { dateBR, dateTimeBR } from '@/lib/format';
import { hourLabel, localDate, localTime } from '@/lib/lessons';
import { Card, CardHeader } from '../components/ui';
import { inputClass, textareaClass } from '../components/form-styles';
import { Toast, useAction } from '../courses/use-action';
import { FileUpload } from '../courses/file-upload';
import { NewContent } from '../contents/new-content-form';
import { Chip, dangerAction, focus, primaryAction } from '../lessons/modal-ui';
import type { StudentFlashcards } from '@/server/repositories/flashcards';
import { LessonsTab } from '../lessons/teacher-lessons';
import type { LessonConfig } from '@/server/repositories/lessons';
import { FlashcardsTab } from '../flashcards/teacher-flashcards';
import { pedagogyFields, pedagogyLabel, type PedagogyData, type PedagogyKind, type PedagogyRow, type StudentProfile } from './pedagogy-model';
import { StudentProfileForm } from './student-profile-form';
import { StudentPhoto } from './student-photo';
import { deletePedagogy, prepareStudentPhoto, publishPedagogy, registerStudentPhoto, saveLearningProfile, savePedagogy } from './pedagogy-actions';
import { useSheet } from './student-sheet';
import { ProductionCard } from '../student/journey/production-card';
import { Comparison } from '../student/journey/comparison';
import { kindColor } from '../student/journey/colors';
import { MonthlyBars, Split } from '../admin/ui';
import type { ProductionRow } from '@/server/repositories/students';

// Conversão local: importar somente o tipo do repositório; o módulo de servidor não vai para o cliente.
function production(row: PedagogyRow) {
  return {id:row.id,kind:row.kind as ProductionRow['kind'],title:row.title as string|null,content:String(row.content),occurredOn:row.occurred_on as string|null,status:row.status as 'draft'|'published'|'archived',source:row.source as 'teacher'|'student'|'import',sessionId:row.session_id as string|null,revisionOf:row.revision_of as string|null,revisionNote:row.revision_note as string|null,tags:(row.tags ?? []) as string[],referenceId:row.reference_id as string|null,position:Number(row.position ?? 0)};
}

/* ------------------------------------------------------------------------------------------ */
/* Peças visuais da ficha (mesma família do modal "Agendar aula")                              */
/* ------------------------------------------------------------------------------------------ */

const card = 'rounded-[20px] border border-[#e6e1f0] bg-white p-6';
const lavenderBtn = cn('inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#ede7ff] px-5 text-[0.86rem] font-bold text-[#4c1fb0] transition-colors hover:bg-[#e0d6fb] disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-4', focus);
const outlineBtn = cn('inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-[#5b2bd0] bg-white px-5 text-[0.86rem] font-bold text-[#4c1fb0] transition-colors hover:bg-[#ede7ff] disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-4', focus);
const textBtn = cn('inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.86rem] font-semibold text-[#4c1fb0] transition-colors hover:bg-[#ede7ff] [&_svg]:size-4', focus);
const solidBtn = cn(primaryAction, 'px-5');
const iconBtn = cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-[#e6e1f0] bg-white text-[#5a5370] transition-colors hover:bg-[#ede7ff] hover:text-[#4c1fb0]', focus);

/** Rascunho = âmbar com ponto; publicado = verde com check. Nunca só cor. */
function StatusChip({ status }: { status: string }) {
  return status === 'published' ? (
    <Chip tone='green' icon={<Check aria-hidden className='size-3.5' />}>Publicado</Chip>
  ) : (
    <Chip tone='amber' icon={<span aria-hidden className='size-1.5 rounded-full bg-[#c2410c]' />}>Rascunho</Chip>
  );
}

function Section({ title, description, action, children, className }: { title: string; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn(card, className)}>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3'>
        <div className='min-w-0 flex-1 basis-[220px]'>
          <h3 className='text-[1.1rem] font-semibold text-[#241b3a]'>{title}</h3>
          {description && <p className='mt-1.5 text-[0.9rem] leading-relaxed text-[#5a5370]'>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className='rounded-[14px] border border-dashed border-[#cdbdf5] bg-[#faf8ff] p-4 text-[0.9rem] text-[#5a5370]'>
    <p>{children}</p>
    {action && <div className='mt-3'>{action}</div>}
  </div>
);

type PanelData = PedagogyData & { goal: string; focus: string; profile: StudentProfile | null };

export function PedagogyPanel({studentId,data,contents,lessons,flashcards}: {studentId:string;data:PanelData;contents:ContentItem[];lessons:LessonConfig;flashcards:StudentFlashcards}) {
  const { active } = useSheet();
  return <div className='space-y-6'>
    {active==='visao' && <Overview studentId={studentId} data={data} lessons={lessons} />}
    {active==='aulas' && <LessonsTab studentId={studentId} config={lessons} />}
    {active==='encontros' && <Encounters studentId={studentId} data={data} contents={contents} />}
    {active==='materiais' && <Materials studentId={studentId} contents={contents} />}
    {active==='revisao' && <FlashcardsTab studentId={studentId} data={flashcards} sessions={[...data.session].sort((a,b)=>String(b.held_on).localeCompare(String(a.held_on))).map(row=>({id:row.id,label:`${dateBR(String(row.held_on))}${row.title?' · '+row.title:''}`}))} />}
    {active==='evolucao' && <Evolution studentId={studentId} data={data} contents={contents} />}
  </div>;
}

const records = (kind:PedagogyKind,studentId:string,data:PedagogyData,rows=data[kind]) => rows.map(row=><RecordEditor key={row.id} kind={kind} row={row} studentId={studentId} data={data} />);

/* ----------------------------- Visão geral ----------------------------- */

type Draft = { kind: PedagogyKind; row: PedagogyRow };

function draftTitle({ kind, row }: Draft) {
  if (kind === 'session') return `${dateBR(String(row.held_on))}${row.title ? ' · ' + row.title : ''}`;
  if (kind === 'production') return String(row.title || row.content || 'Produção').slice(0, 60);
  return String(row.title || row.caption || pedagogyLabel[kind]).slice(0, 60);
}

function DraftChip({ kind, row }: Draft) {
  if (kind === 'production') {
    const Icon = row.kind === 'speaking' ? Mic : FileText;
    return <Chip tone='violet' icon={<Icon aria-hidden className='size-3.5' />}>{productionKindLabel[row.kind as keyof typeof productionKindLabel] ?? 'Produção'}</Chip>;
  }
  if (kind === 'photo') return <Chip tone='violet' icon={<ImageIcon aria-hidden className='size-3.5' />}>Foto</Chip>;
  return <Chip tone='violet'>{pedagogyLabel[kind]}</Chip>;
}

function Overview({ studentId, data, lessons }: { studentId: string; data: PanelData; lessons: LessonConfig }) {
  const { setActive } = useSheet();
  const drafts: Draft[] = (['session', 'production', 'photo'] as PedagogyKind[]).flatMap((kind) => data[kind].filter((row) => row.status === 'draft').map((row) => ({ kind, row })));
  const firstName = (data.profile?.displayName || data.profile?.fullName || 'O aluno').split(/\s+/)[0];
  const nextLesson = lessons.upcoming.find((item) => item.kind !== 'cancelled' && new Date(item.start).getTime() > lessons.now);
  return <div className='grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]'>
    <div className='min-w-0 space-y-6'>
      {drafts.length > 0 ? (
        <section aria-labelledby='rascunhos-titulo' className='rounded-[20px] border border-[#f1c7a6] bg-[#fff6ef] p-6'>
          <div className='flex flex-wrap items-center gap-4'>
            <span aria-hidden className='grid size-14 shrink-0 place-items-center rounded-[14px] bg-[#ffe8d6] text-[#9a3412]'><FileText className='size-6' /></span>
            <div className='min-w-0 flex-1 basis-[240px]'>
              <h3 id='rascunhos-titulo' className='text-[1.35rem] font-bold leading-tight text-[#9a3412]'>{drafts.length} {drafts.length === 1 ? 'item' : 'itens'} a publicar</h3>
              <p className='mt-1 text-[0.9rem] text-[#5a5370]'>Em rascunho. {firstName} só vê depois que você publicar.</p>
            </div>
            <button type='button' onClick={() => setActive('encontros')} className={primaryAction}>Revisar e publicar</button>
          </div>
          <ul className='mt-4 space-y-2'>
            {drafts.slice(0, 2).map((d) => (
              <li key={`${d.kind}-${d.row.id}`}>
                <button type='button' onClick={() => setActive('encontros')} className={cn('flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[12px] border border-[#f1c7a6] bg-white px-4 py-2 text-left transition-colors hover:bg-[#fffaf5]', focus)}>
                  <DraftChip {...d} />
                  <span className='min-w-0 flex-1 truncate text-[0.95rem] font-semibold text-[#241b3a]'>{draftTitle(d)}</span>
                  <StatusChip status='draft' />
                  <ChevronRight aria-hidden className='size-4 shrink-0 text-[#5a5370]' />
                </button>
              </li>
            ))}
          </ul>
          {drafts.length > 2 && <button type='button' onClick={() => setActive('encontros')} className={cn('mt-3 inline-flex min-h-11 cursor-pointer items-center gap-1 text-[0.86rem] font-bold text-[#9a3412] underline-offset-2 hover:underline', focus)}>Ver os outros {drafts.length - 2} itens →</button>}
        </section>
      ) : (
        <section className='flex items-center gap-4 rounded-[20px] border border-[#bfe3cf] bg-[#f1faf5] p-6'>
          <span aria-hidden className='grid size-14 shrink-0 place-items-center rounded-[14px] bg-[#e4f4ed] text-[#14532d]'><Check className='size-6' /></span>
          <div><h3 className='text-[1.2rem] font-bold text-[#14532d]'>Tudo publicado</h3><p className='text-[0.9rem] text-[#5a5370]'>Não há rascunhos esperando por você.</p></div>
        </section>
      )}
      <Section title='Práticas por tipo' description='Distribuição das produções registradas, incluindo rascunhos. Cada tipo mantém a mesma cor do Meu percurso do aluno.' action={<button type='button' onClick={() => setActive('evolucao')} className={textBtn}>Ver evolução →</button>}>
        <ProductionKindBars data={data} />
      </Section>
      <Goals studentId={studentId} initialGoal={data.goal} initialFocus={data.focus} />
      <Section title='Observações privadas' description='Somente a professora pode consultar. Estas observações nunca são publicadas.'>
        <NewRecord kind='note' studentId={studentId} data={data} />
        <div className='space-y-3'>{records('note', studentId, data)}</div>
      </Section>
    </div>
    <aside className='min-w-0 space-y-6'>
      <section className={card} aria-labelledby='proxima-aula-titulo'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <h3 id='proxima-aula-titulo' className='text-[1.1rem] font-semibold'>Próxima aula</h3>
          <button type='button' onClick={() => setActive('aulas')} className={cn('text-[0.86rem] font-bold text-[#4c1fb0] hover:underline', focus)}>Abrir agenda →</button>
        </div>
        {nextLesson ? <p className='mt-3 text-[0.94rem] font-semibold'>{dateBR(localDate(nextLesson.start))}, às {hourLabel(localTime(nextLesson.start))}</p> : <p className='mt-3 text-[0.88rem] text-[#5a5370]'>Nenhuma próxima aula marcada.</p>}
      </section>
      {data.profile && <ProfileCard studentId={studentId} profile={data.profile} />}
    </aside>
  </div>;
}

function Goals({ studentId, initialGoal, initialFocus }: { studentId: string; initialGoal: string; initialFocus: string }) {
  const { run, pending, result, setResult } = useAction();
  const [goal, setGoal] = useState(initialGoal);
  const [focusText, setFocusText] = useState(initialFocus);
  const [editing, setEditing] = useState<'goal' | 'focus' | null>(null);
  const save = () => run(() => saveLearningProfile(studentId, { goal, currentFocus: focusText }), () => setEditing(null));
  const cell = (key: 'goal' | 'focus', title: string, value: string, set: (v: string) => void, emptyText: string, emptyAction: string) => {
    const open = editing === key;
    return <div className={cn(card, 'p-5')}>
      <div className='flex items-center justify-between gap-3'>
        <h4 className='text-[1.05rem] font-semibold text-[#241b3a]'>{title}</h4>
        {!open && <button type='button' aria-label={`Editar ${title.toLowerCase()}`} onClick={() => setEditing(key)} className={iconBtn}><Pencil aria-hidden className='size-4' /></button>}
      </div>
      {open ? (
        <form className='mt-3 space-y-3' onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label className='sr-only' htmlFor={`${key}-${studentId}`}>{title}</label>
          <textarea id={`${key}-${studentId}`} className={textareaClass} rows={4} value={value} maxLength={4000} autoFocus onChange={(e) => set(e.target.value)} />
          <div className='flex flex-wrap gap-2'>
            <button type='submit' disabled={pending} aria-busy={pending || undefined} className={solidBtn}>{pending ? 'Salvando' : 'Salvar'}</button>
            <button type='button' disabled={pending} onClick={() => { set(key === 'goal' ? initialGoal : initialFocus); setEditing(null); }} className={textBtn}>Cancelar</button>
          </div>
        </form>
      ) : value.trim() ? (
        <p className='mt-3 whitespace-pre-line text-[0.95rem] leading-relaxed text-[#241b3a]'>{value}</p>
      ) : (
        <div className='mt-3'><Empty action={<button type='button' onClick={() => setEditing(key)} className={outlineBtn}>{emptyAction}</button>}>{emptyText}</Empty></div>
      )}
    </div>;
  };
  return <section aria-labelledby='objetivo-titulo'>
    <h3 id='objetivo-titulo' className='mb-3 text-[1.25rem] font-bold text-[#241b3a]'>Objetivo e foco atual</h3>
    <div className='grid gap-4 md:grid-cols-2'>
      {cell('goal', 'Objetivo combinado', goal, setGoal, 'Ainda não definido. Registre o que vocês combinaram.', 'Definir objetivo')}
      {cell('focus', 'Foco atual', focusText, setFocusText, 'Ainda não definido. O que estão trabalhando agora?', 'Definir foco')}
    </div>
    <Toast result={result} onClose={() => setResult(null)} />
  </section>;
}

function ProfileCard({ studentId, profile }: { studentId: string; profile: StudentProfile }) {
  const [editing, setEditing] = useState(false);
  const rows: [string, ReactNode][] = [
    ['Nome completo', profile.fullName],
    ['Como é chamado', profile.displayName],
    ['E-mail', profile.email ? profile.email : <Chip tone='amber' icon={<span aria-hidden className='size-1.5 rounded-full bg-[#c2410c]' />}>Falta para o convite</Chip>],
    ['WhatsApp', profile.phone || 'Não informado'],
    ['Área de atuação', profile.occupation || 'Não informado'],
    ['Início na LingShip', profile.startedOn ? dateBR(profile.startedOn) : 'Não informado'],
    ['Situação', studentStatusLabel[profile.status]],
  ];
  if (editing) return <section aria-label='Cadastro' className={card}>
    <StudentProfileForm studentId={studentId} profile={profile} embedded onDone={() => setEditing(false)} />
    <button type='button' onClick={() => setEditing(false)} className={cn(textBtn, 'mt-2')}>Cancelar</button>
  </section>;
  return <section aria-labelledby='cadastro-titulo' className={card}>
    <div className='flex items-center justify-between gap-3'>
      <h3 id='cadastro-titulo' className='text-[1.1rem] font-semibold text-[#241b3a]'>Cadastro</h3>
      <button type='button' onClick={() => setEditing(true)} className={lavenderBtn}><Pencil aria-hidden />Editar</button>
    </div>
    <dl className='mt-3'>
      {rows.map(([label, value]) => (
        <div key={label} className='flex items-center justify-between gap-4 border-b border-[#efebf7] py-3 text-[0.9rem] last:border-b-0'>
          <dt className='text-[#5a5370]'>{label}</dt>
          <dd className='min-w-0 break-words text-right font-semibold text-[#241b3a]'>{value}</dd>
        </div>
      ))}
    </dl>
    {profile.isMinor && <p className='mt-2'><Chip tone='amber'>Menor de idade</Chip></p>}
  </section>;
}

/* ------------------------------- Encontros ------------------------------- */

function Encounters({ studentId, data, contents }: { studentId: string; data: PedagogyData; contents: ContentItem[] }) {
  const [adding, setAdding] = useState(false);
  const [visibleCount, setVisibleCount] = useState(10);
  const [visiblePhotoCount, setVisiblePhotoCount] = useState(20);
  const sessions = [...data.session].sort((a,b)=>String(b.held_on).localeCompare(String(a.held_on)));
  const loosePhotos = data.photo.filter(p=>!p.session_id);
  const photoUpload = (sessionId:string|null) => <FileUpload kind='cover' bucket='student-media' variant='soft' label='Adicionar foto (até 10 MB)' prepare={file=>prepareStudentPhoto(studentId,file)} onUploaded={file=>registerStudentPhoto(studentId,sessionId,file)} />;
  return <div className='space-y-6'>
    <div className='flex flex-wrap items-start justify-between gap-x-4 gap-y-3'>
      <div className='min-w-0 flex-1 basis-[260px]'>
        <h3 className='text-[1.5rem] font-bold text-[#241b3a]'>Encontros</h3>
        <p className='mt-1 max-w-xl text-[0.9rem] leading-relaxed text-[#5a5370]'>Registre a data e adicione texto, fotos ou produções conforme precisar. Os registros começam como rascunho.</p>
      </div>
      <button type='button' aria-expanded={adding} onClick={() => setAdding(!adding)} className={primaryAction}>{adding ? 'Cancelar' : <><Plus aria-hidden className='size-4' />Adicionar encontro</>}</button>
    </div>
    {adding && <Editor kind='session' studentId={studentId} data={data} onSaved={() => setAdding(false)} />}
    {sessions.length === 0 && !adding && <Empty>Nenhum encontro registrado ainda.</Empty>}
    <ol className='space-y-6'>
      {sessions.slice(0, visibleCount).map((row, index) => {
        const published = row.status === 'published';
        return <li key={row.id} className='relative pl-10'>
          {index < Math.min(sessions.length, visibleCount) - 1 && <span aria-hidden className='absolute -bottom-6 left-[0.6rem] top-7 w-px bg-[#d9d2ee]' />}
          <span aria-hidden className={cn('absolute left-0 top-1 size-5 rounded-full border-[5px]', published ? 'border-[#bfe3cf] bg-[#14532d]' : 'border-[#f1c7a6] bg-[#c2410c]')} />
          <h4 className='mb-3 text-[1.2rem] font-bold text-[#241b3a]'>{dateBR(String(row.held_on))}</h4>
          <SessionCard row={row} studentId={studentId} data={data} contents={contents.filter(c=>c.sessionId===row.id)}>
            {row.summary && <p className='mb-4 whitespace-pre-line text-[0.92rem] leading-relaxed text-[#241b3a]'>{String(row.summary)}</p>}
            <div className='space-y-3'>
              {records('production', studentId, data, data.production.filter(p=>p.session_id===row.id && !p.revision_of))}
              {records('photo', studentId, data, data.photo.filter(p=>p.session_id===row.id))}
            </div>
            <div className='mt-4 flex flex-wrap items-center gap-3'>
              <NewRecord kind='production' studentId={studentId} data={data} defaults={{session_id:row.id,occurred_on:String(row.held_on)}} />
              {photoUpload(row.id)}
            </div>
          </SessionCard>
        </li>;
      })}
    </ol>
    {sessions.length > visibleCount && <button type='button' onClick={() => setVisibleCount(count => count + 10)} className={outlineBtn}>Mostrar mais encontros ({sessions.length - visibleCount} restantes)</button>}
    <Section title='Produções sem encontro' description='Também permanecem aqui os registros desvinculados de encontros excluídos.'>
      <NewRecord kind='production' studentId={studentId} data={data} />
      <div className='mt-3 space-y-3'>{records('production', studentId, data, data.production.filter(p=>!p.session_id && !p.revision_of))}</div>
    </Section>
    <Section title='Fotos sem encontro'>
      <div className='mb-3'>{photoUpload(null)}</div>
      <div className='space-y-3'>{records('photo', studentId, data, loosePhotos.slice(0, visiblePhotoCount))}</div>
      {loosePhotos.length > visiblePhotoCount && <button type='button' onClick={() => setVisiblePhotoCount(count => count + 20)} className={cn(outlineBtn, 'mt-4')}>Mostrar mais fotos ({loosePhotos.length - visiblePhotoCount} restantes)</button>}
    </Section>
  </div>;
}

function SessionCard({ row, studentId, data, contents, children }: { row: PedagogyRow; studentId: string; data: PedagogyData; contents: ContentItem[]; children: ReactNode }) {
  const { run, pending, result, setResult } = useAction();
  const [editing, setEditing] = useState(false);
  const published = row.status === 'published';
  return <article className={cn(card, 'p-5')}>
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <h5 className='text-[1.05rem] font-bold text-[#241b3a]'>{String(row.title || pedagogyLabel.session)}</h5>
      <StatusChip status={String(row.status)} />
    </div>
    <div className='mt-3 flex flex-wrap items-center gap-2'>
      <button type='button' aria-expanded={editing} onClick={() => setEditing(!editing)} className={outlineBtn}><Pencil aria-hidden />{editing ? 'Fechar edição' : 'Editar encontro'}</button>
      <button type='button' disabled={pending} aria-busy={pending || undefined} onClick={() => run(() => publishPedagogy(studentId,'session',row.id,!published))} className={published ? outlineBtn : solidBtn}>{published ? 'Despublicar' : 'Publicar'}</button>
      <button type='button' disabled={pending} onClick={() => { if (window.confirm('Excluir somente este encontro? Produções, imagens, materiais e atividades serão preservados sem vínculo.')) run(() => deletePedagogy(studentId,'session',row.id)); }} className={cn(dangerAction, 'ml-auto')}>Excluir</button>
    </div>
    {contents.length>0 && <ul className='mt-3 space-y-1'>{contents.map(c=><li key={c.id}><Link className='text-[0.88rem] font-semibold text-[#4c1fb0] hover:underline' replace scroll={false} href={routes.platform.teacher.studentDetails(studentId, 'materiais', c.id)}>{c.type==='material'?'Material':'Atividade'}: {c.title}</Link></li>)}</ul>}
    {editing && <Editor kind='session' row={row} studentId={studentId} data={data} onSaved={() => setEditing(false)} />}
    <div className='mt-4 border-t border-[#efebf7] pt-4'>{children}</div>
    <Toast result={result} onClose={() => setResult(null)} />
  </article>;
}

/* ------------------------- Materiais e atividades ------------------------- */

function Materials({ studentId, contents }: { studentId: string; contents: ContentItem[] }) {
  return <Section title='Materiais e atividades' description='O que este aluno recebe: o que é só dele, o de grupos em que ele está e o de todos os alunos. Use o editor para escolher destinatários, adicionar arquivos, links, prazos e consultar entregas.' action={<NewContent studentId={studentId} />}>
    {contents.length === 0 ? <Empty>Nenhum material ou atividade para este aluno.</Empty> : (
      <ul className='space-y-3'>
        {contents.map(item => (
          <li key={item.id}>
            <Link replace scroll={false} href={routes.platform.teacher.studentDetails(studentId, 'materiais', item.id)} className={cn('group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-[#e6e1f0] bg-white px-5 py-4 transition-colors hover:bg-[#faf8ff]', focus)}>
              <div className='min-w-0 flex-1 basis-[220px]'>
                <p className='truncate text-[1rem] font-bold text-[#241b3a]'>{item.title}</p>
                <p className='mt-1 text-[0.84rem] text-[#5a5370]'>{item.attachments.length} {item.attachments.length === 1 ? 'arquivo' : 'arquivos'}{item.type==='activity'?` · ${item.deliveries} ${item.deliveries === 1 ? 'entrega' : 'entregas'}`:''}</p>
              </div>
              <div className='flex flex-wrap items-center gap-1.5'>
                <Chip tone='violet'>{item.type==='material'?'Material':'Atividade'}</Chip>
                <Chip tone='neutral'>{item.audience==='all'?'Todos os alunos':item.recipientIds.length===1?'Exclusivo':`Grupo (${item.recipientIds.length})`}</Chip>
                <StatusChip status={item.status} />
              </div>
              <ChevronRight aria-hidden className='size-5 shrink-0 text-[#5a5370] transition-transform group-hover:translate-x-0.5' />
            </Link>
          </li>
        ))}
      </ul>
    )}
  </Section>;
}

/* -------------------------------- Evolução -------------------------------- */

function Evolution({ studentId, data, contents }: { studentId: string; data: PedagogyData; contents: ContentItem[] }) {
  const dated = data.production.filter(p=>!p.revision_of && p.occurred_on);
  const { setActive } = useSheet();
  const productions = [...dated].sort((a,b)=>String(a.occurred_on).localeCompare(String(b.occurred_on)));
  const milestones: {id:string;date:string;title:string;activity:PedagogyRow}[] = [];
  const seenKinds = new Set<string>();
  for (const row of productions) {
    const kind = String(row.kind);
    if (seenKinds.has(kind)) continue;
    seenKinds.add(kind);
    milestones.push({id:`kind-${kind}`,date:String(row.occurred_on),title:`Primeira prática de ${(productionKindLabel[kind as keyof typeof productionKindLabel] ?? 'outro tipo').toLowerCase()}`,activity:row});
  }
  const firstOwn = productions.find(row=>row.source==='student');
  if (firstOwn) milestones.push({id:'student',date:String(firstOwn.occurred_on),title:'Primeira prática registrada pelo aluno',activity:firstOwn});
  const firstRevised = productions.find(row=>data.production.some(revision=>revision.revision_of===row.id));
  if (firstRevised) milestones.push({id:'revised',date:String(firstRevised.occurred_on),title:'Primeira prática revisada',activity:firstRevised});
  milestones.sort((a,b)=>a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const references = data.reference.filter(row=>row.status==='published' || data.production.some(production=>production.reference_id===row.id));
  const materials = contents.filter(item=>item.type==='material');
  return <div className='space-y-6'>
    <LearningStats data={data} />
    <Section title='Marcos de evolução' description='Momentos identificados automaticamente nas práticas registradas do aluno.'>
      {milestones.length===0 && data.milestone.length===0 ? <Empty>Os marcos aparecem quando houver práticas com data registrada.</Empty> : <ol className='space-y-3'>
        {milestones.map(m=><li key={m.id} className='rounded-[14px] border border-[#e6e1f0] bg-[#f6f4fa] p-4'><p className='text-[0.8rem] font-semibold text-[#5a5370]'>{dateBR(m.date)} · Identificado pela plataforma</p><p className='mt-1 font-bold text-[#241b3a]'>{m.title}</p><p className='mt-1 text-[0.88rem] text-[#5a5370]'>Prática: {String(m.activity.title || productionKindLabel[String(m.activity.kind) as keyof typeof productionKindLabel] || 'Produção')} · {dateBR(m.date)}</p><button type='button' className={textBtn} onClick={()=>setActive('encontros')}>Ver prática em Encontros →</button></li>)}
        {data.milestone.map(row=>{const related=data.production.find(p=>p.id===row.production_id);return <li key={`previous-${row.id}`} className='rounded-[14px] border border-[#e6e1f0] bg-[#f6f4fa] p-4'><p className='text-[0.8rem] font-semibold text-[#5a5370]'>{dateBR(String(row.occurred_on))} · Registro anterior{row.status==='draft'?' · Rascunho':''}</p><p className='mt-1 font-bold text-[#241b3a]'>{String(row.title)}</p>{row.body && <p className='mt-1 text-[0.88rem] text-[#5a5370]'>{String(row.body)}</p>}{related && <p className='mt-2 text-[0.88rem] text-[#5a5370]'>Prática relacionada: {String(related.title || productionKindLabel[String(related.kind) as keyof typeof productionKindLabel] || 'Produção')}</p>}</li>})}
      </ol>}
    </Section>
    <Section title='Leituras, vídeos e referências' description='Materiais e referências ligados ao percurso deste aluno.'>
      {references.length===0 && materials.length===0 ? <Empty>Leituras, vídeos e referências aparecem aqui quando forem registrados em materiais ou ligados a uma prática.</Empty> : <ul className='space-y-3'>
        {references.map(row=>{const related=data.production.find(p=>p.reference_id===row.id && !p.revision_of);return <li key={`reference-${row.id}`} className='rounded-[14px] border border-[#e6e1f0] bg-[#f6f4fa] p-4'><p className='text-[0.78rem] font-semibold text-[#5a5370]'>{referenceKindLabel[String(row.kind) as keyof typeof referenceKindLabel] ?? 'Referência'}</p><p className='mt-1 font-bold text-[#241b3a]'>{String(row.title)}</p>{row.creator && <p className='text-[0.88rem] text-[#5a5370]'>{String(row.creator)}</p>}{related && <p className='mt-2 text-[0.88rem] text-[#5a5370]'>Prática relacionada: {String(related.title || productionKindLabel[String(related.kind) as keyof typeof productionKindLabel] || 'Produção')}{related.occurred_on?` · ${dateBR(String(related.occurred_on))}`:''}</p>}{row.note && <p className='mt-2 text-[0.88rem] text-[#241b3a]'>{String(row.note)}</p>}</li>})}
        {materials.map(item=>{const session=item.sessionId ? data.session.find(s=>s.id===item.sessionId) : null;return <li key={`material-${item.id}`} className='rounded-[14px] border border-[#e6e1f0] bg-[#f6f4fa] p-4'><p className='text-[0.78rem] font-semibold text-[#5a5370]'>Material</p><Link replace scroll={false} href={routes.platform.teacher.studentDetails(studentId,'materiais',item.id)} className='mt-1 inline-block font-bold text-[#4c1fb0] hover:underline'>{item.title}</Link>{session && <p className='mt-1 text-[0.88rem] text-[#5a5370]'>Encontro relacionado: {dateBR(String(session.held_on))}</p>}</li>})}
      </ul>}
    </Section>
    {dated.length>1 && <Section title='Comparar produções'><Comparison items={dated.map(p=>({id:p.id,date:String(p.occurred_on),form:productionKindLabel[p.kind as keyof typeof productionKindLabel],sessionTitle:p.title as string|null,content:String(p.content),words:String(p.content).trim().split(/\s+/).length}))} initial={[dated[0].id,dated.at(-1)!.id]} /></Section>}
  </div>;
}

/* ------------------------- Registros e formulários ------------------------- */

function NewRecord(props: {kind:PedagogyKind;studentId:string;data:PedagogyData;defaults?:Record<string,string>}) {
  const [open,setOpen] = useState(false);
  return <div className={cn(open ? 'w-full' : 'inline-block')}><button type='button' className={lavenderBtn} onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'Cancelar':<><Plus aria-hidden />{props.defaults?.revision_of?'Adicionar correção':`Adicionar ${pedagogyLabel[props.kind].toLowerCase()}`}</>}</button>{open && <Editor {...props} onSaved={()=>setOpen(false)} />}</div>;
}

function RecordEditor({kind,row,studentId,data}: {kind:PedagogyKind;row:PedagogyRow;studentId:string;data:PedagogyData}) {
  const {run,pending,result,setResult} = useAction();
  const [editing,setEditing] = useState(false);
  const revisions = kind==='production' ? data.production.filter(p=>p.revision_of===row.id):[];
  const heading = String(row.title || row.topic || row.caption || pedagogyLabel[kind]);
  const published = row.status==='published';
  return <article className='min-w-0 space-y-3 rounded-[14px] border border-[#e6e1f0] bg-[#f6f4fa] p-4'>
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <div className='flex min-w-0 flex-wrap items-center gap-2'>
        {(kind==='production' || kind==='photo') && <DraftChip kind={kind} row={row} />}
        <strong className='text-[0.95rem] font-bold text-[#241b3a]'>{heading}</strong>
      </div>
      {kind!=='note' && <StatusChip status={String(row.status)} />}
    </div>
    {kind==='production' && <ProductionCard production={production(row)} revisions={revisions.map(production)} />}
    {kind==='photo' && <StudentPhoto path={String(row.storage_path)} originalUrl={row.url ? String(row.url) : null} caption={String(row.caption || 'Foto do caderno')} />}
    {(kind==='note' || kind==='milestone' || kind==='reference') && <p className='whitespace-pre-line text-[0.92rem] leading-relaxed text-[#241b3a]'>{String(row.body || row.note || '')}</p>}
    <div className='flex flex-wrap items-center gap-2'>
      <button type='button' aria-expanded={editing} className={textBtn} onClick={()=>setEditing(!editing)}><Pencil aria-hidden />{editing?'Fechar edição':`Editar ${pedagogyLabel[kind].toLowerCase()}`}</button>
      {kind!=='note' && <button type='button' disabled={pending} aria-busy={pending || undefined} className={published ? outlineBtn : solidBtn} onClick={()=>run(()=>publishPedagogy(studentId,kind,row.id,!published))}>{published?'Despublicar':'Publicar'}</button>}
      <button type='button' disabled={pending} className={cn(dangerAction,'ml-auto')} onClick={()=>{if(window.confirm(`Excluir definitivamente este registro${kind==='production'?' e seu histórico de transcrições':''}? Esta ação não pode ser desfeita.`)) run(()=>deletePedagogy(studentId,kind,row.id));}}>Excluir</button>
    </div>
    {editing && <Editor kind={kind} row={row} studentId={studentId} data={data} onSaved={()=>setEditing(false)} />}
    {kind==='production' && <>
      <NewRecord kind='production' studentId={studentId} data={data} defaults={{revision_of:row.id,session_id:String(row.session_id || ''),occurred_on:String(row.occurred_on || ''),kind:String(row.kind),revision_note:'Correção da Vanessa'}} />
      {revisions.map(r=><details key={r.id} className='rounded-[12px] bg-white p-3'><summary className='cursor-pointer text-[0.88rem] font-semibold text-[#4c1fb0]'>Administrar versão: {String(r.revision_note || 'Correção')}</summary><Editor kind='production' row={r} studentId={studentId} data={data} /><div className='flex flex-wrap gap-2'><button type='button' className={outlineBtn} onClick={()=>run(()=>publishPedagogy(studentId,'production',r.id,r.status!=='published'))}>{r.status==='published'?'Despublicar correção':'Publicar correção'}</button><button type='button' className={dangerAction} onClick={()=>{if(window.confirm('Excluir definitivamente esta correção e seu histórico? O original será preservado.')) run(()=>deletePedagogy(studentId,'production',r.id));}}>Excluir correção</button></div></details>)}
      <details><summary className='cursor-pointer text-[0.86rem] text-[#5a5370]'>Histórico de transcrições</summary><p className='mt-2 text-[0.82rem] leading-relaxed text-[#5a5370]'>Versões anteriores do texto, guardadas automaticamente quando uma transcrição ou correção é alterada. Não são novas produções.</p>{data.history.filter(h=>h.production_id===row.id || revisions.some(r=>r.id===h.production_id)).map(h=><div key={h.id} className='mt-2 rounded-[12px] bg-white p-3 text-sm'><p className='text-xs text-[#5a5370]'>{dateTimeBR(String(h.changed_at))} · {h.production_id===row.id?'Original':'Correção'}</p><p className='whitespace-pre-line'>{String(h.content)}</p></div>)}</details>
    </>}
    <Toast result={result} onClose={()=>setResult(null)} />
  </article>;
}

function Editor({kind,row,studentId,data,defaults={},onSaved}: {kind:PedagogyKind;row?:PedagogyRow;studentId:string;data:PedagogyData;defaults?:Record<string,string>;onSaved?:()=>void}) {
  const {run,pending,result,setResult} = useAction();
  const initial = Object.fromEntries(pedagogyFields[kind].map(f=>[f.key,Array.isArray(row?.[f.key])?(row[f.key] as string[]).join(', '):String(row?.[f.key] ?? defaults[f.key] ?? (f.key==='kind'?(kind==='reference'?'book':'writing'):''))]));
  return <form className='my-3 space-y-3 rounded-[14px] border border-[#e6e1f0] bg-white p-4' onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;run(()=>savePedagogy(studentId,kind,row?.id ?? null,values),onSaved);}}>
    {pedagogyFields[kind].map(field=>{
      const relation = field.type==='session'?data.session:field.type==='production'?data.production.filter(p=>!p.revision_of && p.id!==row?.id):field.type==='reference'?data.reference:field.type==='photo'?data.photo:null;
      const types = kind==='reference'?referenceKindLabel:productionKindLabel;
      return <label key={field.key} className='block text-[0.82rem] font-semibold text-[#241b3a]'>{field.label}{field.type==='textarea'?<textarea name={field.key} defaultValue={initial[field.key]} required={field.required} maxLength={20000} rows={5} className={textareaClass} />:relation || field.type==='kind'?<select name={field.key} defaultValue={initial[field.key]} className={inputClass} required={field.required}>{field.type!=='kind' && <option value="">Sem vínculo</option>}{field.type==='kind'?Object.entries(types).map(([value,label])=><option value={value} key={value}>{label}</option>):relation?.map(p=><option key={p.id} value={p.id}>{String(p.title || p.held_on || String(p.content || '').slice(0,65) || p.id)}</option>)}</select>:<input name={field.key} type={field.type==='date'?'date':'text'} defaultValue={initial[field.key]} required={field.required} maxLength={20000} className={inputClass} />}</label>;
    })}
    <button type='submit' disabled={pending} aria-busy={pending || undefined} className={solidBtn}>{pending?'Salvando':`Salvar ${row?'alterações':kind==='note'?'observação privada':'rascunho'}`}</button>
    <Toast result={result} onClose={()=>setResult(null)} />
  </form>;
}

function LearningStats({data}: {data:PedagogyData}) {
  const originals=data.production.filter(p=>!p.revision_of);
  const today=new Date();
  const months=Array.from({length:12},(_,i)=>{const date=new Date(today.getFullYear(),today.getMonth()-11+i,1);const month=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;return {month,sessions:data.session.filter(s=>String(s.held_on).startsWith(month)).length,productions:originals.filter(p=>String(p.occurred_on).startsWith(month)).length};});
  return <div className="grid gap-6 lg:grid-cols-2"><Card><CardHeader title="Encontros e produções por mês" description="Últimos 12 meses. Inclui rascunhos; versões corrigidas não são contadas como novas produções." /><MonthlyBars data={months} /></Card><Card><CardHeader title="Produções por tipo" description="Inclui rascunhos. As cores representam tipos, não notas." /><ProductionKindBars data={data} /></Card><Card><CardHeader title="Publicação" /><div className="space-y-4"><Split label="Encontros" done={data.session.filter(s=>s.status==='published').length} total={data.session.length} doneLabel="publicados" restLabel="não publicados" /><Split label="Produções" done={originals.filter(p=>p.status==='published').length} total={originals.length} doneLabel="publicadas" restLabel="não publicadas" /></div></Card></div>;
}

function ProductionKindBars({ data }: { data: PedagogyData }) {
  const originals = data.production.filter((row) => !row.revision_of);
  const items = Object.entries(productionKindLabel)
    .map(([kind, label]) => ({ kind: kind as keyof typeof kindColor, label, value: originals.filter((row) => row.kind === kind).length }))
    .filter((item) => item.value > 0);
  if (!items.length) return <p className='text-[0.9rem] text-[#5a5370]'>Nenhuma produção registrada ainda.</p>;
  const max = Math.max(...items.map((item) => item.value));
  return <ul className='space-y-3.5'>
    {items.map(({ kind, label, value }) => <li key={kind}>
      <div className='mb-1.5 flex items-center justify-between gap-3 text-[0.86rem]'>
        <span className='flex items-center gap-2 font-semibold text-[#241b3a]'><span aria-hidden className='size-2.5 shrink-0 rounded-full' style={{ backgroundColor: kindColor[kind] }} />{label}</span>
        <span className='tabular-nums text-[#5a5370]'>{value} · {Math.round(value / originals.length * 100)}%</span>
      </div>
      <div className='h-2 overflow-hidden rounded-full bg-[#efebf7]' role='img' aria-label={`${label}: ${value} de ${originals.length} produções`}>
        <div className='h-full rounded-full' style={{ width: `${value / max * 100}%`, backgroundColor: kindColor[kind] }} />
      </div>
    </li>)}
  </ul>;
}
