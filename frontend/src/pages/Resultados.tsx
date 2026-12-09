import { useEffect, useState } from "react"
import { Box, Button, HStack, Icon, Text, VStack } from "@chakra-ui/react"
import { FaChartLine, FaFileLines } from "react-icons/fa6"
import { useNavigate } from "react-router-dom"
import ResultadoCard from "../components/resultados/ResultadoCard"
import ResultadoTriagem from "../components/triagem/ResultadoTriagem"
import { useAuth } from "../hooks/useAuth"
import { listarTriagensAPI } from "../services/triagem-historico.service"
import { listarRessonanciasAPI } from "../services/ressonancia-historico.service"
import type { ResultadoHistorico } from "../types/resultados.types"

function Resultados() {
  const { session } = useAuth()
  const navigate = useNavigate()

  const userId = session?.user.id

  // Seguro de fato: NENHUM dado sensível no localStorage, só Postgres com RLS
  const [resultados, setResultados] = useState<ResultadoHistorico[]>([])
  useEffect(() => {
    if (!userId) return
    let ativo = true

    const triagens = listarTriagensAPI()
      .then((lista) =>
        lista.map(
          (t): ResultadoHistorico => ({
            id: t.id,
            tipo: "triagem",
            criadoEm: t.criado_em,
            percentualRisco: Number(t.percentual_risco),
            nivel: t.nivel,
            mensagem: t.mensagem ?? undefined,
          })
        )
      )
      .catch(() => [] as ResultadoHistorico[])

    const ressonancias = listarRessonanciasAPI()
      .then((lista) =>
        lista.map(
          (r): ResultadoHistorico => ({
            id: r.id,
            tipo: "ressonancia",
            criadoEm: r.criado_em,
            filename: r.filename ?? undefined,
            lesionCount: Number(r.lesion_count),
            lesionVolumeMl: Number(r.lesion_volume_ml),
            mensagem: r.mensagem ?? undefined,
          })
        )
      )
      .catch(() => [] as ResultadoHistorico[])

    Promise.all([triagens, ressonancias]).then(([a, b]) => {
      if (!ativo) return
      const juntos = [...a, ...b].sort((x, y) =>
        x.criadoEm < y.criadoEm ? 1 : -1
      )
      setResultados(juntos)
    })

    return () => {
      ativo = false
    }
  }, [userId])

  const ultimo = resultados[0]
  const anteriores = resultados.slice(1)

  return (
    <Box p={{ base: "4", md: "8" }} minH="100vh">
      <VStack gap="6" align="stretch" maxW="4xl" mx="auto">
        <Box>
          <HStack gap="3" mb="2">
            <Icon as={FaFileLines} boxSize="7" color="#b45309" />
            <Text fontSize={{ base: "2xl", md: "3xl" }} color="#b45309" fontWeight="bold">
              Resultados
            </Text>
          </HStack>
          <Text color="gray.500">
            Suas análises de triagem e ressonância ficam salvas aqui.
          </Text>
        </Box>

        {!ultimo ? (
          <Box
            bg="white"
            p={{ base: "8", md: "12" }}
            rounded="2xl"
            shadow="lg"
            border="1px solid"
            borderColor="purple.100"
            textAlign="center"
          >
            <Icon as={FaChartLine} boxSize="10" color="purple.300" />
            <Text mt="4" fontSize="lg" fontWeight="600" color="gray.800">
              Você ainda não tem resultados
            </Text>
            <Text mt="1" color="gray.500">
              Quando você concluir uma triagem ou análise de ressonância, o
              resultado aparecerá aqui.
            </Text>
            <Button
              colorScheme="purple"
              size="lg"
              rounded="xl"
              mt="6"
              onClick={() => navigate("/triagem")}
            >
              Fazer triagem
            </Button>
          </Box>
        ) : (
          <>
            <VStack gap="4" align="stretch">
              <Box>
                <Text fontSize="sm" fontWeight="600" color="#b45309">
                  Último resultado
                </Text>
                <Text fontSize="xs" color="gray.500">
                  Este é o resultado mais recente da sua análise.
                </Text>
              </Box>
              {ultimo.tipo === "triagem" ? (
                <ResultadoTriagem
                  resultado={ultimo}
                  onNovaTriagem={() => navigate("/triagem")}
                />
              ) : (
                <ResultadoCard resultado={ultimo} />
              )}
            </VStack>

            {anteriores.length > 0 && (
              <VStack gap="4" align="stretch" mt="2">
                <HStack gap="2">
                  <Text fontSize="sm" fontWeight="600" color="#b45309">
                    Histórico
                  </Text>
                  <Box
                    bg="rgba(180, 83, 9, 0.12)"
                    color="#b45309"
                    fontSize="xs"
                    fontWeight="600"
                    px="2"
                    py="0.5"
                    rounded="full"
                  >
                    {anteriores.length}{anteriores.length === 1 ? " anterior" : " anteriores"}
                  </Box>
                </HStack>
                {anteriores.map((resultado) => (
                  <ResultadoCard key={resultado.id} resultado={resultado} />
                ))}
              </VStack>
            )}
          </>
        )}
      </VStack>
    </Box>
  )
}

export default Resultados
