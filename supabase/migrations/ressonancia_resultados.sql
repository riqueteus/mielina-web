-- Resultados das análises de ressonância (segmentação de lesões de EM).
-- Segue o mesmo padrão da tabela triagem_resultados: RLS por usuário,
-- cada um só enxerga e grava os próprios registros.

create table if not exists public.ressonancia_resultados (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  filename text,
  lesion_count integer not null default 0,
  lesion_volume_ml double precision not null default 0,
  mensagem text,
  criado_em timestamptz not null default now()
);

create index if not exists ressonancia_resultados_usuario_idx
  on public.ressonancia_resultados (usuario_id, criado_em desc);

alter table public.ressonancia_resultados enable row level security;

drop policy if exists "ressonancia_select_own" on public.ressonancia_resultados;
create policy "ressonancia_select_own"
  on public.ressonancia_resultados
  for select
  using (auth.uid() = usuario_id);

drop policy if exists "ressonancia_insert_own" on public.ressonancia_resultados;
create policy "ressonancia_insert_own"
  on public.ressonancia_resultados
  for insert
  with check (auth.uid() = usuario_id);

drop policy if exists "ressonancia_delete_own" on public.ressonancia_resultados;
create policy "ressonancia_delete_own"
  on public.ressonancia_resultados
  for delete
  using (auth.uid() = usuario_id);
