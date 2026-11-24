"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";

const productionSchema = z.object({
  kind: z.enum(["speaking", "writing", "retelling", "listening", "storytelling", "other"]),
  content: z.string().trim().min(3, "Escreva um pouco mais antes de registrar.").max(20000, "Texto longo demais."),
});

/** O aluno registra uma produção no próprio percurso. O RLS garante que só entra no nome dele. */
export async function createProductionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireRole("student");
  if (session.demo) return { ok: false, message: "Modo demonstração: nada é salvo." };
  if (!session.studentId) return { ok: false, message: "Seu acesso ainda não está ligado a um cadastro. Fale com a Vanessa." };

  const parsed = productionSchema.safeParse({ kind: formData.get("kind") ?? "writing", content: formData.get("content") ?? "" });
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Confira o texto.";
    return { ok: false, message, fieldErrors: { content: message } };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("productions").insert({
    student_id: session.studentId,
    kind: parsed.data.kind,
    content: parsed.data.content,
    occurred_on: new Date().toISOString().slice(0, 10),
    source: "student",
    status: "published",
    created_by: session.userId,
  });
  if (error) return { ok: false, message: messages.error.saveFailed };

  revalidatePath(routes.platform.student.journey);
  return { ok: true, message: "Registrado no seu percurso." };
}
