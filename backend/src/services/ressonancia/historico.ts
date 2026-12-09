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
    flairBase64?: string;
    maskBase64?: string;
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
      flair_nifti_base64: dados.flairBase64 ?? null,
      mask_nifti_base64: dados.maskBase64 ?? null,
    })
    .select('id, filename, lesion_count, lesion_volume_ml, mensagem, criado_em')
    .single();

  if (error) throw new ErroLaudo(500, 'Falha ao salvar análise de ressonância.', error);
  return data as RessonanciaHistorico;
}

export interface VolumesRessonancia {
  flair: string | null;
  mask: string | null;
}

export async function buscarVolumes(
  supabase: SupabaseClient,
  usuarioId: string,
  id: string
): Promise<VolumesRessonancia> {
  const { data, error } = await supabase
    .from('ressonancia_resultados')
    .select('flair_nifti_base64, mask_nifti_base64')
    .eq('id', id)
    .eq('usuario_id', usuarioId)
    .maybeSingle();

  if (error) throw new ErroLaudo(500, 'Falha ao buscar as imagens da análise.', error);
  if (!data) throw new ErroLaudo(404, 'Análise não encontrada.');

  return {
    flair: data.flair_nifti_base64 ?? null,
    mask: data.mask_nifti_base64 ?? null,
  };
}
