'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import type { ContentItem } from '@/domain/types';
import { productionKindLabel, referenceKindLabel } from '@/domain/types';
import { routes } from '@/config/routes';
import { dateBR } from '@/lib/format';
import { Card, CardHeader, Pill, Btn } from '../components/ui';
import { inputClass, textareaClass } from '../components/form-styles';
import { Toast, useAction } from '../courses/use-action';
import { FileUpload } from '../courses/file-upload';
import { NewContent } from '../contents/new-content-form';
import { LessonsTab } from '../lessons/teacher-lessons';
import type { LessonConfig } from '@/server/repositories/lessons';
import type { StudentFlashcards } from '@/server/repositories/flashcards';
import { FlashcardsTab } from '../flashcards/teacher-flashcards';
import { pedagogyFields, pedagogyLabel, type PedagogyData, type PedagogyKind, type PedagogyRow, type StudentProfile } from './pedagogy-model';
import { StudentProfileForm } from './student-profile-form';
import { deletePedagogy, prepareStudentPhoto, publishPedagogy, registerStudentPhoto, saveLearningProfile, savePedagogy } from './pedagogy-actions';
import { ProductionCard } from '../student/journey/production-card';
import { Comparison } from '../student/journey/comparison';
import { BarList, MonthlyBars, Split } from '../admin/ui';
import type { ProductionRow } from '@/server/repositories/students';

// Conversão local: importar somente o tipo do repositório; o módulo de servidor não vai para o cliente.
function production(row: PedagogyRow) {
  return {id:row.id,kind:row.kind as ProductionRow['kind'],title:row.title as string|null,content:String(row.content),occurredOn:row.occurred_on as string|null,status:row.status as 'draft'|'published'|'archived',source:row.source as 'teacher'|'student'|'import',sessionId:row.session_id as string|null,revisionOf:row.revision_of as string|null,revisionNote:row.revision_note as string|null,tags:(row.tags ?? []) as string[],referenceId:row.reference_id as string|null,position:Number(row.position ?? 0)};
}
const tabs = [['visao','Visão geral'],['aulas','Aulas'],['encontros','Encontros'],['materiais','Materiais e atividades'],['revisao','Revisão'],['evolucao','Evolução']] as const;

