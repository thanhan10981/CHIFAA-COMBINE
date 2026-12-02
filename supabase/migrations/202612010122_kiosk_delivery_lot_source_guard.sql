begin;

-- Delivery receipts are backed by posted delivery records, not by a return
-- approval snapshot. Keep snapshot conflict checks for return-origin lots,
-- while allowing the delivery source line to evolve without hiding kiosk stock.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='where r.status<>''reversed'' and (l.version<>r.source_line_version or d.version<>r.source_document_version or d.status<>''posted'')';
 new_fragment='where r.status<>''reversed'' and coalesce(r.origin_kind,''return'')<>''delivery'' and (l.version<>r.source_line_version or d.version<>r.source_document_version or d.status<>''posted'')';
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_REPORT_SOURCE_GUARD_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;

 select pg_get_functiondef('public.kiosk_action(text,uuid,bigint,date,jsonb,uuid)'::regprocedure) into definition;
 old_fragment='if lot.source_line_version<>source.version or lot.source_document_version<>document.version then raise exception ''KIOSK_SOURCE_CHANGED'';end if;';
 new_fragment='if lot.origin_kind is distinct from ''delivery'' and (lot.source_line_version<>source.version or lot.source_document_version<>document.version) then raise exception ''KIOSK_SOURCE_CHANGED'';end if;';
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_ACTION_SOURCE_GUARD_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;

 select pg_get_functiondef('public.kiosk_stock_issue(text,uuid,bigint,date,jsonb,uuid)'::regprocedure) into definition;
 old_fragment='if exists(select 1 from public.sales_lines l join public.sales_documents d on d.id=l.document_id where l.id=lot.source_line_id and (l.version<>lot.source_line_version or d.version<>lot.source_document_version or d.status<>''posted'')) then raise exception ''KIOSK_SOURCE_CHANGED'';end if;';
 new_fragment='if lot.origin_kind is distinct from ''delivery'' and exists(select 1 from public.sales_lines l join public.sales_documents d on d.id=l.document_id where l.id=lot.source_line_id and (l.version<>lot.source_line_version or d.version<>lot.source_document_version or d.status<>''posted'')) then raise exception ''KIOSK_SOURCE_CHANGED'';end if;';
 if strpos(definition,new_fragment)=0 then
  if length(definition)-length(replace(definition,old_fragment,''))<2*length(old_fragment) then raise exception 'KIOSK_DELIVERY_ISSUE_SOURCE_GUARD_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;
end $patch$;

notify pgrst,'reload schema';
commit;
