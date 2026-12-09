import { useState } from "react"
import type { CSSProperties } from "react"
import { Box, Button, HStack, Icon, Image, ProgressCircle, Spinner, Text, VStack } from "@chakra-ui/react"
import { FaBrain } from "react-icons/fa6"
import { formatarDataHora } from "../../lib/date.util"
import { VISUAL_RISCO } from "./visual-risco"
import VisualizadorNiiVue from "../ressonancia/VisualizadorNiiVue"
import { buscarVolumesAPI } from "../../services/ressonancia-historico.service"
import type { VolumesRessonancia } from "../../services/ressonancia-historico.service"
import type { ResultadoHistorico } from "../../types/resultados.types"

interface ResultadoCardProps {
  resultado: ResultadoHistorico
}

// Miniatura de exame de ressonância usada como ícone no card (no lugar do traço).
const IMAGEM_RESSONANCIA =
  "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=axial%20brain%20MRI%20scan%20showing%20bright%20multiple%20sclerosis%20lesions%2C%20grayscale%20medical%20imaging%2C%20radiology%2C%20black%20background&image_size=square"

function rotuloTipo(tipo: ResultadoHistorico["tipo"]): string {
  if (tipo === "ressonancia") return "Ressonância"
  return "Triagem (CIS)"
}

function ResultadoCard({ resultado }: ResultadoCardProps) {
  const isTriagem = resultado.tipo === "triagem"
  const percentual = isTriagem ? resultado.percentualRisco : 0
  const visual = isTriagem ? VISUAL_RISCO[resultado.nivel] : undefined

  const [imagensAbertas, setImagensAbertas] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [volumes, setVolumes] = useState<VolumesRessonancia | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function alternarImagens() {
    if (isTriagem) return
    const abrindo = !imagensAbertas
    setImagensAbertas(abrindo)
    if (!abrindo || volumes || carregando) return

    setCarregando(true)
    setErro(null)
    try {
      setVolumes(await buscarVolumesAPI(resultado.id))
    } catch {
      setErro("Não foi possível carregar as imagens desta análise.")
    } finally {
      setCarregando(false)
    }
  }

  const temVolumes = Boolean(volumes?.flair && volumes?.mask)

  return (
    <Box
      bg="white"
      rounded="2xl"
      shadow="sm"
      border="1px solid"
      borderColor="gray.200"
      p="4"
    >
      <HStack gap="4" align="center">
        {isTriagem ? (
          <ProgressCircle.Root
            value={percentual}
            colorPalette={visual?.paleta ?? "gray"}
          >
            <ProgressCircle.Circle
              style={
                {
                  "--size": "48px",
                  "--thickness": "5px",
                } as CSSProperties
              }
            >
              <ProgressCircle.Track />
              <ProgressCircle.Range />
            </ProgressCircle.Circle>
            <ProgressCircle.ValueText
              color="gray.800"
              fontSize="xs"
              fontWeight="bold"
              position="absolute"
              inset="0"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              {percentual}%
            </ProgressCircle.ValueText>
          </ProgressCircle.Root>
        ) : (
          <Box
            boxSize="12"
            rounded="xl"
            overflow="hidden"
            flexShrink={0}
            border="1px solid"
            borderColor="purple.100"
            bg="black"
          >
            <Image
              src={IMAGEM_RESSONANCIA}
              alt="Exame de ressonância com lesões destacadas"
              boxSize="full"
              objectFit="cover"
            />
          </Box>
        )}

        <Box flex="1">
          <HStack gap="2" flexWrap="wrap">
            <Text fontWeight="600" color="gray.800">
              {rotuloTipo(resultado.tipo)}
            </Text>
            {visual && (
              <Box
                bg={visual.corBadge}
                color={visual.corBadgeTexto}
                fontSize="xs"
                fontWeight="600"
                px="2"
                py="0.5"
                rounded="full"
              >
                {visual.rotulo}
              </Box>
            )}
          </HStack>
          <Text fontSize="sm" color="gray.500">
            {formatarDataHora(resultado.criadoEm)}
          </Text>
          {resultado.tipo === "ressonancia" && (
            <Text fontSize="sm" color="gray.700" fontWeight="500" mt="0.5">
              {resultado.lesionCount}{" "}
              {resultado.lesionCount === 1 ? "lesão" : "lesões"} •{" "}
              {resultado.lesionVolumeMl.toFixed(2)} ml
            </Text>
          )}
          {"mensagem" in resultado && resultado.mensagem && (
            <Text
              fontSize="xs"
              color="gray.400"
              mt="1"
              lineClamp={2}
              fontStyle="italic"
            >
              {resultado.mensagem}
            </Text>
          )}
        </Box>
      </HStack>

      {resultado.tipo === "ressonancia" && (
        <VStack gap="3" align="stretch" mt="3">
          <Button
            size="sm"
            variant="outline"
            colorPalette="purple"
            rounded="xl"
            alignSelf="flex-start"
            disabled={carregando}
            onClick={alternarImagens}
          >
            {carregando ? (
              <>
                <Spinner size="sm" />
                Carregando imagens...
              </>
            ) : (
              <>
                <Icon as={FaBrain} />
                {imagensAbertas ? "Ocultar imagens das lesões" : "Ver imagens das lesões"}
              </>
            )}
          </Button>

          {imagensAbertas && erro && (
            <Text fontSize="sm" color="red.500">
              {erro}
            </Text>
          )}

          {imagensAbertas && !erro && !carregando && volumes && !temVolumes && (
            <Text fontSize="sm" color="gray.400">
              As imagens desta análise não foram salvas.
            </Text>
          )}

          {imagensAbertas && temVolumes && (
            <VisualizadorNiiVue
              flairBase64={volumes?.flair ?? undefined}
              mascaraBase64={volumes?.mask ?? ""}
            />
          )}
        </VStack>
      )}
    </Box>
  )
}

export default ResultadoCard
