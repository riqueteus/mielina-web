import { RESSONANCIA_SERVICE_URL } from '../env';
import { fetchComRetry } from './fetch-com-retry.client';

// Enfileira a segmentação: o serviço Python responde 202 com { job_id } e
// processa em background. O resultado é obtido por polling em consultarSegmentacaoLocal.
export async function iniciarSegmentacaoLocal(arquivo: Buffer, nomeArquivo: string) {
  const form = new FormData();
  const copia = Uint8Array.from(arquivo);
  form.append('file', new Blob([copia]), nomeArquivo);

  const url = `${RESSONANCIA_SERVICE_URL}/api/segment/local`;
  return chamarRessonancia(url, { method: 'POST', body: form }, { nomeArquivo, tamanhoBytes: arquivo.length });
}

export async function consultarSegmentacaoLocal(jobId: string) {
  const url = `${RESSONANCIA_SERVICE_URL}/api/segment/local/${jobId}`;
  return chamarRessonancia(url, { method: 'GET' });
}

export async function getHealth() {
  const url = `${RESSONANCIA_SERVICE_URL}/health`;
  return chamarRessonancia(url, { method: 'GET' });
}

async function chamarRessonancia(url: string, init: RequestInit, parametros?: unknown) {
  const inicio = Date.now();
  console.log(`[CLIENT] Ressonancia ${new Date().toISOString()} - início; url=${url}`);
  console.log(`[RESSONANCIA] Iniciando chamada ${init.method || 'GET'} ${url}`, parametros);
  try {
    const resposta = await fetchComRetry(url, init);
    const corpo = await resposta.clone().text().catch(() => '');
    console.log(`[RESSONANCIA] Resposta em ${Date.now() - inicio}ms; status=${resposta.status}; corpo=${corpo.slice(0, 200)}`);
    return resposta;
  } catch (erro) {
    console.log(`[RESSONANCIA] Exceção após ${Date.now() - inicio}ms`, erro instanceof Error ? erro.stack : erro);
    throw erro;
  }
}
