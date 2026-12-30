begin;
set local lock_timeout='5s';
-- Two payment codes, settled by the bank's own notice. A notice service (MONA Pay
-- or SePay) posts each incoming transfer; the signature is checked here, so no
-- service key leaves the database. A transfer is booked by itself only when its
-- text names one order or kiosk bill AND its amount is exactly what was due.
-- Everything else waits for a person: nothing is guessed.
create table private.bank_feed(
 only_row boolean primary key default true check(only_row),enabled boolean not null default false,provider text not null check(provider in('mona','sepay')),
 secret text not null check(length(secret) between 16 and 200),account_id uuid not null references public.bank_accounts(id),
 -- Bookings run with this administrator's rights, so every existing rule and audit line still applies.
 run_as uuid not null references auth.users(id),updated_at timestamptz not null default now());
revoke all on private.bank_feed from public,anon,authenticated;
-- A kiosk may be paid somewhere else than the company account, such as a MoMo shop code.
create table private.kiosk_receiving(
 store_id uuid primary key references private.store_identities(id),bank_bin text not null check(bank_bin~'^\d{6}$'),account_number text not null check(account_number~'^[A-Za-z0-9]{6,19}$'),
 account_holder text not null check(length(btrim(account_holder)) between 3 and 70),updated_by uuid references auth.users(id),updated_at timestamptz not null default now());
revoke all on private.kiosk_receiving from public,anon,authenticated;

create table public.bank_transfers(
 id uuid primary key default gen_random_uuid(),provider text not null,external_id text not null,paid_at timestamptz not null,amount_vnd bigint not null check(amount_vnd>0),
 content text not null,account_number text,target text check(target in('order','kiosk')),target_id uuid,target_label text,
 status text not null check(status in('booked','review','dismissed')),reason text,automatic boolean not null default false,booked_at timestamptz,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 unique(provider,external_id));
create index bank_transfers_paid on public.bank_transfers(paid_at desc);
create index bank_transfers_target on public.bank_transfers(target_id);
alter table public.bank_transfers enable row level security;
revoke all on public.bank_transfers from public,anon,authenticated;
insert into private.table_modules values('bank_transfers','cash');
create trigger bank_transfers_audit before insert or update or delete on public.bank_transfers for each row execute function private.record_change('cash');

