# ADR-042 — Capturas: compressão e miniaturas geradas no cliente

- **Status:** APROVADA
- **Data:** 2026-10-15
- **Decisão de origem:** Fase 5, Etapa 5B (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-019, ADR-030, ADR-038, ADR-039, ADR-040, doc 06 §6

## Contexto

A galeria de capturas precisa de miniaturas eficientes. A transformação de imagens do Supabase Storage (imgproxy) está **desligada** no ambiente local e, no Supabase hospedado, depende do plano (Pro). Uma solução que funcione só em alguns ambientes quebraria o requisito de "funcionar manual, sem dependência externa".

## Decisão

1. **Recodificação sempre no cliente:** toda captura passa pelo canvas antes do envio — reduzida ao lado maior de 2560 px quando preciso e codificada em WebP 0,9 (JPEG se o navegador não codificar WebP; 0,75 se passar de 10 MB). Isso **descarta metadados (EXIF), inclusive localização**, de todo envio, o que importa porque capturas podem ser públicas. O limite de 10 MB e os tipos JPEG/PNG/WebP continuam valendo no bucket e na política.
2. **Miniatura WebP gerada no cliente** (lado maior 480 px), enviada ao lado do original: `{user_id}/captures/{id}.thumb.webp`, até **512 kB** (política de INSERT própria).
3. `captures.has_thumbnail` (definido no envio) diz se a miniatura existe; `captures.thumb_path` é **coluna gerada** a partir de `storage_path`, com índice único. Sem miniatura (navegador sem WebP, falha no envio dela ou registros antigos), a galeria usa o original.
4. **Leitura por terceiros** da miniatura segue a da captura: política `captures_thumbs_select` com subconsulta à RLS de `public.captures` (visibilidade efetiva, ADR-018).
5. **Ordem do envio:** original → miniatura → linha. Se a linha falhar, o cliente apaga os arquivos (órfãos). A política de remoção de órfãos passou a proteger também a miniatura de uma captura existente.
6. **Expurgo** (ADR-039): `list_expired_trash_objects` devolve original e miniatura. A exclusão de conta já apaga a pasta inteira do usuário.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Transformação de imagens do Storage | indisponível no local e dependente de plano no hospedado |
| Edge Function gerando miniaturas | custo e latência por envio; processamento de imagem no Deno sem necessidade |
| Só o original, reduzido via CSS | baixa a imagem inteira em cada miniatura da galeria |

## Consequências

- Nenhum arquivo chega ao Storage com o EXIF original (doc 05). Em troca, PNGs de captura de tela viram WebP com perda leve (0,9), imperceptível na galeria e na visualização ampliada; o arquivo bruto não é preservado.
- A garantia vale para o cliente oficial; um cliente que chame o Storage direto pode enviar imagens com EXIF para a própria pasta (só visíveis conforme a captura). Remover metadados no servidor fica para quando houver processamento de mídia no servidor.
- O dono pode marcar `has_thumbnail` sem enviar a miniatura; o efeito é só uma imagem quebrada para o próprio dono e quem ele autorizou ver.
- Se a transformação do Storage ficar disponível em todos os ambientes, esta ADR pode ser revista; os originais e as URLs assinadas não mudam.
