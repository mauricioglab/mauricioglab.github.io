// Fetch con timeout y un reintento para las consultas a Supabase durante el build.
// Si la base no responde, el build tiene que fallar en vez de publicar valores por defecto.
const ATTEMPT_TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 2;

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
    const callerSignal = init?.signal;
    let onAbort: (() => void) | undefined;

    if (callerSignal) {
      if (callerSignal.aborted) controller.abort();
      else {
        onAbort = () => controller.abort();
        callerSignal.addEventListener('abort', onAbort, { once: true });
      }
    }

    try {
      const res = await fetch(input, { ...init, signal: controller.signal });
      const retriable = res.status === 408 || res.status === 429 || res.status >= 500;
      if (!retriable || attempt === MAX_ATTEMPTS) return res;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastError = e;
      if (attempt === MAX_ATTEMPTS) throw e;
    } finally {
      clearTimeout(timer);
      if (callerSignal && onAbort) callerSignal.removeEventListener('abort', onAbort);
    }

    await esperar(300 * attempt);
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
