import { supabase } from "../lib/supabase"
import { API_URL } from "../config/chat.config"

export interface RessonanciaHistoricoItem {
  id: string
  filename?: string | null
  lesion_count: number
  lesion_volume_ml: number
  mensagem?: string | null
  criado_em: string
}

async function obterToken(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error("Sessão expirada.")
  return token
}

export async function listarRessonanciasAPI(): Promise<RessonanciaHistoricoItem[]> {
  const token = await obterToken()
  const res = await fetch(`${API_URL}/api/ressonancia/historico`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error("Falha ao listar análises de ressonância")
  return (await res.json()) as RessonanciaHistoricoItem[]
}

export interface VolumesRessonancia {
  flair: string | null
  mask: string | null
}

export async function buscarVolumesAPI(id: string): Promise<VolumesRessonancia> {
  const token = await obterToken()
  const res = await fetch(`${API_URL}/api/ressonancia/historico/${id}/volumes`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error("Falha ao carregar as imagens da análise")
  return (await res.json()) as VolumesRessonancia
}
