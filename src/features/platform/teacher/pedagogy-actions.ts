'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/server/auth/session';
import { createClient } from '@/server/supabase/server';
import { routes } from '@/config/routes';
import type { ActionState } from '@/domain/types';
import { pedagogyFields, type PedagogyKind } from './pedagogy-model';
import type { PreparedUpload } from '../courses/actions';

const tables = {session:'sessions',production:'productions',note:'teacher_notes',reference:'study_references',milestone:'learning_milestones',photo:'student_media'} as const;
const uuid = z.uuid();
const kinds = z.enum(['session','production','note','reference','milestone','photo']);
const fail = (message: string): NonNullable<ActionState> => ({ok:false,message});
const text = z.string().max(20000);
async function context(studentId: string) {
  const session = await requireRole('teacher');
  if (session.demo || !uuid.safeParse(studentId).success) throw new Error('Aluno inválido.');
  const db = await createClient();
  const {data,error} = await db.from('students').select('id').eq('id',studentId).single();
  if(error || !data) throw new Error('Aluno não encontrado.');
  return {session,db};
}
function refresh(studentId: string) {
  revalidatePath(routes.platform.teacher.student(studentId));
  revalidatePath(routes.platform.teacher.students);
  revalidatePath(routes.platform.teacher.home);
  revalidatePath(routes.platform.student.home);
  revalidatePath(routes.platform.student.journey);
}

export async function savePedagogy(studentId: string, kind: PedagogyKind, recordId: string | null, input: Record<string,string>): Promise<NonNullable<ActionState>> {
  try {
    if(!kinds.safeParse(kind).success || (recordId && !uuid.safeParse(recordId).success)) return fail('Registro inválido.');
    if(kind === 'milestone' || kind === 'reference') return fail('Este registro é exibido automaticamente no percurso do aluno.');
    const {db,session} = await context(studentId);
    const patch: Record<string, unknown> = {};
    for(const field of pedagogyFields[kind]) {
      const value = text.parse(input[field.key] ?? '');
      if(field.required && !value.trim()) return fail(`Preencha ${field.label}.`);
      if(field.type === 'date' && value) z.iso.date().parse(value);
      if(['session','production','reference','photo'].includes(field.type ?? '') && value) uuid.parse(value);
      patch[field.key] = field.key === 'tags' ? value.split(',').map(v=>v.trim()).filter(Boolean) : value || null;
    }
    if(kind === 'production') {
      z.enum(['speaking','writing','retelling','listening','storytelling','argument','other']).parse(patch.kind);
      if(patch.revision_of === recordId && recordId) return fail('Escolha outra produção original.');
    }
    if(kind === 'photo' && !recordId) return fail('Envie uma foto primeiro.');
    const query = recordId
      ? db.from(tables[kind]).update(patch).eq('id',recordId).eq('student_id',studentId)
      : db.from(tables[kind]).insert({...patch,student_id:studentId,created_by:session.userId,...(kind !== 'note' ? {status:'draft',source:'teacher'} : {})});
    const {error,data} = await query.select('id').single();
    if(error || !data) return fail('Não foi possível salvar. Confira os vínculos e tente novamente.');
    refresh(studentId);
    return {ok:true,message:'Registro salvo.'};
  } catch { return fail('Não foi possível salvar. Confira os campos e tente novamente.'); }
}

export async function publishPedagogy(studentId: string, kind: PedagogyKind, recordId: string, published: boolean): Promise<NonNullable<ActionState>> {
  if(!kinds.safeParse(kind).success || kind === 'note' || kind === 'milestone' || kind === 'reference' || !uuid.safeParse(recordId).success || typeof published !== 'boolean') return fail('Ação inválida.');
  const {db} = await context(studentId);
  const {error} = await db.from(tables[kind]).update({status:published?'published':'draft'}).eq('id',recordId).eq('student_id',studentId).select('id').single();
  if(error) return fail('Não foi possível alterar a publicação.');
  refresh(studentId);
  return {ok:true,message:published?'Publicado para o aluno.':'Voltou para rascunho.'};
}

