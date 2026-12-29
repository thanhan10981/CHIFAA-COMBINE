begin;
set local lock_timeout='5s';
-- A kiosk as a shop of its own: own goods, dishes made from recipes, POS bills,
-- bank transfers, day close, income and spending. Rice keeps its official path
-- (order, delivery, sale, waste); POS bills only count rice, never add revenue.
create table public.kiosk_shop_members(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),user_id uuid not null references auth.users(id),
 name text not null check(length(btrim(name)) between 1 and 120),can_profit boolean not null default false,can_wage boolean not null default false,active boolean not null default true,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 unique(store_id,user_id));
create table public.kiosk_shop_items(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),code text not null,name text not null check(length(btrim(name)) between 1 and 120),
 grp text not null default 'Khác',unit text not null,kind text not null check(kind in('goods','dish','material')),price_vnd bigint check(price_vnd between 0 and 100000000),
 min_stock numeric not null default 0 check(min_stock>=0),recipe jsonb,published boolean not null default true,archived boolean not null default false,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 unique(store_id,code));
create unique index kiosk_shop_items_name on public.kiosk_shop_items(store_id,lower(btrim(name))) where not archived;
create table public.kiosk_shop_sales(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),no text not null,sold_on date not null,sold_at timestamptz not null default now(),
 method text not null check(method in('cash','bank')),status text not null check(status in('waiting','paid','void')),source text not null default 'pos' check(source in('pos','count')),
 total_vnd bigint not null check(total_vnd>0),given_vnd bigint,paid_vnd bigint,cashier text not null,void_reason text,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 unique(store_id,no));
create index kiosk_shop_sales_day on public.kiosk_shop_sales(store_id,sold_on);
create table public.kiosk_shop_sale_lines(
 id uuid primary key default gen_random_uuid(),sale_id uuid not null references public.kiosk_shop_sales(id),item_id uuid references public.kiosk_shop_items(id),product_id uuid references public.products(id),
 name text not null,quantity numeric not null check(quantity>0),price_vnd bigint not null check(price_vnd>=0),amount_vnd bigint not null,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 check((item_id is null)<>(product_id is null)));
create index kiosk_shop_sale_lines_sale on public.kiosk_shop_sale_lines(sale_id);
create table public.kiosk_shop_moves(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),item_id uuid not null references public.kiosk_shop_items(id),moved_on date not null,
 kind text not null check(kind in('purchase','make','use','sale','void','waste','count')),quantity numeric not null check(quantity<>0),unit_cost numeric check(unit_cost>=0),ref_id uuid,note text,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id));
create index kiosk_shop_moves_item on public.kiosk_shop_moves(store_id,item_id,moved_on);
create table public.kiosk_shop_rice_moves(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),product_id uuid not null references public.products(id),moved_on date not null,
 kind text not null check(kind in('waste','return')),quantity numeric not null check(quantity>0),reason text not null,status text not null default 'posted' check(status in('posted','void')),
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id));
create index kiosk_shop_rice_moves_day on public.kiosk_shop_rice_moves(store_id,moved_on);
create table public.kiosk_shop_vouchers(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),entered_on date not null,paid_on date,fund text check(fund in('cash','bank')),
 direction text not null check(direction in('in','out')),category text not null,amount_vnd bigint not null check(amount_vnd>0),month date not null check(month=date_trunc('month',month)::date),
 spread integer not null default 1 check(spread between 1 and 120),note text not null default '',status text not null default 'posted' check(status in('posted','void')),void_reason text,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 check((paid_on is null)=(fund is null)));
create index kiosk_shop_vouchers_store on public.kiosk_shop_vouchers(store_id,entered_on);
create table public.kiosk_shop_closings(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),day date not null,cash_vnd bigint not null check(cash_vnd>=0),expected_vnd bigint not null,
 reason text,status text not null default 'closed' check(status in('closed','reopened')),
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id));
create unique index kiosk_shop_closings_day on public.kiosk_shop_closings(store_id,day) where status='closed';
create table public.kiosk_shop_shifts(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),shift_id uuid not null unique references public.attendance_shifts(id),active boolean not null default true,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id));
do $$declare t text;begin
 foreach t in array array['members','items','sales','sale_lines','moves','rice_moves','vouchers','closings','shifts'] loop
  t='kiosk_shop_'||t;
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  insert into private.table_modules values(t,'kiosk');
  execute format('create trigger %I before insert or update or delete on public.%I for each row execute function private.record_change(%L)',t||'_audit',t,'kiosk');
 end loop;
end $$;

-- owner: may approve kiosk work in the app. seller: named for this one store.
create function private.kiosk_shop_role(p_store uuid) returns text language sql stable security definer set search_path='' as $$
 select case when not exists(select 1 from public.stores where id=p_store and active and kiosk_stock_destination) then null
  when private.can('kiosk','approve') then 'owner'
  when exists(select 1 from public.kiosk_shop_members where store_id=p_store and user_id=(select auth.uid()) and active) then 'seller' end
$$;
create function private.kiosk_shop_sees(p_store uuid,p_what text) returns boolean language sql stable security definer set search_path='' as $$
 select case private.kiosk_shop_role(p_store) when 'owner' then p_what<>'wage' or private.can('payroll','view')
  when 'seller' then exists(select 1 from public.kiosk_shop_members where store_id=p_store and user_id=(select auth.uid()) and active and case p_what when 'wage' then can_wage else can_profit end) else false end
$$;
create function private.kiosk_shop_today() returns date language sql stable set search_path='' as $$select (now() at time zone 'Asia/Ho_Chi_Minh')::date$$;
create function private.kiosk_shop_stock(p_item uuid) returns numeric language sql stable security definer set search_path='' as $$select coalesce(sum(quantity),0) from public.kiosk_shop_moves where item_id=p_item$$;
-- Average purchase price; null while nothing has been bought.
create function private.kiosk_shop_cost(p_item uuid) returns numeric language sql stable security definer set search_path='' as $$
 select sum(quantity*unit_cost)/nullif(sum(quantity),0) from public.kiosk_shop_moves where item_id=p_item and kind in('purchase','make') and unit_cost is not null
