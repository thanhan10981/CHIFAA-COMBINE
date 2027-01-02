// Data returned by the kiosk_shop_* RPCs and the plain helpers the page needs.
// PostgreSQL decides every total that is saved; sums here are for display only.
export type Recipe={out:string|number;loss:string|number;target:string|number;lines:{item_id:string;quantity:string|number}[]};
export type ShopItem={id:string;version:number;code:string;name:string;group:string;unit:string;kind:'goods'|'dish'|'material';price:string|null;min_stock:string;published:boolean;recipe:Recipe|null;stock:string;cost:string|null;opening:string;bought:string;wasted:string;sold:string};
export type RiceRow={id:string;code:string;name:string;unit:string;price:string;arrived:string;sold:string;waste:string;returned:string};
export type SaleLine={item_id:string|null;product_id:string|null;name:string;quantity:string;price:string;amount:string};
export type Sale={id:string;no:string;at:string;method:'cash'|'bank';status:'waiting'|'paid'|'void';source:'pos'|'count';total:string;given:string|null;paid:string|null;cashier:string;void_reason:string|null;lines:SaleLine[]};
/** fund 'common': paid from the company cash book, so the kiosk's own fund stays as it is. */
export type Voucher={id:string;on:string;paid_on:string|null;fund:'cash'|'bank'|'common'|null;direction:'in'|'out';category:string;amount:string;month:string;spread:number;note:string;status:'posted'|'void'};
export type Order={id:string;delivery_date:string;shift:string;status:string;quantity:string;lines:string};
export type Member={id:string;email:string;name:string;manager:boolean;can_profit:boolean;can_wage:boolean;active:boolean};
export type Shift={id:string;name:string;from:string;to:string;break:number;here:boolean};
export type Bank={bin:string;number:string;holder:string;auto?:boolean};
export type ShopDay={role:'owner'|'manager'|'seller';can_profit:boolean;can_wage:boolean;can_admin:boolean;can_remit:boolean;today:string;store:{id:string;code:string;name:string};who:string;order_token:string|null;week:{day:string;rice:string;own:string}[];items:ShopItem[];rice:RiceRow[];rice_moves:{id:string;kind:'waste'|'return';name:string;quantity:string;reason:string}[];orders:Order[];sales:Sale[];waiting_days:string[];vouchers:Voucher[];invested?:Voucher[]|null;fund:{cash:string;bank:string}|null;takings?:{cash:string;bank:string;who:string;at:string}|null;rice_paid?:{cash:string;bank:string};expected_cash:string;closing:{cash:string;expected:string;reason:string|null;at:string}|null;members:Member[]|null;shifts:Shift[]|null;bank:Bank|null;accounts:{id:string;name:string;kind:string}[]|null};
export type ShopResult={from:string;to:string;rice_gross:string;rice_waste:string;own:string;revenue:string;rice_cost:string|null;own_cost:string|null;loss_cost:string|null;wage:string|null;hours:string;costs:Partial<Record<'rent'|'utilities'|'small'|'depreciation'|'other',string>>;other_income:string;cash_gap:string;complete:boolean;net:string|null;company_sales:string|null};
export type ShopEntry={id:string;code:string;name:string;role:'owner'|'manager'|'seller'};

