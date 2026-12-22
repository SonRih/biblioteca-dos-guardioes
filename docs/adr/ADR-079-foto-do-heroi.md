# ADR-079 — Cadastro completo do herói e foto privada

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** Fase 14.4 (`docs/PROMPT-FASE-14.4.md`), Etapa 14.4B
- **Relacionadas:** ADR-030 (Storage), ADR-071 (companheiros), ADR-019 (expurgo)

## Contexto

O Salão dos Heróis (14.2A) só cadastrava o nome; editar era um formulário solto na página do herói. O dono quer registrar cada pessoa direito, com foto. O herói é **qualquer pessoa que o dono decidir registrar** (amigo do Discord, da família), quase sempre sem conta no app. Uma foto dessa pessoa é dado pessoal de terceiro.

## Decisão

1. **Diálogo único** "Novo herói" / "Editar herói": nome, apelido, foto, cor, ícone, observação e, se houver amigos, "É seu amigo no app?" (opcional, só atalho). O recorte da foto abre **no lugar** do diálogo (nunca dois modais) e o que foi digitado continua.
2. **Foto em bucket próprio, privado e só do dono** (`companion-photos`, 2 MB, JPEG/PNG/WebP): leitura, envio e remoção apenas na pasta `{user_id}/`. Nem amigos leem; a foto nunca sai do Salão do dono.
3. **Recorte e recodificação no navegador** (o mesmo do avatar, Fase 13A): só a imagem final sobe, sem EXIF/GPS.
4. `companions.photo_path` com formato `{user_id}/companions/{uuid}.{ext}` e checagem de que a pasta é a do dono. `set_companion_photo(id, path)` liga só arquivo já enviado e devolve a foto anterior; o app apaga a anterior (melhor esforço).
5. **Órfãs** (herói apagado ou juntado, troca interrompida) com mais de 1 dia entram em `list_expired_trash_objects` e saem no expurgo diário pela Storage API. A exclusão da conta apaga o bucket.
6. Avatares genéricos próprios ficaram de fora desta etapa (sem foto, continua a inicial ou o ícone na cor escolhida).

## Consequências

- Migration `20261129090000_herois_cadastro.sql`; `list_companions` passa a devolver `photo_path` (recriada).
- Edge Function `delete-account` inclui o bucket novo (reimplantar).
- pgTAP `331_herois_cadastro`: bucket, RLS por pasta (outro usuário não lê, não envia, não apaga), `set_companion_photo` e expurgo.
