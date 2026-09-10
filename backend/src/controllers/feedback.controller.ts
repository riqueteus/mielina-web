import { Request, Response } from 'express';
import { RequisicaoAutenticada } from '../middlewares/auth.middleware';
import { salvarFeedback } from '../services/feedback';
import { ErroLaudo } from '../services/laudo/erros';

export async function criarFeedback(req: Request, res: Response) {
  console.log('[FEEDBACK] Requisição recebida', { body: req.body });
  const { supabase, usuario_id } = req as RequisicaoAutenticada;
  const { texto, nota } = req.body as { texto?: string; nota?: number };

  if (!texto || !texto.trim()) {
    return res.status(400).json({ erro: 'O texto do feedback é obrigatório.' });
  }

  if (!Number.isInteger(nota) || (nota as number) < 1 || (nota as number) > 5) {
    return res.status(400).json({ erro: 'A nota deve ser um número de 1 a 5.' });
  }

  try {
    const feedback = await salvarFeedback(supabase, usuario_id, texto, nota as number);
    return res.status(201).json(feedback);
  } catch (err) {
    if (err instanceof ErroLaudo) {
      return res.status(err.status).json({ erro: err.message, detalhe: err.detalhe });
    }
    return res.status(500).json({ erro: 'Erro interno.' });
  }
}