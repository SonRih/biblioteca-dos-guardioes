-- ADR-111 — o tipo POST em migration própria: um valor novo de enum só pode ser usado depois do commit.
alter type public.activity_type add value if not exists 'POST';
