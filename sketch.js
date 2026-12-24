function setupSketch(){
 const canvas=by('chart'),bar=by('sketchbar'),note=by('sketchnote'),clamp=(x,l,r)=>Math.min(r,Math.max(l,x))
 const defs={
 select:['انتخاب','M5 3l14 10-7 1-4 7z','داخل نمودار را برای جابه‌جایی و محورها را برای زوم بکشید. دابل‌کلیک روی محور برای بازنشانی.'],
 trend:['خط روند','M6 18L18 6M2 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M18 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0','ابتدا و انتهای خط را مشخص کنید.'],
 channel:['کانال','M2 12L20 3M4 21L22 12M3 16.5L7 14.5M10 13L14 11M17 9.5L21 7.5','دو نقطه برای خط اول و نقطه سوم برای عرض کانال انتخاب کنید.'],
 box:['مستطیل','M3 5h18v14H3z','دو گوشه مقابل را مشخص کنید.'],
 info:['خط اینفو','M3 19L19 3M12 3h7v7M3 12v7h7','دو نقطه را برای سنجش تغییر قیمت، درصد، زمان و حجم انتخاب کنید.'],
 label:['متن','M4 7V4h16v3M12 4v16M8 20h8','برای افزودن یادداشت روی نمودار بزنید.'],
 undo:['واگرد','M9 4L3 10l6 6M3 10h11q7 0 7 8'],
 del:['حذف انتخاب','M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'],
 plus:['بزرگ‌نمایی','M5 12h14M12 5v14'],minus:['کوچک‌نمایی','M5 12h14'],
 reset:['نمای اولیه','M3 4v6h6M3 10a9 9 0 1 1 1 7']
 }
 let key='',shapes=[],undo=[],selected=-1,tool='select',draft=[],ghost=null,g=null,view={},gesture=null,pinch=null,pending=null
 const fingers=new Map(),colors={trend:'#5368f6',channel:'#0a9d9e',box:'#9862e7',info:'#2878dd',label:'#3f51cc'}
 bar.innerHTML=[['select','trend','channel','box','info','label'],['undo','del'],['plus','minus','reset']].map((group,i)=>'<div class="skGroup">'+group.map(k=>{
 const [name,path,tip]=defs[k]
 return '<button data-tool="'+k+'" title="'+name+(tip?' · '+tip:'')+'" aria-label="'+name+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'+(i===0?name:'')+'</button>'
 }).join('')+'</div>').join('')
 const btn=k=>bar.querySelector('[data-tool="'+k+'"]')
 function begin(){
  g=null
  const k='drawings.'+sel+'.'+period
  if(key===k)return
  key=k;shapes=get(k,[]);undo=[];view={};fingers.clear();pinch=null;clear()
 }
 function clear(){tool='select';draft=[];selected=-1;gesture=null;ghost=null}
 function record(old=JSON.stringify(shapes)){undo.push(old);if(undo.length>50)undo.shift()}
 function store(){save(key,shapes)}
 function frame(a,W,H,trade,price){
  const end=W-(trade?(W<490?98:114):70),total=a.length,n=clamp(view.n||Math.max(29,Math.floor(end/10)),Math.min(8,total),total)
  const start=clamp(total-n-(view.back||0),0,total-n),bars=a.slice(start,start+n),step=(end-9)/n,xx=i=>step*(i+.5)+2
  const levels=trade?[price,trade.stop,...trade.tps,...trade.zone]:[]
  const top=Math.max(...levels,...bars.map(x=>x.h)),bottom=Math.min(...levels,...bars.map(x=>x.l)),pad=(top-bottom||1)*.07
  const auto=top-bottom+2*pad,range=view.range??auto,center=view.center??(top+bottom)/2
  const hi=center+range/2,lo=center-range/2,yy=p=>17+(hi-p)/range*(H-100)
  const ix=t=>(t-bars[0].t)/unit,unit=({'1H':3600000,'4H':14400000,'1D':86400000,'1W':604800000})[period]
  const pixel=p=>({x:xx(ix(p.t)),y:yy(p.p)})
  const point=({x,y})=>({t:bars[clamp(Math.floor((x-2)/step),0,n-1)].t,p:hi-(clamp(y,2,H-30)-17)*range/(H-100)})
  g={bars,a,total,start,n,end,step,xx,hi,lo,range,yy,pixel,point,H,unit,auto,center}
  return g
 }
 function update(){
  for(const k in defs)if(defs[k][2])btn(k).setAttribute('aria-pressed',String(tool===k))
  btn('del').disabled=selected<0&&!draft.length;btn('undo').disabled=!undo.length&&!draft.length
  btn('plus').disabled=!g||g.n<=8;btn('minus').disabled=!g||g.n===g.total
  let msg=tool==='channel'&&draft.length===2?'عرض کانال را با نقطه سوم تعیین کنید.':draft.length?'نقطه بعدی را روی نمودار بزنید.':defs[tool][2]
  if(selected>=0)msg='برای ویرایش، دستگیره‌ها یا خود شکل را بکشید.'
  const tail=g.start+g.n===g.total?'':' · تاریخچه'
  const html='<span>'+(tool==='select'&&selected<0?msg:'<b>'+msg+'</b>')+'</span>'+(tool!=='select'?'<button data-do="cancel">لغو</button>':'')+(shapes[selected]?.kind==='label'?'<button data-do="edit">ویرایش متن</button>':'')+'<span>'+g.n.toLocaleString('fa-IR')+' کندل'+tail+'</span>'
  if(note.innerHTML!==html)note.innerHTML=html
  canvas.style.cursor=tool==='select'?'grab':'crosshair'
 }
 function zoom(factor,x=g?.end,base=g){
  if(!base)return
  const n=clamp(Math.round(base.n*factor),Math.min(8,base.total),base.total)
  const fraction=clamp((x-2)/(base.end-9),0,1)
  const start=clamp(Math.round(base.start+(base.n-n)*fraction),0,base.total-n)
  view={...view,n,back:base.total-n-start};draw()
 }
 function remove(){
  if(draft.length)clear()
  else if(selected>=0){record();shapes.splice(selected,1);store();clear()}
  draw()
 }
 function revert(){
  if(draft.length)clear()
  else if(undo.length){shapes=JSON.parse(undo.pop());store();clear()}
  draw()
 }
 bar.onclick=e=>{
  const k=e.target.closest('button')?.dataset.tool;if(!k)return
  if(k==='undo')return revert()
  if(k==='del')return remove()
  if(k==='plus'||k==='minus')return zoom(k==='plus'?.73:1.38)
  clear();if(k==='reset')view={};else tool=k
  draw()
 }
 note.onclick=e=>{if(e.target.dataset.do==='edit')label(shapes[selected].pts[0],selected);if(e.target.dataset.do==='cancel'){clear();draw()}}
 function label(p,i=-1){
  pending={key,p,i};by('labelText').value=shapes[i]?.text||'';by('labelBox').showModal();by('labelText').focus()
 }
 by('labelForm').onsubmit=e=>{
  e.preventDefault();const text=by('labelText').value.trim();if(!text||pending.key!==key)return
  record();const i=pending.i===-1?shapes.length:pending.i
  shapes[i]={kind:'label',pts:[pending.p],text};store();clear();selected=i;by('labelBox').close();draw()
 }
 function add(p){
  if(tool==='label')return label(p)
  if(draft.length===1&&p.t===draft[0].t&&(tool==='channel'||p.p===draft[0].p))return
  draft.push(p);ghost=null
  if(draft.length===(tool==='channel'?3:2)){
   record();shapes.push({kind:tool,pts:draft});store();clear();selected=shapes.length-1
  }
  draw()
 }
 function geom(s){
  const pts=s.pts.map(g.pixel),[a,b,c]=pts,edges=[]
  let fill=[]
  if(b){
   if(s.kind==='box'){
    fill=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}]
    fill.forEach((p,i)=>edges.push([p,fill[(i+1)%4]]))
   }else{
    edges.push([a,b])
    if(c&&b.x!==a.x){
     const dy=c.y-a.y-(b.y-a.y)*(c.x-a.x)/(b.x-a.x)
     const shift=(p,f=1)=>({x:p.x,y:p.y+dy*f})
     fill=[a,b,shift(b),shift(a)];edges.push([shift(a),shift(b)],[shift(a,.5),shift(b,.5)])
    }
   }
  }
  return {pts,edges,fill}
 }
 const boxes=new Map()
 function paint(ctx){
  update();boxes.clear();ctx.save();ctx.beginPath();ctx.rect(0,0,g.end,g.H-25);ctx.clip()
  const all=shapes.slice()
  if(draft.length)all.push({kind:tool,pts:ghost?[...draft,ghost]:draft})
  all.forEach((s,i)=>{
   const {pts,edges,fill}=geom(s),[a,b]=pts,c=colors[s.kind],active=i===selected||i===shapes.length
   ctx.lineWidth=active?2.4:1.8;ctx.strokeStyle=c;ctx.setLineDash([])
   if(fill.length){ctx.beginPath();fill.forEach(p=>ctx.lineTo(p.x,p.y));ctx.closePath();ctx.fillStyle=c+'1c';ctx.fill()}
   edges.forEach(([u,v],j)=>{ctx.beginPath();ctx.setLineDash(s.kind==='channel'&&j===2?[6,4]:[]);ctx.moveTo(u.x,u.y);ctx.lineTo(v.x,v.y);ctx.stroke()})
   ctx.setLineDash([])
   if(s.kind==='label'||s.kind==='info'&&b){
    ctx.font='bold 12px Sahel, Arial';let lines=[]
    if(s.kind==='label'){
     let row=''
     for(const ch of s.text){if(ctx.measureText(row+ch).width>Math.min(230,g.end-24)){lines.push(row);row=''}row+=ch}lines.push(row)
    }else{
     const [u,v]=s.pts,delta=v.p-u.p,sign=delta>0?'+':'',bars=Math.round(Math.abs(v.t-u.t)/g.unit),hrs=Math.abs(v.t-u.t)/3600000
     const vol=g.a.filter(x=>x.t>=Math.min(v.t,u.t)&&x.t<=Math.max(v.t,u.t)).reduce((n,x)=>n+x.v,0)
     lines=[px(u.p)+' → '+px(v.p),sign+fmt(delta,u.p>=1?2:7)+'  ('+sign+fmt(100*delta/u.p)+'%)',bars+' bars  ·  '+(hrs%24===0&&hrs?hrs/24+'d':hrs+'h'),'Vol  '+fmt(vol,2)+' '+sel]
    }
    const w=Math.min(g.end-4,Math.max(...lines.map(l=>ctx.measureText(l).width))+20),h=lines.length*18+10
    const x=clamp((b?(a.x+b.x)/2:a.x)-w/2,2,g.end-w-2),y=clamp((b?(a.y+b.y)/2:a.y)-h-9,2,g.H-28-h)
    if(Math.max(a.x,b?.x??a.x)>=0&&Math.min(a.x,b?.x??a.x)<=g.end&&Math.max(a.y,b?.y??a.y)>=0&&Math.min(a.y,b?.y??a.y)<g.H-25){
     boxes.set(i,{x,y,w,h});ctx.fillStyle=s.kind==='label'?c:'#213353';ctx.beginPath();ctx.roundRect(x,y,w,h,7);ctx.fill()
     ctx.fillStyle='white';ctx.textAlign='center';ctx.direction=s.kind==='info'?'ltr':'rtl'
     lines.forEach((l,j)=>ctx.fillText(l,x+w/2,y+18+j*18,w-12))
    }
   }
   if(active)for(const p of pts){ctx.beginPath();ctx.arc(p.x,p.y,4.7,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.stroke()}
  })
  ctx.restore()
 }
 const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
 function hit(p,r){
  for(let i=shapes.length-1;i>=0;i--){
   const {pts,edges,fill}=geom(shapes[i]),j=pts.findIndex(q=>distance(p,q)<=r)
   if(j>=0)return {i,j}
   const b=boxes.get(i)
   if(b&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h)return {i,j:-1}
   for(const [u,v] of edges){
    const x=v.x-u.x,y=v.y-u.y,k=clamp(((p.x-u.x)*x+(p.y-u.y)*y)/(x*x+y*y||1),0,1)
    if(distance(p,{x:u.x+k*x,y:u.y+k*y})<=r*.75)return {i,j:-1}
   }
   if(fill.length){
    let within=false
    for(let j=0;j<4;j++){const a=fill[j],b=fill[(j+1)%4];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)within=!within}
    if(within)return {i,j:-1}
   }
  }
  return null
 }
 const loc=e=>{const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
 function cancel(){
  if(gesture?.before)shapes=JSON.parse(gesture.before)
  clear();pinch=null;fingers.clear();draw()
 }
 const axis=p=>p.y>=g.H-26?'time':p.x>=g.end?'price':''
 function vertical(base,f,y){
  const range=clamp(base.range*f,base.auto/80,base.auto*30)
  const pivot=clamp((y-17)/(base.H-100),0,1)
  view.center=base.center+(base.range-range)*(.5-pivot)
  view.range=range
  draw()
 }
 canvas.ondblclick=e=>{
  if(!g)return
  const ax=axis(loc(e))
  if(ax==='price'){delete view.range;delete view.center}
  else if(ax==='time'){delete view.n;delete view.back}
  else return
  draw()
 }
 canvas.onpointerdown=e=>{
  if(!g||e.button!==0)return
  const p=loc(e)
  const ax=axis(p)
  canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,p)
  if(fingers.size>=2){
   const [u,v]=fingers.values()
   if(gesture?.before)shapes=JSON.parse(gesture.before)
   gesture=null;pinch={base:g,x:(u.x+v.x)/2,span:Math.max(2,distance(u,v))};return
  }
  if(ax){gesture={ax,p,base:g};ghost=null;draw();return}
  const target=tool==='select'?hit(p,e.pointerType==='touch'?16:9):null
  selected=target?.i??-1
  gesture={p,base:g,point:g.point(p),target,before:target?JSON.stringify(shapes):null,initial:target?shapes[target.i].pts:null,moved:false}
  if(tool!=='select'&&!draft.length&&tool!=='label')ghost=null
  draw()
 }
 canvas.onpointermove=e=>{
  if(!g)return
  const p=loc(e)
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,p)
  if(pinch){
   if(fingers.size===2){const [u,v]=fingers.values();zoom(pinch.span/Math.max(2,distance(u,v)),pinch.x,pinch.base)}
   return
  }
  if(!gesture){
   const ax=axis(p)
   if(ax){ghost=null;draw();canvas.style.cursor=ax==='time'?'ew-resize':'ns-resize';return}
   if(draft.length){ghost=g.point(p);draw()}
   else if(tool==='select'&&e.pointerType!=='touch'&&p.x<g.end){const target=hit(p,8);draw(target?null:p.x);if(target)canvas.style.cursor='move'}
   return
  }
  const m=gesture
  if(!m.moved&&distance(m.p,p)<5)return
  m.moved=true
  if(m.ax){
   if(m.ax==='price')vertical(m.base,Math.exp((p.y-m.p.y)/145),m.base.H/2-33)
   else zoom(Math.exp((p.x-m.p.x)/180),m.base.end,m.base)
   canvas.style.cursor=m.ax==='price'?'ns-resize':'ew-resize'
   return
  }
  const point=m.base.point(p)
  if(tool!=='select'){
   if(tool==='label')return
   if(!draft.length){draft=[m.point];m.started=true}
   ghost=point
  }else if(m.target){
   const {i,j}=m.target,dt=point.t-m.point.t,dp=point.p-m.point.p
   const pts=m.initial.map((q,k)=>j<0||j===k?{t:q.t+dt,p:q.p+dp}:q)
   if(pts.some(q=>q.p<=0||q.t<g.a[0].t||q.t>last(g.a).t))return
   if(shapes[i].kind==='channel'&&pts[0].t===pts[1].t)return
   shapes[i].pts=pts
  }else{
   const b=m.base
   const dy=p.y-m.p.y
   if(view.range!==undefined||Math.abs(dy)>4){
    view.center=b.center+dy*b.range/(b.H-100);view.range=b.range
   }
   view={...view,n:b.n,back:clamp(b.total-b.n-b.start+Math.round((p.x-m.p.x)/b.step),0,b.total-b.n)}
  }
  draw()
 }
 canvas.onpointerup=e=>{
  if(!fingers.delete(e.pointerId))return
  if(pinch){if(!fingers.size)pinch=null;return}
  if(!gesture||!g)return
  const m=gesture;gesture=null
  if(m.ax){draw();return}
  if(tool!=='select'){add(m.base.point(loc(e)));return}
  if(m.target&&m.moved){record(m.before);store()}
  draw()
 }
 canvas.onpointercancel=cancel
 canvas.onpointerleave=()=>{if(!gesture&&!pinch){ghost=null;draw()}}
 canvas.addEventListener('wheel',e=>{
  if(!g||gesture||!e.deltaY)return
  e.preventDefault()
  const p=loc(e),f=e.deltaY>0?1.16:.86
  if(axis(p)==='price')vertical(g,f,p.y)
  else zoom(f,p.x)
 },{passive:false})
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.matches('input,textarea,select'))return
  if(e.key==='Escape'&&(tool!=='select'||selected>=0)){e.preventDefault();cancel()}
  if((e.key==='Delete'||e.key==='Backspace')&&selected>=0){e.preventDefault();remove()}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&(undo.length||draft.length)){e.preventDefault();revert()}
 },true)
 return {begin,frame,paint}
}
