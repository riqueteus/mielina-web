import { useEffect, useState } from "react"
import type { ChangeEvent, FormEvent } from "react"
import {
  Alert,
  Box,
  Button,
  Icon,
  Input,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react"
import { FaBrain, FaUpload } from "react-icons/fa6"
import { enviarRessonancia } from "../../services/ressonancia.service"
import type { ResultadoSegmentacao } from "../../types/ressonancia.types"

interface FormEnvioRessonanciaProps {
  onEnviado: (arquivo: File, resultado: ResultadoSegmentacao) => void
}

function FormEnvioRessonancia({ onEnviado }: FormEnvioRessonanciaProps) {
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [segundos, setSegundos] = useState(0)

  // Contador de tempo decorrido: o processamento pode levar alguns minutos na
  // instância gratuita, então mostramos o avanço para o usuário não achar que travou.
  useEffect(() => {
    if (!enviando) return
    setSegundos(0)
    const id = setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [enviando])

  function aoSelecionarArquivo(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0] ?? null
    if (escolhido && !/\.nii(\.gz)?$/i.test(escolhido.name)) {
      setErro("O arquivo deve estar no formato NIfTI (.nii ou .nii.gz).")
      setArquivo(null)
      return
    }
    setErro(null)
    setArquivo(escolhido)
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault()
    if (!arquivo || enviando) return

    setEnviando(true)
    setErro(null)

    const resultado = await enviarRessonancia(arquivo)

    setEnviando(false)

    if (!resultado.sucesso || !resultado.resultado) {
      setErro(resultado.erro || "Não foi possível analisar o exame.")
      return
    }

    onEnviado(arquivo, resultado.resultado)
    setArquivo(null)
  }

  return (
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
      <Text fontSize="lg" fontWeight="600" color="gray.800">
        Enviar exame FLAIR
      </Text>
      <Text fontSize="sm" color="gray.500" mt="1">
        A IA pode demorar até 2 minutos na primeira vez (cold start). Formato
        NIfTI (.nii ou .nii.gz), até 50 MB.
      </Text>

      <VStack gap="3" align="stretch" mt="4">
        <Box
          as="label"
          cursor="pointer"
          border="1px dashed"
          borderColor={arquivo ? "purple.400" : "purple.200"}
          rounded="lg"
          px="4"
          py="3"
          display="flex"
          alignItems="center"
          gap="3"
          bg="purple.50/40"
          _hover={{ borderColor: "purple.500", bg: "purple.50/70" }}
        >
          <Input
            type="file"
            accept=".nii,.nii.gz"
            onChange={aoSelecionarArquivo}
            display="none"
          />
          <Icon as={FaBrain} color="purple.600" />
          <Text fontSize="sm" color={arquivo ? "gray.800" : "gray.500"}>
            {arquivo ? `${arquivo.name} arquivo escolhido` : "Escolher arquivo NIfTI"}
          </Text>
        </Box>

        {erro && (
          <Alert.Root status="error" rounded="xl">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description fontSize="sm">{erro}</Alert.Description>
            </Alert.Content>
          </Alert.Root>
        )}

        <Button
          type="submit"
          colorScheme="purple"
          size="lg"
          rounded="xl"
          disabled={!arquivo || enviando}
        >
          {enviando ? (
            <>
              <Spinner size="sm" />
              Segmentando lesões... {segundos > 0 ? `${segundos}s` : ""}
            </>
          ) : (
            <>
              <Icon as={FaUpload} />
              Analisar exame
            </>
          )}
        </Button>

        {enviando && segundos >= 20 && (
          <Text fontSize="xs" color="gray.500" textAlign="center">
            Continuamos processando o exame. Isso pode levar alguns minutos na
            versão gratuita — não feche esta página.
          </Text>
        )}
      </VStack>
    </Box>
  )
}

export default FormEnvioRessonancia
