begin;
set local lock_timeout='5s';

-- Reconcile daily kiosk line revenue and total from reconciled sold quantity x unit price
-- per product (falling back to effective catalog price when a moved item has no posted
-- sale on that date). Keeps POS/document recorded_sold separately visible.
create or replace function public.kiosk_daily_product_summary(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; can_sales boolean;
begin
 if not private.can('kiosk','view') or not private.can('products','view')
    or not private.can('stores','view') or not private.can('returns','view') then
  raise exception 'FORBIDDEN';
 end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 can_sales=private.can('sales','view');

 with delivery_by_order as (
  select r.delivery_item_id,di.delivery_id,di.product_id,o.shift,
         sum(r.quantity) quantity,min(r.created_at) received_at,
         string_agg(distinct nullif(trim(r.note),''),'; ' order by nullif(trim(r.note),'')) note
  from public.kiosk_return_lots r
  join public.delivery_items di on di.id=r.delivery_item_id
  join public.deliveries d on d.id=di.delivery_id and d.status='posted'
  join public.customer_orders o on o.id=d.order_id and o.status='fulfilled'
  join public.warehouses w on w.id=r.warehouse_id and w.kind='kiosk' and w.active
  where r.origin_kind='delivery' and r.status='received' and r.received_on=p_date
  group by r.delivery_item_id,di.delivery_id,di.product_id,o.shift
 ), delivery_events as (
  select delivery_id,min(received_at) received_at,
         row_number() over(order by min(received_at),delivery_id) day_order
  from delivery_by_order group by delivery_id
 ), delivery_totals as (
  select x.product_id,
   sum(x.quantity) filter(where e.day_order=1) first_received,
   sum(x.quantity) filter(where e.day_order>1 and (lower(trim(x.shift)) in ('am','morning','sáng','sang','ca sáng','ca sang') or lower(x.shift) like any(array['%sáng%','%sang%','%morning%']))) additional_morning,
   sum(x.quantity) filter(where e.day_order>1 and (lower(trim(x.shift)) in ('pm','afternoon','chiều','chieu','ca chiều','ca chieu') or lower(x.shift) like any(array['%chiều%','%chieu%','%afternoon%']))) additional_afternoon,
   sum(x.quantity) filter(where e.day_order>1 and not (lower(trim(x.shift)) in ('am','morning','sáng','sang','ca sáng','ca sang','pm','afternoon','chiều','chieu','ca chiều','ca chieu') or lower(x.shift) like any(array['%sáng%','%sang%','%morning%','%chiều%','%chieu%','%afternoon%']))) additional_unknown,
   string_agg(distinct x.note,'; ') filter(where x.note is not null) note
  from delivery_by_order x join delivery_events e on e.delivery_id=x.delivery_id
  group by x.product_id
 ), returned as (
  select r.product_id,sum(r.quantity) quantity
  from public.kiosk_return_lots r join public.warehouses w on w.id=r.warehouse_id and w.kind='kiosk'
  where r.origin_kind='return' and r.status='received' and r.received_on=p_date
  group by r.product_id
 ), destroyed as (
  select di.product_id,sum(l.quantity) quantity,
         string_agg(distinct s.reason,'; ') note
  from public.order_return_supports s
  join public.order_return_support_lines l on l.support_id=s.id
  join public.delivery_items di on di.id=l.delivery_item_id
  where s.status='posted' and s.disposition='destroyed' and s.returned_on=p_date
  group by di.product_id
 ), issues as (
  select r.product_id,sum(i.quantity) quantity,
         string_agg(distinct i.note,'; ') note
  from public.kiosk_stock_issues i
  join public.kiosk_return_lots r on r.id=i.lot_id
  join public.warehouses w on w.id=r.warehouse_id and w.kind='kiosk'
  where i.issue_on=p_date and (i.status='posted' or i.reversed_on>p_date)
  group by r.product_id
 ), sales_source as (
  select i.product_id,i.quantity,round(i.quantity*i.price_vnd)::bigint revenue,i.price_vnd
  from public.kiosk_sales s
  join public.kiosk_sale_items i on i.sale_id=s.id
  join public.warehouses w on w.id=s.warehouse_id and w.kind='kiosk'
  where s.status='posted' and s.sold_on=p_date
  union all
  select l.product_id,l.sold quantity,coalesce(l.net_revenue_vnd,round(l.sold*l.price_vnd)::bigint) revenue,l.price_vnd
  from public.sales_documents d
  join public.stores st on st.id=d.store_id and st.kiosk_stock_destination
  join public.sales_lines l on l.document_id=d.id and l.sold>0
  where can_sales and d.status='posted' and d.sold_on=p_date
   and not exists(select 1 from public.kiosk_sales ks where ks.sales_document_id=d.id)
 ), sales as (
  select product_id,sum(quantity) quantity,sum(revenue) revenue,
         min(price_vnd) min_price,max(price_vnd) max_price
  from sales_source group by product_id
 ), base_products as (
  select p.id,p.code,p.name,p.sale_unit,
    coalesce(d.first_received,0) first_received,
    coalesce(d.additional_morning,0) additional_morning,
    coalesce(d.additional_afternoon,0) additional_afternoon,
    coalesce(d.additional_unknown,0) additional_unknown,
    coalesce(ret.quantity,0) returned_quantity,
    coalesce(issue.quantity,0) issued_quantity,
    coalesce(dest.quantity,0) destroyed_quantity,
    coalesce(d.first_received,0)+coalesce(d.additional_morning,0)+coalesce(d.additional_afternoon,0)+coalesce(d.additional_unknown,0)+coalesce(ret.quantity,0)-coalesce(issue.quantity,0)-coalesce(dest.quantity,0) sold_quantity,
    coalesce(s.quantity,0) recorded_sold_quantity,
    s.revenue recorded_revenue,s.min_price,s.max_price,
    cp.price_vnd catalog_price,
    concat_ws('; ',d.note,issue.note,dest.note) note
  from public.products p
  left join delivery_totals d on d.product_id=p.id
  left join returned ret on ret.product_id=p.id
  left join destroyed dest on dest.product_id=p.id
  left join issues issue on issue.product_id=p.id
  left join sales s on s.product_id=p.id
  left join lateral (
   select pp.price_vnd from public.product_prices pp
   where pp.product_id=p.id and pp.effective_from<=p_date
   order by pp.effective_from desc limit 1
  ) cp on true
  where p.published and not p.archived
 ), products as (
  select b.*,
    (b.min_price is distinct from b.max_price) has_multiple_prices,
    case when b.min_price is distinct from b.max_price then null
         when b.min_price is not null then b.min_price
         when b.sold_quantity>0 then b.catalog_price
         else null end unit_price_vnd,
    case when b.sold_quantity<=0 then null
         when b.min_price is distinct from b.max_price then b.recorded_revenue
         when coalesce(b.min_price,b.catalog_price) is not null then round(b.sold_quantity*coalesce(b.min_price,b.catalog_price))::bigint
         else b.recorded_revenue end revenue
  from base_products b
 )
 select jsonb_build_object(
  'date',p_date,
  'rows',coalesce((select jsonb_agg(jsonb_build_object(
    'product_id',p.id,'code',p.code,'name',p.name,'unit',p.sale_unit,
    'received',p.first_received::text,
    'received_morning',p.additional_morning::text,
    'received_afternoon',p.additional_afternoon::text,
    'received_unspecified_shift',p.additional_unknown::text,
    'returned',p.returned_quantity::text,
    'issued',p.issued_quantity::text,
    'destroyed',p.destroyed_quantity::text,
    'sold',p.sold_quantity::text,'recorded_sold',p.recorded_sold_quantity::text,
    'unit_price_vnd',p.unit_price_vnd::text,
    'has_multiple_prices',p.has_multiple_prices,
    'revenue_vnd',p.revenue::text,'note',nullif(p.note,''))
    order by case
      when p.code='CN-XXPM' then 1
      when p.code='CN-XXMY' then 2
      when p.code='CN-TERI' then 3
      when p.code='CN-GPM' then 4
      when p.code='CN-BV' then 5
      when p.code='CN-CNM' then 6
      when p.name ilike 'Cơm nắm thường%' then 7
      when p.code='CCC' then 8
      when p.code='CN-MY' or p.name ilike 'Mỳ trộn Chifaa%' then 9
      else 10 end,p.code,p.name) from products p),'[]'::jsonb),
  'totals',jsonb_build_object(
   'revenue_vnd',(select coalesce(sum(revenue),0)::text from products),
   'quantity_unit',case when (select count(distinct sale_unit) from products)>1 then null else (select min(sale_unit) from products) end,
   'received',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(first_received),0)::text from products) end,
   'received_morning',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(additional_morning),0)::text from products) end,
   'received_afternoon',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(additional_afternoon),0)::text from products) end,
   'received_unspecified_shift',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(additional_unknown),0)::text from products) end,
   'returned',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(returned_quantity),0)::text from products) end,
   'issued',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(issued_quantity),0)::text from products) end,
   'destroyed',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(destroyed_quantity),0)::text from products) end,
   'sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(sold_quantity),0)::text from products) end,
   'recorded_sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(recorded_sold_quantity),0)::text from products) end,
   'quantity_totals_available',(select count(distinct sale_unit)<=1 from products),
   'by_unit',(select coalesce(jsonb_object_agg(unit_name,jsonb_build_object(
     'received',received::text,'received_morning',received_morning::text,
     'received_afternoon',received_afternoon::text,'received_unspecified_shift',received_unspecified_shift::text,
     'returned',returned::text,'issued',issued::text,'destroyed',destroyed::text,'sold',sold::text,'recorded_sold',recorded_sold::text
    )),'{}'::jsonb) from (
     select coalesce(nullif(trim(sale_unit),''),'khác') unit_name,
      sum(first_received) received,sum(additional_morning) received_morning,
      sum(additional_afternoon) received_afternoon,sum(additional_unknown) received_unspecified_shift,
      sum(returned_quantity) returned,sum(issued_quantity) issued,
      sum(destroyed_quantity) destroyed,sum(sold_quantity) sold,sum(recorded_sold_quantity) recorded_sold
     from products group by coalesce(nullif(trim(sale_unit),''),'khác')
    ) unit_totals)
  ),
  'available',jsonb_build_object('receipts',true,'returns',true,'issues',true,'sales',true,'store_sales',can_sales)
 ) into result;
 return result;
