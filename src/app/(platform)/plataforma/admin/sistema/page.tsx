import type { Metadata } from "next";
import { supabaseEnv } from "@/config/env";
import { AdminSystemView } from "@/features/platform/admin/system";
import { requireAdmin } from "@/server/auth/session";
import { getAuthPublicSettings, getSecurityReport, hasSecretKey } from "@/server/repositories/admin";

export const metadata: Metadata = { title: "Sistema · Administração" };

/** Quantidade de arquivos em supabase/migrations. Atualizar ao criar uma migração nova. */
const EXPECTED_MIGRATIONS = 6;

export default async function Page() {
  await requireAdmin();
  const [security, auth] = await Promise.all([getSecurityReport(), getAuthPublicSettings()]);
  return (
    <AdminSystemView
      security={security}
      auth={auth}
      secretKey={hasSecretKey()}
      projectHost={supabaseEnv ? new URL(supabaseEnv.url).host : "—"}
      expectedMigrations={EXPECTED_MIGRATIONS}
    />
  );
}
