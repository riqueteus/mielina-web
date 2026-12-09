import { useEffect, useRef } from "react"
import { Box } from "@chakra-ui/react"
import {
  Niivue,
  SLICE_TYPE,
  MULTIPLANAR_TYPE,
  SHOW_RENDER,
} from "@niivue/niivue"

interface VisualizadorNiiVueProps {
  arquivoOriginal?: File
  flairBase64?: string
  mascaraBase64: string
}

function base64ParaBlobUrl(base64: string, tipo: string): string {
  const binario = atob(base64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) {
    bytes[i] = binario.charCodeAt(i)
  }
  return URL.createObjectURL(new Blob([bytes], { type: tipo }))
}

function VisualizadorNiiVue({ arquivoOriginal, flairBase64, mascaraBase64 }: VisualizadorNiiVueProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // Canvas criado dinamicamente: evita conflito do WebGL quando o React
    // remonta o componente (StrictMode) no mesmo elemento.
    const canvas = document.createElement("canvas")
    canvas.style.width = "100%"
    canvas.style.height = "100%"
    canvas.style.display = "block"
    container.appendChild(canvas)

    let urlOriginal: string | null = null
    let urlMascara: string | null = null
    let cancelado = false

    async function iniciar() {
      const nv = new Niivue({ show3Dcrosshair: true })
      await nv.attachToCanvas(canvas)
      if (cancelado) return

      // 3 planos (axial/coronal/sagital) + render 3D interativo no mesmo grid
      nv.setSliceType(SLICE_TYPE.MULTIPLANAR)
      nv.setMultiplanarLayout(MULTIPLANAR_TYPE.GRID)
      nv.opts.multiplanarShowRender = SHOW_RENDER.ALWAYS
      nv.opts.multiplanarEqualSize = true

      if (arquivoOriginal) {
        urlOriginal = URL.createObjectURL(arquivoOriginal)
      } else if (flairBase64) {
        urlOriginal = base64ParaBlobUrl(flairBase64, "application/octet-stream")
      } else {
        throw new Error("Nenhum volume FLAIR informado para visualização.")
      }
      urlMascara = base64ParaBlobUrl(mascaraBase64, "application/gzip")

      // Carrega o cérebro (FLAIR) e a máscara de lesões juntos: a máscara vira
      // overlay translúcido vermelho sobre a anatomia.
      await nv.loadVolumes([
        {
          url: urlOriginal,
          name: arquivoOriginal?.name || "flair.nii.gz",
          colormap: "gray",
        },
        {
          url: urlMascara,
          name: "lesoes.nii.gz",
          colormap: "red",
          opacity: 0.6,
          cal_min: 0.5,
          cal_max: 1,
        },
      ])
      if (cancelado) return
      nv.drawScene()
    }

    iniciar().catch((erro) => {
      console.error("[NIIVUE] Erro ao carregar os volumes:", erro)
    })

    return () => {
      cancelado = true
      if (urlOriginal) URL.revokeObjectURL(urlOriginal)
      if (urlMascara) URL.revokeObjectURL(urlMascara)
      if (canvas.parentNode === container) container.removeChild(canvas)
    }
  }, [arquivoOriginal, flairBase64, mascaraBase64])

  return (
    <Box
      ref={containerRef}
      w="full"
      h={{ base: "65vh", md: "78vh" }}
      bg="black"
      rounded="2xl"
      overflow="hidden"
      border="1px solid"
      borderColor="purple.100"
    />
  )
}

export default VisualizadorNiiVue
