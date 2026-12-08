import { useEffect, useState } from "react"
import {
  Box,
  HStack,
  Heading,
  SimpleGrid,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react"
import CabecalhoRessonancia from "../components/ressonancia/CabecalhoRessonancia"
import FormEnvioRessonancia from "../components/ressonancia/FormEnvioRessonancia"
import VisualizadorNiiVue from "../components/ressonancia/VisualizadorNiiVue"
import { verificarStatusRessonancia } from "../services/ressonancia.service"
import { MENSAGEM_INICIALIZACAO_IA } from "../config/chat.config"
import type { StatusServicoIA } from "../types/classification.types"
import type { ResultadoSegmentacao } from "../types/ressonancia.types"

interface AnaliseRealizada {
  arquivo: File
  resultado: ResultadoSegmentacao
}

function Ressonancia() {
  const [statusIa, setStatusIa] = useState<StatusServicoIA>("verificando")
  const [analise, setAnalise] = useState<AnaliseRealizada | null>(null)

  useEffect(() => {
    const cleanup = verificarStatusRessonancia(setStatusIa)
    return cleanup
  }, [])

  function aoEnviado(arquivo: File, resultado: ResultadoSegmentacao) {
    setAnalise({ arquivo, resultado })
  }

  return (
    <Box p={{ base: "4", md: "8" }} minH="100vh">
      <VStack gap="6" align="stretch" maxW="5xl" mx="auto">
        <CabecalhoRessonancia />

        {statusIa !== "pronto" && (
          <HStack
            gap="3"
            bg="purple.50"
            p="4"
            rounded="xl"
            border="1px solid"
            borderColor="purple.200"
          >
            {statusIa === "indisponivel" ? (
              <Box w="2" h="2" rounded="full" bg="red.500" flexShrink={0} />
            ) : (
              <Spinner size="sm" color="purple.500" />
            )}
            <Text fontSize="sm" color="purple.700">
              {statusIa === "indisponivel"
                ? "Não foi possível conectar à IA de ressonância. Tente novamente em alguns instantes."
                : MENSAGEM_INICIALIZACAO_IA}
            </Text>
          </HStack>
        )}

        <FormEnvioRessonancia onEnviado={aoEnviado} />

        {analise && (
          <>
            <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
              <Box
                bg="white"
                p="5"
                rounded="2xl"
                shadow="md"
                border="1px solid"
                borderColor="purple.100"
              >
                <Text fontSize="sm" color="gray.500">
                  Lesões detectadas
                </Text>
                <Heading size="lg" color="#7c3aed">
                  {analise.resultado.lesion_count}
                </Heading>
              </Box>

              <Box
                bg="white"
                p="5"
                rounded="2xl"
                shadow="md"
                border="1px solid"
                borderColor="purple.100"
              >
                <Text fontSize="sm" color="gray.500">
                  Volume total de lesões
                </Text>
                <Heading size="lg" color="#7c3aed">
                  {analise.resultado.lesion_volume_ml.toFixed(2)} ml
                </Heading>
              </Box>
            </SimpleGrid>

            <VisualizadorNiiVue
              arquivoOriginal={analise.arquivo}
              mascaraBase64={analise.resultado.mask_nifti_gz_base64}
            />

            <Text fontSize="sm" color="gray.500" textAlign="center">
              As lesões aparecem em vermelho sobre o cérebro. Use o mouse ou o
              touchpad nos cortes e no modelo 3D para explorar o exame.
            </Text>
          </>
        )}
      </VStack>
    </Box>
  )
}

export default Ressonancia
