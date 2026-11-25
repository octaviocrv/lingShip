import { requireRole } from "@/server/auth/session";
import { exportMyData } from "@/server/repositories/account";

/** Baixa a cópia dos dados do aluno logado (JSON). Só o que o RLS dele já permite ler. */
export async function GET() {
  const session = await requireRole("student");
  if (session.demo) return new Response("Modo demonstração: não há dados reais para baixar.", { status: 404 });
  const data = await exportMyData(session);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="meus-dados-lingship-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