const errors:Record<string,string>={
 FORBIDDEN:'Tài khoản chưa được phép mở ki-ốt này.',OWNER_ONLY:'Việc này chỉ quản lý được làm.',OUTSIDE_KIOSK:'Việc này liên quan phần ngoài ki-ốt, chỉ chủ cửa hàng được làm.',MANAGER_BY_OWNER:'Chỉ chủ cửa hàng được thêm hoặc sửa quyền của quản lý.',DAY_CLOSED:'Ngày này đã chốt. Quản lý cần mở lại ngày để sửa.',PERIOD_CLOSED:'Kỳ này đã khóa sổ.',
 ITEM_NOT_FOUND:'Không còn món này trong danh sách. Tải lại trang.',ITEM_NOT_FOR_SALE:'Món này đang không bán.',ITEM_HAS_STOCK:'Món còn tồn kho nên chưa ngừng bán được. Bán hết hoặc ghi hủy trước.',ITEM_IN_RECIPE:'Nguyên liệu đang dùng trong một công thức.',
 CASH_TOO_LOW:'Tiền khách đưa chưa đủ.',RECIPE_COST_MISSING:'Có nguyên liệu chưa nhập kho nên chưa có giá. Nhập hàng trước rồi công bố bán.',PRICE_BELOW_COST:'Giá bán đang thấp hơn cost.',VERSION_CONFLICT:'Số liệu vừa thay đổi ở máy khác. Đã tải lại, hãy kiểm tra rồi làm lại.',
 SALE_NOT_FOUND:'Không tìm thấy hóa đơn trong ngày đang xem.',WAITING_TRANSFER:'Còn chuyển khoản chờ kiểm tra. Xác nhận hoặc hủy trước khi chốt ngày.',LINKED_VOUCHER:'Phiếu này gắn với hàng nhập hoặc quỹ chung nên không hủy lẻ được.',
 ACCOUNT_NOT_FOUND:'Chưa tìm thấy tài khoản này. Người bán cần đăng nhập phần mềm bằng Google một lần trước.',SHIFT_NOT_FOUND:'Không tìm thấy ca làm này.',IDEMPOTENCY_CONFLICT:'Lệnh này đã được gửi trước đó. Tải lại trang để xem kết quả.',
 INVALID_MONEY:'Số tiền chưa hợp lệ.',INVALID_NUMBER:'Số lượng chưa hợp lệ.',INVALID_TEXT:'Nội dung còn thiếu hoặc quá dài.',INVALID_DATE:'Ngày xem chưa hợp lệ.',INVALID_RECIPE:'Công thức còn thiếu nguyên liệu hoặc định lượng.',INVALID_LINES:'Chưa có mặt hàng nào hợp lệ.',INVALID_ENTRY:'Thông tin nhập chưa hợp lệ.',
};
export type ShopFailure={message?:string;code?:string};
/** True when the database has not received the kiosk migration yet. */
export const shopMissing=(error:ShopFailure)=>['PGRST202','42883'].includes(error.code??'');
/** True when the request may or may not have been saved: resend with the same key. */
export const outcomeUnknown=(error:ShopFailure)=>!/^(P0|2[0-9]|4[0-9]|PGRST)/.test(error.code??'');
export function shopError(error:ShopFailure){
 const text=error.message??'',[code,detail]=text.split('|');
 if(shopMissing(error))return 'Phần dữ liệu của cửa hàng ki-ốt chưa được cài.';
 if(code==='NOT_ENOUGH_STOCK')return `Không đủ hàng: ${detail}.`;
 if(code==='CASH_DIFFERENCE')return `Tiền mặt ${Number(detail)<0?'thiếu':'dư'} ${dong(Math.abs(Number(detail)))}. Kiểm tra lại hoặc ghi lý do lệch.`;
 if(error.code==='23505')return 'Tên này đã có trong danh sách.';
 if(outcomeUnknown(error))return 'Mất kết nối, chưa chắc đã lưu. Bấm lại, phần mềm không ghi trùng.';
 return errors[code]??`Chưa lưu được (${/^[A-Z][A-Z0-9_]{2,60}$/.test(code)?code:error.code??'lỗi'}). Tải lại trang rồi thử lại.`;
}

export const sum=<T,>(rows:readonly T[],pick:(row:T)=>number)=>rows.reduce((total,row)=>total+pick(row),0);
export const num=(value:string|number)=>Math.round(Number(value)).toLocaleString('vi-VN');
export function dong(value:number|string){const v=Math.round(Number(value));return (v<0?'− ':'')+Math.abs(v).toLocaleString('vi-VN')+' đ';}
export const qty=(value:number|string)=>Number(value).toLocaleString('vi-VN',{maximumFractionDigits:3});
export const dash=(value:number|string)=>Number(value)?qty(value):'—';
export const percent=(value:number)=>(value*100).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
export const shortDate=(iso:string)=>iso.slice(8,10)+'/'+iso.slice(5,7);
export const monthLabel=(iso:string)=>iso.slice(5,7)+'/'+iso.slice(0,4);
const vnTime=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hour12:false});
export const clock=(iso:string)=>vnTime.format(new Date(iso));
const vnDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
export const dayOf=(iso:string)=>vnDay.format(new Date(iso));
export const localToday=()=>vnDay.format(new Date());
export function addDays(iso:string,days:number){const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function addMonths(iso:string,months:number){const d=new Date(iso.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);return d.toISOString().slice(0,10);}

/** Whole dong typed with or without thousand separators; '' when it is not one. */
export function wholeInput(text:string){const digits=text.replace(/[.\s₫đ]/g,'');return /^\d{1,12}$/.test(digits)?String(Number(digits)):'';}
/** A quantity typed the Vietnamese way (1.500 or 0,25); '' when it is not one. */
export function decimalInput(text:string){
 let value=text.trim();if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(value))value=value.replace(/\./g,'');value=value.replace(',','.');
 return /^\d{1,12}(\.\d{1,6})?$/.test(value)?value:'';
}

