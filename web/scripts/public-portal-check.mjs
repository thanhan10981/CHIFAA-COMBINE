import path from 'node:path';
export async function checkPublicPortal(page,base,out,report){
 page.setDefaultTimeout(15000);
 await page.routeWebSocket('**',socket=>socket.close());
 await page.clock.install();
 const products=[{product_id:'public-rice',code:'CN',name:'Cơm nắm kiểm thử với tên dài trên màn hình điện thoại',sale_unit:'Phần',price_vnd:'15000'},{product_id:'public-roll',code:'CC',name:'Cơm cuộn kiểm thử',sale_unit:'Hộp',price_vnd:'25000'},{product_id:'public-missing',code:'CG',name:'Món công bố chưa có giá',sale_unit:'Phần',price_vnd:null}];
 let empty=false,priceChanged=false,toppingState='ready',toppingCalls=0,linkedCatalogCalls=0;const requests=[];
 const configuredToppings=[{version_id:'topping-tomato',code:'STC',name:'Sốt cà',unit:'phần'},{version_id:'topping-chili',code:'STO',name:'Sốt tương ớt',unit:'phần'}];
 await page.route('**/rest/v1/rpc/public_order_catalog',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rows:empty?[]:products,total:empty?'0':'3'})}));
 const quantityTiers=process.argv.includes('--quantity-discounts-only');
 await page.route('**/rest/v1/rpc/public_order_catalog_linked',route=>{linkedCatalogCalls++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rows:products.map((product,index)=>({...product,price_vnd:quantityTiers&&index===2?'11000':product.price_vnd,discount_rate:'0.15',...(quantityTiers?{discount_eligible:index<2}:{})})),total:'3',...(quantityTiers?{quantity_discount_rule:{version:2,threshold:'50',base_rate:'0.15',upgraded_rate:'0.17'}}:{}),store_contact:{name:'Điểm bán kiểm thử',phone:'0900000038',address:'Địa chỉ điểm bán kiểm thử'}})});});
 await page.route('**/rest/v1/rpc/public_order_topping_catalog_v2',route=>{toppingCalls++;return route.fulfill({status:toppingState==='error'?503:200,contentType:'application/json',body:toppingState==='error'?'{}':toppingState==='unsupported'?'[]':JSON.stringify({schema_version:1,rows:[{product_id:products[0].product_id,required:true,unavailable_count:toppingState==='unavailable'?1:0,options:toppingState==='unavailable'?[]:toppingState==='stale'?[configuredToppings[1]]:configuredToppings}]})});});
 await page.route('**/rest/v1/rpc/submit_public_order_with_toppings',async route=>{
  requests.push(route.request().postDataJSON());
  await route.fulfill({status:priceChanged?400:requests.length===1?503:200,contentType:'application/json',body:priceChanged?'{"code":"P0001","message":"PRICE_CHANGED"}':requests.length===1?'{}':'{"order_id":"public-synthetic-order","status":"submitted"}'});
 });
 await page.route('**/rest/v1/stores*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{id:'store-fixture',code:'GUEST-S',name:'Điểm nhận đơn kiểm thử'}])}));
 let savedLinks=[],linkFailure=false,createCount=0;
 await page.route('**/rest/v1/rpc/public_order_links_v2',route=>route.fulfill({status:linkFailure?404:200,contentType:'application/json',body:linkFailure?JSON.stringify({code:'PGRST202'}):JSON.stringify(savedLinks)}));
 let createdLink;
 let reviewed;
 await page.route('**/rest/v1/rpc/create_public_order_link',async route=>{createCount++;createdLink=route.request().postDataJSON();const link={link_id:'link-fixture',token:'a'.repeat(64),store_id:'store-fixture',store_code:'GUEST-S',store_name:'Điểm nhận đơn kiểm thử'};savedLinks=[link];await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(link)});});
 await page.route('**/rest/v1/rpc/review_public_order',async route=>{reviewed=route.request().postDataJSON();await route.fulfill({status:200,contentType:'application/json',body:'{"status":"approved"}'});});
 if(quantityTiers){
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:1000});await page.goto(base+'/portal?quantity-check='+width+'#'+'a'.repeat(64));
   const qty=page.getByLabel('Số lượng '+products[0].name,{exact:true});await qty.waitFor();
  for(const [count,rate,total] of [['49','15','624.750'],['50','15','637.500'],['51','17','634.950']]){
    await qty.fill(count);await page.locator('.public-cart').getByText('CK '+rate+'%',{exact:false}).waitFor();
    if(!(await page.locator('.public-total').filter({hasText:'Tổng thanh toán'}).innerText()).includes(total))throw Error('Wrong tier total '+count);
   }
   await qty.fill('25');await page.getByLabel('Số lượng '+products[1].name,{exact:true}).fill('25');
  if((await page.locator('.public-cart').innerText()).includes('CK 17%'))throw Error('Exactly 50 portions must retain the configured 15%');
  await qty.fill('26');
  if((await page.locator('.public-cart').innerText()).split('CK 17%').length<3)throw Error('More than 50 combined portions must upgrade every dish to 17%');
   await page.getByLabel('Số lượng '+products[2].name,{exact:true}).fill('60');
   const excluded=page.locator('.public-cart li').filter({hasText:products[2].name});
  if(!(await excluded.innerText()).includes('CK 17%'))throw Error('Store-wide discount did not reach every dish');
  if(!(await page.locator('.public-total').filter({hasText:'Tổng thanh toán'}).innerText()).includes('1.390.250'))throw Error('Mixed total incorrect');
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Quantity discount viewport overflow');
   await page.screenshot({path:path.join(out,'quantity-discounts-'+width+'.png'),fullPage:true});
  }
  report.checks.push('49/50/51 portions15/15/17%; split 25+25 retains15%, 26+25 upgrades all dishes; exact mixed totals at390/1440');return;
 }
 if(process.argv.includes('--links-only')){
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:844});await page.goto(base+'/app/materials');await page.getByRole('button',{name:'Cổng đặt hàng',exact:true}).click();
   const dialog=page.getByRole('dialog',{name:'Link đặt hàng điểm bán'});await dialog.getByLabel('Điểm bán',{exact:true}).selectOption('store-fixture');
   if(createCount===0)await dialog.getByRole('button',{name:'Lấy link cố định',exact:true}).click();
   const input=dialog.getByLabel('Đường dẫn đặt hàng',{exact:true});await input.waitFor();
   if(!(await input.inputValue()).endsWith('#'+'a'.repeat(64)))throw Error('Saved link changed');
   const geometry=await dialog.evaluate(el=>({width:el.getBoundingClientRect().width,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,overflow:el.scrollWidth>el.clientWidth+1}));
   if(geometry.width>481||geometry.left<12||geometry.right>width-12||geometry.overflow)throw Error('Link dialog not compact: '+JSON.stringify(geometry));
   await page.screenshot({path:path.join(out,'persistent-link-'+width+'.png')});
   await dialog.getByRole('button',{name:'Đóng hộp thoại',exact:true}).click();await page.getByRole('button',{name:'Cổng đặt hàng',exact:true}).click();
   await page.getByLabel('Đường dẫn đặt hàng',{exact:true}).waitFor();
   if(await page.getByRole('button',{name:'Lấy link cố định',exact:true}).count())throw Error('Reopened dialog offers duplicate create');
   await page.getByRole('button',{name:'Đóng hộp thoại',exact:true}).click();
  }
  if(createCount!==1)throw Error('Link created more than once');
  await page.route('**/rest/v1/rpc/revoke_public_order_link',route=>{savedLinks=[];return route.fulfill({status:200,contentType:'application/json',body:'{"revoked":true}'});});
  await page.getByRole('button',{name:'Cổng đặt hàng',exact:true}).click();await page.getByLabel('Đường dẫn đặt hàng',{exact:true}).waitFor();
  await page.getByText('Quản lý link',{exact:true}).click();await page.getByRole('button',{name:'Thu hồi link',exact:true}).click();
  await page.getByRole('button',{name:'Lấy link cố định',exact:true}).waitFor();await page.getByRole('button',{name:'Đóng hộp thoại',exact:true}).click();
  linkFailure=true;await page.reload();await page.getByRole('button',{name:'Cổng đặt hàng',exact:true}).click();
  await page.getByLabel('Điểm bán',{exact:true}).selectOption('store-fixture');await page.getByRole('alert').filter({hasText:'Cần cập nhật database'}).waitFor();
  if(await page.getByRole('button',{name:'Lấy link cố định',exact:true}).count())throw Error('Missing SQL allowed duplicate creation');
  report.checks.push('persistent link created once; reload/reopen at 320/390/768/1440 keeps same URL; compact popup; missing SQL blocks creation');return;
 }
 for(const width of [320,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:1000});await page.goto(base+'/portal');if(await page.locator('input[type=radio][name=payment_method]').count()!==2)throw new Error('Cash and bank transfer radio choices missing');
  if(await page.getByRole('link',{name:'Đơn điểm bán',exact:true}).count())throw new Error('Legacy store-order button is still shown on the public portal');
  await page.getByRole('heading',{name:products[0].name,exact:true}).waitFor();
  if(await page.getByLabel('Tên người nhận *',{exact:true}).inputValue()||await page.getByLabel('Số điện thoại *',{exact:true}).inputValue()||await page.getByLabel('Địa chỉ / điểm giao *',{exact:true}).inputValue())throw new Error('Unlinked public portal must not prefill store contact data');
  const columns=await page.locator('.public-products').evaluate(element=>getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length);
  const menuWidth=await page.locator('.public-menu').evaluate(element=>{const style=getComputedStyle(element);return element.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);});
  const expectedColumns=menuWidth>=760?4:menuWidth>=480?3:menuWidth>=260?2:1;
  if(columns!==expectedColumns)throw new Error('Public product grid expected '+expectedColumns+' columns at '+width+'px, got '+columns);
  if(columns>1){const quantityRow=await page.locator('.public-product').evaluateAll(cards=>{const rows=cards.map(card=>({top:Math.round(card.getBoundingClientRect().top),bottom:card.querySelector('.public-quantity').getBoundingClientRect().bottom}));const firstTop=rows[0].top;const firstRow=rows.filter(row=>row.top===firstTop);return {count:firstRow.length,spread:Math.max(...firstRow.map(row=>row.bottom))-Math.min(...firstRow.map(row=>row.bottom))};});if(quantityRow.count<2||quantityRow.spread>1)throw new Error('Quantity controls must align at the bottom across each product row at '+width+'px: '+JSON.stringify(quantityRow));}
  if(width===320){await page.waitForFunction(()=>{const input=document.querySelector('input[type=hidden][name=shift]');const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',hourCycle:'h23'}).format(new Date()));return input?.value===(hour<12?'AM':'PM');});if(await page.getByLabel('Ca giao',{exact:true}).count()||await page.locator('input[type=hidden][name=shift]').count()!==1)throw new Error('Delivery shift must be hidden and derived from Vietnam time');report.checks.push('delivery shift is hidden and derived as AM/PM from Vietnam local time');}
  if(await page.getByRole('button',{name:'Đăng nhập',exact:true}).count()||await page.getByLabel('Điểm bán',{exact:true}).count())throw new Error('Public portal requires linked account');
  const toppingChoices=page.locator('.public-product').first().locator('.public-topping-options');
  await toppingChoices.waitFor();
  if(await toppingChoices.locator('input[type=checkbox]').count()!==2||!await toppingChoices.locator('input[type=checkbox]').first().isDisabled())throw new Error('Configured topping choices must be visible and disabled before selecting a product quantity');

  await page.getByRole('button',{name:'Tăng '+products[0].name,exact:true}).click();
  if(await toppingChoices.locator('input[type=checkbox]').first().isDisabled())throw new Error('Topping choice did not become selectable after increasing product quantity');
  await page.getByLabel('Số lượng '+products[1].name,{exact:true}).fill('2');
  if(!await page.getByLabel('Số lượng '+products[2].name,{exact:true}).isDisabled())throw new Error('Unpriced dish can be ordered');
  if(!await page.locator('.public-total').innerText().then(value=>value.includes('65.000')))throw new Error('Basket total incorrect');
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw new Error('Public portal overflows '+width);
  if([390,1440].includes(width)){
   await page.screenshot({path:path.join(out,'public-portal-'+width+'.png'),fullPage:true});
   await page.getByRole('checkbox',{name:'Sốt cà'}).check();
   await page.screenshot({path:path.join(out,'public-portal-selected-'+width+'.png'),fullPage:true});
   await page.getByRole('checkbox',{name:'Sốt cà'}).uncheck();
  }
  report.checks.push('public portal '+width+': immediate menu, quantities, exact total, no login/store dependency, unpriced disabled, no overflow');
 }
 const send=page.getByRole('button',{name:'Gửi đơn đặt hàng',exact:true});
 if(!await send.isDisabled())throw new Error('Configured dish can be submitted without choosing toppings');
 await page.getByLabel('Số lượng '+products[0].name,{exact:true}).fill('0');
 if(await send.isDisabled())throw new Error('An unconfigured dish incorrectly requires a topping');
 await page.getByLabel('Số lượng '+products[0].name,{exact:true}).fill('2');
 if(!await send.isDisabled())throw new Error('Adding a configured dish did not require its topping');
 await page.getByRole('checkbox',{name:'Sốt cà'}).check();
 if(await send.isDisabled()||!await page.locator('.public-cart-toppings').innerText().then(value=>value.includes('2 Sốt cà')))throw new Error('Choosing a topping must allocate the full remaining dish quantity');
 await page.getByRole('button',{name:'Giảm Sốt cà cho '+products[0].name,exact:true}).click();
 if(!await send.isDisabled())throw new Error('Partial topping allocation can be submitted');
 await page.getByRole('checkbox',{name:'Sốt tương ớt'}).check();
 if(await send.isDisabled()||!await page.locator('.public-cart-toppings').innerText().then(value=>value.includes('1 Sốt cà')&&value.includes('1 Sốt tương ớt')))throw new Error('Completing a split topping allocation did not enable submission');
 await page.getByLabel('Số lượng '+products[0].name,{exact:true}).fill('1');
 if(await send.isDisabled()||!await page.locator('.public-cart-toppings').innerText().then(value=>value.includes('1 Sốt cà')&&!value.includes('Sốt tương ớt')))throw new Error('Decreasing dish quantity did not preserve a valid bounded topping allocation');
 await page.getByRole('checkbox',{name:'Sốt cà'}).uncheck();
 report.checks.push('configured dishes require full allocation, a checkbox assigns remaining portions, split allocations enable submit, reducing quantity keeps counts bounded; dishes without configured toppings remain orderable');
 await page.getByLabel('Số lượng '+products[0].name,{exact:true}).fill('10');
 if(await page.locator('.public-product').nth(1).locator('.public-topping-options').count())throw new Error('A dish without configured toppings showed topping choices');
 await page.getByRole('checkbox',{name:'Sốt cà'}).check();
 for(let count=10;count>5;count--)await page.getByRole('button',{name:'Giảm Sốt cà cho '+products[0].name,exact:true}).click();
 await page.getByRole('checkbox',{name:'Sốt tương ớt'}).check();
 if(!await page.locator('.public-cart-toppings').innerText().then(value=>value.includes('5 Sốt cà')&&value.includes('5 Sốt tương ớt')))throw new Error('Topping portions were not split across 10 ordered portions');
 await page.getByLabel('Tên người nhận *',{exact:true}).fill('Khách kiểm thử');
 await page.getByLabel('Số điện thoại *',{exact:true}).fill('0900000035');
 await page.getByLabel('Địa chỉ / điểm giao *',{exact:true}).fill('Địa chỉ kiểm thử không phải dữ liệu thật');
 await page.getByRole('button',{name:'Gửi đơn đặt hàng',exact:true}).click();
 const dateDialog=page.getByRole('dialog',{name:'Xác nhận ngày giao'});await dateDialog.waitFor();
 if(requests.length!==0)throw new Error('Order was sent before the customer confirmed its delivery date');
 const dateInput=dateDialog.getByLabel('Xác nhận ngày giao hàng');
 const nextDate=new Date(`${await dateInput.inputValue()}T00:00:00Z`);nextDate.setUTCDate(nextDate.getUTCDate()+1);
 const confirmedDate=nextDate.toISOString().slice(0,10);
 await Promise.all([
  page.waitForResponse(response=>response.url().includes('/rpc/public_order_catalog')),
  page.waitForResponse(response=>response.url().includes('/rpc/public_order_topping_catalog_v2')),
  dateInput.fill(confirmedDate)
 ]);
 await page.getByText(`Ngày giao: ${confirmedDate.split('-').reverse().join('/')}`,{exact:true}).waitFor();
 if(!await dateDialog.getByText('10 phần món · 2 món',{exact:true}).count())throw new Error('Editing the delivery date cleared the customer basket');
 await dateDialog.getByRole('button',{name:`Xác nhận ngày ${confirmedDate.split('-').reverse().join('/')} và gửi đơn`,exact:true}).click();
 await page.getByRole('button',{name:'Kiểm tra lại lần gửi',exact:true}).waitFor();
 if(!await page.getByLabel('Tên người nhận *',{exact:true}).isDisabled())throw new Error('Uncertain submission fields are editable');
 await page.getByRole('button',{name:'Kiểm tra lại lần gửi',exact:true}).click();await page.getByText('Đã nhận đơn #public-s',{exact:true}).waitFor();
 if(requests.length!==2||JSON.stringify(requests[0])!==JSON.stringify(requests[1]))throw new Error('Guest retry changed the request/key');
 if(requests[0].p_items.some(item=>!['15000','25000'].includes(item.price_vnd)))throw new Error('Quote missing from submission');
 const toppingPayload=requests[0].p_items.find(item=>item.product_id===products[0].product_id)?.toppings??[];if(toppingPayload.length!==2||toppingPayload.some(topping=>topping.quantity!=='5'))throw new Error('Split topping counts were not included in public order payload');
 if(!['AM','PM'].includes(requests[0].p_shift))throw new Error('Hidden Vietnam shift is missing from the submitted order');
 if(requests[0].p_date!==confirmedDate)throw new Error('Edited delivery date was not included in the submitted order');
 report.checks.push('date confirmation blocks early submit; popup date editing refreshes catalog/toppings and retains basket; confirmed date reaches order RPC; guest503/retry keeps identical idempotent request');
 priceChanged=true;
 await page.getByRole('button',{name:'Tăng '+products[0].name,exact:true}).click();
 await page.getByRole('checkbox',{name:'Sốt cà'}).check();
 await page.getByRole('button',{name:'Gửi đơn đặt hàng',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Giá món vừa thay đổi'}).first().waitFor();
 if(await page.locator('.public-cart li').count())throw new Error('Changed quote was silently retained');
 empty=true;await page.reload();await page.getByText('Chưa có món được công bố. Vui lòng quay lại sau.',{exact:true}).waitFor();
 report.checks.push('price change requires a fresh choice; empty published menu has an explicit empty state');
 empty=false;priceChanged=false;await page.goto(base+'/portal#'+'a'.repeat(64));await page.reload();await page.getByRole('heading',{name:products[0].name,exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('input[autocomplete="name"]')?.value==='Điểm bán kiểm thử');
 if(await page.locator('input[autocomplete="tel"]').inputValue()!=='0900000038'||await page.locator('textarea[autocomplete="street-address"]').inputValue()!=='Địa chỉ điểm bán kiểm thử')throw new Error('Store link did not prefill the saved store name/contact/address');
 await page.locator('input[autocomplete="name"]').fill('Tên khách đã chỉnh');
 await page.locator('input[autocomplete="tel"]').fill('0900000099');
 await page.locator('textarea[autocomplete="street-address"]').fill('Địa chỉ giao khách đã chỉnh');
 const beforeContactRefresh=linkedCatalogCalls;
 await Promise.all([page.waitForResponse(response=>response.url().includes('/rpc/public_order_catalog_linked')),page.clock.runFor(30_050)]);
 if(linkedCatalogCalls<=beforeContactRefresh)throw new Error('Linked catalog did not refetch while testing editable contact');
 if(await page.locator('input[autocomplete="name"]').inputValue()!=='Tên khách đã chỉnh'||await page.locator('input[autocomplete="tel"]').inputValue()!=='0900000099'||await page.locator('textarea[autocomplete="street-address"]').inputValue()!=='Địa chỉ giao khách đã chỉnh')throw new Error('Catalog refetch overwrote the customer edits to prefilled contact');
 report.checks.push('linked catalog prefills the saved store contact once and preserves edited name, phone and address through a confirmed 30-second refetch');
 await page.locator('input[type=radio][name=payment_method][value=bank]').check();
 await page.getByRole('button',{name:'Tăng '+products[0].name,exact:true}).click();
 await page.getByRole('checkbox',{name:'Sốt cà'}).check();
 await page.getByRole('button',{name:'Gửi đơn đặt hàng',exact:true}).click();await page.getByText('Đã nhận đơn #public-s',{exact:true}).waitFor();
 if(requests.at(-1)?.p_link_token!=='a'.repeat(64)||requests.at(-1)?.p_payment_method!=='bank')throw new Error('Store link token or selected payment method was not passed to the order RPC');
 if(JSON.stringify(requests.at(-1)?.p_contact)!==JSON.stringify({name:'Tên khách đã chỉnh',phone:'0900000099',address:'Địa chỉ giao khách đã chỉnh'}))throw new Error('Editable prefilled store contact was not included in the submitted order');
 if(!['AM','PM'].includes(requests.at(-1)?.p_shift))throw new Error('Hidden Vietnam shift was not passed with the store order');
 if(!page.url().endsWith('#'+'a'.repeat(64)))throw new Error('Reusable store link was removed after its first order');
 report.checks.push('store-link portal retains the capability token until submit and includes it in the idempotent order request');
 await page.getByRole('button',{name:'Tăng '+products[0].name,exact:true}).click();
 await page.getByRole('checkbox',{name:'Sốt cà'}).check();
 async function refreshToppings(state){toppingState=state;const before=toppingCalls;await Promise.all([page.waitForResponse(response=>response.url().includes('/rpc/public_order_topping_catalog_v2')),page.clock.runFor(30_050)]);if(toppingCalls<=before)throw new Error('Topping catalog did not refetch');}
 await refreshToppings('stale');
 await page.getByRole('button',{name:'Chọn lại topping',exact:true}).waitFor();
 if(!await send.isDisabled()||!await page.locator('.public-cart-toppings').innerText().then(value=>value.includes('Sốt cà')))throw new Error('A stale topping selection was silently removed or remained submittable');
 await page.getByRole('button',{name:'Chọn lại topping',exact:true}).click();
 if(!await send.isDisabled())throw new Error('Resetting stale toppings silently bypassed the required selection');
 await page.getByRole('checkbox',{name:'Sốt tương ớt'}).check();
 if(await send.isDisabled())throw new Error('Choosing an available replacement did not restore valid allocation');
 await refreshToppings('unavailable');
 await page.locator('.public-topping-options').getByText('Topping của món đang được cập nhật. Vui lòng chọn món khác hoặc thử tải lại.',{exact:true}).waitFor();
 if(!await send.isDisabled())throw new Error('A saved but unavailable topping configuration can be submitted');
 await refreshToppings('error');
 const retryToppings=page.getByRole('button',{name:'Tải lại topping',exact:true});await retryToppings.waitFor();
 if(!await send.isDisabled())throw new Error('A failed topping catalog was treated as no configured toppings');
 toppingState='ready';await retryToppings.click();await retryToppings.waitFor({state:'hidden'});
 if(await send.isDisabled())throw new Error('Successful topping retry did not restore the valid basket');
 await refreshToppings('unsupported');await retryToppings.waitFor();
 if(!await send.isDisabled()||!await page.getByRole('alert').filter({hasText:'Cổng đặt hàng đang được cập nhật lựa chọn topping.'}).count())throw new Error('An unsupported topping contract silently bypassed topping requirements');
 toppingState='ready';await retryToppings.click();await retryToppings.waitFor({state:'hidden'});
 report.checks.push('catalog refetch blocks stale topping selections until explicitly replaced; unavailable saved configuration blocks submission; visible catalog error can retry without losing the basket');
 report.checks.push('versioned topping contract rejects an old/unsupported response visibly and blocks checkout until a compatible catalog is loaded');
 if(process.argv.includes('--catalog-only')||process.argv.includes('--public-shop-only')){report.checks.push('public-shop fixture exit before unrelated admin review flows');return;}
 await page.goto(base+'/app/materials');await page.getByRole('button',{name:'Cổng đặt hàng',exact:true}).click();const linkDialog=page.getByRole('dialog',{name:'Link đặt hàng điểm bán'});await linkDialog.waitFor();
 if(!await linkDialog.getByLabel('Điểm bán',{exact:true}).count())throw new Error('Store picker missing: '+(await linkDialog.innerText()).slice(0,500));
 await linkDialog.getByLabel('Điểm bán',{exact:true}).selectOption('store-fixture');await page.getByRole('button',{name:'Lấy link cố định',exact:true}).click();
 await page.getByLabel('Đường dẫn đặt hàng',{exact:true}).waitFor();
 if(createdLink?.p_store!=='store-fixture'||!createdLink?.p_key||!(await page.getByLabel('Đường dẫn đặt hàng',{exact:true}).inputValue()).endsWith('#'+'a'.repeat(64)))throw new Error('Store link popup did not create a copyable link for the selected store');
 await page.screenshot({path:path.join(out,'order-link-dialog.png')});report.orderLinkDialog=await page.getByRole('dialog').evaluate(dialog=>({dialog:dialog.getBoundingClientRect().toJSON(),close:dialog.querySelector('button[aria-label="Đóng hộp thoại"]')?.getBoundingClientRect().toJSON(),scrollTop:dialog.scrollTop,scrollHeight:dialog.scrollHeight}));
 await page.getByRole('button',{name:'Đóng hộp thoại',exact:true}).click();await page.goto(base+'/app/orders');
 if(await page.getByRole('navigation',{name:'Chức năng trong phân hệ'}).count())throw new Error('Delivery/return tabs remain on the order page');
 report.checks.push('admin popup creates a store-specific link; order page has no delivery/return context tabs');
 await page.goto(base+'/app/orders?guest-order-linked');await page.getByText('Synthetic linked store',{exact:true}).waitFor();report.checks.push('review list shows the actual assigned store name for a linked portal order');await page.getByRole('button',{name:'Xem đơn',exact:true}).click();
 await page.getByText('Đơn đã gắn với điểm bán từ link đặt hàng.',{exact:false}).waitFor();
 if(await page.getByLabel('Điểm bán tiếp nhận đơn',{exact:true}).count())throw new Error('A store-link order asked the reviewer to reassign its linked store');
 await page.getByRole('button',{name:'Xác nhận duyệt đơn',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
 if(reviewed?.p_store!=='guest-store')throw new Error('Review lost the store preassigned by the link');
 report.checks.push('orders created from a store link arrive preassigned and preserve that store on approval');
 await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/app/orders?guest-order');await page.getByText('Chưa gắn điểm bán',{exact:true}).waitFor();report.checks.push('general portal orders clearly show that no store has been assigned yet');
 await page.getByRole('button',{name:'Xem đơn',exact:true}).click();
 await page.getByLabel('Điểm bán tiếp nhận đơn',{exact:true}).selectOption('guest-store');
 await page.screenshot({path:path.join(out,'guest-review.png')});
 await page.getByRole('button',{name:'Xác nhận duyệt đơn',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
 if(reviewed?.p_store!=='guest-store'||reviewed?.p_order!=='guest-fixture')throw new Error('Guest approval lost store or order');
 report.checks.push('internal reviewer sees guest contact/items and explicitly assigns an existing store before approval; all browser writes mocked');
 await page.goto(base+'/portal/account');await page.waitForFunction(()=>location.pathname==='/portal');await page.getByRole('heading',{name:products[0].name,exact:true}).waitFor();report.checks.push('legacy /portal/account URL redirects to the public ordering portal');
}
