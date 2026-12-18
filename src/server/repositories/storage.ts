import "server-only";
import { createClient } from "../supabase/server";

export type Client = Awaited<ReturnType<typeof createClient>>;

const SIGNED_URL_SECONDS = 60 * 60 * 3;

/** Gera URLs assinadas de vários arquivos de uma vez: caminho -> URL. `download` mapeia caminho -> nome para forçar o download. */
export async function signPaths(supabase: Client, bucket: string, paths: string[], download?: Map<string, string>): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  const out = new Map<string, string>();
  if (!unique.length) return out;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, SIGNED_URL_SECONDS);
  for (const item of data ?? []) {
    if (!item.path || !item.signedUrl) continue;
    const name = download?.get(item.path);
    out.set(item.path, name ? `${item.signedUrl}&download=${encodeURIComponent(name)}` : item.signedUrl);
  }
  return out;
}
