const by=id=>document.getElementById(id),E=SwingEngine,esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',pulse:'M2 12h5l3-9 4 18 3-9h5',sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zM12 15h4v4h-4z',moon:'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2M2 12h2m16 0h2M12 20v2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M9 9a3 3 0 1 1 4.4 2.7Q12 12 12 14m0 3v.1',sync:'M20 5v5h-5M4 19v-5h5M20 10A8 8 0 0 0 5 8m-1 6a8 8 0 0 0 15 2',plus:'M12 4v16M4 12h16',candle:'M6 3v4m0 9v5M3 7h6v9H3zM17 2v3m0 8v7M14 5h6v8h-6z',line:'M3 18l6-8 4 4 8-10',expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',levels:'M3 6h18M3 18h18M4 14l5-4 5 4 6-5',down:'M2 6l7 7 4-4 8 8m0-6v6h-6',up:'M2 18l7-7 4 4 8-8m0 6V7h-6',edit:'M16 4l4 4M4 16L17 3l4 4L8 20l-5 1z',copy:'M9 9h11v12H9zM15 6V3H4v12h2',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15',wallet:'M20 9V6H4a2 2 0 0 1 2-3h11M4 6v13a2 2 0 0 0 2 2h14v-5M15 10h6v5h-6a2.5 2.5 0 1 1 0-5Z'}
function icon(k,n=18){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon))
function token(s){
const logos={BTC:['#ff971c','<text x="20" y="29" text-anchor="middle" transform="rotate(13 20 20)" font-family="Arial" font-size="28" font-weight="bold" fill="white">₿</text>'],ETH:['#637eea','<path fill="#fff" d="M20 4L10 21l10 5 10-5zM10 23l10 13 10-13-10 6z"/><path fill="#a7bcff" d="M20 4v22l10-5zM20 29v7l10-13z"/>'],SOL:['#15172a','<path fill="#46efc0" d="M12 10h20l-4 5H8z"/><path fill="#5cbefa" d="M8 18h20l4 5H12z"/><path fill="#b378fb" d="M12 26h20l-4 5H8z"/>'],XRP:['#202434','<path d="M8 11h3l5 5q4 4 8 0l5-5h3M8 29h3l5-5q4-4 8 0l5 5h3" stroke="white" stroke-width="3" fill="none"/>'],PUMP:['#20bd91','<g transform="rotate(-45 20 20)"><rect x="6" y="13" width="28" height="14" rx="7" fill="none" stroke="white" stroke-width="2"/><path fill="white" d="M20 13H13a7 7 0 0 0 0 14h7z"/></g>']}
let x=logos[s];return '<span class="token" style="background:'+(x?x[0]:'#6472b9')+'">'+(x?'<svg viewBox="0 0 40 40">'+x[1]+'</svg>':esc(s[0]))+'</span>'}
const get=(k,d)=>{try{return JSON.parse(localStorage['swing.'+k])??d}catch{return d}},save=(k,v)=>{try{localStorage['swing.'+k]=JSON.stringify(v)}catch{}}
let names={BTC:'بیت‌کوین',ETH:'اتریوم',SOL:'سولانا',XRP:'ریپل',PUMP:'پامپ',BNB:'بایننس کوین',DOGE:'دوج‌کوین',ADA:'کاردانو',TON:'تون‌کوین',LINK:'چین‌لینک',AVAX:'آوالانچ',TRX:'ترون',DOT:'پولکادات',SUI:'سویی',LTC:'لایت‌کوین',BCH:'بیت‌کوین کش',SHIB:'شیبا'},base=['BTC','ETH','SOL','XRP','PUMP'],watch=get('coins',base),sel=watch[0],mode=get('mode','spot'),conf=get('conf',{capital:1000,riskPct:1,maxLev:5,cost:.0015}),dark=get('dark',false),tab=0,period='1D',candles=true,levels=true,filter=0,pick=0,loading=false,archive={},catalog=Object.keys(names),cache={},version=0,extraNames=get('extra',{}),mainPage='market'
Object.assign(names,extraNames)
const day=86400000,ok='https://www.okx.com/api/v5/',json=async u=>{let r=await fetch(u,{signal:AbortSignal.timeout(9500),cache:'no-store'});if(!r.ok)throw Error();return r.json()},api=async u=>{let x=await json(ok+u);if(x.code!=='0'||!x.data?.length)throw Error();return x.data},last=a=>a.at(-1),fmt=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—',px=x=>fmt(x,x>=1?2:x>=.1?4:x>=.01?5:Math.max(6,2-Math.floor(Math.log10(Math.abs(x)||1)))),num=x=>'<bdi>'+esc(x)+'</bdi>',signed=x=>num((x>=0?'+':'')+fmt(x)+'%'),pair=(k,v,cl='')=>'<div class="pair"><span>'+k+'</span><strong class="'+cl+'">'+v+'</strong></div>',badge=(v,c='')=>'<span class="tag '+c+'">'+v+'</span>',date=t=>new Date(t).toLocaleDateString('fa-IR',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}),ds=()=>cache[sel],setups=d=>d?.an&&!d.old?d.an.setups.filter(s=>mode==='futures'||s.side==='long'):[],size=s=>E.sizeSetup(s,{...conf,mode}),types={pullback:'پولبک',retest:'بازآزمایی',range:'رنج',sweep:'جمع‌آوری نقدینگی'},states={ready:'بررسی ورود',watch:'زیر نظر',zone:'در انتظار تأیید',breach:'ناحیه شکسته'},bias={bull:'صعودی',bear:'نزولی',mixed:'خنثی'},trend={up:'صعودی',down:'نزولی',range:'خنثی'},wname=k=>['نزولی','خنثی','صعودی'][k+1],tone=v=>v==='نزولی'?'dn':v==='صعودی'?'up':'muted'
const segment=(items,k,fn)=>items.map(([key,title])=>'<button class="'+(key===k?'on':'')+'" aria-pressed="'+(key===k)+'" onclick="'+fn+'(\''+key+'\')">'+title+'</button>').join('')
function parse(rows,interval,old){if(!rows?.length||rows[0][8]!=='0')throw Error();let a=E.cleanCandles(rows.map(r=>({t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]})),interval,Date.now());if(a.cs.length<30||!old&&(Date.now()-last(a.cs).t>=interval||Date.now()<last(a.cs).t))throw Error();return a.cs}
function build(s,d,h,old=false){
let D=parse(d,day,old),H4=parse(h,day/6,old),price=last(H4).c,M=D.slice(0,-1).map(x=>x.c);M.t0=D[0].t+day;M.t1=last(D).t
let data={D,H4,M,price,chg:100*(price/H4.at(-7).c-1),old,now:old?last(H4).t:Date.now()};analyze(data);return data}
function analyze(d){d.an=E.analyze({...d,quality:'full',cost:conf.cost});d.reg=E.regime(d)}
async function refresh(){
let id=++version;loading=true;pick=0;render()
await Promise.allSettled(watch.map(async s=>{
let d
try{let [a,b]=await Promise.all(['1Dutc','4H'].map(b=>api('market/candles?instId='+s+'-USDT&bar='+b+'&limit=300')));d=build(s,a,b)}
catch{try{d=build(s,archive[s+'1Dutc'],archive[s+'4H'],true)}catch{d={error:true}}}
if(id!==version)return;cache[s]=d;render()
if(d.an&&!d.old)setTimeout(()=>{if(cache[s]===d){if(sel===s)render();else renderList()}},900100)
if(!d.old&&!d.error){
let key=({BTC:'bitcoin',ETH:'ethereum',SOL:'solana',XRP:'ripple',PUMP:'pump-fun'})[s]
if(key)json('https://api.coingecko.com/api/v3/coins/'+key+'/market_chart?vs_currency=usd&days=365&interval=daily').then(({prices})=>{if(!prices||prices.length<355||id!==version||last(prices)[0]<Date.now()-2*day)return;let m=prices.map(x=>x[1]);m.t0=prices[0][0];m.t1=last(prices)[0];d.M=m;d.cg=true;analyze(d);render()}).catch(()=>{})
}
}))
if(id===version){loading=false;render()}}
async function perp(s,d){
d.perp='pending';let inst=s+'-USDT-SWAP'
let [t,o,f]=await Promise.all(['market/ticker?instId=','public/open-interest?instType=SWAP&instId=','public/funding-rate?instId='].map(x=>api(x+inst).then(a=>a[0]).catch(()=>null)))
d.perp=t?{last:+t.last,oi:+o?.oi,rate:+f?.fundingRate*100}:false;if(s===sel&&ds()===d)render()}
function toggleTheme(init=false){if(!init)dark=!dark;save('dark',dark);document.body.classList.toggle('dark',dark);by('theme').innerHTML=icon(dark?'sun':'moon');if(!init)draw()}
function go(k){mainPage=k;tab=k==='regime'?1:0;render();if(k==='regime')by('analysis').scrollIntoView({behavior:'smooth'})}
function setMode(k){mode=k;save('mode',mode);pick=0;filter=0;render()}
function setFilter(k){filter=+k;renderList();annotate()}
function selectSymbol(s){sel=s;pick=filter===2?Math.max(0,setups(ds()).findIndex(t=>canReview(t,cache[s]))):0;render();if(innerWidth<=880)by('plot').scrollIntoView({behavior:'smooth',block:'nearest'})}
function choosePeriod(k){period=k;render()}
function openTab(k){tab=+k;mainPage=tab===1?'regime':'market';render()}
function spark(a,positive){
let c=a.slice(-36).map(v=>v.c),lo=Math.min(...c),hi=Math.max(...c),path=c.map((v,i)=>(i?'L':'M')+(i*2.8).toFixed(1)+' '+(34-30*(v-lo)/(hi-lo||1)).toFixed(1)).join('')
return '<svg class="spark" style="color:var(--'+(positive?'up':'down')+')" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="'+path+'V40H0Z" fill="currentColor" opacity=".075"/><path d="'+path+'" stroke-width="1.7" stroke="currentColor" vector-effect="non-scaling-stroke" fill="none"/></svg>'}
function quickView(sym,d){
 const items=setups(d),active=filter===2?items.findIndex(x=>canReview(x,d)):0
 const s=items[sym===sel&&filter!==2?pick:active]||items[0]
 const chip=(text,cls='',help='')=>'<span class="qchip '+cls+'" title="'+esc(help||text)+'">'+text+'</span>'
 if(!s)return '<span class="qline">'+chip(d?.old?'آرشیو · به‌روزرسانی کنید':d?.an?'بدون ستاپ · صبر کنید':d?.error?'دریافت ناموفق':'دریافت داده…')+'</span>'
 const a=decision(s,d),long=s.side==='long',dir=mode==='spot'?'خرید':long?'لانگ':'شورت'
 const action=a.kind==='review'?'بررسی ورود':a.kind==='stop'?(a.dest==='refresh'?'به‌روزرسانی کنید':'از ورود صرف‌نظر کنید'):s.state==='watch'||d.price<s.zone[0]||d.price>s.zone[1]?'منتظر رسیدن به ناحیه':s.score<65?'داخل ناحیه · امتیاز کم':'داخل ناحیه · منتظر تأیید'
 return '<span class="qline">'+chip(dir+' · '+types[s.type]+' · <bdi>'+s.score+'</bdi>',long?'qlong':'qshort','امتیاز ستاپ از ۱۰۰ است. این عدد احتمال موفقیت نیست.')+chip(action,'q'+a.kind,a.why+' '+a.action)+'</span>'
}
function renderList(){
by('count').textContent=watch.length.toLocaleString('fa-IR')
let has=s=>setups(cache[s]).length>0
by('filters').innerHTML=segment([['0','همه'],['1','دارای ستاپ ('+watch.filter(has).length.toLocaleString('fa-IR')+')'],['2','بررسی ورود']],String(filter),'setFilter')
let list=by('list'),x=list.scrollLeft
list.innerHTML=watch.filter(s=>filter===0||(filter===1?has(s):setups(cache[s]).some(t=>canReview(t,cache[s])))).map(s=>{
let d=cache[s],up=d?.chg>=0
return '<button class="coinrow '+(sel===s?'selected':'')+'" aria-pressed="'+(sel===s)+'" onclick="selectSymbol(\''+s+'\')">'+token(s)+'<span><b>'+s+'</b><small class="subname">'+(has(s)?'<i class="bullmark"></i>':'')+esc(names[s]||s)+'</small></span>'+(d?.an?spark(d.H4,up)+'<span class="quote"><b dir="ltr">'+px(d.price)+'</b><small class="'+(up?'up':'dn')+'">'+(d.old?'آرشیو':signed(d.chg))+'</small></span>':'<span></span><small>'+(d?.error?'بدون داده':'…')+'</small>')+quickView(s,d)+'</button>'}).join('')||'<div class="empty">در این فیلتر ارزی پیدا نشد.</div>'
list.scrollLeft=x
}
function riskForm(){by('capital').value=conf.capital;by('percent').value=conf.riskPct;by('cost').value=+(conf.cost*100).toFixed(5);by('lev').value=conf.maxLev;budget();by('risk').showModal();annotate()}
function budget(){by('preview').innerHTML='بودجه ریسک هر معامله‌ '+num(fmt(+by('capital').value*+by('percent').value/100)+' USDT')}
by('riskform').oninput=budget;by('riskform').onsubmit=e=>{e.preventDefault();conf={capital:+by('capital').value,riskPct:+by('percent').value,maxLev:+by('lev').value,cost:+by('cost').value/100};save('conf',conf);for(let d of Object.values(cache))if(d.an)analyze(d);pick=0;by('risk').close();render()}
function renderAccount(){
let out='<div class="flex"><i class="accent">'+icon('wallet',20)+'</i><h3>مدیریت ریسک</h3><button class="ico push" title="ویرایش ریسک" onclick="riskForm()">'+icon('edit',16)+'</button></div>'+pair('سرمایه',num(fmt(conf.capital)+' USDT'))+pair('ریسک هر معامله',num(conf.riskPct+'%'))+pair('هزینه هر سمت',num(fmt(conf.cost*100)+'%'))+(mode==='futures'?pair('سقف اهرم',num(conf.maxLev+'×')):'')+pair('بودجه ریسک',num(fmt(conf.capital*conf.riskPct/100)+' USDT'),'accent')
for(let dir of ['long','short']){let a=watch.map(s=>setups(cache[s])[0]).filter(x=>x&&x.side===dir&&!x.far&&x.state!=='breach')
if(a.length>1)out+='<p class="callout">ریسک مجموع '+a.length+' موقعیت '+(dir==='long'?'خرید':'فروش')+' در صورت ورود هم‌زمان '+num(fmt(a.reduce((v,x)=>v+size(x).realRisk,0))+' USDT')+'</p>'}
by('account').innerHTML=out}
let hover=null
function tool(k,title,code,on=false){return '<button class="ico '+(on?'on':'')+'" title="'+title+'" aria-label="'+title+'" onclick="'+code+'">'+icon(k,17)+'</button>'}
function expand(){let large=by('plot').classList.toggle('large');document.body.style.overflow=large?'hidden':'';render()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]')&&by('plot').classList.contains('large'))expand()})
function render(){
let d=ds(),a=d?.an,r=d?.reg,g=r?.weekly,l=setups(d);if(!l[pick])pick=0
let list=watch.map(x=>cache[x]),live=list.filter(x=>x?.an&&!x.old),old=list.filter(x=>x?.old)
by('notice').innerHTML=old.length?'<div class="callout">داده '+watch.filter(x=>cache[x]?.old).join('، ')+' مربوط به آرشیو '+date(old[0].now)+' است. برنامه ورود برای آرشیو غیرفعال است.</div>':''
by('market').classList.toggle('active',mainPage==='market');by('regime').classList.toggle('active',mainPage==='regime')
by('status').textContent=loading?'در حال دریافت داده…':live.length?'آخرین دریافت '+new Date(Math.max(...live.map(x=>x.now))).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'})+' تهران':'اتصال برقرار نشد'
by('status').className=loading||!live.length?'wait':'';by('refresh').disabled=loading
by('marketmode').innerHTML=segment([['spot','اسپات'],['futures','فیوچرز']],mode,'setMode')
renderList();renderAccount()
by('frameNote').textContent=period==='1H'?'ساعت‌ها به وقت UTC هستند. تأیید ستاپ همچنان با کندل ۴ ساعته و روزانه بررسی می‌شود.':''
by('frameNote').hidden=period!=='1H'
if(period==='1H'&&a)getHour(d,sel)
by('intro').innerHTML='<div class="flex">'+token(sel)+'<div><div class="flex"><h2>'+esc(names[sel]||sel)+'</h2>'+num(sel+'/USDT')+'</div><small>بازار اسپات · OKX</small></div>'+(base.includes(sel)?'':tool('trash','حذف ارز','removeCoin()'))+'<div class="push quotehead"><div class="value" dir="ltr">'+(a?px(d.price):'—')+'</div>'+(a?'<small>تغییر تقریبی ۲۴ ساعته </small> '+badge(signed(d.chg),d.chg>=0?'up':'dn'):'')+'</div></div>'
by('periods').innerHTML=segment([['1H','۱ ساعته'],['4H','۴ ساعته'],['1D','روزانه'],['1W','هفتگی']],period,'choosePeriod')
by('charttools').innerHTML=tool('candle','نمودار شمعی','candles=true;render()',candles)+tool('line','نمودار خطی','candles=false;render()',!candles)+tool('levels','حمایت و مقاومت','levels=!levels;render()',levels)+tool('expand','تغییر اندازه نمودار','expand()')
by('legend').innerHTML='<span><em style="background:#7164fa"></em>EMA 9</span><span><em style="background:#f1a331"></em>EMA 21</span>'+(levels?'<span class="linekey"><em style="background:var(--up)"></em>حمایت</span><span class="linekey"><em style="background:var(--down)"></em>مقاومت</span>':'')
let wk=g?wname(g.state):'—',stat=(k,t,cl='')=>'<div><small>'+k+'</small><strong class="'+cl+'">'+(cl==='up'||cl==='dn'?icon(cl==='dn'?'down':'up',17):'')+t+'</strong></div>'
by('stats').innerHTML=a?stat('روند هفتگی',wk,tone(wk))+stat('ساختار سوئینگ',trend[a.struct],tone(trend[a.struct]))+stat('RSI روزانه',num(fmt(a.rsiD,1)))+stat('ATR روزانه',num(fmt(100*a.ATR/a.price)+'%')):''
by('tabs').innerHTML=segment([['0','ستاپ معاملاتی'],['1','تغییر روند'],['2','سطوح کلیدی'],['3','شاخص‌ها']],String(tab),'openTab')
by('contents').innerHTML=!a?(d?.error?'کندل کافی در دسترس نیست. دوباره به‌روزرسانی کنید.':'در حال بررسی کندل‌های بازار…'):tab===0?plan(d,l):tab===1?regime(d):tab===2?zones(a):indicators(d)
if(mode==='futures'&&a&&!d.old&&d.perp===undefined)perp(sel,d)
renderTrade(d,l);annotate();draw()}
function indicators(d){
let a=d.an
return '<h3>شاخص‌های بازار اسپات</h3><div class="two"><div class="block">'+pair('روند بلندمدت',trend[a.macro])+pair('جهت میانگین‌ها',trend[a.emaTrend])+pair('سوگیری',bias[a.bias])+pair('جایگاه در بازه داده',num(fmt(a.pos52*100,1)+'%'))+'</div><div class="block">'+pair('RSI چهار ساعته',num(fmt(a.rsi4h,1)))+pair('میانگین ۹ روزه',num(px(a.E9)))+pair('میانگین ۲۱ روزه',num(px(a.E21)))+pair('ATR روزانه',num(px(a.ATR)))+'</div></div><p>آخرین روز کامل '+date(a.lastClosed)+' · '+(d.cg?'قیمت بلندمدت از CoinGecko و کندل‌ها از OKX':'محاسبه بر اساس '+d.D.length+' کندل روزانه OKX')+'</p>'}
function zones(a,short=false){
return '<div class="two">'+[a.supports,a.resists].map((z,k)=>'<div class="block"><h3 class="'+(k?'dn':'up')+'">'+(k?'مقاومت':'حمایت')+'</h3>'+(z.length?z.slice(0,short?1:5).map(x=>pair(x.touches+' تماس',num(px(x.lo)+' – '+px(x.hi)))).join(''):'سطحی یافت نشد')+'</div>').join('')+'</div>'}
function regime(d){
let w=d.reg?.weekly,q=d.reg?.daily,x=q?.active
if(!w)return 'برای محاسبه روند هفتگی سابقه کافی در دسترس نیست.'
return '<div class="flex"><h3>روند هفتگی '+esc(names[sel]||sel)+'</h3>'+badge(wname(w.state),tone(wname(w.state)))+'</div><p>از هفته منتهی به '+date(w.sinceWeekEnd)+' · '+(w.sma40==null?'':w.sma40>0?'بالای میانگین ۴۰ هفته‌ای':'زیر میانگین ۴۰ هفته‌ای')+'</p><div class="two"><div class="block"><h3>هشدار روزانه</h3>'+(q?(x?badge('هشدار '+wname(x.d),'gold')+pair('سطح ابطال',num(px(x.level)))+pair('عمر هشدار',x.age+' روز'):'<p>هشدار فعالی وجود ندارد.</p>')+pair('فشار صعودی',num(fmt(q.up,1)+' / 4'),'up')+pair('فشار نزولی',num(fmt(q.dn,1)+' / 4'),'dn'):'داده کافی نیست')+'</div><div class="block"><h3>شرایط تغییر روند</h3>'+(q&&!x?(w.state<=0?pair('هشدار صعودی',q.trigUp?'بالاتر از '+num(px(q.trigUp)):'نیاز به چند روز'):'')+(w.state>=0?pair('هشدار نزولی',q.trigDown?'پایین‌تر از '+num(px(q.trigDown)):'نیاز به چند روز'):''):'')+(w.exitBear?pair('خروج هفتگی از نزول',num(px(w.exitBear))):'')+(w.enterBull?pair('تأیید صعود هفتگی',num(px(w.enterBull))):'')+pair('بسته‌شدن هفته قبل',num(px(w.close)))+'</div></div><p>هشدار روزانه بعد از ۲۸ روز منقضی می‌شود. سطوح هفتگی فقط برای بسته‌شدن هفته بعد معتبرند. مدل از '+w.weeks+' هفته استفاده می‌کند و ممکن است با تاریخچه کامل متفاوت باشد.</p>'}
function plan(d,l){
let a=d.an,s=l[pick],p=d.perp
let h=''
if(!s)return '<div class="decision wait"><div class="decisionHead"><h3>'+(d.old?'داده‌ها را تازه کنید':'صبر کنید · ستاپ معتبری پیدا نشد')+'</h3>'+badge(bias[a.bias],tone(bias[a.bias]))+'<button onclick="refresh()">به‌روزرسانی</button></div><p>'+(d.old?'برای تحلیل موقعیت تازه، داده‌ها را به‌روز کنید.':mode==='spot'&&a.bias==='bear'?'جهت غالب نزولی است. هنوز شرایط خرید اسپات تأیید نشده است.':'هیچ‌یک از الگوها همه شروط ورود و نسبت سود به زیان را ندارند.')+(d.old?'':' بعد از بسته‌شدن کندل ۴ ساعته، دوباره به‌روزرسانی کنید.')+'</p></div>'+contract(p)+zones(a,true)+(a.rejected.length?'<details><summary>دلایل رد موقعیت‌ها</summary>'+a.rejected.filter(x=>mode==='futures'||x.side==='long').map(x=>pair(types[x.type],x.net!=null?'نسبت خالص '+num(fmt(x.net)):'توقف بیشتر از ۳ ATR')).join('')+'</details>':'')
let z=size(s),sign=s.side==='long'?'up':'dn',field=(k,v,c)=>pair(k,num(px(v)),c)
h=decisionCard(s,d,l)+'<button class="primary" style="margin:12px 0" onclick="TM.form(true)">وارد این معامله شدم</button>'+contract(p)
if(s.counter||s.far||s.touched||s.widened)h+='<div class="callout">'+[s.counter?'خلاف روند، با نصف ریسک':'',s.far?'دور از ناحیه ورود':'',s.touched?'ناحیه امروز لمس شده است':'',s.widened?'فاصله توقف تا یک ATR افزایش یافت':''].filter(Boolean).join(' · ')+'</div>'
h+='<div class="two"><div class="block"><h3>ورود و خروج</h3>'+pair('ناحیه ورود',num(s.zone.map(v=>px(v)).join(' – ')))+field('میانگین ورود',s.entry)+field('حد ضرر',s.stop,'dn')+s.tps.map((x,i)=>field('هدف '+['اول · ۴۰٪','دوم · ۳۵٪','سوم · ۲۵٪'][i],x,'up')).join('')+pair('سود به زیان خالص',num(fmt(s.rrNet)+' : 1'))+'</div><div class="block"><h3>اندازه موقعیت</h3>'+pair('مقدار',num(z.qty.toPrecision(5)+' '+sel))+pair('حجم',num(fmt(z.notional)+' USDT'))+(mode==='futures'?pair('اهرم ایزوله',num(z.lev+'×'))+pair('مارجین',num(fmt(z.margin)))+field('لیکویید تقریبی',z.liq):'')+pair('هزینه اجرا',num(fmt(z.costPlan)))+pair('زیان تخمینی',num(fmt(z.realRisk)+' USDT'),'dn')+pair('سود در سه هدف',num(fmt(z.expect)+' USDT'),'up')+(z.capped?'<small>سقف سرمایه روی حجم اعمال شد.</small>':'')+'</div></div>'
h+='<details><summary>اعتبار سفارش و مدیریت معامله</summary><p>'+(s.ladder==='three'?'ورود در سه پله ۳۰، ۴۰ و ۳۰ درصدی':'یک پله در میانه ناحیه')+' تا '+date(s.expiryT)+' · '+esc(s.invalid)+'</p><p>توقف بعد از هدف اول در '+num(px(s.be))+' و بعد از هدف دوم در هدف اول. خروج زمانی نصف حجم در صورت نرسیدن به هدف اول طی '+s.timeStopDays+' روز. فاندینگ در محاسبه سود لحاظ نشده است.</p></details><details><summary>امتیاز و تأییدیه‌ها</summary>'+Object.entries(s.parts).map(([k,v])=>pair(({trend:'روند',location:'ناحیه',confirm:'تأیید ورود',rr:'سود به زیان',context:'شرایط بازار'})[k]||k,num(v.join('/')))).join('')+[...s.confl,...s.checks].map(t=>'<p>'+badge(t.ok?'✓':'○',t.ok?'up':'')+' '+esc(t.text)+'</p>').join('')+'</details><button class="tiny" style="margin-top:15px" onclick="copyPlan(this)">'+icon('copy')+'کپی خلاصه</button>'
return h}
async function copyPlan(b){let s=setups(ds())[pick],z=size(s),t=[sel+'/USDT · '+mode+' · '+s.title,decision(s,ds()).title,decision(s,ds()).action,decision(s,ds()).trigger,'ناحیه '+s.zone.map(x=>px(x)).join(' – '),'توقف '+px(s.stop),'اهداف '+s.tps.map(x=>px(x)).join(' / '),'مقدار '+z.qty.toPrecision(6),'اعتبار '+date(s.expiryT),s.invalid,'مبنای قیمت اسپات'].join('\n')
try{await navigator.clipboard.writeText(t);b.textContent='کپی شد'}catch{by('copytext').value=t;by('copybox').showModal();by('copytext').select()}}
function removeCoin(){watch=watch.filter(x=>x!==sel);save('coins',watch);selectSymbol('BTC')}
function searchOpen(){by('query').value='';by('search').showModal();by('query').focus();results()
api('public/instruments?instType=SPOT').then(a=>{catalog=a.filter(x=>x.quoteCcy==='USDT'&&x.state==='live'&&/^[A-Z0-9]{1,16}$/.test(x.baseCcy)).map(x=>x.baseCcy);results()}).catch(()=>{})}
let timer
function results(){let q=by('query').value.trim().toUpperCase(),items=[...new Set([...watch,...catalog])].filter(s=>(s+' '+(names[s]||'')).toUpperCase().includes(q)).sort((a,b)=>Number(b===q)-Number(a===q)).slice(0,25)
by('results').innerHTML=items.map(s=>'<button onclick="addCoin(\''+s+'\')">'+token(s)+'<bdi>'+s+'</bdi>'+esc(names[s])+'<span class="push accent">'+(watch.includes(s)?'مشاهده':'+ افزودن')+'</span></button>').join('')||'<p>نماد پیدا نشد. نماد انگلیسی بازار تتر را امتحان کنید.</p>'}
by('query').oninput=()=>{results();clearTimeout(timer);let q=by('query').value.trim();if(q.length>=2)timer=setTimeout(async()=>{try{let j=await json('https://api.coingecko.com/api/v3/search?query='+encodeURIComponent(q));for(let c of j.coins){let k=c.symbol.toUpperCase();if(catalog.includes(k)&&!names[k])names[k]=c.name}results()}catch{}},400)}
function addCoin(s){by('search').close();filter=0;if(!watch.includes(s)){watch.push(s);extraNames[s]=names[s]||s;save('coins',watch);save('extra',extraNames);sel=s;refresh()}selectSymbol(s);by('list').querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})}
function draw(mouse){
let canvas=by('chart'),ctx=canvas.getContext('2d'),W=canvas.clientWidth,H=canvas.clientHeight,k=devicePixelRatio||1,tip=by('tooltip'),d=ds()
pen.begin();tip.hidden=true;canvas.width=W*k;canvas.height=H*k;ctx.scale(k,k)
let css=getComputedStyle(document.body),col=s=>css.getPropertyValue('--'+s).trim(),mut=col('muted'),grid=col('line'),blue=col('blue'),up=col('up'),down=col('down')
function text(x,y,v,c=mut,align='left',font='12px Arial'){ctx.fillStyle=c;ctx.font=font;ctx.textAlign=align;ctx.fillText(v,x,y)}
function line(x,y,z,u,c,width=1,dash=[]){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(z,u);ctx.stroke();ctx.setLineDash([])}
if(!d?.an){text(W/2,H/2,d?.error?'داده در دسترس نیست':'در حال رسم نمودار…',mut,'center','15px Sahel');return}
if(period==='1H'&&!d.H1){text(W/2,H/2,d.H1===false?'داده ساعتی در دسترس نیست. دوباره به‌روز کنید.':'در حال دریافت کندل‌های یک ساعته…',mut,'center','13px Sahel');return}
let a=period==='1H'?d.H1:period==='4H'?d.H4:d.D
if(period==='1W'){let arr=[];for(let c of a){if(!arr.length||new Date(c.t).getUTCDay()===1)arr.push({...c});else{let v=last(arr);v.h=Math.max(c.h,v.h);v.l=Math.min(c.l,v.l);v.c=c.c;v.v+=c.v}}a=arr.slice(1)}
const trade=chartTrade()
let {bars,n,end,step,xx,hi,lo,range,yy,start}=pen.frame(a,W,H,trade,d.price),vmax=Math.max(...bars.map(x=>x.v),1)
const tags=trade?priceTags(trade,d.price,yy,H):[]
for(let j=0;j<6;j++){let v=lo+range*j/5,y=yy(v);line(0,y,end,y,grid,1,[3,4]);if(trade?tags.every(t=>Math.abs(t.pos-y)>17):Math.abs(y-yy(last(bars).c))>16)text(end+6,y+4,px(v))}
let skip=Math.ceil(n/(W<550?4:7))
bars.forEach((b,i)=>{if(i%skip===0&&i<n-1){let x=xx(i);line(x,9,x,H-26,grid,.7,[2,5]);text(Math.max(x,21),H-7,period==='1H'||period==='4H'?new Date(b.t).toLocaleString('fa-IR',{day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'UTC'}):new Date(b.t).toLocaleDateString('fa-IR',{month:'short',day:'numeric',timeZone:'UTC'}),mut,'center','12px Sahel')}})
ctx.save();ctx.beginPath();ctx.rect(0,0,end,H-26);ctx.clip()
if(trade)shadeTrade(ctx,trade,yy,end)
if(levels)for(let [v,c] of [[d.an.supports[0]?.price,up],[d.an.resists[0]?.price,down]])if(v&&v>lo&&v<hi)line(0,yy(v),end,yy(v),c,1,[6,5])
function curve(data,color,width,fill=false){ctx.beginPath();data.slice(start,start+n).forEach((v,i)=>{if(Number.isFinite(v))ctx.lineTo(xx(i),yy(v))});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();if(fill){ctx.lineTo(xx(n-1),H-25);ctx.lineTo(0,H-25);let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,color+'45');g.addColorStop(1,color+'01');ctx.fillStyle=g;ctx.fill()}}
let vals=a.map(x=>x.c)
if(!candles)curve(vals,blue,2.3,true)
bars.forEach((b,i)=>{let x=xx(i),c=b.c>=b.o?up:down,width=step*.64
ctx.fillStyle=c;if(candles){line(x,yy(b.h),x,yy(b.l),c,1.2);ctx.fillRect(x-width/2,yy(Math.max(b.o,b.c)),width,Math.max(1.6,Math.abs(yy(b.o)-yy(b.c))))}
ctx.globalAlpha=.42;ctx.fillRect(x-width/2,H-26,width,-b.v/vmax*44);ctx.globalAlpha=1})
curve(E.ema(vals,9),'#7164fa',1.7);curve(E.ema(vals,21),'#f1a331',1.7)
ctx.restore()
let b=last(bars),color=b.c>=b.o?up:down,y=yy(b.c)
if(trade)drawTags(ctx,tags,end,W,line)
else if(start+n===a.length&&y>=10&&y<=H-36){line(0,y,end,y,color,1,[2,3]);ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(end,y-10,W-end,20,4);ctx.fill();text((end+W)/2,y+4,px(b.c),'white','center','bold 11px Arial')}
pen.paint(ctx);if(mouse!=null){let i=Math.max(0,Math.min(n-1,Math.floor((mouse-2)/step))),b=bars[i];line(xx(i),5,xx(i),H-24,mut,1,[4,4]);tip.hidden=false;tip.style.left=xx(i)>W/2?'4px':'auto';tip.style.right=xx(i)>W/2?'auto':'4px';tip.textContent=new Date(b.t).toISOString().slice(0,16).replace('T',' ')+' UTC\nO   '+px(b.o)+'\nH   '+px(b.h)+'\nL   '+px(b.l)+'\nC   '+px(b.c)+'\nVol   '+fmt(b.v,1)}}
const pen=setupSketch();new ResizeObserver(()=>draw()).observe(by('canvasbox'))
toggleTheme(true)
fetch('snapshot.json').then(r=>r.json()).then(j=>{archive=j;for(let s of base)cache[s]=build(s,j[s+'1Dutc'],j[s+'4H'],true)}).catch(()=>{}).finally(refresh)
document.fonts.ready.then(()=>draw())
