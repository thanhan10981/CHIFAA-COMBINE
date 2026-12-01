begin;

-- A kiosk is a stock-holding warehouse. Non-sale issues reduce stock without
-- creating revenue; every issue remains linked to the received return lot.
create table public.kiosk_stock_issues (
 id uuid primary key default gen_random_uuid(),
 lot_id uuid not null references public.kiosk_return_lots(id),
 issue_on date not null,
 quantity numeric(20,6) not null check(quantity>0 and quantity<>'NaN'::numeric),
 note text not null check(length(trim(note)) between 5 and 2000),
 status text not null default 'posted' check(status in ('posted','reversed')),
 reversed_on date,
 reversal_note text,
 version bigint not null default 1 check(version>0),
 created_at timestamptz not null default now(), created_by uuid references auth.users(id),
 updated_at timestamptz not null default now(), updated_by uuid references auth.users(id),
 check((status='reversed')=(reversed_on is not null)),
 check((status='reversed')=(reversal_note is not null)),
 check(reversed_on is null or reversed_on>=issue_on)
);
create index kiosk_stock_issues_lot_date_idx on public.kiosk_stock_issues(lot_id,issue_on,id);
insert into private.table_modules values('kiosk_stock_issues','kiosk');
alter table public.kiosk_stock_issues enable row level security;
create policy kiosk_stock_issues_read on public.kiosk_stock_issues for select to authenticated using((select private.can('kiosk','view')));
create trigger kiosk_stock_issues_audit before insert or update or delete on public.kiosk_stock_issues for each row execute function private.record_change('kiosk');
revoke all on public.kiosk_stock_issues from public,anon,authenticated;
grant select on public.kiosk_stock_issues to authenticated;