export function PedagogyPanel({studentId,data,contents,lessons,flashcards,tab='visao'}: {studentId:string;data:PedagogyData & {goal:string;focus:string;profile:StudentProfile|null};contents:ContentItem[];lessons:LessonConfig;flashcards:StudentFlashcards;tab?:string}) {
  const [active, setActive] = useState(tabs.find(([key]) => key === tab)?.[0] ?? 'visao');
  const {run,pending,result,setResult} = useAction();
  const [goal,setGoal] = useState(data.goal);
  const [focus,setFocus] = useState(data.focus);
  const records = (kind:PedagogyKind,rows=data[kind]) => rows.map(row=><RecordEditor key={row.id} kind={kind} row={row} studentId={studentId} data={data} />);
  const photoUpload = (sessionId:string|null) => <FileUpload kind="cover" bucket="student-media" label="Adicionar foto (até 10 MB)" prepare={file=>prepareStudentPhoto(studentId,file)} onUploaded={file=>registerStudentPhoto(studentId,sessionId,file)} />;
  return <div className="space-y-6">
    <nav aria-label="Ficha pedagógica" className="sticky -top-6 z-10 -mx-6 -mt-6 flex gap-6 overflow-x-auto border-b border-[#e6e1f0] bg-white px-6">
      {tabs.map(([key, label]) => (
        <button key={key} type="button" onClick={() => setActive(key)} aria-pressed={active === key}
          className={`inline-flex h-12 shrink-0 cursor-pointer items-center whitespace-nowrap border-b-[3px] text-[0.9rem] outline-none transition-colors focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-[#8b6be8] ${active === key ? 'border-[#5b2bd0] font-bold text-[#241b3a]' : 'border-transparent font-semibold text-[#5a5370] hover:text-[#241b3a]'}`}>
          {label}
        </button>
      ))}
    </nav>
    {active==='visao' && <>
      <Card><CardHeader title="Objetivo e foco atual" /><form className="space-y-4" onSubmit={e=>{e.preventDefault();run(()=>saveLearningProfile(studentId,{goal,currentFocus:focus}));}}><label className="block text-sm">Objetivo combinado<textarea className={textareaClass} rows={3} value={goal} maxLength={4000} onChange={e=>setGoal(e.target.value)} /></label><label className="block text-sm">Foco atual<textarea className={textareaClass} rows={3} value={focus} maxLength={4000} onChange={e=>setFocus(e.target.value)} /></label><Btn type="submit" loading={pending}>Salvar objetivo e foco</Btn></form></Card>
      {data.profile && <StudentProfileForm studentId={studentId} profile={data.profile} />}
      <Card><CardHeader title="Observações privadas" description="Somente a professora pode consultar. Estas observações nunca são publicadas." /><NewRecord kind="note" studentId={studentId} data={data} />{records('note')}</Card>
    </>}
    {active==='aulas' && <LessonsTab studentId={studentId} config={lessons} />}
    {active==='encontros' && <>
      <Card><CardHeader title="Encontros" description="Registre a data e adicione texto, fotos ou produções conforme precisar. Os registros começam como rascunho." /><NewRecord kind="session" studentId={studentId} data={data} /></Card>
      {[...data.session].sort((a,b)=>String(b.held_on).localeCompare(String(a.held_on))).map(row=><Card key={row.id}><CardHeader title={`${dateBR(String(row.held_on))}${row.title?' · '+row.title:''}`} /><RecordEditor kind="session" row={row} studentId={studentId} data={data} contents={contents.filter(c=>c.sessionId===row.id)} />{row.summary && <p className="my-4 whitespace-pre-line text-sm leading-relaxed">{String(row.summary)}</p>}<div className="my-4 flex flex-wrap gap-3"><NewRecord kind="production" studentId={studentId} data={data} defaults={{session_id:row.id,occurred_on:String(row.held_on)}} />{photoUpload(row.id)}</div>{records('production',data.production.filter(p=>p.session_id===row.id && !p.revision_of))}{records('photo',data.photo.filter(p=>p.session_id===row.id))}</Card>)}
      <Card><CardHeader title="Produções sem encontro" description="Também permanecem aqui os registros desvinculados de encontros excluídos." /><NewRecord kind="production" studentId={studentId} data={data} />{records('production',data.production.filter(p=>!p.session_id && !p.revision_of))}</Card>
      <Card><CardHeader title="Fotos sem encontro" />{photoUpload(null)}{records('photo',data.photo.filter(p=>!p.session_id))}</Card>
    </>}
    {active==='materiais' && <Card><CardHeader title="Materiais e atividades individuais" description="Exclusivos deste aluno. Use o editor para adicionar arquivos, links, prazos e consultar entregas." /><NewContent studentId={studentId} /><ul className="mt-5 space-y-3">{contents.map(item=><li key={item.id} className="rounded-tile border border-hairline p-4"><Link className="font-semibold text-purple" replace scroll={false} href={routes.platform.teacher.studentDetails(studentId, 'materiais', item.id)}>{item.title}</Link><p className="mt-1 text-sm text-muted">{item.type==='material'?'Material':'Atividade'} · {item.status==='published'?'Publicado':'Rascunho'} · {item.attachments.length} arquivos{item.type==='activity'?` · ${item.deliveries} entregas`:''}</p></li>)}</ul>{!contents.length && <p className="mt-4 text-sm text-muted">Nenhum conteúdo individual cadastrado.</p>}</Card>}
    {active==='revisao' && <FlashcardsTab studentId={studentId} data={flashcards} sessions={[...data.session].sort((a,b)=>String(b.held_on).localeCompare(String(a.held_on))).map(row=>({id:row.id,label:`${dateBR(String(row.held_on))}${row.title?' · '+row.title:''}`}))} />}
    {active==='evolucao' && <>
      <LearningStats data={data} />
      <Card><CardHeader title="Marcos de evolução" /><NewRecord kind="milestone" studentId={studentId} data={data} />{records('milestone')}</Card>
      <Card><CardHeader title="Leituras, vídeos e referências" /><NewRecord kind="reference" studentId={studentId} data={data} />{records('reference')}</Card>
      {data.production.filter(p=>!p.revision_of && p.occurred_on).length>1 && <Card><CardHeader title="Comparar produções" /><Comparison items={data.production.filter(p=>!p.revision_of && p.occurred_on).map(p=>({id:p.id,date:String(p.occurred_on),form:productionKindLabel[p.kind as keyof typeof productionKindLabel],sessionTitle:p.title as string|null,content:String(p.content),words:String(p.content).trim().split(/\s+/).length}))} initial={[data.production.filter(p=>!p.revision_of && p.occurred_on)[0].id,data.production.filter(p=>!p.revision_of && p.occurred_on).at(-1)!.id]} /></Card>}
    </>}
    <Toast result={result} onClose={()=>setResult(null)} />
  </div>;
}