$$;
create function private.kiosk_shop_recipe_cost(p_recipe jsonb) returns numeric language sql stable security definer set search_path='' as $$
 select case when count(*)>0 and count(*)=count(c.cost) then sum((l->>'quantity')::numeric*c.cost)*(1+(p_recipe->>'loss')::numeric/100)/(p_recipe->>'out')::numeric end
 from jsonb_array_elements(p_recipe->'lines') l cross join lateral(select private.kiosk_shop_cost((l->>'item_id')::uuid) cost) c
$$;
create function private.kiosk_shop_rice_cost(p_product uuid,p_quantity numeric,p_day date) returns numeric language plpgsql stable security definer set search_path='' as $$
declare v uuid;per numeric;total numeric;begin
 if p_quantity=0 then return 0;end if;
 select l.recipe_version_id,l.output_quantity_per_product into v,per from public.product_recipe_links l join public.recipe_versions r on r.id=l.recipe_version_id
  where l.product_id=p_product and l.effective_from<=p_day and r.status='published' order by l.effective_from desc,l.created_at desc limit 1;
 if v is null then
  select rv.id,coalesce((select nullif(cs.source_data->>'productQuantity','')::numeric from private.catalog_sources cs where cs.entity='recipe:source' and cs.entity_id=rv.id order by cs.recorded_at desc limit 1),1) into v,per
  from public.products p join public.recipes r on r.code=p.code and r.kind='product' and not r.archived join public.recipe_versions rv on rv.recipe_id=r.id
  where p.id=p_product and rv.status='published' and rv.effective_from<=p_day order by rv.effective_from desc,rv.revision desc limit 1;
 end if;
 if v is null or per is null then return null;end if;
 begin
  select case when count(*)>0 and count(*)=count(b.unit_cost) then round(sum(b.quantity*b.unit_cost)) end into total from private.bom(v,per*p_quantity,p_day) b;
 exception when raise_exception then
  if split_part(sqlerrm,'|',1) not in('UNIT_NEEDS_VERIFICATION','RECIPE_NEEDS_REVIEW','CHILD_OUTPUT_UNIT_MISMATCH') then raise;end if;
  return null;
 end;
 return total;
end $$;
create function private.kiosk_shop_closed(p_store uuid,p_day date) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.kiosk_shop_closings where store_id=p_store and day=p_day and status='closed')$$;
create function private.kiosk_shop_number(p_input jsonb,p_field text) returns numeric language plpgsql immutable set search_path='' as $$begin
 if coalesce(p_input->>p_field,'')!~'^\d{1,12}(\.\d{1,6})?$' then raise exception 'INVALID_NUMBER';end if;return (p_input->>p_field)::numeric;end $$;
create function private.kiosk_shop_money(p_input jsonb,p_field text) returns bigint language plpgsql immutable set search_path='' as $$begin
 if coalesce(p_input->>p_field,'')!~'^\d{1,12}$' then raise exception 'INVALID_MONEY';end if;return (p_input->>p_field)::bigint;end $$;
create function private.kiosk_shop_text(p_input jsonb,p_field text,p_min integer,p_max integer) returns text language plpgsql immutable set search_path='' as $$declare v text=btrim(coalesce(p_input->>p_field,''));begin
 if length(v) not between p_min and p_max then raise exception 'INVALID_TEXT';end if;return v;end $$;
create function private.kiosk_shop_item(p_store uuid,p_id text) returns public.kiosk_shop_items language plpgsql stable security definer set search_path='' as $$declare i public.kiosk_shop_items;begin
 select * into i from public.kiosk_shop_items where id=p_id::uuid and store_id=p_store and not archived;if i.id is null then raise exception 'ITEM_NOT_FOUND';end if;return i;end $$;
-- Rice expected on the shelf: every order for that day that was not refused.
create function private.kiosk_shop_rice(p_store uuid,p_day date) returns table(product_id uuid,arrived numeric) language sql stable security definer set search_path='' as $$
 select q.product_id,sum(q.quantity) from(
  select i.product_id,i.quantity from public.customer_orders o join public.customer_order_items i on i.order_id=o.id where o.store_id=p_store and o.delivery_date=p_day and o.status not in('cancelled','rejected')
  union all select l.product_id,l.delivered from public.sales_documents d join public.sales_lines l on l.document_id=d.id where d.store_id=p_store and d.sold_on=p_day and d.status='posted' and d.delivery_id is null) q group by q.product_id
$$;
-- Cash that should be in the drawer from the day's own movements.
create function private.kiosk_shop_expected(p_store uuid,p_day date) returns bigint language sql stable security definer set search_path='' as $$
 select (coalesce((select sum(total_vnd) from public.kiosk_shop_sales where store_id=p_store and sold_on=p_day and method='cash' and status='paid'),0)
  +coalesce((select sum(case direction when 'in' then amount_vnd else -amount_vnd end) from public.kiosk_shop_vouchers where store_id=p_store and paid_on=p_day and fund='cash' and status='posted' and category not in('capital','remit')),0))::bigint
