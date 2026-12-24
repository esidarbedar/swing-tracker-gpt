let showTrade=true
function chartTrade(){
 const d=ds(),s=setups(d)[pick]
 return s&&showTrade&&s.expiryT>Date.now()&&Date.now()-d.now<900000?s:null
}
function renderTrade(d,list){
 const root=by('tradeOverlay'),s=list[pick]
 const valid=s&&s.expiryT>Date.now()&&Date.now()-d.now<900000
 by('plot').classList.toggle('tradeActive',!!chartTrade())
 if(!valid){
 root.innerHTML=d?.an&&!d.old?'<small>'+(s?'برای نمایش سطوح، قیمت را به‌روز کنید.':'برای این ارز در بازار انتخابی ستاپی وجود ندارد.')+'</small>':''
 return
 }
 const choices=list.map((v,i)=>'<option value="'+i+'" '+(i===pick?'selected':'')+'>'+types[v.type]+' · '+(v.side==='long'?'خرید':'فروش')+' ('+v.score+'/100)</option>').join('')
 root.innerHTML='<div class="tradeRow"><label>ستاپ <select aria-label="ستاپ روی نمودار" onchange="pick=Number(this.value);showTrade=true;render()">'+choices+'</select></label><small>'+decision(s,d).title+'</small><button aria-pressed="'+showTrade+'" onclick="showTrade=!showTrade;render()">'+(showTrade?'پنهان کردن سطوح':'نمایش سطوح')+'</button></div>'+
 (showTrade?'<div class="tradeLevels">'+[['ناحیه ورود',s.zone.map(x=>px(x)).join(' – '),'entry'],['SL',px(s.stop),'dn'],...s.tps.map((v,i)=>['TP'+(i+1),px(v),'up'])].map(([k,v,c],i)=>'<span class="'+c+'" tabindex="0" data-word="'+(i===0?'ناحیه ورود':i===1?'حد ضرر':'هدف')+'" title="'+(i===0?'میانگین ورود '+px(s.entry):i===1?'حد ضرر':'هدف '+(i-1)+' · '+['۴۰٪','۳۵٪','۲۵٪'][i-2])+'">'+k+' <bdi>'+v+'</bdi></span>').join('')+'</div>':'')
}
function priceTags(s,price,yy,H){
 const rows=[['SL',s.stop,'#cc394e'],['AVG',s.entry,'#7951ce'],...s.tps.map((v,i)=>['TP'+(i+1),v,'#007f64']),['NOW',price,'#2b62cd']]
 const tags=rows.map(([name,value,color])=>({name,value,color,y:yy(value)})).filter(t=>t.y>=9&&t.y<=H-36).sort((a,b)=>a.y-b.y)
 const gap=Math.min(23,(H-94)/5)
 let prev=10-gap
 for(const t of tags){t.pos=Math.max(t.y,prev+gap);prev=t.pos}
 let next=H-80+gap
 for(const t of tags.slice().reverse()){t.pos=Math.min(t.pos,next-gap);next=t.pos}
 return tags
}
function shadeTrade(ctx,s,yy,end){
 const [low,high]=s.zone
 const band=(a,b,color)=>{ctx.fillStyle=color;ctx.fillRect(0,yy(Math.max(a,b)),end,Math.max(1,Math.abs(yy(a)-yy(b))))}
 const buy=s.side==='long'
 band(s.stop,buy?low:high,'rgba(222,65,87,.10)')
 band(buy?high:low,s.tps[2],'rgba(11,175,134,.10)')
 band(low,high,'rgba(133,89,236,.20)')
 ctx.setLineDash([]);ctx.strokeStyle='rgba(133,89,236,.55)';ctx.lineWidth=1
 for(let v of s.zone){ctx.beginPath();ctx.moveTo(0,yy(v));ctx.lineTo(end,yy(v));ctx.stroke()}
}
function drawTags(ctx,tags,end,W,line){
 ctx.save();ctx.direction='ltr'
 for(const t of tags){
 const now=t.name==='NOW',w=W-end-10,x=end+9
 line(0,t.y,end,t.y,t.color,now?1.65:1.2,now?[]:t.name==='AVG'?[3,3]:[7,4])
 line(end,t.y,x,t.pos,t.color,1)
 ctx.fillStyle=t.color;ctx.beginPath();ctx.roundRect(x,t.pos-9,w,18,4);ctx.fill()
 ctx.fillStyle='white';ctx.font='bold '+(W<490?10:11)+'px Arial';ctx.textAlign='left';ctx.fillText(t.name,x+4,t.pos+3.7)
 ctx.textAlign='right';ctx.fillText(px(t.value),W-5,t.pos+3.7,w-35)
 }
 ctx.restore()
}
