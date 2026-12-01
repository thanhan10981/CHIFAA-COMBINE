begin;

-- The kiosk action queue reads legacy sales-line return snapshots, while
-- order returns are recorded through order_return_supports and are received
-- immediately. Expose those posted/reversed receipts separately so they are
-- visible in the same section without creating another stock movement.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='declare sources jsonb; inventory jsonb; history jsonb=''[]''; issue_history jsonb=''[]''; delivery_sources jsonb=''[]'';';
 new_fragment=old_fragment||' return_history jsonb=''[]'';';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_RETURN_HISTORY_DECLARATION_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=' if private.can(''audit'',''view'') then';
 new_fragment=$add$ select coalesce(jsonb_agg(to_jsonb(page) order by page.returned_on desc,page.support_id,page.support_line_id),'[]') into return_history from (
  select s.id support_id,l.id support_line_id,s.returned_on,d.id delivery_id,
         st.name store,p.name product,di.product_id,l.quantity::text quantity,
         case when s.status='posted' then 'received' else 'reversed' end status,
         w.name warehouse,s.reason
  from public.order_return_supports s
  join public.order_return_support_lines l on l.support_id=s.id
  join public.deliveries d on d.id=s.delivery_id
  join public.customer_orders o on o.id=d.order_id
  join public.stores st on st.id=o.store_id
  join public.delivery_items di on di.id=l.delivery_item_id
  join public.products p on p.id=di.product_id
  left join public.warehouses w on w.id=s.warehouse_id
  where s.disposition='returned' and s.returned_on between p_from and p_to
  order by s.returned_on desc,s.id,l.id limit 100
 ) page;
 if private.can('audit','view') then$add$;
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_RETURN_HISTORY_INSERT_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='''delivery_sources'',delivery_sources,''valuation'',valuation,''checked_at'',now())';
 new_fragment='''delivery_sources'',delivery_sources,''return_history'',return_history,''valuation'',valuation,''checked_at'',now())';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_RETURN_HISTORY_RESULT_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

notify pgrst,'reload schema';
commit;