$$;
create function private.kiosk_shop_bill(p_store uuid,p_day date,p_method text,p_status text,p_source text,p_lines jsonb,p_given bigint,p_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare l jsonb;i public.kiosk_shop_items;q numeric;price bigint;pname text;total bigint=0;sale uuid=gen_random_uuid();n integer;rows jsonb='[]';begin
 if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'INVALID_LINES';end if;
 for l in select value from jsonb_array_elements(p_lines) loop
  q=private.kiosk_shop_number(l,'quantity');if q<=0 then raise exception 'INVALID_NUMBER';end if;
  if l->>'item_id' is not null then
   i=private.kiosk_shop_item(p_store,l->>'item_id');
   if i.kind='material' or i.price_vnd is null or not i.published then raise exception 'ITEM_NOT_FOR_SALE';end if;
   -- A waiting transfer already holds its goods.
   if private.kiosk_shop_stock(i.id)<q then raise exception 'NOT_ENOUGH_STOCK|%',i.name;end if;
   price=i.price_vnd;pname=i.name;
   insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id) values(p_store,i.id,p_day,'sale',-q,private.kiosk_shop_cost(i.id),sale);
  else
   if q<>trunc(q) then raise exception 'INVALID_NUMBER';end if;
   select p.name into pname from public.products p where p.id=(l->>'product_id')::uuid and p.published and not p.archived;
   select o.price_vnd into price from private.commercial_offer(p_store,(l->>'product_id')::uuid,p_day) o;
   if pname is null or price is null then raise exception 'ITEM_NOT_FOR_SALE';end if;
  end if;
  total=total+round(q*price);
  rows=rows||jsonb_build_object('item_id',l->>'item_id','product_id',case when l->>'item_id' is null then l->>'product_id' end,'name',pname,'quantity',q,'price',price,'amount',round(q*price));
 end loop;
 if total<=0 then raise exception 'INVALID_MONEY';end if;
 if p_method='cash' and p_given is not null and p_given<total then raise exception 'CASH_TOO_LOW';end if;
 select count(*)+1 into n from public.kiosk_shop_sales where store_id=p_store and sold_on=p_day;
 insert into public.kiosk_shop_sales(id,store_id,no,sold_on,method,status,source,total_vnd,given_vnd,paid_vnd,cashier)
 values(sale,p_store,'HD'||to_char(p_day,'YYMMDD')||'-'||lpad(n::text,3,'0'),p_day,p_method,p_status,p_source,total,case when p_method='cash' then coalesce(p_given,total) end,case when p_status='paid' then total end,p_name);
 insert into public.kiosk_shop_sale_lines(sale_id,item_id,product_id,name,quantity,price_vnd,amount_vnd)
 select sale,(r->>'item_id')::uuid,(r->>'product_id')::uuid,r->>'name',(r->>'quantity')::numeric,(r->>'price')::bigint,(r->>'amount')::bigint from jsonb_array_elements(rows) r;
 return sale;
end $$;