/** Kiosk voucher kinds: what they are called and how they enter the result. */
export const categories:Record<string,{label:string;type:'in'|'cost'|'spread'|'move';owner?:true}>={
 capital:{label:'Chủ góp vốn',type:'in',owner:true},other_in:{label:'Thu khác',type:'in'},
 electricity:{label:'Tiền điện',type:'cost'},water:{label:'Tiền nước',type:'cost'},internet:{label:'Internet, điện thoại',type:'cost'},
 rent:{label:'Thuê mặt bằng',type:'spread',owner:true},asset:{label:'Đầu tư, mua tài sản',type:'spread',owner:true},renovation:{label:'Sửa sang, cải tạo lớn',type:'spread',owner:true},
 repair:{label:'Sửa chữa nhỏ',type:'cost'},tools:{label:'Dụng cụ, văn phòng',type:'cost'},ads:{label:'Quảng cáo',type:'cost'},transport:{label:'Vận chuyển',type:'cost'},other:{label:'Chi phí khác',type:'cost'},
 purchase:{label:'Nhập hàng, nguyên liệu',type:'move'},remit:{label:'Nộp về quỹ chung',type:'move'},
};
/** Part of a voucher that belongs to the month of `day` (cost, not money paid). */
export function monthShare(voucher:Pick<Voucher,'category'|'direction'|'status'|'month'|'spread'|'amount'>,day:string){
 const kind=categories[voucher.category]?.type;if(voucher.status!=='posted'||voucher.direction!=='out'||kind==='move')return 0;
 const month=day.slice(0,7)+'-01';return voucher.month<=month&&month<addMonths(voucher.month,voucher.spread)?Number(voucher.amount)/voucher.spread:0;
}
/** Worth still left of an asset or renovation after the month of `day`. */
export function remainingValue(voucher:Pick<Voucher,'month'|'spread'|'amount'>,day:string){
 const months=(Number(day.slice(0,4))-Number(voucher.month.slice(0,4)))*12+Number(day.slice(5,7))-Number(voucher.month.slice(5,7))+1;
 return Number(voucher.amount)*(1-Math.max(0,Math.min(voucher.spread,months))/voucher.spread);
}

export const fundLabels={cash:'Tiền mặt',bank:'Chuyển khoản',common:'Sổ quỹ chung'} as const;
export type PaybackMonth={month:string;before:number|null;share:number;after:number|null;left:number|null};
/** Kiosk profit before money laid out ahead pays that money back, month by month.
 *  Each month's own share is added back first, so nothing is counted twice. */
export function payback(invested:readonly Voucher[],results:readonly {month:string;to:string;result:Pick<ShopResult,'net'|'costs'>}[]){
 let earned=0,known=true;
 const months=results.map(({month,to,result}):PaybackMonth=>{
  const share=Number(result.costs.rent??0)+Number(result.costs.depreciation??0),after=result.net==null?null:Number(result.net),before=after==null?null:after+share;
  if(before==null)known=false;else earned+=before;
  return {month,before,share,after,left:known?sum(invested.filter(row=>row.on<=to),row=>Number(row.amount))-earned:null};
 });
 const total=sum(invested,row=>Number(row.amount));
 return {months,total,earned:known?earned:null,left:known?Math.max(0,total-earned):null};
}

export type Costing={raw:number|null;cost:number|null;profit:number|null;rate:number|null;suggest:number|null};
/** Cost a portion = ingredients of a batch plus loss, divided by portions made. */
export function recipeCosting(recipe:Recipe,price:number,costs:ReadonlyMap<string,string|null>):Costing{
 const out=Number(recipe.out),loss=Number(recipe.loss),target=Number(recipe.target);let raw=0;
 for(const line of recipe.lines){const unit=costs.get(line.item_id);if(unit==null)return {raw:null,cost:null,profit:null,rate:null,suggest:null};raw+=Number(unit)*Number(line.quantity);}
 if(!recipe.lines.length||!(out>0))return {raw,cost:null,profit:null,rate:null,suggest:null};
 const cost=raw*(1+loss/100)/out;
 return {raw,cost,profit:price-cost,rate:price>0?(price-cost)/price:null,suggest:target<100?Math.ceil(Math.round(cost/(1-target/100)*100)/100/500)*500:null};
}

