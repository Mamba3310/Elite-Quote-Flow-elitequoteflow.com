-- Customer quote experience. Safe to rerun after supabase-schema.sql.
-- Adds job photos/video, Good/Better/Best options, add-ons, and change requests.
-- Also returns expired quotes so the public page can show the business contact.

alter table public.quotes
  add column if not exists job_media jsonb not null default '[]'::jsonb,
  add column if not exists quote_options jsonb not null default '[]'::jsonb,
  add column if not exists quote_addons jsonb not null default '[]'::jsonb,
  add column if not exists selected_option_id text,
  add column if not exists selected_addon_ids jsonb not null default '[]'::jsonb,
  add column if not exists accepted_selection jsonb;

alter table public.quotes drop constraint if exists quotes_job_media_check;
alter table public.quotes add constraint quotes_job_media_check check (
  jsonb_typeof(job_media) = 'array'
  and jsonb_array_length(job_media) <= 5
  and octet_length(job_media::text) <= 8000000
) not valid;
alter table public.quotes drop constraint if exists quotes_quote_options_check;
alter table public.quotes add constraint quotes_quote_options_check check (
  jsonb_typeof(quote_options) = 'array' and jsonb_array_length(quote_options) <= 3
) not valid;
alter table public.quotes drop constraint if exists quotes_quote_addons_check;
alter table public.quotes add constraint quotes_quote_addons_check check (
  jsonb_typeof(quote_addons) = 'array' and jsonb_array_length(quote_addons) <= 8
) not valid;

