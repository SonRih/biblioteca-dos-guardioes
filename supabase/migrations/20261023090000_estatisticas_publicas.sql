-- Fase 6C: estatísticas no perfil público (ADR-046).
--
-- Anônimos podem ler o panorama e o mapa de atividade de quem escolheu
-- "Público". stats_owner continua decidindo (can_view com viewer nulo só
-- aceita PUBLIC) e a RLS das fontes limita o cálculo ao que é público.
-- As demais RPCs seguem só para authenticated.

grant execute on function
  private.partial_end(date, public.date_precision),
  private.fits_period(date, public.date_precision, date, date),
  private.overlaps_period(date, public.date_precision, date, date),
  private.stats_visibility(uuid),
  private.stats_owner(uuid),
  private.stats_check_period(date, date, integer),
  private.stats_scope(uuid, uuid, public.user_game_status, public.tracking_mode),
  private.stats_game_platform(uuid, uuid),
  private.platform_family(uuid),
  private.stats_game_on_platform(uuid, uuid, uuid),
  private.stats_snapshot_deltas(uuid[], boolean),
  private.stats_sessions(uuid, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  private.stats_completions_base(uuid, uuid, uuid, public.user_game_status, public.tracking_mode, boolean)
to anon;

-- SECURITY INVOKER: a RLS de playtime_snapshots/game_sessions decide o que entra.
grant execute on function public.playtime_breakdown(uuid[]) to anon;
grant select on public.v_journey_events to anon;

grant execute on function
  public.stats_overview(uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.activity_heatmap(integer, uuid, boolean)
to anon;
