import { SupabaseClient } from '@supabase/supabase-js';
import { ErroLaudo } from '../laudo/erros';

export interface RessonanciaHistorico {
  id: string;
  filename: string | null;
  lesion_count: number;
  lesion_volume_ml: number;
  mensagem?: string | null;
  criado_em: string;
}

export async function listarSegmentacoes(
  supabase: SupabaseClient,
  usuarioId: string
) {
  const { data, error } = await supabase
    .from('ressonancia_resultados')
    .select('id, filename, lesion_count, lesion_volume_ml, mensagem, criado_em')
    .eq('usuario_id', usuarioId)
    .order('criado_em', { ascending: false });

  if (error) throw new ErroLaudo(500, 'Falha ao listar análises de ressonância.', error);
  return (data ?? []) as RessonanciaHistorico[];
}

export async function salvarSegmentacao(
  supabase: SupabaseClient,
  usuarioId: string,
  dados: {
    filename?: string;
    lesionCount: number;
    lesionVolumeMl: number;
    mensagem?: string;
  }
) {
  const { data, error } = await supabase
    .from('ressonancia_resultados')
    .insert({
      usuario_id: usuarioId,
      filename: dados.filename ?? null,
      lesion_count: dados.lesionCount,
      lesion_volume_ml: dados.lesionVolumeMl,
      mensagem: dados.mensagem ?? null,
    })
    .select('id, filename, lesion_count, lesion_volume_ml, mensagem, criado_em')
    .single();

  if (error) throw new ErroLaudo(500, 'Falha ao salvar análise de ressonância.', error);
  return data as RessonanciaHistorico;
}
