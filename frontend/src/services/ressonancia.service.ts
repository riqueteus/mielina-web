import { supabase } from "../lib/supabase"
import { API_URL } from "../config/chat.config"
import { verificarStatusServico } from "./status.service"
import type { StatusServicoIA } from "../types/classification.types"
import type {
  ResultadoEnvioRessonancia,
  ResultadoSegmentacao,
} from "../types/ressonancia.types"

const SERVICO_RESSONANCIA = "ressonancia"

export function verificarStatusRessonancia(
  setStatus: (status: StatusServicoIA) => void
): () => void {
  return verificarStatusServico(SERVICO_RESSONANCIA, setStatus)
}

async function obterToken(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error("Sessão expirada. Faça login novamente.")
  return token
}

export async function enviarRessonancia(
  arquivo: File
): Promise<ResultadoEnvioRessonancia> {
  try {
    const token = await obterToken()
    console.log(`[FRONTEND] ${new Date().toISOString()} - enviar ressonância; tamanhoBytes=${arquivo.size}; nome=${arquivo.name}`)

    const form = new FormData()
    form.append("arquivo", arquivo)

    const resposta = await fetch(`${API_URL}/api/ressonancia/segmentar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    })
    console.log(`[FRONTEND] ${new Date().toISOString()} - resposta enviar ressonância; status=${resposta.status}`)

    if (!resposta.ok) {
      try {
        const corpo = (await resposta.json()) as { erro?: string }
        return {
          sucesso: false,
          erro: corpo.erro || `Erro ${resposta.status} ao processar o exame.`,
        }
      } catch {
        return { sucesso: false, erro: `Erro ${resposta.status} ao processar o exame.` }
      }
    }

    const resultado = (await resposta.json()) as ResultadoSegmentacao
    return { sucesso: true, resultado }
  } catch (err: unknown) {
    console.log(`[FRONTEND] ${new Date().toISOString()} - erro ao enviar ressonância`, err)
    return {
      sucesso: false,
      erro: err instanceof Error ? err.message : "Erro ao processar o exame.",
    }
  }
}
