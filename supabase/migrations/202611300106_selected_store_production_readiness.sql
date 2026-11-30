begin;
set local lock_timeout='5s';

create function public.confirm_selected_store_production_ready(
 p_date date,p_stores uuid[],p_reason text,p_key uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 cached jsonb; selected_stores uuid[]; ready_map jsonb; shortages jsonb; store_id uuid; completed integer=0;
begin
 if not private.can('production','view') or not private.can('production','approve') or not private.can('orders','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) or p_key is null or length(trim(coalesce(p_reason,'')))<3
  or p_stores is null or cardinality(p_stores)=0
  or cardinality(p_stores)<>(select count(distinct x)::integer from unnest(p_stores) x) then raise exception 'INVALID_SELECTED_STORES';end if;
 select array_agg(x order by x) into selected_stores from unnest(p_stores) x;
 cached=private.begin_request(p_key,'production:selected-stores-ready',jsonb_build_object('date',p_date,'stores',selected_stores,'reason',trim(p_reason)));
 if cached is not null then return cached;end if;
 if exists(select 1 from public.stores s where s.id=any(selected_stores) and not s.active)
  or cardinality(selected_stores)<>(select count(*)::integer from public.stores s where s.id=any(selected_stores) and s.active) then raise exception 'STORE_NOT_FOUND';end if;
 if exists(select 1 from unnest(selected_stores) s(id) where not exists(
  select 1 from public.customer_orders o where o.store_id=s.id and o.delivery_date=p_date and o.status in('approved','scheduled')
 )) then raise exception 'NO_APPROVED_STORE_ORDERS';end if;

 ready_map=public.store_production_readiness(p_date);
 select coalesce(jsonb_agg(jsonb_build_object('product_id',p.id,'code',p.code,'name',p.name,'unit',p.sale_unit,
  'required_quantity',d.quantity::text,'available_quantity',b.available::text,
  'shortage_quantity',greatest(0,d.quantity-b.available)::text) order by p.code),'[]'::jsonb) into shortages
 from(
  select i.product_id,sum(i.quantity) quantity
  from public.customer_order_items i join public.customer_orders o on o.id=i.order_id
  where o.delivery_date=p_date and o.status in('approved','scheduled') and i.cancelled_at is null
   and (o.store_id=any(selected_stores) or ready_map?o.store_id::text)
  group by i.product_id
 ) d join public.products p on p.id=d.product_id
 cross join lateral(select private.finished_goods_balance(d.product_id,p_date) available) b
 where b.available<d.quantity;
 if jsonb_array_length(shortages)>0 then raise exception using message='INSUFFICIENT_FINISHED_GOODS',detail=jsonb_build_object(
  'store_name','các điểm bán đã chọn','date',p_date,'products',shortages)::text;end if;

 foreach store_id in array selected_stores loop
  if not (ready_map?store_id::text) then
   perform public.confirm_store_production_ready(p_date,store_id,trim(p_reason),gen_random_uuid());completed=completed+1;
  end if;
 end loop;
 if completed=0 then raise exception 'NO_UNCONFIRMED_STORE_ORDERS';end if;
 return private.finish_request(p_key,jsonb_build_object('date',p_date,'stores_confirmed',completed,'status','ready'));
end $$;
revoke all on function public.confirm_selected_store_production_ready(date,uuid[],text,uuid) from public,anon;
grant execute on function public.confirm_selected_store_production_ready(date,uuid[],text,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
