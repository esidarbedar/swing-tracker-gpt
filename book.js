// Linear USDT positions. Quantity is always measured in units of the base asset.
function instrument(t){return t.sym+'-USDT'+(t.fut?'-SWAP':'')}
function ledger(t,price){
 let q=0,avg=0,real=0,fees=0,basis=0,dir=t.short?-1:1
 for(const f of t.fills){
  const cost=f.qty*f.price*f.fee/100
  if(f.buy){
   avg=(avg*q+f.price*f.qty)/(q+f.qty);q+=f.qty;basis+=f.qty*f.price/t.lev
  }else{
   real+=dir*(f.price-avg)*f.qty
   q=q===f.qty?0:q-f.qty
  }
  fees+=cost
 }
 const floating=q?dir*(price-avg)*q:0
 const net=real+floating-fees+t.funding
 const stopNet=real+dir*(t.stop-avg)*q-fees+t.funding-q*t.stop*t.fee/100
 const be=q?(avg*dir+(fees-t.funding-real)/q)/(dir-t.fee/100):0
 return {q,avg,real,fees,floating,net,basis,roi:100*net/basis,be,stopNet}
}
function guard(ok,msg='مقادیر معامله را بررسی کنید.'){if(!ok)throw new Error(msg)}
function positive(x){return Number.isFinite(x)&&x>0&&x<1e15}
function modify(b,a){
 const now=Date.now()
 if(a.op==='add'){
  const {sym,fut,short,lev,stop,targets,fee,price,qty,time,funding}=a
  guard(typeof sym==='string'&&/^[A-Z0-9]{1,16}$/.test(sym)&&typeof fut==='boolean'&&typeof short==='boolean'&&(fut||!short&&lev===1))
  guard(positive(qty)&&positive(price)&&Number.isFinite(fee)&&fee>=0&&fee<=5&&lev>=1&&lev<=125&&Number.isFinite(lev)&&Number.isFinite(funding)&&(fut||funding===0))
  guard(positive(time)&&time<=now+60000,'زمان ورود باید در گذشته باشد.')
  guard(positive(stop)&&(short?stop>price:stop<price),'حد ضرر اولیه باید سمت زیان قیمت ورود باشد.')
  guard(Array.isArray(targets)&&targets.length>=1&&targets.length<=3&&targets.every((x,i)=>positive(x)&&(x-(targets[i-1]||price))*(short?-1:1)>0),'اهداف را به ترتیب و در سمت سود ثبت کنید.')
  const plan=a.plan||{}
  b.trades.unshift({id:crypto.randomUUID(),sym,fut,short,lev,stop,initial:stop,targets,fee,time,funding,note:String(a.note||'').slice(0,300),
   plan:{name:String(plan.name||'دستی').slice(0,70),details:String(plan.details||'').slice(0,550)},fills:[{buy:true,price,qty,fee,time}],hits:[],events:[],changes:[],watchFrom:now})
  return
 }
 const t=b.trades.find(i=>i.id===a.id)
 guard(t&&ledger(t,0).q>0,'معامله باز پیدا نشد.')
 const q=ledger(t,0).q
 if(a.op==='edit'){
  guard(positive(a.stop)&&Number.isFinite(a.funding)&&(t.fut||a.funding===0))
  guard(Array.isArray(a.targets)&&a.targets.length>0&&a.targets.length<=3&&a.targets.every((v,i)=>positive(v)&&(v-(a.targets[i-1]||a.stop))*(t.short?-1:1)>0),'ترتیب حد ضرر و هدف‌ها درست نیست.')
  t.changes.push({time:now,stop:t.stop,targets:t.targets,funding:t.funding})
  t.stop=a.stop;t.funding=a.funding;t.targets=a.targets;t.watchFrom=now
 }else{
  guard(['increase','reduce','close'].includes(a.op))
  const qty=a.op==='close'?q:a.qty,price=a.price,fee=a.fee
  guard(positive(qty)&&positive(price)&&Number.isFinite(fee)&&fee>=0&&fee<=5)
  guard(a.op==='increase'||qty<=q+q*1e-10,'مقدار خروج بیشتر از مانده معامله است.')
  const amount=a.op!=='increase'&&Math.abs(q-qty)<q*1e-10?q:qty
  t.fills.push({buy:a.op==='increase',price,qty:amount,fee,time:now})
  if(!ledger(t,0).q)t.closed=now
 }
}
function observe(t,quote,now=Date.now()){
 if(t.closed)return []
 const sign=t.short?-1:1,added=[]
 const emit=(key,title,detail,priority)=>{
  if(t.hits.includes(key))return
  const ev={id:crypto.randomUUID(),key,title,detail,priority,time:now,price:quote?.price||null}
  t.hits.push(key);t.events.unshift(ev);added.push(ev)
 }
 if(!quote||!positive(quote.price)||Math.abs(quote.ts-now)>90000){
  if(!t.offline){t.offline=now;emit('data'+now,'وقفه در پایش','قیمت تازه دریافت نشد. وضعیت را در صرافی بررسی کنید.',3)}
  return added
 }
 t.offline=0;t.quote={price:quote.price,ts:quote.ts}
 const l=ledger(t,quote.price)
 t.best=Math.max(t.best??l.net,l.net);t.worst=Math.min(t.worst??l.net,l.net)
 const adverse=t.short?quote.high:quote.low,favourable=t.short?quote.low:quote.high
 if(((adverse??quote.price)-t.stop)*sign<=0)emit('sl'+t.stop,'حد ضرر لمس شد','اجرای حد ضرر '+t.stop+' و مانده موقعیت را فوراً در صرافی بررسی کنید.',4)
 t.targets.forEach((v,i)=>{
  if(((favourable??quote.price)-v)*sign>=0)emit('tp'+v,'هدف '+(i+1)+' لمس شد','قیمت هدف '+v+' بود. '+(t.targets.length===3?['خروج ۴۰٪ و انتقال حد ضرر به سربه‌سر را بررسی کنید.','خروج ۳۵٪ و انتقال حد ضرر به هدف اول را بررسی کنید.','بسته شدن مانده را بررسی کنید.'][i]:'اجرای خروج را مطابق برنامه بررسی کنید.'),2)
 })
 if(now-t.time>=14*86400000&&!t.hits.some(k=>k.startsWith('tp')))emit('time','بازبینی زمانی','۱۴ روز از ورود گذشته و در پایش هدفی ثبت نشده است. ادامه معامله را بررسی کنید.',1)
 if(l.net>0&&t.best>0&&l.net<=t.best*.5&&t.best>=.02*l.basis)emit('giveback','بیش از نصف سود برگشته','حجم باقی‌مانده و حد ضرر را بازبینی کنید.',1)
 return added
}
