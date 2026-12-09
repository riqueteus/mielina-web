import { supabase } from "../lib/supabase"
import { API_URL } from "../config/chat.config"
import { verificarStatusServico } from "./status.service"
import type { StatusServicoIA } from "../types/classification.types"
import type {
  ResultadoEnvioRessonancia,
  ResultadoSegmentacao,
} from "../types/ressonancia.types"

const SERVICO_RESSONANCIA = "ressonancia"

// O backend responde 202 + job_id na hora e processa em background; aqui só
// consultamos o status periodicamente. Assim nenhuma conexão fica aberta
// durante os minutos de segmentação (era isso que causava o "Failed to fetch").
const INTERVALO_POLL_MS = 3_000
const TEMPO_MAX_POLL_MS = 15 * 60_000
const MAX_FALHAS_SEGUIDAS = 5

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

interface EstadoSegmentacao {
  status?: string
  resultado?: ResultadoSegmentacao
  erro?: string
}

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

    const enfileiramento = (await resposta.json()) as { job_id?: string }
    const jobId = enfileiramento.job_id
    if (!jobId) {
      return { sucesso: false, erro: "O serviço não retornou um identificador de análise." }
    }

    return await aguardarResultado(jobId, token)
  } catch (err: unknown) {
    console.log(`[FRONTEND] ${new Date().toISOString()} - erro ao enviar ressonância`, err)
    return {
      sucesso: false,
      erro: err instanceof Error ? err.message : "Erro ao processar o exame.",
    }
  }
}

async function aguardarResultado(
  jobId: string,
  token: string
): Promise<ResultadoEnvioRessonancia> {
  const limite = Date.now() + TEMPO_MAX_POLL_MS
  let falhasSeguidas = 0

  while (Date.now() < limite) {
    await esperar(INTERVALO_POLL_MS)

    let consulta: Response
    try {
      consulta = await fetch(`${API_URL}/api/ressonancia/segmentar/${jobId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch (erroRede) {
      // Uma consulta isolada pode falhar por instabilidade de rede; só desistimos
      // após várias falhas seguidas.
      falhasSeguidas++
      if (falhasSeguidas >= MAX_FALHAS_SEGUIDAS) throw erroRede
      continue
    }
    falhasSeguidas = 0

    if (consulta.status === 404) {
      return { sucesso: false, erro: "A análise expirou. Envie o exame novamente." }
    }
    if (!consulta.ok) continue

    const estado = (await consulta.json()) as EstadoSegmentacao

    if (estado.status === "concluido" && estado.resultado) {
      return { sucesso: true, resultado: estado.resultado }
    }
    if (estado.status === "erro") {
      return { sucesso: false, erro: estado.erro || "A IA falhou ao processar o exame." }
    }
  }

  return { sucesso: false, erro: "Tempo esgotado aguardando a análise do exame." }
}
