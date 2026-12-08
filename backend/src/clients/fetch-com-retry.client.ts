const TEMPOS_LIMITE_MS = [120_000, 90_000, 60_000] as const;
const ATRASO_ENTRE_TENTATIVAS_MS = 10_000;
const MAX_TENTATIVAS = TEMPOS_LIMITE_MS.length;

// 502/503/504 normalmente indicam cold start do Render (instância subindo):
// o proxy responde antes do app estar pronto. Vale insistir por mais tempo.
const STATUS_TRANSITORIOS = new Set([502, 503, 504]);
const MAX_TENTATIVAS_TRANSITORIAS = 8;
const ATRASO_TRANSITORIO_MS = 12_000;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function combinarSinais(sinalA: AbortSignal, sinalB: AbortSignal): AbortSignal {
  if (typeof AbortSignal.any === 'function') {
    return AbortSignal.any([sinalA, sinalB]);
  }
  const controlador = new AbortController();
  const abortar = () => controlador.abort();
  if (sinalA.aborted || sinalB.aborted) {
    controlador.abort();
    return controlador.signal;
  }
  sinalA.addEventListener('abort', abortar);
  sinalB.addEventListener('abort', abortar);
  return controlador.signal;
}

export async function fetchComRetry(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  let ultimoErro: unknown;
  const inicioTotal = Date.now();

  let tentativasTransitorias = 0;

  for (let tentativa = 0; ; tentativa++) {
    const numeroTentativa = tentativa + 1;
    const timeoutMs = TEMPOS_LIMITE_MS[Math.min(tentativa, MAX_TENTATIVAS - 1)];
    const inicioTentativa = Date.now();
    console.log(`[RETRY] ${new Date().toISOString()} - tentativa ${numeroTentativa}; decorrido=${Date.now() - inicioTotal}ms; url=${url}; timeout=${timeoutMs}ms`);
    const controlador = new AbortController();
    const timeoutId = setTimeout(() => controlador.abort(), timeoutMs);

    const sinalExterno = init.signal;
    const sinal = sinalExterno
      ? combinarSinais(sinalExterno, controlador.signal)
      : controlador.signal;

    try {
      const resposta = await fetch(url, { ...init, signal: sinal });
      clearTimeout(timeoutId);

      if (STATUS_TRANSITORIOS.has(resposta.status) && tentativasTransitorias < MAX_TENTATIVAS_TRANSITORIAS) {
        tentativasTransitorias++;
        console.log(`[RETRY] ${new Date().toISOString()} - status ${resposta.status} (serviço acordando/cold start); aguardando ${ATRASO_TRANSITORIO_MS}ms; transitorias=${tentativasTransitorias}/${MAX_TENTATIVAS_TRANSITORIAS}`);
        await esperar(ATRASO_TRANSITORIO_MS);
        continue;
      }

      console.log(`[RETRY] ${new Date().toISOString()} - resposta; tentativa=${numeroTentativa}; decorrido=${Date.now() - inicioTotal}ms; status=${resposta.status}`);
      return resposta;
    } catch (erro) {
      clearTimeout(timeoutId);
      ultimoErro = erro;
      console.log(`[RETRY] Erro na tentativa ${numeroTentativa} após ${Date.now() - inicioTentativa}ms`, erro instanceof Error ? erro.stack : erro);
      if (tentativa >= MAX_TENTATIVAS - 1) break;
      await esperar(ATRASO_ENTRE_TENTATIVAS_MS);
    }
  }

  console.log(`[RETRY] Todas as ${MAX_TENTATIVAS} tentativas falharam após ${Date.now() - inicioTotal}ms`, ultimoErro instanceof Error ? ultimoErro.stack : ultimoErro);
  throw ultimoErro;
}