end $$;

create or replace function public.kiosk_store_daily_product_summary(p_store uuid,p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; can_sales boolean; v_warehouse_id uuid;
begin
 if not private.can('kiosk','view') or not private.can('products','view')
    or not private.can('stores','view') or not private.can('returns','view') then
  raise exception 'FORBIDDEN';
 end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 select kiosk_stock_warehouse_id into v_warehouse_id from public.stores where id=p_store and active and kiosk_stock_destination;
 if v_warehouse_id is null then raise exception 'STORE_KIOSK_REQUIRED';end if;
 can_sales=private.can('sales','view');

 with delivery_by_order as (
  select r.delivery_item_id,di.delivery_id,di.product_id,o.shift,
         sum(r.quantity) quantity,min(r.created_at) received_at,
         string_agg(distinct nullif(trim(r.note),''),'; ' order by nullif(trim(r.note),'')) note
  from public.kiosk_return_lots r
  join public.delivery_items di on di.id=r.delivery_item_id
  join public.deliveries d on d.id=di.delivery_id and d.status='posted'
  join public.customer_orders o on o.id=d.order_id and o.status='fulfilled'
  join public.warehouses w on w.id=r.warehouse_id and w.kind='kiosk' and w.active
  where r.origin_kind='delivery' and r.status='received' and r.received_on=p_date and r.warehouse_id=v_warehouse_id
  group by r.delivery_item_id,di.delivery_id,di.product_id,o.shift
 ), delivery_events as (
  select delivery_id,min(received_at) received_at,
         row_number() over(order by min(received_at),delivery_id) day_order
  from delivery_by_order group by delivery_id
 ), delivery_totals as (
  select x.product_id,
   sum(x.quantity) filter(where e.day_order=1) first_received,
   sum(x.quantity) filter(where e.day_order>1 and (lower(trim(x.shift)) in ('am','morning','sáng','sang','ca sáng','ca sang') or lower(x.shift) like any(array['%sáng%','%sang%','%morning%']))) additional_morning,
   sum(x.quantity) filter(where e.day_order>1 and (lower(trim(x.shift)) in ('pm','afternoon','chiều','chieu','ca chiều','ca chieu') or lower(x.shift) like any(array['%chiều%','%chieu%','%afternoon%']))) additional_afternoon,
   sum(x.quantity) filter(where e.day_order>1 and not (lower(trim(x.shift)) in ('am','morning','sáng','sang','ca sáng','ca sang','pm','afternoon','chiều','chieu','ca chiều','ca chieu') or lower(x.shift) like any(array['%sáng%','%sang%','%morning%','%chiều%','%chieu%','%afternoon%']))) additional_unknown,
   string_agg(distinct x.note,'; ') filter(where x.note is not null) note
  from delivery_by_order x join delivery_events e on e.delivery_id=x.delivery_id
  group by x.product_id
 ), returned as (
  select r.product_id,sum(r.quantity) quantity
  from public.kiosk_return_lots r join public.warehouses w on w.id=r.warehouse_id and w.kind='kiosk'
  where r.origin_kind='return' and r.status='received' and r.received_on=p_date and r.warehouse_id=v_warehouse_id
  group by r.product_id
 ), destroyed as (
  select di.product_id,sum(l.quantity) quantity,
         string_agg(distinct s.reason,'; ') note
  from public.order_return_supports s
  join public.order_return_support_lines l on l.support_id=s.id
  join public.delivery_items di on di.id=l.delivery_item_id
  where s.status='posted' and s.disposition='destroyed' and s.returned_on=p_date
   and exists(select 1 from public.deliveries kd where kd.id=s.delivery_id and kd.store_id=p_store)
  group by di.product_id
 ), issues as (
  select r.product_id,sum(i.quantity) quantity,
         string_agg(distinct i.note,'; ') note
  from public.kiosk_stock_issues i
  join public.kiosk_return_lots r on r.id=i.lot_id
  join public.warehouses w on w.id=r.warehouse_id and w.kind='kiosk'
  where i.issue_on=p_date and (i.status='posted' or i.reversed_on>p_date) and w.id=v_warehouse_id
  group by r.product_id
 ), sales_source as (
  select i.product_id,i.quantity,round(i.quantity*i.price_vnd)::bigint revenue,i.price_vnd
  from public.kiosk_sales s
  join public.kiosk_sale_items i on i.sale_id=s.id
  join public.warehouses w on w.id=s.warehouse_id and w.kind='kiosk'
  where s.status='posted' and s.sold_on=p_date and w.id=v_warehouse_id
  union all
  select l.product_id,l.sold quantity,coalesce(l.net_revenue_vnd,round(l.sold*l.price_vnd)::bigint) revenue,l.price_vnd
  from public.sales_documents d
  join public.stores st on st.id=d.store_id and st.kiosk_stock_destination and st.id=p_store
  join public.sales_lines l on l.document_id=d.id and l.sold>0
  where can_sales and d.status='posted' and d.sold_on=p_date
   and not exists(select 1 from public.kiosk_sales ks where ks.sales_document_id=d.id)
 ), sales as (
  select product_id,sum(quantity) quantity,sum(revenue) revenue,
         min(price_vnd) min_price,max(price_vnd) max_price
  from sales_source group by product_id
 ), base_products as (
  select p.id,p.code,p.name,p.sale_unit,
    coalesce(d.first_received,0) first_received,
    coalesce(d.additional_morning,0) additional_morning,
    coalesce(d.additional_afternoon,0) additional_afternoon,
    coalesce(d.additional_unknown,0) additional_unknown,
    coalesce(ret.quantity,0) returned_quantity,
    coalesce(issue.quantity,0) issued_quantity,
    coalesce(dest.quantity,0) destroyed_quantity,
    coalesce(d.first_received,0)+coalesce(d.additional_morning,0)+coalesce(d.additional_afternoon,0)+coalesce(d.additional_unknown,0)+coalesce(ret.quantity,0)-coalesce(issue.quantity,0)-coalesce(dest.quantity,0) sold_quantity,
    coalesce(s.quantity,0) recorded_sold_quantity,
    s.revenue recorded_revenue,s.min_price,s.max_price,
    offer.price_vnd catalog_price,
    concat_ws('; ',d.note,issue.note,dest.note) note
  from public.products p
  left join delivery_totals d on d.product_id=p.id
  left join returned ret on ret.product_id=p.id
  left join destroyed dest on dest.product_id=p.id
  left join issues issue on issue.product_id=p.id
  left join sales s on s.product_id=p.id
  left join lateral private.commercial_offer(p_store,p.id,p_date) offer on true
  where p.published and not p.archived
   and (coalesce(d.first_received,0)<>0 or coalesce(d.additional_morning,0)<>0 or coalesce(d.additional_afternoon,0)<>0 or coalesce(d.additional_unknown,0)<>0 or coalesce(ret.quantity,0)<>0 or coalesce(issue.quantity,0)<>0 or coalesce(dest.quantity,0)<>0 or coalesce(s.quantity,0)<>0 or s.revenue is not null)
 ), products as (
  select b.*,
    (b.min_price is distinct from b.max_price) has_multiple_prices,
    case when b.min_price is distinct from b.max_price then null
         when b.min_price is not null then b.min_price
         when b.sold_quantity>0 then b.catalog_price
         else null end unit_price_vnd,
    case when b.sold_quantity<=0 then null
         when b.min_price is distinct from b.max_price then b.recorded_revenue
         when coalesce(b.min_price,b.catalog_price) is not null then round(b.sold_quantity*coalesce(b.min_price,b.catalog_price))::bigint
         else b.recorded_revenue end revenue
  from base_products b
 )
 select jsonb_build_object(
  'date',p_date,
  'rows',coalesce((select jsonb_agg(jsonb_build_object(
    'product_id',p.id,'code',p.code,'name',p.name,'unit',p.sale_unit,
    'received',p.first_received::text,
    'received_morning',p.additional_morning::text,
    'received_afternoon',p.additional_afternoon::text,
    'received_unspecified_shift',p.additional_unknown::text,
    'returned',p.returned_quantity::text,
    'issued',p.issued_quantity::text,
    'destroyed',p.destroyed_quantity::text,
    'sold',p.sold_quantity::text,'recorded_sold',p.recorded_sold_quantity::text,
    'unit_price_vnd',p.unit_price_vnd::text,
    'has_multiple_prices',p.has_multiple_prices,
    'revenue_vnd',p.revenue::text,'note',nullif(p.note,''))
    order by case
      when p.code='CN-XXPM' then 1
      when p.code='CN-XXMY' then 2
      when p.code='CN-TERI' then 3
      when p.code='CN-GPM' then 4
      when p.code='CN-BV' then 5
      when p.code='CN-CNM' then 6
      when p.name ilike 'Cơm nắm thường%' then 7
      when p.code='CCC' then 8
      when p.code='CN-MY' or p.name ilike 'Mỳ trộn Chifaa%' then 9
      else 10 end,p.code,p.name) from products p),'[]'::jsonb),
  'totals',jsonb_build_object(
   'revenue_vnd',(select coalesce(sum(revenue),0)::text from products),
   'quantity_unit',case when (select count(distinct sale_unit) from products)>1 then null else (select min(sale_unit) from products) end,
   'received',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(first_received),0)::text from products) end,
   'received_morning',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(additional_morning),0)::text from products) end,
   'received_afternoon',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(additional_afternoon),0)::text from products) end,
   'received_unspecified_shift',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(additional_unknown),0)::text from products) end,
   'returned',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(returned_quantity),0)::text from products) end,
   'issued',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(issued_quantity),0)::text from products) end,
   'destroyed',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(destroyed_quantity),0)::text from products) end,
   'sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(sold_quantity),0)::text from products) end,
   'recorded_sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(recorded_sold_quantity),0)::text from products) end,
   'quantity_totals_available',(select count(distinct sale_unit)<=1 from products),
   'by_unit',(select coalesce(jsonb_object_agg(unit_name,jsonb_build_object(
     'received',received::text,'received_morning',received_morning::text,
     'received_afternoon',received_afternoon::text,'received_unspecified_shift',received_unspecified_shift::text,
     'returned',returned::text,'issued',issued::text,'destroyed',destroyed::text,'sold',sold::text,'recorded_sold',recorded_sold::text
    )),'{}'::jsonb) from (
     select coalesce(nullif(trim(sale_unit),''),'khác') unit_name,
      sum(first_received) received,sum(additional_morning) received_morning,
      sum(additional_afternoon) received_afternoon,sum(additional_unknown) received_unspecified_shift,
      sum(returned_quantity) returned,sum(issued_quantity) issued,
      sum(destroyed_quantity) destroyed,sum(sold_quantity) sold,sum(recorded_sold_quantity) recorded_sold
     from products group by coalesce(nullif(trim(sale_unit),''),'khác')
    ) unit_totals)
  ),
  'available',jsonb_build_object('receipts',true,'returns',true,'issues',true,'sales',true,'store_sales',can_sales)
 ) into result;
 return result;
end $$;

revoke all on function public.kiosk_daily_product_summary(date),public.kiosk_store_daily_product_summary(uuid,date) from public,anon;
grant execute on function public.kiosk_daily_product_summary(date),public.kiosk_store_daily_product_summary(uuid,date) to authenticated;

notify pgrst,'reload schema';
commit;
