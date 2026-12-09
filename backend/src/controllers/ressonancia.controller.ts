import { Request, Response } from 'express';
import { SupabaseClient } from '@supabase/supabase-js';
import { RequisicaoAutenticada } from '../middlewares/auth.middleware';
import {
  ErroRessonancia,
  segmentarExame,
  criarJob,
  concluirJob,
  falharJob,
  consultarJob,
} from '../services/ressonancia.service';
import { buscarVolumes, listarSegmentacoes, salvarSegmentacao } from '../services/ressonancia/historico';
import { ErroLaudo } from '../services/laudo/erros';

function tratarErro(err: unknown, res: Response) {
  if (err instanceof ErroRessonancia) {
    console.error(`[ressonancia] Erro ${err.status}: ${err.message}`);
    return res.status(err.status).json({
      erro: err.message,
      ...(err.detalhe !== undefined ? { detalhe: err.detalhe } : {}),
    });
  }

  if (err instanceof ErroLaudo) {
    console.error(`[ressonancia] Erro de dados ${err.status}: ${err.message}`);
    return res.status(err.status).json({ erro: err.message });
  }

  console.error('[ressonancia] Erro inesperado:', err);
  return res.status(500).json({ erro: 'Erro interno ao processar o exame de ressonância.' });
}

export async function segmentar(req: Request, res: Response) {
  const { usuario_id, supabase } = req as RequisicaoAutenticada;
  console.log(`[BACKEND] ${new Date().toISOString()} - rota POST /api/ressonancia/segmentar; arquivo=${req.file ? 'presente' : 'ausente'}; tamanhoBytes=${req.file?.size ?? 0}`);

  const arquivo = req.file;

  if (!arquivo) {
    return res.status(400).json({ erro: 'Nenhum arquivo enviado (campo "arquivo").' });
  }

  const nomeOriginal = arquivo.originalname || 'exame.nii.gz';

  if (!/\.nii(\.gz)?$/i.test(nomeOriginal)) {
    return res.status(400).json({ erro: 'O arquivo deve estar no formato NIfTI (.nii ou .nii.gz).' });
  }

  // Responde imediatamente com um job_id e processa em background. Assim a
  // conexão do frontend nunca fica aberta durante os minutos de segmentação.
  const jobId = criarJob();
  console.log(`[ressonancia] Job ${jobId} enfileirado: "${nomeOriginal}" (usuário ${usuario_id})`);

  void processarEmBackground(jobId, arquivo.buffer, nomeOriginal, usuario_id, supabase);

  return res.status(202).json({ job_id: jobId, status: 'processando' });
}

async function processarEmBackground(
  jobId: string,
  buffer: Buffer,
  nomeArquivo: string,
  usuarioId: string,
  supabase: SupabaseClient,
) {
  try {
    const resultado = await segmentarExame(buffer, nomeArquivo);
    console.log(`[ressonancia] Job ${jobId} concluído: ${resultado.lesion_count} lesões, ${resultado.lesion_volume_ml} ml`);

    // Persiste o resultado sem invalidar a segmentação se o banco falhar.
    try {
      await salvarSegmentacao(supabase, usuarioId, {
        filename: nomeArquivo,
        lesionCount: resultado.lesion_count,
        lesionVolumeMl: resultado.lesion_volume_ml,
        flairBase64: buffer.toString('base64'),
        maskBase64: resultado.mask_nifti_gz_base64,
      });
    } catch (erroPersistencia) {
      console.error(`[ressonancia] Job ${jobId} falhou ao salvar histórico:`, erroPersistencia);
    }

    concluirJob(jobId, resultado);
  } catch (err) {
    const mensagem =
      err instanceof ErroRessonancia || err instanceof ErroLaudo
        ? err.message
        : 'Erro interno ao processar o exame de ressonância.';
    console.error(`[ressonancia] Job ${jobId} falhou:`, err);
    falharJob(jobId, mensagem);
  }
}

export function statusSegmentacao(req: Request, res: Response) {
  const { jobId } = req.params as { jobId: string };
  const job = consultarJob(jobId);

  if (!job) {
    return res.status(404).json({ erro: 'Análise não encontrada ou expirada.' });
  }

  return res.json({
    status: job.status,
    ...(job.resultado !== undefined ? { resultado: job.resultado } : {}),
    ...(job.erro !== undefined ? { erro: job.erro } : {}),
  });
}

export async function listarHistorico(req: Request, res: Response) {
  const { usuario_id, supabase } = req as RequisicaoAutenticada;

  try {
    const lista = await listarSegmentacoes(supabase, usuario_id);
    return res.json(lista);
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function obterVolumes(req: Request, res: Response) {
  const { usuario_id, supabase } = req as RequisicaoAutenticada;
  const { id } = req.params as { id: string };

  try {
    const volumes = await buscarVolumes(supabase, usuario_id, id);
    return res.json(volumes);
  } catch (err) {
    return tratarErro(err, res);
  }
}
