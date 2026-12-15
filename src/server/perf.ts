import "server-only";

/**
 * Mede quanto tempo uma etapa do servidor leva e registra no log (Vercel → Logs) quando
 * `PERF_LOG=1`. Sem a variável não faz nada além de executar. Serve para achar a consulta
 * lenta antes de otimizar.
 */
export async function timed<T>(label: string, work: PromiseLike<T> | (() => PromiseLike<T>)): Promise<T> {
  if (process.env.PERF_LOG !== "1") return typeof work === "function" ? work() : work;
  const start = performance.now();
  try {
    return await (typeof work === "function" ? work() : work);
  } finally {
    console.log(`[perf] ${label} ${Math.round(performance.now() - start)}ms`);
  }
}