create function private.bank_hmac(p_text text,p_secret text) returns text language plpgsql immutable set search_path='' as $$
declare k bytea=convert_to(p_secret,'UTF8');i_pad bytea='';o_pad bytea='';b integer;begin
 if length(k)>64 then k=sha256(k);end if;
 k=k||decode(repeat('00',64-length(k)),'hex');
 for n in 0..63 loop b=get_byte(k,n);i_pad=i_pad||set_byte('\x00'::bytea,0,b#54);o_pad=o_pad||set_byte('\x00'::bytea,0,b#92);end loop;
 return encode(sha256(o_pad||sha256(i_pad||convert_to(p_text,'UTF8'))),'hex');
end $$;

-- What an order's payment code may ask for, and what it still owes.
create function private.bank_order_due(p_order uuid) returns table(state text,store_id uuid,amounts bigint[],open_debt bigint) language plpgsql stable security definer set search_path='' as $$
declare o public.customer_orders;d jsonb;net bigint;base bigint;prior bigint;pre bigint;own bigint;every bigint;tag text;begin
 select * into o from public.customer_orders c where c.id=p_order;
 if o.id is null then return;end if;
 store_id=o.store_id;
 if o.status in('rejected','cancelled') then state='closed';return next;return;end if;
 if o.store_id is null then state='no_store';return next;return;end if;
 if o.status='fulfilled' then
  state='delivered';
  with open as(select r.id,r.incurred_on,dl.order_id,greatest(0,r.amount_vnd+coalesce((select sum(a.amount_vnd) from public.debt_adjustments a where a.receivable_id=r.id),0)
    -coalesce((select sum(a.amount_vnd) from public.receipt_allocations a join public.payment_receipts p on p.id=a.receipt_id where a.receivable_id=r.id and p.status='posted'),0)) balance
   from public.receivables r left join public.sales_documents s on s.id=r.sales_document_id left join public.deliveries dl on dl.id=s.delivery_id where r.store_id=o.store_id and r.active)
  select coalesce(sum(balance) filter(where order_id=o.id),0),coalesce(sum(balance) filter(where incurred_on<=o.delivery_date),0),coalesce(sum(balance),0) into own,prior,every from open;
  amounts=array_remove(array[own,prior,every],0);open_debt=every;return next;return;
 end if;
 state=case o.status when 'submitted' then 'submitted' else 'open' end;
 d=public.order_delivery_detail(p_order);
 select coalesce(sum(round((i->>'ordered_quantity')::numeric*(i->>'price_vnd')::numeric*(1-coalesce((i->>'discount_rate')::numeric,0)))),0) into net from jsonb_array_elements(d->'items') i;
 base=greatest(0,net-coalesce((d->>'return_credit_available_vnd')::numeric,0));prior=coalesce((d->>'prior_store_debt_vnd')::numeric,0);
 tag='KH-'||left(o.store_id::text,8);
 select greatest(0,coalesce(sum(case l.direction when 'in' then l.amount_vnd else -l.amount_vnd end),0)) into pre from public.cash_ledger l
  where l.effective and l.reverses_id is null and right(l.note,length(tag))=tag and(l.note like '%Khách trả dư đơn%' or l.note like '%Dùng tiền khách trả dư cho đơn%') and(l.direction='out' or l.occurred_on<=o.delivery_date);
 amounts=array[net,base,base+prior,greatest(0,base-pre),greatest(0,base+prior-pre)];amounts=array_remove(amounts,0);open_debt=0;return next;
end $$;

-- Books one transfer with the caller's rights. Raises a reason code when it must wait.
create function private.bank_book(p_transfer uuid,p_target text,p_target_id uuid,p_exact boolean) returns void language plpgsql security definer set search_path='' as $$
declare t public.bank_transfers;f private.bank_feed;o public.customer_orders;k public.kiosk_shop_sales;due record;lines jsonb='[]';debt record;rest bigint;day date;tag text;begin
 select * into strict t from public.bank_transfers where id=p_transfer for update;
 if t.status='booked' then raise exception 'ALREADY_BOOKED';end if;
 select * into strict f from private.bank_feed;
 day=(t.paid_at at time zone 'Asia/Ho_Chi_Minh')::date;
 if p_target='kiosk' then
  select * into k from public.kiosk_shop_sales where id=p_target_id for update;
  if k.id is null then raise exception 'NO_MATCH';end if;
  if k.status<>'waiting' then raise exception 'BILL_NOT_WAITING';end if;
  if p_exact and k.total_vnd<>t.amount_vnd then raise exception 'AMOUNT_DIFFERS';end if;
  perform public.kiosk_shop_action(k.store_id,'sale_confirm',k.sold_on,jsonb_build_object('id',k.id,'amount',t.amount_vnd::text),t.id);
  return;
 end if;
 select * into o from public.customer_orders where id=p_target_id for update;
 if o.id is null then raise exception 'NO_MATCH';end if;
 if o.store_id is not null then perform pg_advisory_xact_lock(hashtextextended('order-settlement:'||o.store_id::text,0));end if;
 select * into due from private.bank_order_due(o.id);
 if due.state='closed' then raise exception 'ORDER_CLOSED';end if;
 if due.state='no_store' then raise exception 'ORDER_NEEDS_STORE';end if;
 if p_exact and not(t.amount_vnd=any(due.amounts)) then raise exception 'AMOUNT_DIFFERS';end if;
 -- The code printed on an order keeps its amount, so a second payment looks right but is not owed.
 if p_exact and due.state<>'delivered' and exists(select 1 from public.bank_transfers where target_id=o.id and status='booked') then raise exception 'ORDER_ALREADY_PAID';end if;
 if due.state='delivered' then
  if t.amount_vnd>due.open_debt then raise exception 'NOTHING_OWED';end if;
  rest=t.amount_vnd;
  -- This order first when it was paid exactly, otherwise the oldest debt, as at delivery.
  for debt in select x.* from(select r.id,r.incurred_on,dl.order_id=o.id mine,greatest(0,r.amount_vnd+coalesce((select sum(a.amount_vnd) from public.debt_adjustments a where a.receivable_id=r.id),0)
    -coalesce((select sum(a.amount_vnd) from public.receipt_allocations a join public.payment_receipts p on p.id=a.receipt_id where a.receivable_id=r.id and p.status='posted'),0))::bigint balance
   from public.receivables r left join public.sales_documents s on s.id=r.sales_document_id left join public.deliveries dl on dl.id=s.delivery_id where r.store_id=o.store_id and r.active) x
   where x.balance>0 order by(x.mine is true and x.balance=t.amount_vnd) desc,x.incurred_on,x.id loop
   exit when rest<=0;
   lines=lines||jsonb_build_object('receivable_id',debt.id,'amount_vnd',least(rest,debt.balance));rest=rest-least(rest,debt.balance);
  end loop;
  perform public.post_payment(o.store_id,f.account_id,day,t.amount_vnd,lines,'Khách chuyển khoản đơn '||upper(left(o.id::text,8))||' · '||left(t.external_id,40),t.id);
  return;
 end if;
 -- Before delivery the money is the customer's: it enters the cash book today and the
 -- delivery uses it up. Revenue and stock still wait until the goods leave.
 if day>o.delivery_date then raise exception 'DELIVERY_OVERDUE';end if;
 if due.state='submitted' then perform public.review_order_with_credit(o.id,o.version,o.store_id,true,false,'Khách đã chuyển khoản',md5(t.id::text||':approve')::uuid);end if;
 tag='KH-'||left(o.store_id::text,8);
 perform public.submit_entry('cash',day,jsonb_build_object('account_id',f.account_id,'category','other_in','amount',t.amount_vnd::text,'note','Chuyển khoản trước khi giao, Khách trả dư đơn '||upper(left(o.id::text,8))||' · '||tag),null,t.id);
end $$;

create function private.bank_try(p_transfer uuid,p_target text,p_target_id uuid,p_exact boolean,p_automatic boolean) returns text language plpgsql security definer set search_path='' as $$
declare problem text;begin
 begin
  perform private.bank_book(p_transfer,p_target,p_target_id,p_exact);
  update public.bank_transfers set status='booked',reason=null,target=p_target,target_id=p_target_id,automatic=p_automatic,booked_at=now(),
   target_label=case p_target when 'kiosk' then(select no from public.kiosk_shop_sales where id=p_target_id) else(select upper(left(c.id::text,8))||' · '||coalesce(s.name,c.guest_name,'') from public.customer_orders c left join public.stores s on s.id=c.store_id where c.id=p_target_id) end where id=p_transfer;
  return null;
 exception when others then problem=case when sqlerrm~'^[A-Z][A-Z_]{3,60}$' then sqlerrm else 'BOOKING_FAILED' end;end;
 return problem;
end $$;

-- Called by the notice service through the web route. Anyone can reach it, so the
-- signature is everything: without it nothing is read, stored or revealed.
create function public.bank_transfer_receive(p_body text,p_timestamp text,p_signature text) returns jsonb language plpgsql security definer set search_path='' as $$
declare f private.bank_feed;b jsonb;code text;content text;plain text;amount bigint;at_time timestamptz;external text;row_id uuid;kind text;ref uuid;hits integer;problem text;raw text;begin
 select * into f from private.bank_feed;
 if f.secret is null or not f.enabled or p_body is null or length(p_body)>20000 or coalesce(p_timestamp,'')!~'^\d{9,11}$' or abs(extract(epoch from now())-p_timestamp::bigint)>300
  or lower(regexp_replace(coalesce(p_signature,''),'^sha256=',''))<>private.bank_hmac(p_timestamp||'.'||p_body,f.secret) then raise exception 'BAD_SIGNATURE' using errcode='28000';end if;
 b=p_body::jsonb;
 if f.provider='mona' then
  if coalesce(b->>'type','')<>'income' then return jsonb_build_object('success',true);end if;
  external=b->>'transaction_code';content=b->>'description';raw=b->>'amount';code=b->>'account_number';
  begin at_time=to_timestamp(b->>'transfer_date','HH24:MI:SS DD/MM/YYYY')::timestamp at time zone 'Asia/Ho_Chi_Minh';exception when others then at_time=null;end;
 else
  if coalesce(b->>'transferType','')<>'in' then return jsonb_build_object('success',true);end if;
  external=b->>'id';content=b->>'content';raw=b->>'transferAmount';code=coalesce(nullif(b->>'subAccount',''),b->>'accountNumber');
  begin at_time=(b->>'transactionDate')::timestamp at time zone 'Asia/Ho_Chi_Minh';exception when others then at_time=null;end;
 end if;
 if coalesce(raw,'')!~'^\d{1,13}(\.0+)?$' or nullif(btrim(external),'') is null then raise exception 'INVALID_NOTICE';end if;
 amount=raw::numeric::bigint;if amount<=0 then return jsonb_build_object('success',true);end if;
 if at_time is null or at_time>now()+interval '1 day' or at_time<now()-interval '60 days' then at_time=now();end if;
 content=left(coalesce(content,''),500);
 insert into public.bank_transfers(provider,external_id,paid_at,amount_vnd,content,account_number,status,reason) values(f.provider,left(btrim(external),120),at_time,amount,content,left(code,40),'review','NO_MATCH') on conflict do nothing returning id into row_id;
 if row_id is null then return jsonb_build_object('success',true);end if;
 -- Banks drop or insert spaces and signs, so compare letters and digits only.
 plain=regexp_replace(upper(content),'[^A-Z0-9]','','g');
 if plain~'KIOTHD\d{9}' then
  kind='kiosk';code=substring(plain from 'KIOTHD(\d{9})');
  select count(*),(array_agg(id))[1] into hits,ref from public.kiosk_shop_sales where no='HD'||left(code,6)||'-'||right(code,3) and status<>'void';
 elsif plain~'DONHANG[0-9A-F]{8}' then
  kind='order';code=lower(substring(plain from 'DONHANG([0-9A-F]{8})'));
  select count(*),(array_agg(id))[1] into hits,ref from public.customer_orders where left(id::text,8)=code;
 end if;
 if coalesce(hits,0)<>1 then return jsonb_build_object('success',true);end if;
 update public.bank_transfers set target=kind,target_id=ref,target_label=case kind when 'kiosk' then(select no from public.kiosk_shop_sales where id=ref) else(select upper(left(c.id::text,8))||' · '||coalesce(s.name,c.guest_name,'') from public.customer_orders c left join public.stores s on s.id=c.store_id where c.id=ref) end where id=row_id;
 perform set_config('request.jwt.claim.sub',f.run_as::text,true),set_config('request.jwt.claims',jsonb_build_object('sub',f.run_as,'role','authenticated')::text,true);
 problem=private.bank_try(row_id,kind,ref,true,true);
 perform set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','',true);
 if problem is not null then update public.bank_transfers set reason=problem where id=row_id;end if;
 return jsonb_build_object('success',true);
end $$;

create function private.bank_may_book() returns boolean language sql stable security definer set search_path='' as $$select private.can('cash','view') and private.can('cash','create') and private.can('payments','approve')$$;

create function public.bank_transfer_book(p_id uuid,p_order_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.bank_transfers;kind text;ref uuid;hits integer;code text;problem text;begin
 if not private.bank_may_book() then raise exception 'FORBIDDEN';end if;
 select * into t from public.bank_transfers where id=p_id for update;
 if t.id is null or t.status<>'review' then raise exception 'VERSION_CONFLICT';end if;
 if nullif(btrim(p_order_code),'') is null then kind=t.target;ref=t.target_id;
 else
  code=regexp_replace(upper(p_order_code),'[^A-Z0-9]','','g');
  if code~'^HD\d{9}$' then kind='kiosk';select count(*),(array_agg(id))[1] into hits,ref from public.kiosk_shop_sales where no='HD'||substr(code,3,6)||'-'||right(code,3) and status<>'void';
  elsif code~'^[0-9A-F]{8}$' then kind='order';select count(*),(array_agg(id))[1] into hits,ref from public.customer_orders where left(id::text,8)=lower(code);end if;
  if coalesce(hits,0)<>1 then raise exception 'NO_MATCH';end if;
 end if;
 if ref is null then raise exception 'NO_MATCH';end if;
 problem=private.bank_try(p_id,kind,ref,false,false);
 if problem is not null then raise exception '%',problem;end if;
 return jsonb_build_object('id',p_id);
end $$;

create function public.bank_transfer_dismiss(p_id uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$begin
 if not private.bank_may_book() then raise exception 'FORBIDDEN';end if;
 if length(btrim(coalesce(p_reason,''))) not between 3 and 200 then raise exception 'REASON_REQUIRED';end if;
 update public.bank_transfers set status='dismissed',reason=btrim(p_reason) where id=p_id and status='review';
 if not found then raise exception 'VERSION_CONFLICT';end if;
 return jsonb_build_object('id',p_id);
end $$;

create function public.bank_transfer_workspace(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare f private.bank_feed;begin
 if not private.can('cash','view') then raise exception 'FORBIDDEN';end if;
 if p_from is null or p_to is null or p_to<p_from or p_to-p_from>366 then raise exception 'INVALID_DATE';end if;
 select * into f from private.bank_feed;
 return jsonb_build_object('can_book',private.bank_may_book(),'can_manage',private.can('admin','manage'),'enabled',coalesce(f.enabled,false),
  'provider',f.provider,'account_id',f.account_id,'has_secret',f.secret is not null,
  'kiosks',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'own',case when k.store_id is not null then jsonb_build_object('bin',k.bank_bin,'number',k.account_number,'holder',k.account_holder) end) order by s.code),'[]') from public.stores s left join private.kiosk_receiving k on k.store_id=s.id where s.active and s.kiosk_stock_destination),
  'last_at',(select max(created_at) from public.bank_transfers),
  'waiting',(select count(*) from public.bank_transfers where status='review'),
  'rows',(select coalesce(jsonb_agg(x.j order by x.paid_at desc),'[]') from(select paid_at,jsonb_build_object('id',id,'paid_at',paid_at,'amount',amount_vnd::text,'content',content,'target',target,'label',target_label,'status',status,'reason',reason,'automatic',automatic) j
   from public.bank_transfers where status='review' or(paid_at at time zone 'Asia/Ho_Chi_Minh')::date between p_from and p_to order by paid_at desc limit 500) x));
