begin;
set local lock_timeout='5s';

-- Reconcile daily kiosk sales quantity per product from physical movements.
-- Keep POS/document sales as a separate value; revenue remains source-backed.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_daily_product_summary(date)'::regprocedure) into definition;

 old_fragment=$old$coalesce(s.quantity,0) sold_quantity,
    s.revenue,s.min_price,s.max_price,$old$;
 new_fragment=$new$coalesce(d.first_received,0)+coalesce(d.additional_morning,0)+coalesce(d.additional_afternoon,0)+coalesce(d.additional_unknown,0)+coalesce(ret.quantity,0)-coalesce(issue.quantity,0)-coalesce(dest.quantity,0) sold_quantity,
    coalesce(s.quantity,0) recorded_sold_quantity,
    s.revenue,s.min_price,s.max_price,$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SOLD_QUANTITY_SOURCE_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$'sold',p.sold_quantity::text,$old$;
 new_fragment=$new$'sold',p.sold_quantity::text,'recorded_sold',p.recorded_sold_quantity::text,$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SOLD_QUANTITY_ROW_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$'sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(sold_quantity),0)::text from products) end,$old$;
 new_fragment=$new$'sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(sold_quantity),0)::text from products) end,
   'recorded_sold',case when (select count(distinct sale_unit) from products)<=1 then (select coalesce(sum(recorded_sold_quantity),0)::text from products) end,$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SOLD_QUANTITY_TOTAL_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$'returned',returned::text,'issued',issued::text,'destroyed',destroyed::text,'sold',sold::text$old$;
 new_fragment=$new$'returned',returned::text,'issued',issued::text,'destroyed',destroyed::text,'sold',sold::text,'recorded_sold',recorded_sold::text$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SOLD_QUANTITY_UNIT_JSON_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$sum(destroyed_quantity) destroyed,sum(sold_quantity) sold$old$;
 new_fragment=$new$sum(destroyed_quantity) destroyed,sum(sold_quantity) sold,sum(recorded_sold_quantity) recorded_sold$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SOLD_QUANTITY_UNIT_TOTAL_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 execute definition;
end $patch$;

notify pgrst,'reload schema';
commit;