function NewRecord(props: {kind:PedagogyKind;studentId:string;data:PedagogyData;defaults?:Record<string,string>}) {
  const [open,setOpen] = useState(false);
  return <div className="my-3"><Btn size="sm" variant="soft" onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'Cancelar':props.defaults?.revision_of?'Adicionar correção':`Adicionar ${pedagogyLabel[props.kind].toLowerCase()}`}</Btn>{open && <Editor {...props} onSaved={()=>setOpen(false)} />}</div>;
}

function RecordEditor({kind,row,studentId,data,contents=[]}: {kind:PedagogyKind;row:PedagogyRow;studentId:string;data:PedagogyData;contents?:ContentItem[]}) {
  const {run,pending,result,setResult} = useAction();
  const revisions = kind==='production' ? data.production.filter(p=>p.revision_of===row.id):[];
  return <article className="my-4 min-w-0 space-y-3 rounded-tile border border-hairline p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-midnight">{String(row.title || row.topic || row.caption || pedagogyLabel[kind])}</strong>{kind!=='note' && <Pill tone={row.status==='published'?'success':'warning'}>{row.status==='published'?'Publicado':'Rascunho'}</Pill>}</div>
    {contents.length>0 && <ul className="space-y-2">{contents.map(c=><li key={c.id}><Link className="text-sm font-semibold text-purple" replace scroll={false} href={routes.platform.teacher.studentDetails(studentId, 'materiais', c.id)}>{c.type==='material'?'Material':'Atividade'}: {c.title}</Link></li>)}</ul>}
    {kind==='production' && <ProductionCard production={production(row)} revisions={revisions.map(production)} />}
    {kind==='photo' && row.url && <a href={String(row.url)} target="_blank" rel="noreferrer"><Image src={String(row.url)} unoptimized width={640} height={480} alt={String(row.caption || 'Foto do caderno')} className="h-auto max-h-72 max-w-full rounded-tile object-contain" /></a>}
    {(kind==='note' || kind==='milestone' || kind==='reference') && <p className="whitespace-pre-line text-sm leading-relaxed">{String(row.body || row.note || '')}</p>}
    <details><summary className="cursor-pointer text-sm font-semibold text-purple">Editar {pedagogyLabel[kind].toLowerCase()}</summary><Editor kind={kind} row={row} studentId={studentId} data={data} /></details>
    <div className="flex flex-wrap gap-2">
      {kind!=='note' && <Btn size="sm" variant="secondary" loading={pending} onClick={()=>run(()=>publishPedagogy(studentId,kind,row.id,row.status!=='published'))}>{row.status==='published'?'Despublicar':'Publicar'}</Btn>}
      <Btn size="sm" variant="ghost" disabled={pending} onClick={()=>{if(window.confirm(kind==='session'?'Excluir somente este encontro? Produções, imagens, materiais e atividades serão preservados sem vínculo.':`Excluir definitivamente este registro${kind==='production'?' e seu histórico de transcrições':''}? Esta ação não pode ser desfeita.`)) run(()=>deletePedagogy(studentId,kind,row.id));}}>Excluir</Btn>
    </div>
    {kind==='production' && <>
      <NewRecord kind="production" studentId={studentId} data={data} defaults={{revision_of:row.id,session_id:String(row.session_id || ''),occurred_on:String(row.occurred_on || ''),kind:String(row.kind),revision_note:'Correção da Vanessa'}} />
      {revisions.map(r=><details key={r.id}><summary className="cursor-pointer text-sm text-purple">Administrar versão: {String(r.revision_note || 'Correção')}</summary><Editor kind="production" row={r} studentId={studentId} data={data} /><Btn size="sm" variant="secondary" onClick={()=>run(()=>publishPedagogy(studentId,'production',r.id,r.status!=='published'))}>{r.status==='published'?'Despublicar correção':'Publicar correção'}</Btn><Btn size="sm" variant="ghost" onClick={()=>{if(window.confirm('Excluir definitivamente esta correção e seu histórico? O original será preservado.')) run(()=>deletePedagogy(studentId,'production',r.id));}}>Excluir correção</Btn></details>)}
      <details><summary className="cursor-pointer text-sm text-muted">Histórico de transcrições</summary>{data.history.filter(h=>h.production_id===row.id || revisions.some(r=>r.id===h.production_id)).map(h=><div key={h.id} className="mt-2 rounded bg-canvas p-3 text-sm"><p className="text-xs text-muted">{String(h.changed_at)} · {h.production_id===row.id?'Original':'Correção'}</p><p className="whitespace-pre-line">{String(h.content)}</p></div>)}</details>
    </>}
    <Toast result={result} onClose={()=>setResult(null)} />
  </article>;
}

