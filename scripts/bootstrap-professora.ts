/**
 * Cria (ou promove) a conta da professora/administradora. É o ÚNICO jeito de alguém virar
 * "teacher": o papel nunca vem do navegador nem de metadados do usuário.
 *
 *   npm run bootstrap:professora -- vanessa@exemplo.com "Vanessa Mendes"
 *
 * Precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY (em .env.local). Envia o convite por
 * e-mail; ao aceitar, a professora cria a senha em /definir-senha.
 */
import { createClient } from "@supabase/supabase-js";

const [email, ...nameParts] = process.argv.slice(2);
const fullName = nameParts.join(" ").trim();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

if (!email || !email.includes("@") || !fullName) {
  console.error('Uso: npm run bootstrap:professora -- email@exemplo.com "Nome Completo"');
  process.exit(1);
}
if (!url || !secret) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local (ver docs/BACKEND.md).");
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });

// 1) garante a conta no Auth (convite por e-mail). Se já existir, segue para a promoção.
const invite = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/auth/confirm` });
if (invite.error && !/already|registered/i.test(invite.error.message)) {
  console.error("Falha ao convidar:", invite.error.message);
  process.exit(1);
}

// 2) promove o perfil (o gatilho do banco criou o perfil como "student")
const { data: profile, error } = await admin
  .from("profiles")
  .update({ role: "teacher", full_name: fullName })
  .eq("email", email)
  .select("id, role")
  .maybeSingle();

if (error || !profile) {
  console.error("Conta criada, mas não consegui promover o perfil:", error?.message ?? "perfil não encontrado");
  process.exit(1);
}

console.log(`Pronto: ${email} agora é professora (${profile.id}). ${invite.error ? "A conta já existia." : "Convite enviado por e-mail."}`);
