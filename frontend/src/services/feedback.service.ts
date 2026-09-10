import { supabase } from "../lib/supabase"
import { API_URL } from "../config/chat.config"

async function obterToken(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error("Sessão expirada.")
  return token
}

export async function enviarFeedback(texto: string, nota: number): Promise<void> {
  const token = await obterToken()
  const res = await fetch(`${API_URL}/api/feedback`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ texto, nota }),
  })

  if (!res.ok) {
    let mensagem = `Erro ${res.status} ao enviar feedback`
    try {
      const corpo = (await res.json()) as { erro?: string; detalhe?: { message?: string } | unknown }
      if (corpo?.erro) mensagem = corpo.erro
      const detalhe = corpo?.detalhe
      if (detalhe && typeof detalhe === "object" && "message" in detalhe && detalhe.message) {
        mensagem += ` — ${detalhe.message}`
      }
    } catch {
      // resposta não é JSON; mantém o código de status
    }
    throw new Error(mensagem)
  }
}