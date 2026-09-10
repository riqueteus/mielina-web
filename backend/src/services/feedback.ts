import { SupabaseClient } from '@supabase/supabase-js';
import { ErroLaudo } from './laudo/erros';

export interface Feedback {
  id: string;
  usuario_id: string;
  texto: string;
  nota: number;
  criado_em: string;
}

export async function salvarFeedback(
  supabase: SupabaseClient,
  usuarioId: string,
  texto: string,
  nota: number,
) {
  const { data, error } = await supabase
    .from('feedbacks')
    .insert({ usuario_id: usuarioId, texto: texto.trim(), nota })
    .select('id, usuario_id, texto, nota, criado_em')
    .single();

  if (error) throw new ErroLaudo(500, 'Falha ao salvar feedback.', error);
  return data as Feedback;
}