begin;
set local lock_timeout='5s';

-- A public order's random idempotency key acts as a bearer credential for its
-- owner. Require both the key and the matching saved result; a phone number or
-- guessable order id alone can never reveal customer data.
create function public.public_customer_order_history(p_orders jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if p_orders is null or jsonb_typeof(p_orders) is distinct from 'array' then raise exception 'INVALID_CUSTOMER_ORDER_HISTORY';end if;
 if jsonb_array_length(p_orders)>50 then raise exception 'INVALID_CUSTOMER_ORDER_HISTORY';end if;
 if exists(select 1 from jsonb_array_elements(p_orders) as x(value) where jsonb_typeof(x.value) is distinct from 'object') then raise exception 'INVALID_CUSTOMER_ORDER_HISTORY';end if;
 if exists(select 1 from jsonb_array_elements(p_orders) as x(value)
  where (select count(*) from jsonb_object_keys(x.value))<>2
   or coalesce(x.value->>'order_id','')!~'^[0-9a-fA-F-]{36}$'
   or coalesce(x.value->>'key','')!~'^[0-9a-fA-F-]{36}$') then raise exception 'INVALID_CUSTOMER_ORDER_HISTORY';end if;
 if exists(select 1 from jsonb_array_elements(p_orders) as x(value) group by x.value->>'order_id' having count(*)>1) then raise exception 'DUPLICATE_CUSTOMER_ORDER';end if;

 select coalesce(jsonb_agg(jsonb_build_object(
  'id',o.id,'delivery_date',o.delivery_date::text,'created_date',to_char(o.created_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD'),
  'created_at',o.created_at,'shift',o.shift,'status',o.status,'rejection_reason',o.rejection_reason,
  'guest_name',o.guest_name,'guest_phone',o.guest_phone,'guest_address',o.guest_address,'note',o.note,
  'customer_payment_method',o.customer_payment_method,'store_name',s.name,
  'items',coalesce((select jsonb_agg(jsonb_build_object(
   'order_item_id',i.id,'product_id',i.product_id,'product_code',p.code,'product_name',p.name,'sale_unit',p.sale_unit,
   'ordered_quantity',i.quantity::text,'price_vnd',i.price_vnd::text,'discount_rate',i.discount_rate::text,
   'toppings',coalesce((select jsonb_agg(jsonb_build_object('code',t.topping_code,'name',t.topping_name,'unit',t.topping_output_unit,'quantity',t.quantity::text) order by t.topping_name)
    from public.customer_order_item_toppings t where t.order_item_id=i.id),'[]'::jsonb)
  ) order by p.code,i.id) from public.customer_order_items i join public.products p on p.id=i.product_id where i.order_id=o.id),'[]'::jsonb),
  'status_history',coalesce((select jsonb_agg(jsonb_build_object('from_status',h.from_status,'to_status',h.to_status,'note',h.note,'created_at',h.created_at) order by h.created_at,h.id)
   from public.order_status_history h where h.order_id=o.id),'[]'::jsonb),
  'bank_account',bank.account_data
 ) order by o.created_at desc,o.id),'[]'::jsonb) into result
 from jsonb_array_elements(p_orders) as x(value)
 join private.public_order_option_requests r on r.key=(x.value->>'key')::uuid and r.result->>'order_id'=(x.value->>'order_id')
 join public.customer_orders o on o.id=(x.value->>'order_id')::uuid
 left join public.stores s on s.id=o.store_id
 cross join lateral(
  select case when count(*)=1 then jsonb_build_object('bank_bin',max(a.bank_bin),'account_number',max(a.account_number),'account_holder',max(a.account_holder)) end account_data
  from public.bank_accounts a where a.kind='bank' and not a.archived and a.bank_bin~'^[0-9]{6}$'
   and a.account_number~'^[A-Za-z0-9]{6,19}$' and length(trim(a.account_holder)) between 5 and 70
 ) bank;
 return result;
end $$;
revoke all on function public.public_customer_order_history(jsonb) from public,authenticated;
grant execute on function public.public_customer_order_history(jsonb) to anon,authenticated;

notify pgrst,'reload schema';
commit;
