begin;
set local lock_timeout='5s';

-- A cash advance is a payment of earned payroll, not a second expense line.
-- Link it to its attendance shift so corrections can reverse the cash movement.
alter table public.cash_ledger add column attendance_shift_id uuid references public.attendance_shifts(id);
alter table public.cash_ledger drop constraint if exists cash_ledger_check;
alter table public.cash_ledger add constraint cash_ledger_one_source check(
 num_nonnulls(receipt_id,expense_id,loan_payment_id,payroll_line_id,attendance_shift_id,reverses_id)<=1
);
create unique index cash_attendance_advance_effective on public.cash_ledger(attendance_shift_id)
 where attendance_shift_id is not null and effective;

do $$declare definition text;old_fragment text;new_fragment text;begin
 select pg_get_functiondef('private.reverse_entry(uuid)'::regprocedure) into definition;
 old_fragment=$old$ update public.attendance_shifts set status='reversed' where id=d;$old$;
 new_fragment=$new$
 if exists(select 1 from public.cash_ledger c where c.attendance_shift_id=d and c.effective) then
  if not private.can('cash','create') or not private.can('cash','approve') then raise exception 'FORBIDDEN_CASH';end if;
  update public.cash_ledger set effective=false where attendance_shift_id=d and effective;
  insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,reverses_id,note)
   select c.account_id,c.occurred_on,case c.direction when 'out' then 'in' else 'out' end,c.amount_vnd,c.id,'Đảo ứng lương do điều chỉnh ca '||d
   from public.cash_ledger c where c.attendance_shift_id=d and not c.effective
    and not exists(select 1 from public.cash_ledger r where r.reverses_id=c.id);
 end if;
 update public.attendance_shifts set status='reversed' where id=d;$new$;
 if position(old_fragment in definition)=0 then raise exception 'ATTENDANCE_REVERSAL_PATCH_FAILED';end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $$;

create or replace function public.submit_entry(p_action text,p_date date,p_input jsonb,p_previous uuid,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb;r jsonb;j public.entry_journal;clean jsonb;shift_id uuid;advance_amount bigint;employee_name text;
begin
 if not private.can(private.entry_module(p_action),'view') or not private.can(private.entry_module(p_action),'create') or not private.can(private.entry_module(p_action),'approve') then raise exception 'FORBIDDEN';end if;
 if p_action='attendance' then
  advance_amount=private.entry_money(coalesce(p_input,'{}'),'advance');
  if advance_amount>0 and (nullif(p_input->>'account_id','') is null or not private.can('cash','create') or not private.can('cash','approve')) then raise exception 'ADVANCE_CASH_ACCOUNT_REQUIRED';end if;
  if advance_amount>0 and not exists(select 1 from public.bank_accounts where id=(p_input->>'account_id')::uuid and not archived) then raise exception 'ACTIVE_CASH_ACCOUNT_REQUIRED';end if;
 end if;
 cached=private.begin_request(p_key,'entry:v3',jsonb_build_object('action',p_action,'date',p_date,'input',p_input,'previous',p_previous));
 if cached is not null then return cached;end if;
 perform pg_advisory_xact_lock(170032);
 clean=coalesce(p_input,'{}')||jsonb_build_object('note',coalesce(nullif(trim(p_input->>'note'),''),'Ghi nhận '||p_action));
 if p_previous is not null and p_action<>'target' then
  select * into strict j from public.entry_journal where id=p_previous;
  if j.action<>p_action or j.business_date<>p_date then raise exception 'VERSION_CONFLICT';end if;
  perform private.reverse_entry(p_previous);
  insert into public.entry_changes(journal_id) values(p_previous);
  clean=clean||jsonb_build_object('previous_entry',p_previous);
 end if;
 r=private.submit_entry(p_action,p_date,clean,case when p_action='target' then p_previous end,gen_random_uuid());
 if p_action='attendance' then
  shift_id=(r->>'id')::uuid;
  if advance_amount>0 then
   select e.name into strict employee_name from public.attendance_shifts s join public.employees e on e.id=s.employee_id where s.id=shift_id;
   insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,attendance_shift_id,note)
    values((p_input->>'account_id')::uuid,p_date,'out',advance_amount,shift_id,'Ứng lương · '||employee_name||' · ca '||to_char(p_date,'DD/MM/YYYY')||coalesce(' · '||nullif(trim(p_input->>'note'),''),''));
  end if;
 end if;
 if p_action='target' then update public.targets set active=true where id=(r->>'id')::uuid;end if;
 return private.finish_request(p_key,r);
end $$;

-- Attendance workspace offers a cash account only to users who can view the cash module.
do $$declare definition text;old_fragment text;new_fragment text;begin
 select pg_get_functiondef('private.entry_workspace(text,date)'::regprocedure) into definition;
 old_fragment=$old$if p_module in('sales','receivables','cash','loans','payroll') and private.can('cash','view') then options=options||jsonb_build_object('accounts'$old$;
 new_fragment=$new$if p_module in('sales','receivables','cash','loans','payroll','attendance') and private.can('cash','view') then options=options||jsonb_build_object('accounts'$new$;
 if position(old_fragment in definition)=0 then raise exception 'ATTENDANCE_ACCOUNT_OPTIONS_PATCH_FAILED';end if;
 execute replace(definition,old_fragment,new_fragment);
end $$;

revoke all on function public.submit_entry(text,date,jsonb,uuid,uuid) from public,anon;
grant execute on function public.submit_entry(text,date,jsonb,uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
