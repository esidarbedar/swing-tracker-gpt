const TM=(()=>{
const local=true,dlg=by('tradeDialog'),formEl=by('tmform')
let b=local?get('portfolio',{trades:[]}):{trades:[]},tab=0,visible=false,error='',busy=false,sending=false,loaded=local,quotes={},ws,signature='',lastSync=0,liveEvents={},seen={},lastPull=0
const money=n=>Number.isFinite(n)?fmt(n,Math.abs(n)<.01&&n!==0?6:2):'—',qty=n=>+n.toPrecision(10),stamp=v=>v?new Date(v).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—',toneP=n=>n>0?'up':n<0?'dn':'',metric=(label,val,cl='')=>'<div><small>'+label+'</small><strong class="'+cl+'">'+val+'</strong></div>',openTrades=()=>b.trades.filter(t=>!t.closed)
const live=t=>[quotes[instrument(t)],t.quote].filter(q=>q&&positive(q.price)&&Math.abs(Date.now()-q.ts)<90000).sort((a,b)=>b.ts-a.ts)[0]
const feed=()=>[...b.trades.flatMap(t=>t.events.map(e=>({...e,t}))),...Object.values(liveEvents).filter(x=>!b.trades.find(t=>t.id===x.t.id)?.hits.includes(x.key))].sort((x,y)=>y.time-x.time)
async function apply(action){
 if(local){const next=structuredClone(b);modify(next,action);localStorage.setItem('swing.portfolio',JSON.stringify(next));b=next}

}
function open(){visible=true;document.querySelector('main').hidden=true;by('manager').hidden=false;by('myTrades').classList.add('active');by('market').classList.remove('active');by('regime').classList.remove('active');paint();sync();window.scrollTo(0,0)}
function leave(){visible=false;document.querySelector('main').hidden=false;by('manager').hidden=true;by('myTrades').classList.remove('active')}
function socket(){
 const symbols=[...new Set(openTrades().map(instrument))].sort(),key=symbols.join(',')
 if(signature===key)return
 signature=key;if(ws){ws.onclose=null;ws.close()}if(!key)return
 try{
 const s=ws=new WebSocket('wss://ws.okx.com:8443/ws/v5/public')
 s.onopen=()=>s.send(JSON.stringify({op:'subscribe',args:symbols.map(instId=>({channel:'tickers',instId}))}))
 s.onmessage=e=>{if(e.data==='pong')return;try{let q=JSON.parse(e.data).data?.[0];if(q)ingest(q)}catch{}}
 s.onclose=()=>{if(ws===s){signature='';setTimeout(socket,15000)}}
 }catch{signature=''}
}
function ingest(r){
 const q={price:+r.last,ts:+r.ts}
 if(!positive(q.price)||!positive(q.ts)||Math.abs(q.ts-Date.now())>90000||q.ts<(quotes[r.instId]?.ts||0))return
 quotes[r.instId]=q
 let changed=false
 for(const t of openTrades().filter(t=>instrument(t)===r.instId)){
  const sample=local?t:structuredClone(t)
  for(const e of observe(sample,q)){
   const id=t.id+e.key
   if(!local&&!liveEvents[id])liveEvents[id]={...e,t}
   if(!seen[id]){seen[id]=true;changed=true}
  }
 }
 if(local&&changed)save('portfolio',b)
 if(changed){paint();if(!local&&!busy)sync()}
}
async function sync(){
 if(busy||sending)return
 busy=true
 try{

 socket()
 await Promise.allSettled([...new Set(openTrades().map(instrument))].map(async inst=>{const rows=await api('market/ticker?instId='+inst);ingest(rows[0])}))
 if(local)save('portfolio',b)
 lastSync=Date.now()
 }catch(e){error=e.message}
 finally{busy=false;paint()}
}
function alertFor(t){
 const q=live(t),events=[...t.events,...Object.values(liveEvents).filter(x=>x.t.id===t.id)],sl=events.find(e=>e.key==='sl'+t.stop)
 if(sl)return [sl.title,sl.detail+(!q?' قیمت تازه هم در دسترس نیست.':''),'urgent']
 if(!q)return ['پایش قیمت قطع است','قبل از تصمیم، قیمت بازار و سفارش‌های باز را بررسی کنید.','urgent']
 const last=events.filter(e=>e.priority<=2&&e.time>=t.watchFrom&&(!e.key.startsWith('tp')||t.targets.some(p=>'tp'+p===e.key))).sort((a,b)=>b.time-a.time)[0]
 if(last)return [last.title,last.detail,'']
 return ['ادامه پایش','در داده‌های دریافت‌شده برخورد تازه‌ای به سطوح برنامه ثبت نشده است.','calm']
}
function card(t){
 const q=live(t),l=ledger(t,q?.price),[title,detail,style]=t.closed?['بسته‌شده',stamp(t.closed),'']:alertFor(t)
 const btn=(op,label,cl='')=>'<button class="'+cl+'" onclick="TM.change(\''+t.id+'\',\''+op+'\')">'+label+'</button>'
 const line=(k,v)=>pair(k,num(v))
 return '<section class="tcard" id="trade'+t.id+'"><div class="trow"><h2>'+token(t.sym)+num(t.sym+'/USDT')+badge(t.short?'فروش':'خرید',t.short?'dn':'up')+badge(t.fut?'دائمی '+t.lev+'×':'اسپات')+'</h2><small>'+esc(t.plan.name)+' · '+stamp(t.time)+'</small></div>'+
 '<div class="tmmetrics">'+metric('میانگین ورود',px(l.avg))+metric(t.closed?'آخرین خروج':'قیمت · '+stamp(q?.ts),t.closed?px(last(t.fills).price):q?px(q.price):'—')+metric('سود و زیان خالص',money(l.net),toneP(l.net))+metric('بازده بر سرمایه ورودی',Number.isFinite(l.roi)?money(l.roi)+'%':'—',toneP(l.roi))+'</div>'+
 '<div class="tadvice '+style+'"><b>'+title+'</b> · '+detail+'</div>'+
 (t.gap?'<small class="dn">بخشی از تاریخچه پایش در دسترس نبوده است.</small>':'')+(t.tgError?'<small class="dn">ارسال تلگرام ناموفق بود.</small>':'')+
 '<div class="trow"><b class="dn">'+num('SL '+px(t.stop))+'</b>'+t.targets.map((x,i)=>'<b class="up">'+num('TP'+(i+1)+' '+px(x))+'</b>').join('')+'<small>مانده '+num(qty(l.q)+' '+t.sym)+'</small></div>'+
 (t.closed?'':'<div class="tbuttons">'+btn('edit','اصلاح برنامه')+btn('increase','افزایش حجم')+btn('reduce','خروج جزئی')+btn('close','ثبت خروج کامل','danger')+'</div>')+
 '<details '+(by('trade'+t.id)?.querySelector('details')?.open?'open':'')+'><summary>حسابداری و سابقه معامله</summary><div class="two"><div>'+line('سود و زیان شناور ناخالص',money(l.floating))+line('سود و زیان قطعی ناخالص',money(l.real))+line('کارمزد ثبت‌شده',money(l.fees))+line('فاندینگ خالص',money(t.funding))+'</div><div>'+line('اصل ورودی تجمعی',money(l.basis))+line('سربه‌سر کل با هزینه خروج',l.q?px(l.be):'—')+line('نتیجه تخمینی در حد ضرر',l.q?money(l.stopNet):'—')+line('حد ضرر اولیه',px(t.initial))+'</div></div><p>'+esc(t.note)+' '+esc(t.plan.details)+'</p>'+t.fills.map(f=>line((f.buy?'ورود':'خروج')+' · '+stamp(f.time),qty(f.qty)+' @ '+px(f.price))).join('')+t.changes.map(c=>line('برنامه قبلی · '+stamp(c.time),[c.stop,...c.targets].map(x=>px(x)).join(' / '))).join('')+'</details></section>'
}
function paint(){
 const active=openTrades(),recent=feed(),attention=active.filter(t=>alertFor(t)[2]!=='calm')
 by('openCount').textContent=active.length||''
 by('alarm').hidden=visible||!attention.length
 if(!visible){if(attention.length)by('alarm').innerHTML='<b>'+attention.length+' معامله نیاز به توجه دارد</b>'+attention[0].sym+' · '+alertFor(attention[0])[0]+'<button onclick="TM.open()">بررسی معاملات</button>';return}
 const incomplete=active.some(t=>!live(t)),calc=b.trades.map(t=>ledger(t,live(t)?.price)),sum=k=>calc.reduce((v,x)=>v+x[k],0)
 by('totals').innerHTML=metric('معاملات باز',active.length)+metric('شناور ناخالص',money(sum('floating')),toneP(sum('floating')))+metric('قطعی ناخالص',money(sum('real')),toneP(sum('real')))+metric('خالص کل با هزینه‌های ثبت‌شده',money(sum('net')),toneP(sum('net')))
 by('tmstatus').innerHTML='<span>'+esc(error||(local?'ذخیره روی این مرورگر · پایش فقط هنگام باز بودن صفحه':!loaded?'اتصال به حساب خصوصی…':'ذخیره ابری · آخرین بررسی پس‌زمینه '+stamp(b.heartbeat)+' · تلگرام '+(b.telegram?'متصل':'قطع')))+'</span>'+(incomplete?'<b class="dn">قیمت ناقص · جمع سود و زیان موقتاً پنهان است</b>':'')+'<small>آخرین بررسی صفحه '+stamp(lastSync)+'</small>'
 const titles=['باز','بسته‌شده','هشدارها']
 by('tmTabs').innerHTML=titles.map((x,i)=>'<button class="'+(tab===i?'on':'')+'" onclick="TM.switchTab('+i+')">'+x+' '+[active.length,b.trades.length-active.length,recent.length][i]+'</button>').join('')
 const rows=tab===2?recent.map(e=>'<section class="tcard"><div class="trow"><b>'+e.t.sym+' · '+e.title+'</b><small>'+stamp(e.time)+'</small></div>'+e.detail+(e.price?' · قیمت مشاهده‌شده '+num(px(e.price)):'')+'</section>').join(''):b.trades.filter(t=>!!t.closed===!!tab).map(card).join('')
 by('positions').innerHTML=rows||'<section class="tmempty"><h2>'+(!loaded?'دریافت اطلاعات معاملات…':['معامله بازی ندارید','هنوز معامله‌ای بسته نشده','هشداری ثبت نشده است'][tab])+'</h2>'+(tab===0&&loaded?'<p>مشخصات واقعی معامله را وارد کنید یا از کارت ستاپ شروع کنید.</p><button class="primary" onclick="TM.form()">ثبت اولین معامله</button>':'')+'</section>'
}
const field=(k,label,v='',type='number',attrs='')=>'<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+(type==='number'?'step="any" ':'')+attrs+'></label>'
const targets=arr=>[1,2,3].map(i=>field('tp'+i,'هدف '+i,arr?.[i-1]??'','number',i===1?'required':'')).join('')
const grid=html=>'<div class="tg">'+html+'</div>'
const numbers=o=>[o.tp1,o.tp2,o.tp3].filter(Boolean).map(Number)
function modal(title,html,submit,run){
 formEl.innerHTML='<div class="trow"><h2>'+title+'</h2><button type="button" onclick="this.closest(\'dialog\').close()">×</button></div>'+html+'<p class="error" role="alert"></p><button class="primary" type="submit">'+submit+'</button>'
 formEl.onsubmit=async e=>{
 e.preventDefault();if(sending)return
 const button=formEl.querySelector('[type=submit]');button.disabled=true;sending=true
 try{
 const a=run(Object.fromEntries(new FormData(formEl)))
 await apply(a);dlg.close();tab=a.op==='close'?1:0;paint();socket()
 }catch(e){formEl.querySelector('.error').textContent=e.message}
 finally{button.disabled=false;sending=false}
 if(!dlg.open)open()
 }
 dlg.showModal()
}
function form(from=false){
 const s=from?setups(ds())[pick]:null,z=s?size(s):null,fut=mode==='futures',now=new Date()
 const init=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,16)
 const plan=s?{name:types[s.type]+' · '+s.score+'/100',details:s.title+' · '+s.trigger+' · '+s.invalid+' · ورود برنامه '+s.zone.map(x=>px(x)).join(' – ')}:{name:'دستی'}
 modal('ثبت معامله انجام‌شده','<p>'+(s?'مقادیر پیشنهادی ستاپ بر مبنای اسپات‌اند. آن‌ها را با اجرای واقعی تطبیق دهید.':'بازار مرجع OKX است. نماد پایه را بدون USDT وارد کنید.')+'</p>'+
 grid(field('sym','نماد ارز',sel,'text','required maxlength="16" pattern="[A-Za-z0-9]+" '+(s?'readonly':''))+'<label>بازار و جهت<select name="market">'+['اسپات · خرید','دائمی · خرید','دائمی · فروش'].map((n,i)=>'<option value="'+i+'" '+(i===(fut?(s?.side==='short'?2:1):0)?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
 field('price','قیمت واقعی ورود',s?qty(s.entry):'','number','required')+field('qty','مقدار ارز پایه',z?qty(z.qty):'','number','required')+
 field('lev','اهرم قرارداد',z?.lev||1,'number','min="1" max="125" required')+field('fee','کارمزد هر سمت (%)',+(conf.cost*100).toFixed(5),'number','min="0" max="5" required')+
 field('stop','حد ضرر',s?qty(s.stop):'','number','required')+targets(s?.tps.map(x=>qty(x)))+field('funding','فاندینگ خالص (پرداخت منفی)',0)+field('time','زمان محلی ورود',init,'datetime-local','required'))+
 '<button type="button" class="tiny" id="estimate">پیشنهاد سطوح بر اساس ATR روزانه</button><p id="calc"></p>'+field('note','یادداشت اختیاری','','text','dir="auto" maxlength="300"')+
 '<p>پایش از زمان ثبت شروع می‌شود. اهداف اختیاری دوم و سوم برای برنامه خروج ۴۰، ۳۵ و ۲۵ درصدی هستند. هیچ سفارشی ارسال نمی‌شود.</p>','ذخیره و شروع پایش',o=>{
 guard(!o.tp3||o.tp2,'ابتدا هدف دوم را وارد کنید.')
 return {op:'add',sym:o.sym.toUpperCase(),fut:o.market!=='0',short:o.market==='2',lev:o.market==='0'?1:+o.lev,fee:+o.fee,funding:o.market==='0'?0:+o.funding,price:+o.price,qty:+o.qty,stop:+o.stop,targets:numbers(o),time:+new Date(o.time),note:o.note,plan}
 })
 const els=formEl.elements
 if(s)els.market.querySelectorAll('option').forEach(x=>x.disabled=!x.selected)
 const calc=()=>{const cash=+els.price.value*+els.qty.value,spot=els.market.value==='0'
 els.lev.closest('label').hidden=spot;els.funding.closest('label').hidden=spot
 by('calc').textContent='ارزش موقعیت '+money(cash)+' تتر'+(spot?'':' · مارجین تقریبی '+money(cash/+els.lev.value))+' · زیان تا حد ضرر پیش از هزینه '+money(Math.abs(+els.price.value-els.stop.value)*els.qty.value)}
 formEl.oninput=calc;calc()
 by('estimate').onclick=()=>{
 const d=cache[els.sym.value.toUpperCase()],p=+els.price.value,delta=d?.an?.ATR*1.5*(els.market.value==='2'?-1:1)
 if(!p||!delta||d.old||Date.now()-d.now>900000||Math.min(p-delta,p+delta*3)<=0){by('calc').textContent='قیمت ورود و داده تازه نماد در دیدبان لازم است.';return}
 els.stop.value=qty(p-delta);[1,2,3].forEach(i=>els['tp'+i].value=qty(p+i*delta));calc()
 by('calc').textContent+=' · مثال قابل ویرایش با ریسک ۱٫۵ ATR اسپات و اهداف ۱، ۲ و ۳ برابر ریسک. این تخمین تأیید ستاپ نیست.'
 }
}
function change(id,op){
 const t=b.trades.find(t=>t.id===id),l=ledger(t,0)
 modal(({increase:'ثبت ورود پله‌ای',reduce:'ثبت خروج جزئی',close:'ثبت خروج کامل',edit:'اصلاح برنامه'})[op]+' · '+t.sym,'<p>مانده '+num(qty(l.q)+' '+t.sym)+' · میانگین ورود '+num(px(l.avg))+'</p>'+
 (op==='edit'?grid(field('stop','حد ضرر',t.stop)+targets(t.targets)+field('funding','فاندینگ تجمعی خالص',t.funding)):'<p>فقط اجرای انجام‌شده را ثبت کنید. قیمت اجرا ممکن است با آخرین قیمت فرق کند.</p>'+field('price','قیمت اجرای واقعی','','number','required')+(op==='close'?'':field('qty','مقدار اجرا شده','','number','required'))+field('fee','کارمزد این اجرا (%)',t.fee,'number','required')),'ثبت تغییر',o=>({op,id,price:+o.price,qty:+o.qty,fee:+o.fee,targets:numbers(o),stop:+o.stop,funding:+o.funding}))
}
function telegram(){
 if(local){modal('پایش در مرورگر','<p>پایش فقط هنگام باز و فعال بودن صفحه و اتصال به OKX انجام می‌شود. معاملات در همین مرورگر ذخیره می‌شوند. با پاک کردن داده‌های سایت، سوابق محلی حذف می‌شوند. این نسخه هشدار تلگرام ندارد.</p>','متوجه شدم',()=>{});formEl.onsubmit=e=>{e.preventDefault();dlg.close()};return}

}
setInterval(()=>{if(openTrades().length){paint();if(Date.now()-lastSync>25000&&!busy)sync()}},3000)
setInterval(()=>{if(ws?.readyState===1)ws.send('ping')},20000)
window.addEventListener('online',sync)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
sync()
return {open,leave,form,change,telegram,sync,switchTab(i){tab=i;paint()}}
})()