function Editor({kind,row,studentId,data,defaults={},onSaved}: {kind:PedagogyKind;row?:PedagogyRow;studentId:string;data:PedagogyData;defaults?:Record<string,string>;onSaved?:()=>void}) {
  const {run,pending,result,setResult} = useAction();
  const initial = Object.fromEntries(pedagogyFields[kind].map(f=>[f.key,Array.isArray(row?.[f.key])?(row[f.key] as string[]).join(', '):String(row?.[f.key] ?? defaults[f.key] ?? (f.key==='kind'?(kind==='reference'?'book':'writing'):''))]));
  return <form className="my-4 space-y-3 rounded-tile bg-canvas/50 p-4" onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;run(()=>savePedagogy(studentId,kind,row?.id ?? null,values),onSaved);}}>
    {pedagogyFields[kind].map(field=>{
      const relation = field.type==='session'?data.session:field.type==='production'?data.production.filter(p=>!p.revision_of && p.id!==row?.id):field.type==='reference'?data.reference:field.type==='photo'?data.photo:null;
      const types = kind==='reference'?referenceKindLabel:productionKindLabel;
      return <label key={field.key} className="block text-sm text-ink">{field.label}{field.type==='textarea'?<textarea name={field.key} defaultValue={initial[field.key]} required={field.required} maxLength={20000} rows={5} className={textareaClass} />:relation || field.type==='kind'?<select name={field.key} defaultValue={initial[field.key]} className={inputClass} required={field.required}>{field.type!=='kind' && <option value="">Sem vínculo</option>}{field.type==='kind'?Object.entries(types).map(([value,label])=><option value={value} key={value}>{label}</option>):relation?.map(p=><option key={p.id} value={p.id}>{String(p.title || p.held_on || String(p.content || '').slice(0,65) || p.id)}</option>)}</select>:<input name={field.key} type={field.type==='date'?'date':'text'} defaultValue={initial[field.key]} required={field.required} maxLength={20000} className={inputClass} />}</label>;
    })}
    <Btn size="sm" type="submit" loading={pending}>Salvar {row?'alterações':kind==='note'?'observação privada':'rascunho'}</Btn>
    <Toast result={result} onClose={()=>setResult(null)} />
  </form>;
}

function LearningStats({data}: {data:PedagogyData}) {
  const originals=data.production.filter(p=>!p.revision_of);
  const today=new Date();
  const months=Array.from({length:12},(_,i)=>{const date=new Date(today.getFullYear(),today.getMonth()-11+i,1);const month=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;return {month,sessions:data.session.filter(s=>String(s.held_on).startsWith(month)).length,productions:originals.filter(p=>String(p.occurred_on).startsWith(month)).length};});
  return <div className="grid gap-6 lg:grid-cols-2"><Card><CardHeader title="Encontros e produções por mês" description="Últimos 12 meses. Versões corrigidas não são contadas como novas produções." /><MonthlyBars data={months} /></Card><Card><CardHeader title="Produções por tipo" /><BarList items={Object.entries(productionKindLabel).map(([kind,label])=>({label,value:originals.filter(p=>p.kind===kind).length})).filter(i=>i.value>0)} /></Card><Card><CardHeader title="Publicação" /><div className="space-y-4"><Split label="Encontros" done={data.session.filter(s=>s.status==='published').length} total={data.session.length} doneLabel="publicados" restLabel="não publicados" /><Split label="Produções" done={originals.filter(p=>p.status==='published').length} total={originals.length} doneLabel="publicadas" restLabel="não publicadas" /></div></Card></div>;
}