create function public.kiosk_shop_action(p_store uuid,p_action text,p_date date,p_input jsonb,p_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare role text=private.kiosk_shop_role(p_store);cached jsonb;r jsonb='{}';l jsonb;i public.kiosk_shop_items;s public.kiosk_shop_sales;v public.kiosk_shop_vouchers;c public.kiosk_shop_closings;
 rm public.kiosk_shop_rice_moves;q numeric;amount bigint;total bigint=0;ref uuid=gen_random_uuid();who text;target uuid;cost numeric;need numeric;counted jsonb='[]';cat text;kind text;expected bigint;begin
 if role is null then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) or p_date>private.kiosk_shop_today() or jsonb_typeof(p_input) is distinct from 'object' then raise exception 'INVALID_ENTRY';end if;
 if role<>'owner' and(p_action in('member_save','item_save','item_archive','sale_void','voucher_void','reopen','shifts','remit') or p_date<private.kiosk_shop_today()-1) then raise exception 'OWNER_ONLY';end if;
 cached=private.begin_request(p_key,'kiosk_shop:'||p_action,jsonb_build_object('store',p_store,'date',p_date,'input',p_input));if cached is not null then return cached;end if;
 perform private.assert_open(p_date);perform pg_advisory_xact_lock(hashtextextended('kiosk_shop:'||p_store::text,0));
 if p_action not in('member_save','item_save','item_archive','reopen','shifts') and private.kiosk_shop_closed(p_store,p_date) then raise exception 'DAY_CLOSED';end if;
 who=coalesce((select name from public.kiosk_shop_members where store_id=p_store and user_id=auth.uid() and active),(select nullif(btrim(display_name),'') from public.profiles where id=auth.uid()),'Quản lý');

 if p_action='member_save' then
  if not private.can('admin','manage') then raise exception 'OWNER_ONLY';end if;
  select u.id into target from auth.users u where lower(u.email)=lower(private.kiosk_shop_text(p_input,'email',5,200)) and u.email_confirmed_at is not null;
  if target is null then raise exception 'ACCOUNT_NOT_FOUND';end if;
  insert into public.kiosk_shop_members(store_id,user_id,name,can_profit,can_wage,active) values(p_store,target,private.kiosk_shop_text(p_input,'name',1,120),coalesce((p_input->>'can_profit')::boolean,false),coalesce((p_input->>'can_wage')::boolean,false),coalesce((p_input->>'active')::boolean,true))
  on conflict(store_id,user_id) do update set name=excluded.name,can_profit=excluded.can_profit,can_wage=excluded.can_wage,active=excluded.active;
 elsif p_action='item_save' then
  kind=p_input->>'kind';if kind not in('goods','dish','material') then raise exception 'INVALID_ENTRY';end if;
  amount=case when kind<>'material' then private.kiosk_shop_money(p_input,'price') end;
  l=case when kind='dish' then p_input->'recipe' end;
  if kind='dish' then
   if jsonb_typeof(l->'lines') is distinct from 'array' or jsonb_array_length(l->'lines') not between 1 and 50 or private.kiosk_shop_number(l,'out')<=0 or private.kiosk_shop_number(l,'loss')>100 or private.kiosk_shop_number(l,'target')>=100 then raise exception 'INVALID_RECIPE';end if;
   if (select count(distinct x->>'item_id')<>count(*) from jsonb_array_elements(l->'lines') x) then raise exception 'INVALID_RECIPE';end if;
   perform 1 from jsonb_array_elements(l->'lines') x where private.kiosk_shop_number(x,'quantity')<=0 or (private.kiosk_shop_item(p_store,x->>'item_id')).kind<>'material';if found then raise exception 'INVALID_RECIPE';end if;
   cost=private.kiosk_shop_recipe_cost(l);
   if coalesce((p_input->>'published')::boolean,false) then
    if cost is null then raise exception 'RECIPE_COST_MISSING';end if;
    if amount<cost then raise exception 'PRICE_BELOW_COST';end if;
   end if;
  end if;
  if p_input->>'id' is null then
   insert into public.kiosk_shop_items(id,store_id,code,name,grp,unit,kind,price_vnd,min_stock,recipe,published)
   values(ref,p_store,(case kind when 'material' then 'NL' when 'dish' then 'MON' else 'HR' end)||lpad((select count(*)+1 from public.kiosk_shop_items x where x.store_id=p_store)::text,3,'0'),private.kiosk_shop_text(p_input,'name',1,120),private.kiosk_shop_text(p_input,'group',1,60),private.kiosk_shop_text(p_input,'unit',1,30),kind,amount,private.kiosk_shop_number(p_input,'min_stock'),l,kind<>'dish' or coalesce((p_input->>'published')::boolean,false));
  else
   i=private.kiosk_shop_item(p_store,p_input->>'id');ref=i.id;
   if i.version<>(p_input->>'version')::bigint then raise exception 'VERSION_CONFLICT';end if;
   if i.kind<>kind then raise exception 'INVALID_ENTRY';end if;
   update public.kiosk_shop_items set name=private.kiosk_shop_text(p_input,'name',1,120),grp=private.kiosk_shop_text(p_input,'group',1,60),unit=private.kiosk_shop_text(p_input,'unit',1,30),price_vnd=amount,min_stock=private.kiosk_shop_number(p_input,'min_stock'),recipe=l,published=kind<>'dish' or coalesce((p_input->>'published')::boolean,false) where id=i.id;
  end if;
  r=jsonb_build_object('id',ref);
 elsif p_action='item_archive' then
  i=private.kiosk_shop_item(p_store,p_input->>'id');
  if private.kiosk_shop_stock(i.id)<>0 then raise exception 'ITEM_HAS_STOCK';end if;
  if exists(select 1 from public.kiosk_shop_items x cross join lateral jsonb_array_elements(x.recipe->'lines') y where x.store_id=p_store and not x.archived and x.recipe is not null and y->>'item_id'=i.id::text) then raise exception 'ITEM_IN_RECIPE';end if;
  update public.kiosk_shop_items set archived=true where id=i.id;
 elsif p_action='buy' then
  if jsonb_typeof(p_input->'lines') is distinct from 'array' or jsonb_array_length(p_input->'lines') not between 1 and 100 then raise exception 'INVALID_LINES';end if;
  if p_input->>'fund' not in('cash','bank','none') then raise exception 'INVALID_ENTRY';end if;
  for l in select value from jsonb_array_elements(p_input->'lines') loop
   i=private.kiosk_shop_item(p_store,l->>'item_id');if i.kind='dish' then raise exception 'INVALID_LINES';end if;
   q=private.kiosk_shop_number(l,'quantity');amount=private.kiosk_shop_money(l,'amount');if q<=0 or amount<=0 then raise exception 'INVALID_NUMBER';end if;
   total=total+amount;
   insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id) values(p_store,i.id,p_date,'purchase',q,amount/q,ref);
  end loop;
  insert into public.kiosk_shop_vouchers(id,store_id,entered_on,paid_on,fund,direction,category,amount_vnd,month,note)
  values(ref,p_store,p_date,case when p_input->>'fund'<>'none' then p_date end,nullif(p_input->>'fund','none'),'out','purchase',total,date_trunc('month',p_date)::date,private.kiosk_shop_text(p_input,'supplier',1,200));
  r=jsonb_build_object('id',ref,'total_vnd',total::text);
 elsif p_action='waste' then
  i=private.kiosk_shop_item(p_store,p_input->>'item_id');q=private.kiosk_shop_number(p_input,'quantity');if q<=0 then raise exception 'INVALID_NUMBER';end if;
  if private.kiosk_shop_stock(i.id)<q then raise exception 'NOT_ENOUGH_STOCK|%',i.name;end if;
  insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id,note) values(p_store,i.id,p_date,'waste',-q,private.kiosk_shop_cost(i.id),ref,private.kiosk_shop_text(p_input,'reason',2,300));
 elsif p_action='make' then
  i=private.kiosk_shop_item(p_store,p_input->>'item_id');q=private.kiosk_shop_number(p_input,'quantity');
  if i.kind<>'dish' or not i.published or q<=0 then raise exception 'INVALID_ENTRY';end if;
  cost=private.kiosk_shop_recipe_cost(i.recipe);if cost is null then raise exception 'RECIPE_COST_MISSING';end if;
  for l in select value from jsonb_array_elements(i.recipe->'lines') loop
   need=round((l->>'quantity')::numeric*(1+(i.recipe->>'loss')::numeric/100)*q/(i.recipe->>'out')::numeric,6);target=(l->>'item_id')::uuid;
   if private.kiosk_shop_stock(target)<need then raise exception 'NOT_ENOUGH_STOCK|%',(select name from public.kiosk_shop_items where id=target);end if;
   if need>0 then insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id) values(p_store,target,p_date,'use',-need,private.kiosk_shop_cost(target),ref);end if;
  end loop;
  insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id) values(p_store,i.id,p_date,'make',q,cost,ref);
 elsif p_action='sale' then
  if p_input->>'method' not in('cash','bank') then raise exception 'INVALID_ENTRY';end if;
  ref=private.kiosk_shop_bill(p_store,p_date,p_input->>'method',case p_input->>'method' when 'cash' then 'paid' else 'waiting' end,'pos',p_input->'lines',case when p_input->>'method'='cash' then private.kiosk_shop_money(p_input,'given') end,who);
  select jsonb_build_object('id',id,'no',no,'total_vnd',total_vnd::text) into r from public.kiosk_shop_sales where id=ref;
 elsif p_action in('sale_confirm','sale_void') then
  select * into s from public.kiosk_shop_sales where id=(p_input->>'id')::uuid and store_id=p_store for update;
  if s.id is null or s.sold_on<>p_date then raise exception 'SALE_NOT_FOUND';end if;
  if p_action='sale_confirm' then
   if s.status<>'waiting' then raise exception 'VERSION_CONFLICT';end if;
   amount=private.kiosk_shop_money(p_input,'amount');if amount<=0 then raise exception 'INVALID_MONEY';end if;
   update public.kiosk_shop_sales set status='paid',paid_vnd=amount where id=s.id;
  else
   if s.status='void' then raise exception 'VERSION_CONFLICT';end if;
   update public.kiosk_shop_sales set status='void',void_reason=private.kiosk_shop_text(p_input,'reason',2,300) where id=s.id;
   insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id) select store_id,item_id,moved_on,'void',-quantity,unit_cost,ref_id from public.kiosk_shop_moves m where m.ref_id=s.id and m.kind='sale';
  end if;
  r=jsonb_build_object('id',s.id);
 elsif p_action='sale_cancel' then
  select * into s from public.kiosk_shop_sales where id=(p_input->>'id')::uuid and store_id=p_store for update;
  if s.id is null or s.sold_on<>p_date or s.status<>'waiting' then raise exception 'VERSION_CONFLICT';end if;
  update public.kiosk_shop_sales set status='void',void_reason='Khách không chuyển khoản' where id=s.id;
  insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id) select store_id,item_id,moved_on,'void',-quantity,unit_cost,ref_id from public.kiosk_shop_moves m where m.ref_id=s.id and m.kind='sale';
 elsif p_action='rice_move' then
  q=private.kiosk_shop_number(p_input,'quantity');if q<=0 or q<>trunc(q) or p_input->>'kind' not in('waste','return') then raise exception 'INVALID_NUMBER';end if;
  if not exists(select 1 from private.kiosk_shop_rice(p_store,p_date) x where x.product_id=(p_input->>'product_id')::uuid) then raise exception 'ITEM_NOT_FOUND';end if;
  insert into public.kiosk_shop_rice_moves(store_id,product_id,moved_on,kind,quantity,reason) values(p_store,(p_input->>'product_id')::uuid,p_date,p_input->>'kind',q,private.kiosk_shop_text(p_input,'reason',2,300));
 elsif p_action='rice_undo' then
  update public.kiosk_shop_rice_moves set status='void' where id=(p_input->>'id')::uuid and store_id=p_store and moved_on=p_date and status='posted' returning * into rm;
  if rm.id is null then raise exception 'VERSION_CONFLICT';end if;
 elsif p_action='voucher' then
  cat=p_input->>'category';
  if cat not in('capital','other_in','electricity','water','internet','rent','asset','renovation','repair','tools','ads','transport','other') then raise exception 'INVALID_ENTRY';end if;
  if role<>'owner' and cat in('capital','rent','asset','renovation') then raise exception 'OWNER_ONLY';end if;
  if p_input->>'fund' not in('cash','bank','none') or(cat in('capital','other_in') and p_input->>'fund'='none') then raise exception 'INVALID_ENTRY';end if;
  amount=private.kiosk_shop_money(p_input,'amount');if amount<=0 then raise exception 'INVALID_MONEY';end if;
  insert into public.kiosk_shop_vouchers(id,store_id,entered_on,paid_on,fund,direction,category,amount_vnd,month,spread,note)
  values(ref,p_store,p_date,case when p_input->>'fund'<>'none' then p_date end,nullif(p_input->>'fund','none'),case when cat in('capital','other_in') then 'in' else 'out' end,cat,amount,
   date_trunc('month',coalesce(nullif(p_input->>'month','')::date,p_date))::date,case when cat in('asset','renovation','rent') then private.kiosk_shop_number(p_input,'spread')::integer else 1 end,
   private.kiosk_shop_text(p_input,'note',case when cat in('asset','renovation','other','other_in') then 2 else 0 end,300));
  r=jsonb_build_object('id',ref);
 elsif p_action in('voucher_pay','voucher_void') then
  select * into v from public.kiosk_shop_vouchers where id=(p_input->>'id')::uuid and store_id=p_store for update;
  if v.id is null or v.status<>'posted' then raise exception 'VERSION_CONFLICT';end if;
  if p_action='voucher_pay' then
   if v.paid_on is not null or p_date<v.entered_on or p_input->>'fund' not in('cash','bank') then raise exception 'VERSION_CONFLICT';end if;
   update public.kiosk_shop_vouchers set paid_on=p_date,fund=p_input->>'fund' where id=v.id;
  else
   if v.category in('purchase','remit') then raise exception 'LINKED_VOUCHER';end if;
   if v.paid_on is not null and private.kiosk_shop_closed(p_store,v.paid_on) then raise exception 'DAY_CLOSED';end if;
   perform private.assert_open(v.entered_on);
   update public.kiosk_shop_vouchers set status='void',void_reason=private.kiosk_shop_text(p_input,'reason',2,300) where id=v.id;
  end if;
 elsif p_action='remit' then
  amount=private.kiosk_shop_money(p_input,'amount');if amount<=0 or p_input->>'fund' not in('cash','bank') then raise exception 'INVALID_MONEY';end if;
  insert into public.kiosk_shop_vouchers(id,store_id,entered_on,paid_on,fund,direction,category,amount_vnd,month,note) values(ref,p_store,p_date,p_date,p_input->>'fund','out','remit',amount,date_trunc('month',p_date)::date,'Nộp về quỹ chung CHIFAA');
  -- Moves money into the company cash book. A transfer, never revenue.
  r=public.submit_entry('cash',p_date,jsonb_build_object('account_id',p_input->>'account_id','category','other_in','amount',amount::text,'note','Ki-ốt nộp tiền hàng riêng · '||left(ref::text,8)),null,gen_random_uuid());
 elsif p_action='shifts' then
  if not private.can('attendance','view') then raise exception 'FORBIDDEN';end if;
  target=(p_input->>'shift_id')::uuid;
  if not exists(select 1 from public.attendance_shifts where id=target and status='posted') then raise exception 'SHIFT_NOT_FOUND';end if;
  insert into public.kiosk_shop_shifts(store_id,shift_id,active) values(p_store,target,(p_input->>'active')::boolean) on conflict(shift_id) do update set store_id=excluded.store_id,active=excluded.active;
 elsif p_action='close' then
  if exists(select 1 from public.kiosk_shop_sales where store_id=p_store and sold_on=p_date and status='waiting') then raise exception 'WAITING_TRANSFER';end if;
  if jsonb_typeof(p_input->'counts') is distinct from 'array' then raise exception 'INVALID_LINES';end if;
  for l in select value from jsonb_array_elements(p_input->'counts') loop
   i=private.kiosk_shop_item(p_store,l->>'item_id');q=private.kiosk_shop_number(l,'counted')-private.kiosk_shop_stock(i.id);
   if q<0 and l->>'as'='sold' and i.kind<>'material' then counted=counted||jsonb_build_object('item_id',i.id,'quantity',(-q)::text);
   elsif q<>0 then insert into public.kiosk_shop_moves(store_id,item_id,moved_on,kind,quantity,unit_cost,ref_id,note) values(p_store,i.id,p_date,'count',q,private.kiosk_shop_cost(i.id),ref,'Đếm lại khi chốt ngày');end if;
  end loop;
  if jsonb_array_length(counted)>0 then perform private.kiosk_shop_bill(p_store,p_date,'cash','paid','count',counted,null,who);end if;
  expected=private.kiosk_shop_expected(p_store,p_date);amount=private.kiosk_shop_money(p_input,'cash');
  if amount<>expected and length(btrim(coalesce(p_input->>'reason','')))<2 then raise exception 'CASH_DIFFERENCE|%',amount-expected;end if;
  insert into public.kiosk_shop_closings(store_id,day,cash_vnd,expected_vnd,reason) values(p_store,p_date,amount,expected,nullif(btrim(p_input->>'reason'),''));
  r=jsonb_build_object('expected_vnd',expected::text,'difference_vnd',(amount-expected)::text);
 elsif p_action='reopen' then
  update public.kiosk_shop_closings set status='reopened' where store_id=p_store and day=p_date and status='closed' returning * into c;if c.id is null then raise exception 'VERSION_CONFLICT';end if;
 else raise exception 'INVALID_ACTION';end if;
 return private.finish_request(p_key,r);
