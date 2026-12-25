-- Create a wedding project and its starter checklist atomically under the caller's RLS identity.
create or replace function public.create_wedding_project_with_checklist(
  p_title text,
  p_event_date date default null,
  p_city text default null,
  p_guest_count integer default null,
  p_budget_max numeric default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if nullif(btrim(p_title), '') is null or length(btrim(p_title)) > 160 then
    raise exception 'Wedding title must be between 1 and 160 characters' using errcode = '22023';
  end if;
  if p_guest_count is not null and (p_guest_count < 1 or p_guest_count > 100000) then
    raise exception 'Guest count must be between 1 and 100000' using errcode = '22023';
  end if;
  if p_budget_max is not null and (p_budget_max < 0 or p_budget_max > 999999999999.99) then
    raise exception 'Invalid INR budget' using errcode = '22023';
  end if;

  insert into public.wedding_projects (
    customer_id, title, event_date, city, guest_count, budget_max, currency, status
  ) values (
    v_user_id, btrim(p_title), p_event_date, nullif(btrim(coalesce(p_city, '')), ''),
    p_guest_count, p_budget_max, 'INR', 'planning'
  )
  returning id into v_project_id;

  insert into public.wedding_tasks (
    wedding_project_id, title, category, created_by, status
  ) values
    (v_project_id, 'Set your wedding date', 'Planning', v_user_id, 'todo'),
    (v_project_id, 'Shortlist wedding venues', 'Venue', v_user_id, 'todo'),
    (v_project_id, 'Book photographer and filmmaker', 'Photography', v_user_id, 'todo'),
    (v_project_id, 'Plan outfits and styling', 'Fashion', v_user_id, 'todo'),
    (v_project_id, 'Finalize catering', 'Catering', v_user_id, 'todo'),
    (v_project_id, 'Plan decor and flowers', 'Decor', v_user_id, 'todo');

  return v_project_id;
end;
$$;

revoke execute on function public.create_wedding_project_with_checklist(text, date, text, integer, numeric) from public, anon;
grant execute on function public.create_wedding_project_with_checklist(text, date, text, integer, numeric) to authenticated;
