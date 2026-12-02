begin;

alter table public.receivables
 add column note text not null default ''
 check(length(note)<=2000);

do $migration$
declare
 definition text;
 updated text;
 old_clean text := 'clean=coalesce(p_input,''{}'')||jsonb_build_object(''note'',coalesce(nullif(trim(p_input->>''note''),''''),''Ghi nhận ''||p_action));';
 new_clean text := 'if p_action in(''debt'',''payable'') and length(trim(coalesce(p_input->>''note'','''')))<3 then raise exception ''INVALID_DEBT_NOTE'';end if;clean=coalesce(p_input,''{}'')||jsonb_build_object(''note'',coalesce(nullif(trim(p_input->>''note''),''''),''Ghi nhận ''||p_action));';
 old_insert text := 'insert into public.receivables(store_id,incurred_on,due_on,amount_vnd,opening_balance) values((p_input->>''store_id'')::uuid,p_date,nullif(p_input->>''due_on'','''')::date,amount,true)';
 new_insert text := 'insert into public.receivables(store_id,incurred_on,due_on,amount_vnd,opening_balance,note) values((p_input->>''store_id'')::uuid,p_date,nullif(p_input->>''due_on'','''')::date,amount,true,trim(p_input->>''note''))';
 old_receivable_select text := 'balance_vnd,r.store_id from public.receivables r join public.stores s on s.id=r.store_id where r.incurred_on<=p_date';
 new_receivable_select text := $sql$balance_vnd,r.store_id,concat_ws('; ',nullif(r.note,''),case when private.can('returns','view') then (select string_agg(U&'Tr\1EA3 h\00E0ng \00B7 \0110\01A1n '||upper(left(o.id::text,8))||U&' \00B7 ng\00E0y '||to_char(rs.returned_on,'YYYY-MM-DD'),'; ' order by rs.returned_on,rs.id) from public.order_return_supports rs join public.deliveries d on d.id=rs.delivery_id join public.customer_orders o on o.id=d.order_id where rs.status='posted' and (exists(select 1 from public.debt_adjustments da where da.id=rs.adjustment_id and da.receivable_id=r.id) or exists(select 1 from public.order_return_credit_applications a join public.order_return_support_lines l on l.id=a.support_line_id where a.receivable_id=r.id and l.support_id=rs.id))) end) note from public.receivables r join public.stores s on s.id=r.store_id where r.incurred_on<=p_date$sql$;
begin
 definition := pg_get_functiondef('private.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 if position(new_insert in definition)=0 then
  if position(old_insert in definition)=0 then raise exception 'RECEIVABLE_INSERT_SOURCE_MISMATCH'; end if;
  definition := replace(definition,old_insert,new_insert);
  execute definition;
 end if;

 definition := pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 updated := replace(definition,old_clean,new_clean);
 if updated=definition and position(new_clean in definition)=0 then raise exception 'ENTRY_NOTE_VALIDATION_SOURCE_MISMATCH'; end if;
 if updated<>definition then execute updated; end if;

 definition := pg_get_functiondef('private.entry_workspace(text,date)'::regprocedure);
 updated := replace(definition,old_receivable_select,new_receivable_select);
 if updated=definition and position(new_receivable_select in definition)=0 then
  raise exception 'RECEIVABLE_WORKSPACE_SOURCE_MISMATCH';
 end if;
 if updated<>definition then definition := updated; end if;
 updated := replace(definition,
  '::text,null::uuid from public.entry_payables p',
  '::text,null::uuid,p.note from public.entry_payables p');
 if updated=definition and position('null::uuid,p.note from public.entry_payables p' in definition)=0 then
  raise exception 'PAYABLE_WORKSPACE_SOURCE_MISMATCH';
 end if;
 if updated<>definition then definition := updated; end if;
 execute definition;
end $migration$;

notify pgrst,'reload schema';
commit;
