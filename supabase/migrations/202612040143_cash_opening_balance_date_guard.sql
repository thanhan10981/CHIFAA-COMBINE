begin;
set local lock_timeout='5s';

-- An opening balance is the account balance at the start of its business date.
-- Later activity (including activity on that date) does not make the opening
-- amount retroactive; activity before that date still requires reconciliation.
do $migration$
declare
 definition text;
 updated text;
 old_guard text := 'where account_id=(p_input->>''account_id'')::uuid and effective) then raise exception ''OPENING_RECONCILIATION_REQUIRED''';
 new_guard text := 'where account_id=(p_input->>''account_id'')::uuid and effective and occurred_on<p_date) then raise exception ''OPENING_RECONCILIATION_REQUIRED''';
begin
 select pg_get_functiondef('private.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure) into definition;
 updated := replace(definition,old_guard,new_guard);
 if updated=definition and position(new_guard in definition)=0 then
  raise exception 'CASH_OPENING_DATE_GUARD_MISMATCH';
 end if;
 if updated<>definition then execute updated; end if;
end $migration$;

notify pgrst,'reload schema';
commit;
