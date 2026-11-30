alter table public.agent_code_pool
  add column slug text,
  add column emoji text;

update public.agent_code_pool
set slug = identity.slug,
    emoji = identity.emoji
from (values
  (1, 'unicorn', '🦄'),
  (2, 'duck', '🦆'),
  (3, 'frog', '🐸'),
  (4, 'bunny', '🐰'),
  (5, 'fox', '🦊'),
  (6, 'fix', '🐠'),
  (7, 'lion', '🦁'),
  (8, 'whale', '🐳'),
  (9, 'hedgehog', '🦔')
) as identity(sort_order, slug, emoji)
where public.agent_code_pool.sort_order = identity.sort_order;

do $$
begin
  if exists (
    select 1
    from public.participants
    join public.agent_code_pool
      on public.participants.agent_code = public.agent_code_pool.code
    where public.agent_code_pool.sort_order > 9
      and public.participants.role = 'agent'
  ) then
    raise exception 'Cannot remove helper identities 10 and 11 because participants already use them.';
  end if;
end;
$$;

delete from public.agent_code_pool where sort_order > 9;

alter table public.agent_code_pool
  alter column slug set not null,
  alter column emoji set not null,
  add constraint agent_code_pool_slug_unique unique (slug),
  add constraint agent_code_pool_emoji_unique unique (emoji),
  add constraint agent_code_pool_slug_format check (slug ~ '^[a-z]+$');
