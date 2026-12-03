begin;

-- Aggregated, permission-aware quantities for the two store-return targets.
-- Keep incompatible product units separate so each rate has a valid denominator.
create function public.operations_target_actuals(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 month_start date;
 can_deliveries boolean;
 can_sales boolean;
 can_returns boolean;
 can_products boolean;
 delivered numeric;
 returned numeric;
 destroyed numeric;
 unit_count integer;
 unit_label text;
 by_unit jsonb;
 unknown_unit_quantity numeric;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 can_deliveries=private.can('deliveries','view');
 can_sales=private.can('sales','view');
 can_returns=private.can('returns','view');
 can_products=private.can('products','view');
 month_start=date_trunc('month',p_date::timestamp)::date;

 if can_products and can_deliveries then
  with shipped as(
   select p.sale_unit unit,di.quantity
   from public.delivery_items di
   join public.deliveries d on d.id=di.delivery_id and d.status='posted'
   join public.products p on p.id=di.product_id
   where can_deliveries and d.delivery_date between month_start and p_date
   union all
   select p.sale_unit unit,sl.delivered quantity
   from public.sales_lines sl
   join public.sales_documents sd on sd.id=sl.document_id and sd.status='posted'
   join public.products p on p.id=sl.product_id
   where can_sales and sd.delivery_id is null and sl.delivered>0 and sd.sold_on between month_start and p_date
  )
  select coalesce(sum(quantity),0),count(distinct unit),max(unit),
         coalesce(sum(quantity) filter(where unit is null),0)
   into delivered,unit_count,unit_label,unknown_unit_quantity from shipped;
 end if;

 if can_products and can_returns then
  with return_events as(
   select p.sale_unit unit,l.quantity,s.disposition
   from public.order_return_supports s
   join public.order_return_support_lines l on l.support_id=s.id
   join public.delivery_items di on di.id=l.delivery_item_id
   join public.products p on p.id=di.product_id
   where s.status='posted' and s.disposition in('returned','destroyed') and s.returned_on between month_start and p_date
   union all
   select p.sale_unit unit,sl.returned quantity,'returned'::text disposition
   from public.sales_lines sl join public.sales_documents sd on sd.id=sl.document_id and sd.status='posted'
   join public.products p on p.id=sl.product_id
   where can_sales and sl.returned>0 and sd.sold_on between month_start and p_date
  )
  select coalesce(sum(quantity) filter(where disposition='returned'),0),
         coalesce(sum(quantity) filter(where disposition='destroyed'),0)
   into returned,destroyed from return_events;
 end if;

 if can_products and can_deliveries and can_returns then
  with shipped as(
   select p.sale_unit unit,di.quantity
   from public.delivery_items di join public.deliveries d on d.id=di.delivery_id and d.status='posted'
   join public.products p on p.id=di.product_id
   where d.delivery_date between month_start and p_date
   union all
   select p.sale_unit unit,sl.delivered quantity
   from public.sales_lines sl join public.sales_documents sd on sd.id=sl.document_id and sd.status='posted'
   join public.products p on p.id=sl.product_id
   where can_sales and sd.delivery_id is null and sl.delivered>0 and sd.sold_on between month_start and p_date
  ), returns as(
   select p.sale_unit unit,l.quantity,s.disposition
   from public.order_return_supports s join public.order_return_support_lines l on l.support_id=s.id
   join public.delivery_items di on di.id=l.delivery_item_id join public.products p on p.id=di.product_id
   where s.status='posted' and s.disposition in('returned','destroyed') and s.returned_on between month_start and p_date
   union all
   select p.sale_unit unit,sl.returned quantity,'returned'::text disposition
   from public.sales_lines sl join public.sales_documents sd on sd.id=sl.document_id and sd.status='posted'
   join public.products p on p.id=sl.product_id
   where can_sales and sl.returned>0 and sd.sold_on between month_start and p_date
  ), shipped_by_unit as(
   select unit,sum(quantity) quantity from shipped where unit is not null group by unit
  ), returns_by_unit as(
   select unit,sum(quantity) filter(where disposition='returned') returned,
          sum(quantity) filter(where disposition='destroyed') destroyed
   from returns where unit is not null group by unit
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'unit',s.unit,'delivered_quantity',s.quantity::text,
    'returned_quantity',coalesce(r.returned,0)::text,'destroyed_quantity',coalesce(r.destroyed,0)::text,
    'return_rate_percent',case when s.quantity>0 then round(coalesce(r.returned,0)*100/s.quantity,2)::text end,
    'cancellation_rate_percent',case when s.quantity>0 then round(coalesce(r.destroyed,0)*100/s.quantity,2)::text end
   ) order by s.unit),'[]'::jsonb)
   into by_unit from shipped_by_unit s left join returns_by_unit r using(unit);
 end if;

 return jsonb_build_object(
  'date',p_date,'month_start',month_start,
  'available',jsonb_build_object('deliveries',can_deliveries,'returns',can_returns,'products',can_products),
  'delivered_quantity',case when can_products and can_deliveries and coalesce(unit_count,0)=1 then delivered::text end,
  'returned_quantity',case when can_products and can_returns and coalesce(unit_count,0)=1 and delivered>0 then returned::text end,
  'destroyed_quantity',case when can_products and can_returns and coalesce(unit_count,0)=1 and delivered>0 then destroyed::text end,
  'unit',case when coalesce(unit_count,0)=1 then unit_label end,
  'unit_count',unit_count,
  'by_unit',coalesce(by_unit,'[]'::jsonb),
  'unknown_unit_quantity',coalesce(unknown_unit_quantity,0)::text,
  'return_rate_percent',case when can_products and can_deliveries and can_returns and coalesce(unit_count,0)=1 and delivered>0 then round(returned*100/delivered,2)::text end,
  'cancellation_rate_percent',case when can_products and can_deliveries and can_returns and coalesce(unit_count,0)=1 and delivered>0 then round(destroyed*100/delivered,2)::text end,
  'method',jsonb_build_object('return','Lượng thu hồi được duyệt / lượng giao trong tháng, cùng đơn vị.','cancel','Lượng hủy tại điểm đã ghi nhận / lượng giao trong tháng, cùng đơn vị.'),
  'checked_at',now());
end $$;

revoke all on function public.operations_target_actuals(date) from public,anon;
grant execute on function public.operations_target_actuals(date) to authenticated;
notify pgrst,'reload schema';
commit;