export async function deletePedagogy(studentId: string, kind: PedagogyKind, recordId: string): Promise<NonNullable<ActionState>> {
  if(!kinds.safeParse(kind).success || kind === 'milestone' || kind === 'reference' || !uuid.safeParse(recordId).success) return fail('Registro inválido.');
  const {db} = await context(studentId);
  if(kind === 'session' || kind === 'production') {
    const {error} = await db.rpc(kind === 'session' ? 'delete_student_session':'delete_student_production',kind === 'session'?{p_student:studentId,p_session:recordId}:{p_student:studentId,p_production:recordId});
    if(error) return fail(kind === 'production' ? 'Não foi possível excluir. Exclua separadamente as versões corrigidas antes do original.':'Não foi possível excluir o encontro.');
  } else {
    // Primeiro remove o arquivo privado; em caso de falha, preserva o registro para tentar de novo.
    if(kind === 'photo') {
      const {data} = await db.from('student_media').select('storage_path').eq('id',recordId).eq('student_id',studentId).single();
      if(!data) return fail('Foto não encontrada.');
      const {error} = await db.storage.from('student-media').remove([data.storage_path]);
      if(error) return fail('Não foi possível remover o arquivo.');
    }
    const {error} = await db.from(tables[kind]).delete().eq('id',recordId).eq('student_id',studentId).select('id').single();
    if(error) return fail('Não foi possível excluir o registro.');
  }
  refresh(studentId);
  return {ok:true,message:kind === 'session'?'Encontro excluído. Produções, fotos, materiais e atividades foram preservados.':'Registro excluído definitivamente.'};
}

export async function saveLearningProfile(studentId: string, input: {goal:string;currentFocus:string}): Promise<NonNullable<ActionState>> {
  const {db} = await context(studentId);
  const schema = z.object({goal:z.string().max(4000),currentFocus:z.string().max(4000)});
  const parsed = schema.safeParse(input);
  if(!parsed.success) return fail('Use até 4.000 caracteres por campo.');
  const {error} = await db.from('students').update({goal:input.goal || null,current_focus:input.currentFocus || null}).eq('id',studentId).select('id').single();
  if(error) return fail('Não foi possível salvar o perfil.');
  refresh(studentId);
  return {ok:true,message:'Objetivo e foco atual salvos.'};
}

export async function prepareStudentPhoto(studentId: string, file: {name:string;size:number;mime:string}): Promise<PreparedUpload> {
  const {db} = await context(studentId);
  if(!['image/jpeg','image/png','image/webp'].includes(file.mime) || file.size <= 0 || file.size > 10485760) return {ok:false,message:'Envie JPG, PNG ou WebP de até 10 MB.'};
  const ext = file.mime === 'image/jpeg'?'jpg':file.mime === 'image/png'?'png':'webp';
  const path = `${studentId}/${randomUUID()}.${ext}`;
  const {data,error} = await db.storage.from('student-media').createSignedUploadUrl(path);
  if(error || !data) return {ok:false,message:'Não foi possível iniciar o envio.'};
  return {ok:true,path,token:data.token};
}
export async function registerStudentPhoto(studentId: string, sessionId: string | null, file: {path:string;name:string;size:number;mime:string}): Promise<NonNullable<ActionState>> {
  const {db,session} = await context(studentId);
  if(!file.path.startsWith(`${studentId}/`) || file.path.includes('..') || (sessionId && !uuid.safeParse(sessionId).success)) return fail('Arquivo inválido.');
  const {error} = await db.from('student_media').insert({student_id:studentId,session_id:sessionId,storage_path:file.path,caption:file.name.slice(0,200),status:'draft',source:'teacher',created_by:session.userId});
  if(error) { await db.storage.from('student-media').remove([file.path]); return fail('Não foi possível registrar a foto.'); }
  refresh(studentId);
  return {ok:true,message:'Foto adicionada como rascunho.'};
}
