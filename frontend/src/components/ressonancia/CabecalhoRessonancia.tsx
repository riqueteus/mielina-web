import { Alert, Box, HStack, Icon, Text } from "@chakra-ui/react"
import { FaBrain } from "react-icons/fa6"

function CabecalhoRessonancia() {
  return (
    <>
      <Box>
        <HStack gap="3" mb="2">
          <Icon as={FaBrain} boxSize="7" color="#7c3aed" />
          <Text fontSize={{ base: "2xl", md: "3xl" }} color="#7c3aed" fontWeight="bold">
            Ressonância (Lesões)
          </Text>
        </HStack>
        <Text color="gray.500">
          Envie um exame FLAIR em NIfTI (.nii ou .nii.gz). A IA segmenta as
          lesões de esclerose múltipla e mostra o cérebro com as lesões
          destacadas.
        </Text>
      </Box>

      <Alert.Root status="info" rounded="xl">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Description fontSize="sm" color="gray.600">
            Esta análise é um apoio visual e
            <b> não substitui a avaliação do seu médico</b>. Leve o resultado
            ao seu profissional de saúde para interpretação clínica.
          </Alert.Description>
        </Alert.Content>
      </Alert.Root>
    </>
  )
}

export default CabecalhoRessonancia
