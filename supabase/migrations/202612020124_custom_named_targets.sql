begin;
do $migration$
declare definition text; old_check text; new_check text; old_limit text; new_limit text;
begin
 definition := pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 old_check := $$coalesce(p_input->>'metric','') not in('revenue','foodCost','productionLabor','managementLabor','fixedRate','depreciationRate','marketingRate','defect','cancel','returnRate','minCash','fixedBudget','profit')$$;
 new_check := $$coalesce(p_input->>'metric','') not in('revenue','foodCost','productionLabor','managementLabor','fixedRate','depreciationRate','marketingRate','defect','cancel','returnRate','minCash','fixedBudget','profit') and coalesce(p_input->>'metric','') !~ '^custom:.{2,80}$'$$;
 old_limit := $$if p_input->>'metric' not in('revenue','minCash','fixedBudget','profit') and(p_input->>'value')::numeric>100 then raise exception 'INVALID_TARGET';end if;$$;
 new_limit := $$if p_input->>'metric' not like 'custom:%' and p_input->>'metric' not in('revenue','minCash','fixedBudget','profit') and(p_input->>'value')::numeric>100 then raise exception 'INVALID_TARGET';end if;$$;
 if position(old_check in definition)=0 or position(old_limit in definition)=0 then raise exception 'TARGET_FUNCTION_SOURCE_MISMATCH';end if;
 definition := replace(definition,old_check,new_check);
 definition := replace(definition,old_limit,new_limit);
 execute definition;
end $migration$;
notify pgrst,'reload schema';
commit;

