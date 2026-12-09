-- Guarda os volumes NIfTI (FLAIR original + máscara de lesões) de cada análise
-- de ressonância, em base64, para reabrir o visualizador NiiVue na página de
-- Resultados. Ficam nulos quando a imagem não foi salva.

alter table public.ressonancia_resultados
  add column if not exists flair_nifti_base64 text,
  add column if not exists mask_nifti_base64 text;
