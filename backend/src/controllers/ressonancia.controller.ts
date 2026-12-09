import { Request, Response } from 'express';
import { RequisicaoAutenticada } from '../middlewares/auth.middleware';
import { ErroRessonancia, segmentarExame } from '../services/ressonancia.service';
import { listarSegmentacoes, salvarSegmentacao } from '../services/ressonancia/historico';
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

  try {
    const arquivo = req.file;

    if (!arquivo) {
      return res.status(400).json({ erro: 'Nenhum arquivo enviado (campo "arquivo").' });
    }

    const nomeOriginal = arquivo.originalname || 'exame.nii.gz';

    if (!/\.nii(\.gz)?$/i.test(nomeOriginal)) {
      return res.status(400).json({ erro: 'O arquivo deve estar no formato NIfTI (.nii ou .nii.gz).' });
    }

    console.log(`[ressonancia] Segmentando "${nomeOriginal}" para o usuário ${usuario_id}`);

    const resultado = await segmentarExame(arquivo.buffer, nomeOriginal);

    console.log(`[ressonancia] Concluído: ${resultado.lesion_count} lesões, ${resultado.lesion_volume_ml} ml`);

    // Persiste o resultado sem bloquear a resposta: se o banco falhar, a
    // segmentação continua válida para o usuário.
    try {
      await salvarSegmentacao(supabase, usuario_id, {
        filename: nomeOriginal,
        lesionCount: resultado.lesion_count,
        lesionVolumeMl: resultado.lesion_volume_ml,
      });
    } catch (erroPersistencia) {
      console.error('[ressonancia] Falha ao salvar histórico:', erroPersistencia);
    }

    return res.json(resultado);
  } catch (err) {
    return tratarErro(err, res);
  }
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
