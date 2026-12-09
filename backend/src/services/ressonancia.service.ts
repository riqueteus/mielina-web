import { randomUUID } from 'crypto';
import { iniciarSegmentacaoLocal, consultarSegmentacaoLocal, getHealth } from '../clients/ressonancia.client';
import type { ResultadoSegmentacao } from '../types/ressonancia.types';

// O serviço de IA agora responde 202 + job_id e processa em background; o
// backend Node busca o resultado por polling para não segurar uma requisição
// longa (que o proxy do Render derruba com 502/504 durante a segmentação).
const INTERVALO_POLL_MS = 3_000;
const TEMPO_MAX_POLL_MS = 15 * 60_000;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface EnfileiramentoSegmentacao {
  job_id?: string;
  status?: string;
}

interface StatusSegmentacao {
  status?: string;
  resultado?: ResultadoSegmentacao;
  erro?: string;
}

export class ErroRessonancia extends Error {
  constructor(
    public status: number,
    message: string,
    public detalhe?: unknown
  ) {
    super(message);
    this.name = 'ErroRessonancia';
  }
}

function extrairMensagem(detalhe: unknown): string | undefined {
  if (typeof detalhe === 'string') {
    const texto = detalhe.trim();
    return texto || undefined;
  }
  if (detalhe && typeof detalhe === 'object') {
    const obj = detalhe as Record<string, unknown>;
    const bruto = obj.detail ?? obj.erro ?? obj.message;
    if (typeof bruto === 'string' && bruto.trim()) return bruto.trim();
    if (Array.isArray(bruto)) {
      const mensagens = bruto
        .map((item) => (item && typeof item === 'object' ? (item as Record<string, unknown>).msg : item))
        .filter((msg): msg is string => typeof msg === 'string' && msg.trim() !== '');
      if (mensagens.length) return mensagens.join('; ');
    }
  }
  return undefined;
}

export async function segmentarExame(
  arquivo: Buffer,
  nomeArquivo: string
): Promise<ResultadoSegmentacao> {
  // 1) Enfileira a segmentação no serviço de IA (resposta imediata 202 + job_id).
  let resposta: Response;

  try {
    resposta = await iniciarSegmentacaoLocal(arquivo, nomeArquivo);
  } catch (err: any) {
    if (err?.name === 'TimeoutError') {
      throw new ErroRessonancia(504, 'Tempo de resposta da IA de ressonância esgotado.', err);
    }
    throw new ErroRessonancia(502, 'Serviço de ressonância indisponível no momento.', err);
  }

  if (!resposta.ok) {
    let detalhe: unknown = '';
    try {
      detalhe = await resposta.json();
    } catch {
      detalhe = await resposta.text().catch(() => '');
    }

    const mensagemIa = extrairMensagem(detalhe);

    if (resposta.status >= 400 && resposta.status < 500) {
      throw new ErroRessonancia(
        422,
        mensagemIa ?? 'Arquivo inválido. Envie um NIfTI (.nii ou .nii.gz).',
        detalhe
      );
    }

    const transitorio = resposta.status === 502 || resposta.status === 503 || resposta.status === 504;
    throw new ErroRessonancia(
      502,
      mensagemIa ??
        (transitorio
          ? 'O serviço de ressonância está iniciando (cold start). Aguarde alguns segundos e tente novamente.'
          : 'A IA de ressonância falhou ao processar o exame.'),
      detalhe
    );
  }

  let enfileiramento: EnfileiramentoSegmentacao;
  try {
    enfileiramento = (await resposta.json()) as EnfileiramentoSegmentacao;
  } catch {
    throw new ErroRessonancia(422, 'Resposta do serviço de ressonância não é um JSON válido.');
  }

  const jobId = enfileiramento.job_id;
  if (!jobId) {
    throw new ErroRessonancia(502, 'O serviço de ressonância não retornou um identificador de job.');
  }

  // 2) Consulta o status até concluir (ou estourar o tempo máximo).
  const limite = Date.now() + TEMPO_MAX_POLL_MS;
  while (Date.now() < limite) {
    await esperar(INTERVALO_POLL_MS);

    let consulta: Response;
    try {
      consulta = await consultarSegmentacaoLocal(jobId);
    } catch (err) {
      throw new ErroRessonancia(502, 'Falha ao consultar o status da segmentação.', err);
    }

    if (!consulta.ok) {
      const detalhe = await consulta.text().catch(() => '');
      throw new ErroRessonancia(502, 'Falha ao consultar o status da segmentação.', detalhe);
    }

    const estado = (await consulta.json()) as StatusSegmentacao;

    if (estado.status === 'concluido' && estado.resultado) {
      return estado.resultado;
    }
    if (estado.status === 'erro') {
      throw new ErroRessonancia(502, estado.erro ?? 'A IA de ressonância falhou ao processar o exame.');
    }
  }

  throw new ErroRessonancia(504, 'Tempo esgotado aguardando a segmentação do exame.');
}

export async function pingRessonancia() {
  const inicioPing = Date.now();
  console.log(`[RESSONANCIA] Ping iniciado em ${new Date().toISOString()}`);
  console.log('Ping recebido — chamando ressonancia service');
  try {
    const resposta = await getHealth();
    console.log(`[RESSONANCIA] Ping recebeu status=${resposta.status} em ${Date.now() - inicioPing}ms`);
    if (resposta.ok) {
      console.log('Ressonancia service está acordado e respondendo!');
      return { acordado: true, mensagem: 'Serviço de ressonância pronto!' };
    }
    console.log('Ressonancia service ainda está acordando...');
    return { acordado: false, mensagem: 'Serviço de ressonância está acordando...' };
  } catch {
    console.log('Ressonancia service dormindo (ping falhou — esperado em cold start)');
    return { acordado: false, mensagem: 'Serviço de ressonância dormindo, vai acordar em breve.' };
  }
}

// ---- Jobs assíncronos de /api/ressonancia/segmentar -------------------------
// O POST do frontend responde 202 + job_id imediatamente e o processamento
// (enfileirar no Python + polling + persistência) roda em background. Sem isso,
// a conexão do frontend ficava aberta durante TODA a segmentação (minutos) e o
// timeout de conexão ociosa a derrubava — o famoso "Failed to fetch".
interface JobRessonancia {
  status: 'processando' | 'concluido' | 'erro';
  resultado?: ResultadoSegmentacao;
  erro?: string;
}

const JOBS = new Map<string, JobRessonancia>();
const MAX_JOBS = 50; // limite simples para não crescer indefinidamente em memória

function registrarJob(jobId: string, dados: JobRessonancia) {
  if (!JOBS.has(jobId) && JOBS.size >= MAX_JOBS) {
    const maisAntigo = JOBS.keys().next().value;
    if (maisAntigo) JOBS.delete(maisAntigo);
  }
  JOBS.set(jobId, dados);
}

export function criarJob(): string {
  const jobId = randomUUID();
  registrarJob(jobId, { status: 'processando' });
  return jobId;
}

export function concluirJob(jobId: string, resultado: ResultadoSegmentacao) {
  registrarJob(jobId, { status: 'concluido', resultado });
}

export function falharJob(jobId: string, erro: string) {
  registrarJob(jobId, { status: 'erro', erro });
}

export function consultarJob(jobId: string): JobRessonancia | undefined {
  return JOBS.get(jobId);
}