end $$;

-- Everything the screen of one day needs. Costs and wages only for those allowed.
create function public.kiosk_shop_day(p_store uuid,p_date date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare role text=private.kiosk_shop_role(p_store);profit boolean;first_day date=date_trunc('month',p_date)::date;begin
 if role is null then raise exception 'FORBIDDEN';end if;if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 profit=private.kiosk_shop_sees(p_store,'profit');
 return jsonb_build_object(
 'role',role,'can_profit',profit,'can_wage',private.kiosk_shop_sees(p_store,'wage'),'can_admin',private.can('admin','manage'),'can_remit',role='owner' and private.can('cash','create') and private.can('cash','approve'),'today',private.kiosk_shop_today(),
 'store',(select jsonb_build_object('id',id,'code',code,'name',name) from public.stores where id=p_store),
 'who',coalesce((select name from public.kiosk_shop_members where store_id=p_store and user_id=auth.uid() and active),(select nullif(btrim(display_name),'') from public.profiles where id=auth.uid()),'Quản lý'),
 -- The ordering link this shop already uses; nobody else's.
 'order_token',(select saved_token from private.public_order_links where store_id=p_store and revoked_at is null and saved_token is not null limit 1),
 'week',(select jsonb_agg(jsonb_build_object('day',g::date,'rice',(coalesce((select sum(l.net_revenue_vnd) from public.sales_documents d join public.sales_lines l on l.document_id=d.id where d.store_id=p_store and d.status='posted' and d.sold_on=g::date),0)+coalesce((select sum(amount_vnd) from public.order_revenue_adjustments where store_id=p_store and business_date=g::date),0))::text,
   'own',coalesce((select sum(l.amount_vnd) from public.kiosk_shop_sales s join public.kiosk_shop_sale_lines l on l.sale_id=s.id where s.store_id=p_store and s.status='paid' and s.sold_on=g::date and l.item_id is not null),0)::text) order by g) from generate_series((p_date-6)::timestamp,p_date::timestamp,interval '1 day') g),
 'items',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'version',i.version,'code',i.code,'name',i.name,'group',i.grp,'unit',i.unit,'kind',i.kind,'price',i.price_vnd::text,'min_stock',trim_scale(i.min_stock)::text,'published',i.published,'recipe',case when profit or i.recipe is null then i.recipe else jsonb_build_object('out',i.recipe->'out','loss',i.recipe->'loss','target','0','lines',i.recipe->'lines') end,
   'stock',trim_scale(private.kiosk_shop_stock(i.id))::text,'cost',case when profit then case when i.kind='dish' then coalesce(private.kiosk_shop_recipe_cost(i.recipe),private.kiosk_shop_cost(i.id)) else private.kiosk_shop_cost(i.id) end end::text,
   'opening',trim_scale(m.opening)::text,'bought',trim_scale(m.bought)::text,'wasted',trim_scale(m.wasted)::text,'sold',trim_scale(m.sold)::text) order by i.kind,i.grp,i.code),'[]')
   from public.kiosk_shop_items i cross join lateral(select coalesce(sum(quantity) filter(where moved_on<p_date),0) opening,coalesce(sum(quantity) filter(where moved_on=p_date and kind in('purchase','make')),0) bought,
    coalesce(-sum(quantity) filter(where moved_on=p_date and kind in('waste','use','count')),0) wasted,coalesce(-sum(quantity) filter(where moved_on=p_date and kind in('sale','void')),0) sold from public.kiosk_shop_moves where item_id=i.id) m where i.store_id=p_store and not i.archived),
 'rice',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'code',p.code,'name',p.name,'unit',p.sale_unit,'price',o.price_vnd::text,'arrived',trim_scale(coalesce(a.arrived,0))::text,'sold',trim_scale(coalesce(x.q,0))::text,'waste',trim_scale(coalesce(w.waste,0))::text,'returned',trim_scale(coalesce(w.returned,0))::text) order by p.code),'[]')
   from public.products p cross join lateral private.commercial_offer(p_store,p.id,p_date) o left join private.kiosk_shop_rice(p_store,p_date) a on a.product_id=p.id
   left join lateral(select sum(sl.quantity) q from public.kiosk_shop_sale_lines sl join public.kiosk_shop_sales s on s.id=sl.sale_id where s.store_id=p_store and s.sold_on=p_date and s.status<>'void' and sl.product_id=p.id) x on true
   left join lateral(select sum(quantity) filter(where kind='waste') waste,sum(quantity) filter(where kind='return') returned from public.kiosk_shop_rice_moves where store_id=p_store and moved_on=p_date and status='posted' and product_id=p.id) w on true
   where p.published and not p.archived and o.price_vnd is not null),
 'rice_moves',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'kind',m.kind,'name',p.name,'quantity',trim_scale(m.quantity)::text,'reason',m.reason) order by m.created_at desc),'[]') from public.kiosk_shop_rice_moves m join public.products p on p.id=m.product_id where m.store_id=p_store and m.moved_on=p_date and m.status='posted'),
 'orders',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from(select o.id,o.delivery_date,o.shift,o.status,trim_scale(sum(i.quantity))::text quantity,string_agg(trim_scale(i.quantity)||' '||p.name,' · ' order by p.code) lines from public.customer_orders o join public.customer_order_items i on i.order_id=o.id join public.products p on p.id=i.product_id where o.store_id=p_store and o.delivery_date between p_date-6 and p_date+7 group by o.id order by o.delivery_date desc,o.created_at desc limit 20) t),
 'sales',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'no',s.no,'at',s.sold_at,'method',s.method,'status',s.status,'source',s.source,'total',s.total_vnd::text,'given',s.given_vnd::text,'paid',s.paid_vnd::text,'cashier',s.cashier,'void_reason',s.void_reason,
   'lines',(select jsonb_agg(jsonb_build_object('item_id',l.item_id,'product_id',l.product_id,'name',l.name,'quantity',trim_scale(l.quantity)::text,'price',l.price_vnd::text,'amount',l.amount_vnd::text) order by l.created_at,l.name) from public.kiosk_shop_sale_lines l where l.sale_id=s.id)) order by s.sold_at desc),'[]') from public.kiosk_shop_sales s where s.store_id=p_store and s.sold_on=p_date),
 'waiting_days',(select coalesce(jsonb_agg(distinct sold_on),'[]') from public.kiosk_shop_sales where store_id=p_store and status='waiting' and sold_on<>p_date),
 'vouchers',(select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'on',v.entered_on,'paid_on',v.paid_on,'fund',v.fund,'direction',v.direction,'category',v.category,'amount',v.amount_vnd::text,'month',v.month,'spread',v.spread,'note',v.note,'status',v.status) order by v.entered_on desc,v.created_at desc),'[]') from public.kiosk_shop_vouchers v
   where v.store_id=p_store and (v.entered_on between first_day and p_date or (v.paid_on is null and v.status='posted' and v.entered_on<=p_date)) and (role='owner' or v.category not in('capital','rent','asset','renovation','remit'))),
 'fund',case when role='owner' then (select jsonb_build_object('cash',(coalesce(sum(x.amount) filter(where x.fund='cash'),0)+coalesce((select sum(cash_vnd-expected_vnd) from public.kiosk_shop_closings where store_id=p_store and status='closed' and day<=p_date),0))::text,'bank',coalesce(sum(x.amount) filter(where x.fund='bank'),0)::text) from(
   select s.method fund,(select coalesce(sum(l.amount_vnd),0) from public.kiosk_shop_sale_lines l where l.sale_id=s.id and l.item_id is not null)+case when s.method='bank' then coalesce(s.paid_vnd,0)-s.total_vnd else 0 end amount from public.kiosk_shop_sales s where s.store_id=p_store and s.status='paid' and s.sold_on<=p_date
   union all select v.fund,case v.direction when 'in' then v.amount_vnd else -v.amount_vnd end from public.kiosk_shop_vouchers v where v.store_id=p_store and v.status='posted' and v.paid_on<=p_date) x) end,
 'expected_cash',private.kiosk_shop_expected(p_store,p_date)::text,
 'closing',(select jsonb_build_object('cash',cash_vnd::text,'expected',expected_vnd::text,'reason',reason,'at',created_at) from public.kiosk_shop_closings where store_id=p_store and day=p_date and status='closed'),
 'members',case when private.can('admin','manage') then (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'email',u.email,'name',m.name,'can_profit',m.can_profit,'can_wage',m.can_wage,'active',m.active) order by m.name),'[]') from public.kiosk_shop_members m join auth.users u on u.id=m.user_id where m.store_id=p_store) end,
 'shifts',case when role='owner' and private.can('attendance','view') then (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',e.name,'from',a.starts_at,'to',a.ends_at,'break',a.break_minutes,'here',coalesce(k.active and k.store_id=p_store,false)) order by a.starts_at desc,e.name),'[]') from public.attendance_shifts a join public.employees e on e.id=a.employee_id left join public.kiosk_shop_shifts k on k.shift_id=a.id where a.status='posted' and (a.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between first_day and p_date) end,
 'bank',(select jsonb_build_object('bin',bank_bin,'number',account_number,'holder',account_holder) from public.bank_accounts where kind='bank' and not archived and bank_bin~'^\d{6}$' and account_number~'^[A-Za-z0-9]{6,19}$' and nullif(btrim(account_holder),'') is not null order by code limit 1),
 'accounts',case when role='owner' and private.can('cash','view') then (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'kind',kind) order by code),'[]') from public.bank_accounts where not archived) end);