create function public.kiosk_stock_issue(p_action text,p_id uuid,p_expected_version bigint,p_date date,p_input jsonb,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; lot public.kiosk_return_lots; issue public.kiosk_stock_issues; reason_text text; used numeric; quantity numeric; issue_id uuid;
begin
 if not private.can('kiosk','approve') or not private.can('kiosk','view') or not private.can('stores','view') or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_action not in ('issue','reverse') or p_id is null or p_expected_version is null or p_expected_version<1 or p_date is null or not isfinite(p_date) or jsonb_typeof(p_input) is distinct from 'object' then raise exception 'INVALID_KIOSK_ISSUE';end if;
 reason_text=trim(coalesce(p_input->>'note',''));if length(reason_text)<5 or length(reason_text)>2000 then raise exception 'KIOSK_REASON_REQUIRED';end if;
 if p_action='reverse' and not private.can('admin','manage') then raise exception 'FORBIDDEN';end if;
 if p_action='issue' and coalesce(p_input->>'quantity','') !~ '^[0-9]{1,14}([.][0-9]{1,6})?$' then raise exception 'INVALID_KIOSK_ISSUE';end if;
 if p_action='issue' then quantity=(p_input->>'quantity')::numeric;if quantity<=0 then raise exception 'INVALID_KIOSK_ISSUE';end if;end if;
 cached=private.begin_request(p_key,'kiosk_stock_issue:'||p_action,jsonb_build_object('id',p_id,'version',p_expected_version,'date',p_date,'input',p_input));if cached is not null then return cached;end if;
 perform private.assert_open(p_date);
 if p_action='issue' then
  select * into strict lot from public.kiosk_return_lots where id=p_id for update;
  if lot.version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
  if lot.status<>'received' or p_date<lot.received_on then raise exception 'KIOSK_RECEIPT_REQUIRED';end if;
  if exists(select 1 from public.sales_lines l join public.sales_documents d on d.id=l.document_id where l.id=lot.source_line_id and (l.version<>lot.source_line_version or d.version<>lot.source_document_version or d.status<>'posted')) then raise exception 'KIOSK_SOURCE_CHANGED';end if;
  if exists(select 1 from public.kiosk_sales where lot_id=lot.id and status='posted' and sold_on>p_date)
   or exists(select 1 from public.kiosk_stock_issues where lot_id=lot.id and status='posted' and issue_on>p_date) then raise exception 'KIOSK_BACKDATED_ISSUE';end if;
  select coalesce((select sum(i.quantity) from public.kiosk_sales k join public.kiosk_sale_items i on i.sale_id=k.id where k.lot_id=lot.id and k.status='posted'),0)
   +coalesce((select sum(i.quantity) from public.kiosk_stock_issues i where i.lot_id=lot.id and i.status='posted'),0) into used;
  if quantity>lot.quantity-used then raise exception 'KIOSK_INSUFFICIENT_STOCK';end if;
  insert into public.kiosk_stock_issues(lot_id,issue_on,quantity,note) values(lot.id,p_date,quantity,reason_text) returning id into issue_id;
  return private.finish_request(p_key,jsonb_build_object('issue_id',issue_id,'status','posted'));
 else
  select * into strict issue from public.kiosk_stock_issues where id=p_id for update;
  if issue.version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
  if issue.status<>'posted' or p_date<issue.issue_on then raise exception 'KIOSK_INVALID_STATUS';end if;
  select * into strict lot from public.kiosk_return_lots where id=issue.lot_id for update;
  if exists(select 1 from public.sales_lines l join public.sales_documents d on d.id=l.document_id where l.id=lot.source_line_id and (l.version<>lot.source_line_version or d.version<>lot.source_document_version or d.status<>'posted')) then raise exception 'KIOSK_SOURCE_CHANGED';end if;
  update public.kiosk_stock_issues set status='reversed',reversed_on=p_date,reversal_note=reason_text where id=issue.id;
  return private.finish_request(p_key,jsonb_build_object('issue_id',issue.id,'status','reversed'));
 end if;
end $$;
revoke all on function public.kiosk_stock_issue(text,uuid,bigint,date,jsonb,uuid) from public,anon;
grant execute on function public.kiosk_stock_issue(text,uuid,bigint,date,jsonb,uuid) to authenticated;

-- Extend the stock and cost projections with posted issues while keeping them
-- separate from sales, revenue, and gross-profit calculations.
do $patch$
declare definition text; old_fragment text; new_fragment text; stock_join text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='declare sources jsonb; inventory jsonb; history jsonb=''[]'';';
 new_fragment=old_fragment||' issue_history jsonb=''[]'';';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_ISSUE_REPORT_DECLARATION_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 stock_join='left join lateral(select sum(i.quantity) quantity from public.kiosk_sales k join public.kiosk_sale_items i on i.sale_id=k.id where k.lot_id=r.id and k.status=''posted'' and k.sold_on<=p_to) sold on true';
 if strpos(definition,stock_join)=0 then raise exception 'KIOSK_ISSUE_SALES_JOIN_MISMATCH';end if;
 definition=replace(definition,stock_join,stock_join||' left join lateral(select sum(i.quantity) quantity from public.kiosk_stock_issues i where i.lot_id=r.id and (i.status=''posted'' or i.reversed_on>p_to) and i.issue_on<=p_to) issued on true');
 old_fragment='coalesce(sold.quantity,0)::text sold,';
 new_fragment=old_fragment||'coalesce(issued.quantity,0)::text issued,';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_ISSUE_STOCK_PROJECTION_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 definition=replace(definition,'r.quantity-coalesce(sold.quantity,0)','r.quantity-coalesce(sold.quantity,0)-coalesce(issued.quantity,0)');
 old_fragment=' if private.can(''audit'',''view'') then';
 new_fragment=$add$ select coalesce(jsonb_agg(to_jsonb(page)),'[]') into issue_history from (
   select i.id,i.version,i.lot_id,i.issue_on,p.name product,coalesce(w.name,'Kho đã hoàn tác') warehouse,i.quantity::text quantity,i.note,i.status,i.reversed_on,i.reversal_note
   from public.kiosk_stock_issues i join public.kiosk_return_lots r on r.id=i.lot_id join public.products p on p.id=r.product_id left join public.warehouses w on w.id=r.warehouse_id
   where i.issue_on between p_from and p_to or (i.reversed_on between p_from and p_to)
   order by i.created_at desc,i.id limit 50
  ) page;
 if private.can('audit','view') then$add$;
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_ISSUE_HISTORY_INSERT_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='''sales'',history,''valuation'',valuation,''checked_at'',now())';
 new_fragment='''sales'',history,''issues'',issue_history,''valuation'',valuation,''checked_at'',now())';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_ISSUE_REPORT_RESULT_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $patch$;

-- Sales consume the same lot pool and must account for earlier non-sale issues.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_action(text,uuid,bigint,date,jsonb,uuid)'::regprocedure) into definition;
 old_fragment=$old$if quantity<=0 or used+quantity>lot.quantity then raise exception 'KIOSK_INSUFFICIENT_STOCK';end if;$old$;
 new_fragment=$new$if quantity<=0 or used+quantity+(select coalesce(sum(i.quantity),0) from public.kiosk_stock_issues i where i.lot_id=lot.id and i.status='posted')>lot.quantity then raise exception 'KIOSK_INSUFFICIENT_STOCK';end if;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_ISSUE_SALE_GUARD_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment=$old$if exists(select 1 from public.kiosk_sales where lot_id=lot.id and status='posted') then raise exception 'KIOSK_LINKED_SALE';end if;$old$;
 new_fragment=old_fragment||$add$if exists(select 1 from public.kiosk_stock_issues where lot_id=lot.id and status='posted') then raise exception 'KIOSK_LINKED_ISSUE';end if;$add$;
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_ISSUE_RECEIPT_GUARD_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

commit;
