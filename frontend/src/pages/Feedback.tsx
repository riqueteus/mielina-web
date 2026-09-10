import { useState } from "react"
import type { FormEvent } from "react"
import { Alert, Box, Button, HStack, Icon, IconButton, Text, Textarea, VStack } from "@chakra-ui/react"
import { FaPenToSquare, FaStar } from "react-icons/fa6"
import { enviarFeedback } from "../services/feedback.service"

function Feedback() {
  const [texto, setTexto] = useState("")
  const [nota, setNota] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function aoEnviar(e: FormEvent) {
    e.preventDefault()
    const conteudo = texto.trim()
    if (!conteudo || nota === 0 || enviando) return

    setEnviando(true)
    setErro(null)
    setEnviado(false)

    try {
      await enviarFeedback(conteudo, nota)
      setEnviado(true)
      setTexto("")
      setNota(0)
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : "Não foi possível enviar seu feedback. Tente novamente."
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Box p={{ base: "4", md: "8" }} minH="100vh">
      <VStack gap="6" align="stretch" maxW="3xl" mx="auto">
        <Box>
          <HStack gap="3">
            <Icon as={FaPenToSquare} boxSize="8" color="#2563eb" />
            <Text fontSize={{ base: "2xl", md: "3xl" }} color="#2563eb" fontWeight="bold">
              Feedback
            </Text>
          </HStack>
          <Text color="gray.500">
            Conte para a gente o que achou do sistema e o que podemos melhorar.
          </Text>
        </Box>

        <Box
          as="form"
          onSubmit={aoEnviar}
          bg="white"
          p={{ base: "5", md: "8" }}
          rounded="2xl"
          shadow="lg"
          border="1px solid"
          borderColor="purple.100"
        >
          <Text fontSize="md" fontWeight="600" color="gray.800">
            Como você avalia o sistema?
          </Text>
          <HStack gap="1" mt="2">
            {[1, 2, 3, 4, 5].map((valor) => (
              <IconButton
                key={valor}
                aria-label={`Nota ${valor}`}
                variant="ghost"
                size="lg"
                onClick={() => setNota(valor)}
                color={valor <= nota ? "yellow.400" : "gray.300"}
              >
                <Icon as={FaStar} />
              </IconButton>
            ))}
            {nota > 0 && (
              <Text fontSize="sm" color="gray.600" ml="2">
                {nota} de 5
              </Text>
            )}
          </HStack>

          <Textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva sua opinião, sugestão ou melhoria..."
            minH="160px"
            disabled={enviando}
            resize="vertical"
            mt="6"
          />

          {enviado && !erro && (
            <Alert.Root status="success" rounded="xl" mt="4">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description fontSize="sm">
                  Obrigado! Seu feedback foi enviado com sucesso.
                </Alert.Description>
              </Alert.Content>
            </Alert.Root>
          )}

          {erro && (
            <Alert.Root status="error" rounded="xl" mt="4">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description fontSize="sm" whiteSpace="pre-wrap">{erro}</Alert.Description>
              </Alert.Content>
            </Alert.Root>
          )}

          <Button
            type="submit"
            colorScheme="purple"
            size="lg"
            rounded="xl"
            mt="4"
            disabled={!texto.trim() || nota === 0 || enviando}
          >
            {enviando ? "Enviando..." : "Enviar feedback"}
          </Button>
        </Box>
      </VStack>
    </Box>
  )
}

export default Feedback