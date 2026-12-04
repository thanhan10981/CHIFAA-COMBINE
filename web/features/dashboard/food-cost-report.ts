import {browserSupabase} from '@/lib/supabase/browser';

export type FoodCostProduct={
 product_id:string;code:string|null;name:string|null;sale_unit:string|null;
 sold_quantity:string;returned_quantity:string;store_borne_quantity:string;cost_quantity:string;
 revenue_vnd:string|null;revenue_complete:boolean;food_cost_vnd:string|null;cost_complete:boolean;
 food_cost_per_quantity_vnd:string|null;realized_price_per_quantity_vnd:string|null;
 food_cost_rate:string|null;gross_profit_vnd:string|null;incomplete_days:number;
 days:{date:string;recipe_version_id:string|null;link_source:string;cost_quantity:string;revenue_vnd:string|null;cost_vnd:string|null;cost_complete:boolean;cost_issue:string|null}[];
};
export type FoodCostReport={
 available:boolean;period_start:string;period_end:string;basis:string;updated_at:string;
 reason?:string;rows:FoodCostProduct[];
 totals:{revenue_vnd:string|null;food_cost_vnd:string|null;gross_profit_vnd:string|null;food_cost_rate:string|null;complete:boolean;complete_product_count?:number;product_count?:number}|null;
};

export async function loadFoodCostReport(start:string,end:string,signal:AbortSignal,asOf?:string):Promise<FoodCostReport>{
 const params=asOf?{p_start:start,p_end:end,p_as_of:asOf}:{p_start:start,p_end:end};
 const {data,error}=await browserSupabase().rpc(asOf?'food_cost_report_at':'food_cost_report',params).abortSignal(signal);
 if(error)throw new Error('Không tải được Food cost theo định mức. Kiểm tra quyền Doanh thu, Công thức, Nguyên liệu và migration 141.');
 return data as FoodCostReport;
}
