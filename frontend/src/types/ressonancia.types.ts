export interface ResultadoSegmentacao {
  filename: string;
  status: string;
  lesion_count: number;
  lesion_volume_ml: number;
  mask_nifti_gz_base64: string;
  message: string;
}

export interface ResultadoEnvioRessonancia {
  sucesso: boolean;
  resultado?: ResultadoSegmentacao;
  erro?: string;
}
