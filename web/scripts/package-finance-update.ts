import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {buildFinanceUpdate} from '../lib/deploy/finance-update';

const sql=buildFinanceUpdate(
 await readFile('../supabase/migrations/202612230172_finance_recognition_and_cash.sql','utf8'),
 await readFile('../supabase/migrations/202612230173_management_profit_model.sql','utf8'),
);
await mkdir('../output',{recursive:true});
await writeFile('../output/chifaa-finance-172-173.sql',sql,'utf8');
console.log('Created output/chifaa-finance-172-173.sql locally');
