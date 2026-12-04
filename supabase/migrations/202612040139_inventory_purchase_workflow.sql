begin;
set local lock_timeout='5s';

-- The existing expense category audit trigger uses the shared version/audit fields.
alter table public.expense_categories add column if not exists id uuid not null default gen_random_uuid();
alter table public.expense_categories add column if not exists version bigint not null default 1 check(version>0);
alter table public.expense_categories add column if not exists updated_at timestamptz not null default now();
alter table public.expense_categories add column if not exists updated_by uuid references auth.users(id);
insert into public.expense_categories(code,name,report_bucket)
values('purchase','Nhập hàng','other') on conflict(code) do nothing;

create function public.post_inventory_purchase(
 p_warehouse uuid,p_date date,p_lines jsonb,p_payment_method text,
 p_account_id uuid,p_partner text,p_due_on date,p_note text,p_key uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; receipt jsonb; finance jsonb; total bigint; note_text text; payable_code text;
begin
 if not private.can('inventory','create') then raise exception 'FORBIDDEN';end if;
 if p_payment_method not in('cash','bank','credit') then raise exception 'INVALID_PAYMENT_METHOD';end if;
 if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines) not between 1 and 200 then raise exception 'INVALID_LINES';end if;
 if exists(select 1 from jsonb_array_elements(p_lines) x where coalesce(x->>'unit_cost','') !~ '^(0|[1-9][0-9]{0,13})([.][0-9]{1,6})?$' or coalesce(x->>'quantity','') !~ '^[0-9]{1,12}([.][0-9]{1,6})?$' or (x->>'quantity')::numeric<=0) then raise exception 'PURCHASE_PRICE_AND_QUANTITY_REQUIRED';end if;
 if p_payment_method in('cash','bank') and (p_account_id is null or not private.can('cash','create') or not exists(select 1 from public.bank_accounts where id=p_account_id and not archived and kind=p_payment_method)) then raise exception 'ACTIVE_PAYMENT_ACCOUNT_REQUIRED';end if;
 if p_payment_method='credit' and (length(btrim(coalesce(p_partner,'')))<2 or length(btrim(coalesce(p_note,'')))<3) then raise exception 'PURCHASE_PARTNER_AND_NOTE_REQUIRED';end if;
 if p_payment_method in('cash','bank') and not private.can('expenses','create') then raise exception 'FORBIDDEN_EXPENSE';end if;
 if p_payment_method='credit' and not private.can('receivables','create') then raise exception 'FORBIDDEN_PAYABLE';end if;
 cached=private.begin_request(p_key,'inventory:purchase',jsonb_build_object('warehouse',p_warehouse,'date',p_date,'lines',p_lines,'method',p_payment_method,'account',p_account_id,'partner',p_partner,'due_on',p_due_on,'note',p_note));
 if cached is not null then return cached;end if;
 perform private.assert_open(p_date);
 select round(sum((x->>'quantity')::numeric*(x->>'unit_cost')::numeric))::bigint into total from jsonb_array_elements(p_lines) x;
 if total<=0 then raise exception 'INVALID_PURCHASE_TOTAL';end if;
 note_text='Nhập hàng kho nguyên liệu'||case when nullif(btrim(p_partner),'') is null then '' else ' · NCC: '||btrim(p_partner) end||' · '||coalesce(nullif(btrim(p_note),''),'Nhập hàng nguyên liệu');
 receipt=public.post_inventory(p_warehouse,p_date,'receipt',p_lines,'Nhập hàng · '||coalesce(nullif(btrim(p_partner),''),'nhà cung cấp')||' · '||btrim(p_note),gen_random_uuid());
 if p_payment_method='credit' then
  payable_code='NH-'||to_char(p_date,'YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  finance=public.submit_entry('payable',p_date,jsonb_build_object('code',payable_code,'partner',btrim(p_partner),'due_on',p_due_on,'amount',total::text,'note',note_text),null,gen_random_uuid());
 else
  finance=public.submit_entry('expense',p_date,jsonb_build_object('account_id',p_account_id,'category','purchase','amount',total::text,'note',note_text),null,gen_random_uuid());
 end if;
 return private.finish_request(p_key,jsonb_build_object('receipt',receipt,'finance',finance,'amount_vnd',total::text,'payment_method',p_payment_method));
end $$;
revoke all on function public.post_inventory_purchase(uuid,date,jsonb,text,uuid,text,date,text,uuid) from public,anon;
grant execute on function public.post_inventory_purchase(uuid,date,jsonb,text,uuid,text,date,text,uuid) to authenticated;
commit;
