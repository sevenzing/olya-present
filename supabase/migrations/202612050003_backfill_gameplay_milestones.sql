update public.game_sessions
set
  bean_threshold_dialogue_seen_at = coalesce(bean_threshold_dialogue_seen_at, coffee_brewed_at),
  all_quests_dialogue_seen_at = coalesce(all_quests_dialogue_seen_at, coffee_brewed_at)
where coffee_brewed_at is not null;
