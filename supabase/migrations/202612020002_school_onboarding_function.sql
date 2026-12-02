-- Create a school and its first owner in one transaction.
-- The function derives the owner from the signed-in Supabase Auth session.

create or replace function public.create_school_with_owner(_school_name text)
returns table (new_school_id uuid, new_school_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_school_id uuid;
  signed_in_user_id uuid := (select auth.uid());
begin
  if signed_in_user_id is null then
    raise exception 'You must be signed in to create a school.';
  end if;

  if _school_name is null or length(trim(_school_name)) = 0 then
    raise exception 'School name is required.';
  end if;

  insert into public.schools (name, created_by)
  values (trim(_school_name), signed_in_user_id)
  returning id into created_school_id;

  insert into public.school_memberships (school_id, user_id, role)
  values (created_school_id, signed_in_user_id, 'owner');

  return query
  select created_school_id, trim(_school_name);
end;
$$;

revoke all on function public.create_school_with_owner(text) from public, anon;
grant execute on function public.create_school_with_owner(text) to authenticated;