create or replace function public.get_public_quote_by_token(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  quote_id uuid;
  result jsonb;
begin
  update public.quotes q set view_count = q.view_count + 1,
    first_viewed_at = coalesce(q.first_viewed_at, now()), last_viewed_at = now()
  where q.public_token = p_token
  returning q.id into quote_id;
  if quote_id is null then return null; end if;
  select jsonb_build_object(
    'id', q.id, 'customer', q.customer, 'service', q.service, 'amount', q.amount,
    'currency', q.currency, 'quote_terms', q.quote_terms, 'expires_at', q.expires_at,
    'status', q.status, 'invoice_status', q.invoice_status, 'line_items', q.line_items,
    'subtotal_amount', q.subtotal_amount, 'tax_rate', q.tax_rate,
    'discount_amount', q.discount_amount, 'deposit_percent', q.deposit_percent,
    'stripe_payment_url', q.stripe_payment_url, 'deposit_paid_at', q.deposit_paid_at,
    'accepted_at', q.accepted_at, 'accepted_by_name', q.accepted_by_name,
    'accepted_by_email', q.accepted_by_email, 'accepted_signature', q.accepted_signature,
    'accepted_selection', q.accepted_selection, 'rejected_reason', q.rejected_reason,
    'job_media', q.job_media, 'quote_options', q.quote_options, 'quote_addons', q.quote_addons,
    'selected_option_id', q.selected_option_id, 'selected_addon_ids', q.selected_addon_ids,
    'expired', q.expires_at is not null and q.expires_at < current_date and q.status = 'sent',
    'brand', jsonb_build_object('business_name', p.business_name, 'company_logo_url', p.company_logo_url,
      'brand_color', p.brand_color, 'company_address', p.company_address, 'phone', p.phone)
  ) into result from public.quotes q join public.profiles p on p.id = q.user_id where q.id = quote_id;
  return result;
end;
$$;

drop function if exists public.respond_to_public_quote(uuid, text, text, text, text, text);

create or replace function public.respond_to_public_quote(
  p_token uuid, p_action text, p_name text default '', p_email text default '',
  p_signature text default '', p_reason text default '', p_option_id text default '',
  p_addon_ids jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  quote public.quotes%rowtype;
  chosen_option jsonb;
  addon jsonb;
  addon_id text;
  chosen_addons jsonb := '[]'::jsonb;
  addon_total numeric := 0;
  next_amount numeric;
  previous_amount numeric;
begin
  if p_action not in ('accept', 'decline', 'changes') then raise exception 'Invalid quote response.' using errcode = '22023'; end if;
  if p_action = 'accept' and (length(trim(coalesce(p_name, ''))) not between 1 and 120 or length(trim(coalesce(p_signature, ''))) not between 1 and 30000) then
    raise exception 'Name and signature are required to accept.' using errcode = '22023';
  end if;
  if p_action in ('decline', 'changes') and length(trim(coalesce(p_reason, ''))) > 1000 then raise exception 'Response note is too long.' using errcode = '22023'; end if;
  if p_action = 'changes' and length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Tell the business what you would like changed.' using errcode = '22023'; end if;
  if p_addon_ids is null or jsonb_typeof(p_addon_ids) <> 'array' or jsonb_array_length(p_addon_ids) > 8 then raise exception 'Add-on selection is invalid.' using errcode = '22023'; end if;
  select * into quote from public.quotes q
  where q.public_token = p_token and q.status = 'sent' and (q.expires_at is null or q.expires_at >= current_date);
  if quote.id is null then return jsonb_build_object('received', false); end if;
  previous_amount := quote.amount;
  next_amount := quote.amount;
  if p_action = 'accept' and coalesce(trim(p_option_id), '') <> '' then
    select opt into chosen_option from jsonb_array_elements(coalesce(quote.quote_options, '[]'::jsonb)) opt
    where opt->>'id' = trim(p_option_id) limit 1;
    if chosen_option is null then raise exception 'Choose one of the listed options.' using errcode = '22023'; end if;
    next_amount := (chosen_option->>'amount')::numeric;
  end if;
  if p_action = 'accept' then
    for addon_id in select jsonb_array_elements_text(p_addon_ids) loop
      select opt into addon from jsonb_array_elements(coalesce(quote.quote_addons, '[]'::jsonb)) opt where opt->>'id' = addon_id limit 1;
      if addon is not null then
        addon_total := addon_total + coalesce((addon->>'amount')::numeric, 0);
        chosen_addons := chosen_addons || jsonb_build_array(jsonb_build_object('id', addon->>'id', 'label', addon->>'label', 'amount', (addon->>'amount')::numeric));
      end if;
    end loop;
    next_amount := round(next_amount + addon_total, 2);
    if next_amount <= 0 then raise exception 'The selected total must stay above zero.' using errcode = '22023'; end if;
  end if;
  update public.quotes q set
    status = case when p_action = 'accept' then 'won' when p_action = 'decline' then 'lost' else q.status end,
    status_changed_at = case when p_action = 'changes' then q.status_changed_at else now() end,
    updated_at = now(),
    amount = case when p_action = 'accept' then next_amount else q.amount end,
    accepted_at = case when p_action = 'accept' then now() else q.accepted_at end,
    accepted_by_name = case when p_action = 'accept' then trim(p_name) else q.accepted_by_name end,
    accepted_by_email = case when p_action = 'accept' then nullif(trim(p_email), '') else q.accepted_by_email end,
    accepted_signature = case when p_action = 'accept' then p_signature else q.accepted_signature end,
    rejected_reason = case
      when p_action = 'decline' then nullif(trim(p_reason), '')
      when p_action = 'changes' then 'Change requested: ' || trim(p_reason)
      else null end,
    selected_option_id = case when p_action = 'accept' then nullif(trim(p_option_id), '') else q.selected_option_id end,
    selected_addon_ids = case when p_action = 'accept' then coalesce(p_addon_ids, '[]'::jsonb) else q.selected_addon_ids end,
    accepted_selection = case when p_action = 'accept' then jsonb_build_object(
      'option', case when chosen_option is null then null else jsonb_build_object('id', chosen_option->>'id', 'label', chosen_option->>'label', 'amount', (chosen_option->>'amount')::numeric) end,
      'addons', chosen_addons,
      'total', next_amount,
      'deposit', round(next_amount * q.deposit_percent / 100.0, 2)
    ) else q.accepted_selection end
  where q.id = quote.id;
  return jsonb_build_object(
    'received', true,
    'status', case when p_action = 'accept' then 'accepted' when p_action = 'changes' then 'changes' else 'declined' end,
    'deposit_percent', quote.deposit_percent,
    'deposit_paid_at', quote.deposit_paid_at,
    'stripe_payment_url', case when p_action = 'accept' and next_amount = previous_amount then quote.stripe_payment_url else null end,
    'amount', next_amount,
    'previous_amount', previous_amount,
    'quote_id', quote.id,
    'user_id', quote.user_id,
    'service', quote.service,
    'customer', quote.customer,
    'email', quote.email,
    'currency', quote.currency,
    'owner_user_id', case when p_action in ('decline', 'changes') then quote.user_id else null end,
    'business_name', (select p.business_name from public.profiles p where p.id = quote.user_id)
  );
end;
$$;

revoke all on function public.get_public_quote_by_token(uuid) from public, anon, authenticated;
revoke all on function public.respond_to_public_quote(uuid, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.get_public_quote_by_token(uuid) to service_role;
grant execute on function public.respond_to_public_quote(uuid, text, text, text, text, text, text, jsonb) to service_role;
