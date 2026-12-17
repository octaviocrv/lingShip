import 'server-only';
import { requireRole } from '../auth/session';
import { createClient } from '../supabase/server';
import { signPaths } from './storage';
import { timed } from '../perf';
import type { PedagogyData, PedagogyRow, StudentProfile } from '@/features/platform/teacher/pedagogy-model';

export async function getPedagogy(studentId: string): Promise<PedagogyData & {goal:string;focus:string;profile:StudentProfile|null}> {
  const session = await requireRole('teacher');
  if (session.demo) return { session: [], production: [], note: [], reference: [], milestone: [], photo: [], history: [], goal: '', focus: '', profile: null };
  const db = await createClient();
  const tables = {session:'sessions',production:'productions',note:'teacher_notes',reference:'study_references',milestone:'learning_milestones',photo:'student_media',history:'production_history'} as const;
  const out = {} as PedagogyData;
  const entries = Object.entries(tables);
  const results = await Promise.all(entries.map(async ([key, table]) => {
    const result = await timed(`ficha.${table}`, db.from(table).select('*').eq('student_id',studentId).order(key === 'history'?'changed_at':'created_at',{ascending:false}));
    return { key, table, ...result };
  }));
  for(const {key,table,data,error} of results) {
    if(error) throw new Error(`Não foi possível carregar ${table}: ${error.message}`);
    out[key as keyof PedagogyData] = data as PedagogyRow[];
  }
  const signed = await signPaths(db,'student-media',out.photo.map(p=>String(p.storage_path)));
  out.photo = out.photo.map(p=>({...p,url:signed.get(String(p.storage_path)) ?? null}));
  const {data,error} = await db.from('students').select('goal,current_focus,full_name,display_name,email,phone,is_minor,status,started_on,occupation,profile_id').eq('id',studentId).single();
  if(error) throw new Error('Não foi possível carregar o perfil pedagógico.');
  return {...out,goal:data.goal ?? '',focus:data.current_focus ?? '',profile:{fullName:data.full_name,displayName:data.display_name,email:data.email,phone:data.phone,isMinor:data.is_minor,status:data.status,startedOn:data.started_on,occupation:data.occupation,hasAccount:Boolean(data.profile_id)}};
}