export type Tile={key:string;code:string;name:string;group:string;price:number;left:number;rice:boolean};
export const riceLeft=(row:RiceRow)=>Number(row.arrived)-Number(row.sold)-Number(row.waste)-Number(row.returned);
/** Everything the till can sell: rice by shelf count, own goods by stock. */
export function tiles(day:ShopDay):Tile[]{
 const rice=day.rice.filter(row=>Number(row.arrived)>0||Number(row.sold)>0).map(row=>({key:'p:'+row.id,code:row.code,name:row.name,group:/^cơm cuộn/i.test(row.name)?'Cơm cuộn':/^cơm nắm/i.test(row.name)?'Cơm nắm':'CHIFAA',price:Number(row.price),left:riceLeft(row),rice:true}));
 return rice.concat(day.items.filter(item=>item.kind!=='material'&&item.published&&item.price!=null).map(item=>({key:'i:'+item.id,code:item.code,name:item.name,group:item.group,price:Number(item.price),left:Number(item.stock),rice:false})));
}
export const lowStock=(items:readonly ShopItem[])=>items.filter(item=>item.published&&Number(item.min_stock)>0&&Number(item.stock)<Number(item.min_stock));
/** Things waiting for someone, shown as small numbers on the phone bar. */
export const lowMarks=(day:ShopDay)=>({rice:day.orders.filter(order=>order.delivery_date===day.today&&!['fulfilled','rejected','cancelled'].includes(order.status)).length,own:lowStock(day.items.filter(item=>item.kind!=='material')).length,pay:day.sales.filter(sale=>sale.status==='waiting').length,cash:day.vouchers.filter(row=>row.status==='posted'&&!row.paid_on).length});
export type Cart=Record<string,number>;
export const cartCount=(cart:Cart)=>sum(Object.values(cart),value=>value);
export const cartTotal=(cart:Cart,byKey:ReadonlyMap<string,Tile>)=>sum(Object.entries(cart),([key,quantity])=>quantity*(byKey.get(key)?.price??0));
export const cartLines=(cart:Cart)=>Object.entries(cart).map(([key,quantity])=>({[key.startsWith('p:')?'product_id':'item_id']:key.slice(2),quantity:String(quantity)}));
/** Round notes a customer is likely to hand over for this total. */
export const quickCash=(total:number)=>[...new Set([total,...[10_000,50_000,100_000,200_000,500_000].map(note=>Math.ceil(total/note)*note)])].sort((a,b)=>a-b).slice(0,5);
/** What customers really paid that day: typed by hand when there is an entry, otherwise the paid bills. Null when neither exists. */
export function takings(day:Pick<ShopDay,'takings'|'sales'>){
 const paid=day.sales.filter(sale=>sale.status==='paid'),bills={cash:sum(paid.filter(sale=>sale.method==='cash'),sale=>Number(sale.total)),bank:sum(paid.filter(sale=>sale.method==='bank'),sale=>Number(sale.paid))};
 const typed=day.takings?{cash:Number(day.takings.cash),bank:Number(day.takings.bank)}:null;
 return {bills:paid.length?bills:null,typed,shown:typed??(paid.length?bills:null)};
}
/** Bank message: letters, digits and spaces only, so every bank app keeps it. */
export const transferMemo=(no:string)=>'KIOT '+no.replace(/[^A-Za-z0-9]/g,' ');
export function transferQr(bank:Bank|null,amount:string,no:string){
 if(!bank||!/^\d{6}$/.test(bank.bin)||!/^[A-Za-z0-9]{6,19}$/.test(bank.number)||!/^[1-9]\d{0,12}$/.test(amount))return null;
 return `https://img.vietqr.io/image/${bank.bin}-${bank.number}-compact2.png?${new URLSearchParams({amount,addInfo:transferMemo(no),accountName:bank.holder})}`;
}

// Code 128: widths of bar, space, bar, space, bar, space for symbols 0-106.
const code128Widths='212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232';
/** Module widths of the barcode for `text`, starting with a bar; null if it cannot be encoded. */
export function code128(text:string){
 if(!text||!/^[\x20-\x7e]+$/.test(text))return null;
 const values=[104,...[...text].map(char=>char.charCodeAt(0)-32)];
 values.push(values.reduce((total,value,index)=>total+value*(index||1),0)%103);
 return [...values.map(value=>code128Widths.slice(value*6,value*6+6)).join(''),...'2331112'].map(Number);
}