end $$;

create function public.bank_feed_save(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare old private.bank_feed;key text=nullif(btrim(p_input->>'secret'),'');begin
 if not private.can('admin','manage') then raise exception 'FORBIDDEN';end if;
 select * into old from private.bank_feed for update;
 if coalesce(p_input->>'provider','') not in('mona','sepay') then raise exception 'INVALID_ENTRY';end if;
 if key is null and(old.secret is null or old.provider<>p_input->>'provider') then raise exception 'SECRET_REQUIRED';end if;
 if key is not null and length(key) not between 16 and 200 then raise exception 'SECRET_TOO_SHORT';end if;
 if not exists(select 1 from public.bank_accounts where id=(p_input->>'account_id')::uuid and kind='bank' and not archived) then raise exception 'ACTIVE_CASH_ACCOUNT_REQUIRED';end if;
 insert into private.bank_feed(enabled,provider,secret,account_id,run_as) values(coalesce((p_input->>'enabled')::boolean,false),p_input->>'provider',coalesce(key,old.secret),(p_input->>'account_id')::uuid,auth.uid())
 on conflict(only_row) do update set enabled=excluded.enabled,provider=excluded.provider,secret=excluded.secret,account_id=excluded.account_id,run_as=excluded.run_as,updated_at=now();
 return jsonb_build_object('enabled',coalesce((p_input->>'enabled')::boolean,false));
end $$;

-- An empty number returns the kiosk to the company account.
create function public.kiosk_receiving_save(p_store uuid,p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$begin
 if not private.can('admin','manage') then raise exception 'FORBIDDEN';end if;
 if not exists(select 1 from public.stores where id=p_store and active and kiosk_stock_destination) then raise exception 'INVALID_ENTRY';end if;
 if nullif(btrim(p_input->>'number'),'') is null then delete from private.kiosk_receiving where store_id=p_store;
 else
  if coalesce(p_input->>'bin','')!~'^\d{6}$' or btrim(p_input->>'number')!~'^[A-Za-z0-9]{6,19}$' or length(btrim(coalesce(p_input->>'holder',''))) not between 3 and 70 then raise exception 'INVALID_ENTRY';end if;
  insert into private.kiosk_receiving(store_id,bank_bin,account_number,account_holder,updated_by) values(p_store,p_input->>'bin',btrim(p_input->>'number'),btrim(p_input->>'holder'),auth.uid())
  on conflict(store_id) do update set bank_bin=excluded.bank_bin,account_number=excluded.account_number,account_holder=excluded.account_holder,updated_by=excluded.updated_by,updated_at=now();
 end if;
 return jsonb_build_object('id',p_store);
end $$;

do $patch$
declare definition text;old text;begin
 definition=pg_get_functiondef('public.kiosk_shop_day(uuid,date)'::regprocedure);
 old=$old$'bank',(select jsonb_build_object('bin',bank_bin,$old$;
 if(length(definition)-length(replace(definition,old,'')))/length(old)<>1 then raise exception 'BANK_FEED_PATCH_MISMATCH';end if;
 -- 'auto' is true only where the notice service can really see the money arrive.
 definition=replace(definition,old,$new$'bank',coalesce((select jsonb_build_object('bin',r.bank_bin,'number',r.account_number,'holder',r.account_holder,'auto',false) from private.kiosk_receiving r where r.store_id=p_store),(select jsonb_build_object('auto',exists(select 1 from private.bank_feed f where f.enabled and f.account_id=public.bank_accounts.id),'bin',bank_bin,$new$);
 old='order by code limit 1),';
 if(length(definition)-length(replace(definition,old,'')))/length(old)<>1 then raise exception 'BANK_FEED_PATCH_MISMATCH';end if;
 execute replace(definition,old,'order by code limit 1)),');
end $patch$;

do $$declare f record;begin
 for f in select p.oid::regprocedure signature,n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and(p.proname='kiosk_receiving_save' or p.proname like 'bank\_transfer\_%' or p.proname like 'bank\_feed\_%' or p.proname in('bank_hmac','bank_order_due','bank_book','bank_try','bank_may_book')) loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  if f.nspname='public' then execute format('grant execute on function %s to %s',f.signature,case when f.proname='bank_transfer_receive' then 'anon,authenticated' else 'authenticated' end);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