end $$;

-- Rice revenue comes from the official sales documents less waste; own goods
-- come from paid bills. Costs of a month are shared evenly over its days.
create function public.kiosk_shop_result(p_store uuid,p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare role text=private.kiosk_shop_role(p_store);result jsonb;begin
 if role is null or not private.kiosk_shop_sees(p_store,'profit') then raise exception 'FORBIDDEN';end if;
 if p_from is null or p_to is null or p_to<p_from or p_to-p_from>92 then raise exception 'INVALID_DATE';end if;
 with days as(select g::date d,extract(day from date_trunc('month',g)+interval '1 month -1 day')::numeric n from generate_series(p_from::timestamp,p_to::timestamp,interval '1 day') g),
 rice as(select l.product_id,d.sold_on,sum(l.net_revenue_vnd) revenue,count(*)=count(l.net_revenue_vnd) known,sum(l.sold+l.store_borne) q from public.sales_documents d join public.sales_lines l on l.document_id=d.id where d.store_id=p_store and d.status='posted' and d.sold_on between p_from and p_to group by 1,2),
 rice_cost as(select sum(c.cost) cost,count(*)=count(c.cost) known from rice cross join lateral(select private.kiosk_shop_rice_cost(rice.product_id,rice.q,rice.sold_on) cost) c),
 waste as(select coalesce(sum(amount_vnd),0) v from public.order_revenue_adjustments where store_id=p_store and business_date between p_from and p_to),
 own as(select coalesce(sum(l.amount_vnd),0) v from public.kiosk_shop_sales s join public.kiosk_shop_sale_lines l on l.sale_id=s.id where s.store_id=p_store and s.status='paid' and s.sold_on between p_from and p_to and l.item_id is not null),
 -- A transfer still waiting holds goods but is neither revenue nor cost yet.
 mv as(select m.* from public.kiosk_shop_moves m where m.store_id=p_store and m.moved_on between p_from and p_to and m.kind in('sale','void','waste','count') and not exists(select 1 from public.kiosk_shop_sales s where s.id=m.ref_id and s.status='waiting')),
 cogs as(select coalesce(-sum(quantity*unit_cost) filter(where kind in('sale','void')),0) sold,coalesce(-sum(quantity*unit_cost) filter(where kind in('waste','count')),0) lost,count(*) filter(where unit_cost is null)=0 known from mv),
 cost as(select case v.category when 'rent' then 'rent' when 'electricity' then 'utilities' when 'water' then 'utilities' when 'internet' then 'utilities' when 'repair' then 'small' when 'tools' then 'small' when 'asset' then 'depreciation' when 'renovation' then 'depreciation' else 'other' end grp,sum(v.amount_vnd::numeric/v.spread/days.n) amount
  from public.kiosk_shop_vouchers v join days on date_trunc('month',days.d)::date>=v.month and days.d<(v.month+make_interval(months=>v.spread))::date
  where v.store_id=p_store and v.status='posted' and v.direction='out' and v.category not in('purchase','remit') group by 1),
 income as(select coalesce(sum(amount_vnd),0) v from public.kiosk_shop_vouchers where store_id=p_store and status='posted' and category='other_in' and paid_on between p_from and p_to),
 gap as(select coalesce(sum(cash_vnd-expected_vnd),0)+coalesce((select sum(paid_vnd-total_vnd) from public.kiosk_shop_sales where store_id=p_store and status='paid' and method='bank' and sold_on between p_from and p_to),0) v from public.kiosk_shop_closings where store_id=p_store and status='closed' and day between p_from and p_to),
 wage as(select coalesce(sum(round(((extract(epoch from(a.ends_at-a.starts_at))/60-a.break_minutes)/60)::numeric*p.hourly_rate_vnd)+coalesce((select sum(amount_vnd) from public.attendance_allowances w where w.shift_id=a.id and w.kind in('daily','support')),0)),0) v,coalesce(sum((extract(epoch from(a.ends_at-a.starts_at))/60-a.break_minutes)/60),0)::numeric h
  from public.kiosk_shop_shifts k join public.attendance_shifts a on a.id=k.shift_id and a.status='posted' join public.attendance_pay_snapshots p on p.shift_id=a.id where k.store_id=p_store and k.active and (a.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_from and p_to),
 company as(select coalesce(sum(l.net_revenue_vnd),0)+coalesce((select sum(amount_vnd) from public.order_revenue_adjustments where business_date between p_from and p_to),0) v from public.sales_documents d join public.sales_lines l on l.document_id=d.id where d.status='posted' and d.sold_on between p_from and p_to),
 t as(select coalesce((select sum(revenue) from rice),0) gross,(select v from waste) waste,(select v from own) own,coalesce((select cost from rice_cost),0) rice_cost,cogs.*,(select v from income) income,(select v from gap) gap,(select v from wage) wage,(select h from wage) hours,coalesce((select sum(amount) from cost),0) costs,(select v from company) company,
  coalesce((select bool_and(known) from rice),true) and coalesce((select known from rice_cost),true) rice_known from cogs)
 select jsonb_build_object('from',p_from,'to',p_to,'rice_gross',round(gross)::text,'rice_waste',round(waste)::text,'own',round(own)::text,'revenue',round(gross+waste+own)::text,'rice_cost',case when rice_known then round(rice_cost)::text end,'own_cost',case when known then round(sold)::text end,'loss_cost',case when known then round(lost)::text end,
  'wage',case when private.kiosk_shop_sees(p_store,'wage') then round(wage)::text end,'hours',round(hours,2)::text,'costs',(select coalesce(jsonb_object_agg(grp,round(amount)::text),'{}') from cost),'other_income',round(income)::text,'cash_gap',round(gap)::text,'complete',rice_known and known,
  'net',case when rice_known and known then round(gross+waste+own-rice_cost-sold-lost-wage-costs+income+gap)::text end,'company_sales',case when role='owner' and private.can('dashboard','view') then round(company)::text end) into result from t;
 return result;
end $$;
-- Stores this account may open, for the seller's own entry page.
create function public.kiosk_shop_home() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'role',private.kiosk_shop_role(id)) order by code),'[]') from public.stores where active and kiosk_stock_destination and private.kiosk_shop_role(id) is not null
$$;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.proname like 'kiosk\_shop\_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  if f.nspname='public' then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
