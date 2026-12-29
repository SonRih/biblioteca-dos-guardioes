-- Corpo masculino ou feminino no personagem (ADR-118). Sem a chave, vale o masculino.
create or replace function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 1500
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in (
          'skin', 'eyeColor', 'markColor', 'hairColor', 'outfitColor', 'hatColor', 'glassesColor',
          'maskColor', 'earColor', 'neckColor', 'wristColor', 'backColor', 'leftColor', 'rightColor', 'petColor', 'cape'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in (
          'eyes', 'brows', 'mouth', 'mark', 'hair', 'beard', 'outfit', 'hat', 'glasses', 'mask', 'ear',
          'neck', 'wrist', 'back', 'left', 'right', 'pet', 'aura', 'face', 'stage', 'stand'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        when e.key = 'body' then e.value in ('"m"'::jsonb, '"f"'::jsonb)
        else false
      end
    )
  );
$$;
