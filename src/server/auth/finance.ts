import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "./session";
import { createClient } from "../supabase/server";

export const hasFinanceAccess = cache(async () => {
  const session = await requireRole("teacher");
  if (session.role !== "teacher") return false;
  const db = await createClient();
  const { data, error } = await db.rpc("can_manage_finance");
  if (error) throw new Error("Não foi possível verificar o acesso financeiro.");
  return data === true;
});

export async function requireFinance() {
  if (!(await hasFinanceAccess())) notFound();
  return createClient();
}

