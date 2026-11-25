import "server-only";
import { supabaseEnv } from "@/config/env";
import type { ProductionKind } from "@/domain/types";
import { createClient } from "../supabase/server";

/**
 * Métricas e operação (área administrativa). Tudo vem de FUNÇÕES do banco (migração
 * 20261124000000) que conferem `is_admin()` (papel admin) e devolvem agregados e metadados: contagens, datas,
 * status. Conteúdo de produções e anotações privadas nunca passam por aqui ("medir o percurso
 * sem vigiar o aluno", direção de montagem, seção XIV).
 */

export type MonthPoint = { month: string; sessions: number; productions: number };

export type AdminOverview = {
  generated_at: string;
  students: {
    total: number; active: number; paused: number; ended: number; minors: number;
    with_account: number; without_email: number; without_surname: number; without_goal: number;
  };
  students_stale: number;
  sessions: { total: number; published: number; draft: number; last_30d: number; last_90d: number; first_on: string | null; last_on: string | null };
  productions: {
    total: number; published: number; draft: number; with_session: number; undated: number;
    last_30d: number; by_student: number; words: number;
  };
  productions_by_kind: Partial<Record<ProductionKind, number>>;
  productions_by_source: Partial<Record<"import" | "student" | "teacher", number>>;
  consents: { granted: number; minors_without: number };
  assignments: { total: number; published: number };
  submissions: { total: number; reviewed: number; pending: number };
  materials: { total: number; published: number };
  users: { total: number; teachers: number; students: number; admins: number; signed_in_7d: number; signed_in_30d: number; never_signed_in: number };
  audit: { total: number; last_7d: number };
  monthly: MonthPoint[];
};

export type AdminStudent = {
  id: string;
  full_name: string;
  email: string | null;
  status: "active" | "paused" | "ended";
  is_minor: boolean;
  started_on: string | null;
  has_account: boolean;
  account_created_at: string | null;
  last_sign_in_at: string | null;
  has_goal: boolean;
  has_occupation: boolean;
  has_surname: boolean;
  has_consent: boolean;
  notes: number;
  sessions: number;
  sessions_30d: number;
  sessions_published: number;
  last_session_on: string | null;
  productions: number;
  productions_published: number;
  productions_by_student: number;
  last_production_on: string | null;
  words: number;
  by_kind: Partial<Record<ProductionKind, number>>;
  monthly: MonthPoint[];
};

export type AdminUser = {
  id: string;
  email: string;
  full_name: string;
  role: "student" | "teacher" | "admin";
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed: boolean;
  student_id: string | null;
  student_name: string | null;
};

export type AuditEvent = {
  id: number;
  at: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  entity: string;
  actor_name: string;
  actor_email: string | null;
  student_name: string | null;
};

export type SecurityReport = {
  tables: { name: string; rls: boolean; policies: number; open_policies: number }[];
  migrations: string[];
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(`Falha em ${fn}: ${error.message}`);
  return data as T;
}

export const getAdminOverview = () => rpc<AdminOverview>("admin_overview");
export const listAdminStudents = () => rpc<AdminStudent[]>("admin_students");
export const getAdminUsers = () => rpc<AdminUser[]>("admin_users");
export const getAuditEvents = (limit = 100) => rpc<AuditEvent[]>("admin_audit", { p_limit: limit });
export const getSecurityReport = () => rpc<SecurityReport>("admin_security");

export async function getAdminStudent(id: string): Promise<AdminStudent | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await rpc<AdminStudent[]>("admin_students", { p_id: id });
  return rows[0] ?? null;
}

/**
 * Configuração pública do Auth do projeto (endpoint aberto do Supabase): confirma de fora que o
 * cadastro livre está fechado. Falha de rede devolve null (a tela mostra "não verificado").
 */
export type AuthPublicSettings = { signupDisabled: boolean; emailEnabled: boolean; autoconfirm: boolean };

export async function getAuthPublicSettings(): Promise<AuthPublicSettings | null> {
  if (!supabaseEnv) return null;
  try {
    const response = await fetch(`${supabaseEnv.url}/auth/v1/settings`, {
      headers: { apikey: supabaseEnv.publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { disable_signup?: boolean; mailer_autoconfirm?: boolean; external?: { email?: boolean } };
    return {
      signupDisabled: json.disable_signup === true,
      emailEnabled: json.external?.email === true,
      autoconfirm: json.mailer_autoconfirm === true,
    };
  } catch {
    return null;
  }
}

/** Há chave secreta no servidor? (só o booleano; o valor nunca é lido nem exibido) */
export const hasSecretKey = () => Boolean(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Indicadores financeiros das aulas particulares (admin_finance: só agregados, sem nomes). */
export type AdminFinance = {
  generated_at: string;
  month: string;
  plans: {
    active_students: number;
    with_plan: number;
    monthly_expected: number;
    lessons_per_month: number;
    avg_lesson_price: number;
    min_lesson_price: number;
    max_lesson_price: number;
    by_period: Partial<Record<"monthly" | "quarterly" | "semiannual" | "annual", number>>;
  };
  price_bands: { weekly_lessons: number; lesson_price: number; students: number; lessons_per_month: number; monthly_fee: number }[];
  price_by_year: { year: number | null; students: number; avg_lesson_price: number }[];
  current: { paid_count: number; received: number; registered_due: number };
  open: { pending: number; overdue: number; amount: number };
  monthly: { month: string; received: number; due: number }[];
  schedule: { slots: number; weekly_hours: number; by_weekday: Partial<Record<string, number>> };
  contracts: { ending_60d: number; notice_due_30d: number; expired: number };
  recess: { starts_on: string; ends_on: string; label: string }[];
};

/** Uso da revisão espaçada (só agregados). null enquanto a migração 20261201000000 não foi aplicada. */
export type AdminReviewUsage = {
  cards: number;
  active_cards: number;
  due_today: number;
  students_with_cards: number;
  attempts_30d: number;
  good_30d: number;
  students_reviewing_30d: number;
};

export async function getAdminReviewUsage(): Promise<AdminReviewUsage | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_review_usage");
  if (error) return null;
  return data as AdminReviewUsage;
}

/** null enquanto a migração de mensalidades (que cria admin_finance) não foi aplicada no banco. */
export async function getAdminFinance(): Promise<AdminFinance | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_finance");
  if (error && ["PGRST202", "42883"].includes(error.code ?? "")) return null;
  if (error) throw new Error(`Falha em admin_finance: ${error.message}`);
  return data as AdminFinance;
}

/**
 * Evolução na visão geral: aulas realizadas (encontros registrados) e entregas de atividades
 * por mês, nos últimos `months` meses. Só contagens por data: nenhum texto é lido.
 */
export type ActivityTrend = { months: string[]; lessons: number[]; submissions: number[] };

export async function getActivityTrend(months = 6): Promise<ActivityTrend> {
  const now = new Date();
  const keys = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const from = `${keys[0]}-01`;
  const supabase = await createClient();
  const [sessions, submissions] = await Promise.all([
    supabase.from("sessions").select("held_on").gte("held_on", from),
    supabase.from("submissions").select("submitted_at").gte("submitted_at", from),
  ]);
  const count = (dates: (string | null)[]) => {
    const out: number[] = Array(months).fill(0);
    for (const date of dates) {
      const index = date ? keys.indexOf(date.slice(0, 7)) : -1;
      if (index >= 0) out[index] += 1;
    }
    return out;
  };
  return {
    months: keys,
    lessons: count((sessions.data ?? []).map((r) => r.held_on as string | null)),
    submissions: count((submissions.data ?? []).map((r) => r.submitted_at as string | null)),
  };
}
