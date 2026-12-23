function decision(s,d){
 const buy=s.side==='long', rising=buy?'صعودی':'نزولی', trigger={
 pullback:'برگشت '+rising+' RSI یا تشکیل کندل برگشتی '+rising+' در نمودار ۴ ساعته',
 retest:buy?'بازگشت قیمت به مقاومت شکسته‌شده و حرکت رو به بالا از آن':'بازگشت قیمت به حمایت شکسته‌شده و رد شدن قیمت از زیر آن',
 sweep:buy?'تثبیت قیمت بالای کف قبلی پس از برگشت':'تثبیت قیمت زیر سقف قبلی پس از برگشت',
 range:buy?'برگشت رو به بالا از کف محدوده ۲۰ روزه':'برگشت رو به پایین از سقف محدوده ۲۰ روزه'
 }[s.type]
 const zone=s.zone.map(x=>px(x)).join(' – '), outside=d.price<s.zone[0]||d.price>s.zone[1]
 let title='صبر کنید',kind='wait',why,action,btn='بررسی نمودار ۴ ساعته',dest='four'
 if(Date.now()>=s.expiryT||Date.now()-d.now>=900000){
 title='داده را تازه کنید';kind='stop';why='بیش از ۱۵ دقیقه از دریافت قیمت گذشته یا اعتبار ستاپ تمام شده است.';action='پیش از بررسی ورود، وضعیت بازار را دوباره دریافت کنید.';dest='refresh';btn='به‌روزرسانی'
 }else if(s.state==='breach'){
 title='از این ورود صرف‌نظر کنید';kind='stop';why='قیمت از سمت نامطلوب ناحیه عبور کرده است.';action='پس از بسته‌شدن روز، داده‌ها را تازه کنید و دنبال ستاپ جدید بگردید.';btn='مشاهده نمودار روزانه';dest='daily'
 }else if(s.state==='watch'||outside){
 why='قیمت فعلاً بیرون ناحیه ورود است.';action='منتظر رسیدن قیمت به محدوده '+zone+' بمانید. سپس شرط الگو را بررسی کنید.';dest='daily';btn='مشاهده نمودار روزانه'
 }else if(s.score<65){
 why='قیمت در ناحیه است، اما امتیاز '+s.score+' از حداقل ۶۵ پایین‌تر است.';action='بعد از بسته‌شدن کندل ۴ ساعته، دکمه به‌روزرسانی را بزنید. اگر امتیاز به ۶۵ رسید، شرط الگو را دوباره بررسی کنید.'
 }else if(s.type==='pullback'&&!s.checks[0].ok&&!s.checks[1].ok){
 why='امتیاز کافی است، اما هنوز نشانه برگشت ۴ ساعته دیده نشده است.';action='پس از بسته‌شدن کندل ۴ ساعته بعدی، تأیید برگشت را دوباره بررسی کنید.'
 }else{
 title='ورود را بررسی کنید';kind='review';why='قیمت داخل ناحیه است و امتیاز به حد نصاب رسیده است.'
 action=(s.type==='pullback'?'نشانه برگشت ثبت شده است. ':'ابتدا شرط الگو را روی نمودار بررسی کنید. اگر برقرار نیست، صبر کنید. ')+'پیش از تصمیم، حد ضرر و حجم را کنترل کنید.'
 if(s.type==='pullback'){btn='بررسی ریسک';dest='risk'}
 }
 return {title,kind,why,action,btn,dest,trigger}
}
function takeStep(dest){
 if(dest==='refresh')return refresh()
 if(dest==='risk')return riskForm()
 choosePeriod(dest==='four'?'4H':'1D');by('plot').scrollIntoView({block:'start',behavior:'smooth'})
}
function canReview(s,d){return decision(s,d).kind==='review'}
function contract(p){
 if(mode!=='futures')return ''
 return '<div class="contract"><small>مبنای ستاپ‌ و سطوح ورود، قیمت اسپات است. قیمت قرارداد ممکن است متفاوت باشد.</small>'+(p&&p!=='pending'?'<div>'+pair('قیمت قرارداد دائمی',num(Number.isFinite(p.last)?px(p.last):'—'))+pair('نرخ فاندینگ',num(fmt(p.rate,4)+'%'))+pair('تعداد قراردادهای باز',num(fmt(p.oi,0)))+'</div>':'<small>'+(p===false?'اطلاعات قرارداد در دسترس نیست.':'در حال دریافت اطلاعات قرارداد…')+'</small>')+'</div>'
}
function decisionCard(s,d,l){
 const a=decision(s,d),buttons=l.map((t,i)=>'<button aria-pressed="'+(i===pick)+'" onclick="pick='+i+';showTrade=true;render()"><span>'+types[t.type]+' <b class="'+(t.side==='long'?'up':'dn')+'">'+(t.side==='long'?'خرید':'فروش')+'</b></span><bdi>'+t.score+'/100</bdi></button>').join('')
 return '<div class="choices">'+buttons+'</div><div class="decision '+a.kind+'" aria-live="polite"><div class="decisionHead"><div class="symbol">'+(a.kind==='wait'?'Ⅱ':a.kind==='stop'?'×':'✓')+'</div><div><small>اقدام بعدی · '+types[s.type]+' '+(s.side==='long'?'خرید':'فروش')+'</small><h2>'+a.title+'</h2></div><button onclick="takeStep(\''+a.dest+'\')">'+a.btn+'</button></div><p>'+a.why+' '+a.action+'</p><div class="condition"><b>شرط الگو</b><span>'+a.trigger+'</span></div><div class="condition"><b>شرط ابطال</b><span>'+esc(s.invalid)+'</span></div></div><div class="criteria">'+['برگشت RSI','کندل برگشتی','حجم هم‌جهت'].map((k,i)=>'<div><span>'+k+'</span><b class="'+(s.checks[i].ok?'up':'muted')+'">'+(s.checks[i].ok?'✓ ثبت شد':'ثبت نشد')+'</b></div>').join('')+'</div><small class="rule">امتیاز ستاپ '+num(s.score+'/100')+' · حداقل بررسی ۶۵ · این سه نشانه بخشی از امتیازند. شرط هر الگو را جدا بررسی کنید.</small>'
}
async function getHour(d,s){
 if(d.H1!==undefined)return
 d.H1=null
 try{d.H1=parse(d.old?archive[s+'1H']:await api('market/candles?instId='+s+'-USDT&bar=1H&limit=300'),3600000,d.old)}
 catch{d.H1=false}
 if(ds()===d&&period==='1H')draw()
}
const glossary={
 'سقف موج':'بالاترین قیمت حرکت قبلی که مدل برای تعیین محدوده اصلاح به کار برده است.',
 'کف موج':'پایین‌ترین قیمت حرکت قبلی که مدل برای تعیین محدوده اصلاح به کار برده است.',
 'انگلف':'بدنه شمع اخیر تمام بدنه شمع مخالف قبل را می‌پوشاند.',
 'پین‌بار':'شمعی با سایه بلند که می‌تواند نشانه پس زده شدن قیمت از یک سطح باشد.',
 'سربه‌سر':'قیمت خروجی که در مدل هزینه‌های ورود و خروج را جبران می‌کند.',
 'تثبیت':'ماندن قیمت در سمت مورد انتظار سطح پس از عبور. واکنش را با کندل بسته‌شده روی نمودار بررسی کنید.',
 'هشدار صعودی':'مرز حرکت رو به بالا برای فعال شدن هشدار اولیه روزانه. این مرز با داده جدید عوض می‌شود.',
 'هشدار نزولی':'مرز حرکت رو به پایین برای فعال شدن هشدار اولیه روزانه. این مرز با داده جدید عوض می‌شود.',
 'قیمت قرارداد دائمی':'آخرین قیمت معامله قرارداد بدون سررسید در OKX، به تتر. ممکن است با قیمت نقدی فرق کند.',
 'نرخ فاندینگ':'پرداخت دوره‌ای میان دو طرف قرارداد. در نرخ مثبت، خریداران به فروشندگان و در نرخ منفی، فروشندگان به خریداران پرداخت می‌کنند. در برآورد سود لحاظ نشده است.',
 'تعداد قراردادهای باز':'تعداد قراردادهایی که هنوز بسته یا تسویه نشده‌اند. به تنهایی جهت بازار را مشخص نمی‌کند.',
 'اسپات':'بازار نقدی دارایی. این بخش تنها فرصت‌های خرید را نشان می‌دهد.',
 'فیوچرز':'قراردادهای مشتقه با امکان بررسی خرید یا فروش. ستاپ این صفحه از قیمت نقدی محاسبه می‌شود.',
 'ستاپ':'مجموعه شرایط یک موقعیت احتمالی شامل الگوی قیمت، محدوده ورود و قواعد خروج.',
 'پولبک':'اصلاح موقت قیمت در مسیر روند. این مدل ناحیه بازگشت ۵۰ تا ۶۱٫۸ درصد موج قبلی را بررسی می‌کند.',
 'بازآزمایی':'بازگشت قیمت به یک سطح شکسته‌شده برای بررسی اینکه سطح جدید حفظ می‌شود یا خیر.',
 'جمع‌آوری نقدینگی':'عبور موقت از سقف یا کف قبلی و برگشت به داخل محدوده.',
 'رنج':'نوسان بین کف و سقف. این الگو واکنش قیمت در دو لبه محدوده ۲۰ روزه را می‌سنجد.',
 'امتیاز ستاپ':'مجموع امتیاز روند، ناحیه، تأیید، سود به زیان و شرایط بازار از ۱۰۰. احتمال موفقیت معامله را نشان نمی‌دهد.',
 'شرط الگو':'واکنش ویژه‌ای که باید پیش از بررسی ورود روی نمودار ببینید. تنها رسیدن به حد نصاب امتیاز کافی نیست.',
 'شرط ابطال':'اگر این اتفاق بیفتد فرض اولیه ستاپ اعتبار خود را از دست می‌دهد. برای موقعیت باز، حد ضرر جداگانه مطرح است.',
 'برگشت RSI':'در ۶ مقدار اخیر چهار‌ساعته برای خرید، RSI زیر ۴۵ رفته و آخرین مقدار نسبت به قبلی بالا رفته است. برای فروش، بالای ۵۵ رفته و سپس افت کرده است.',
 'کندل برگشتی':'آخرین شمع بسته‌شده ۴ ساعته با بدنه پوشاننده شمع قبلی یا سایه بلند در جهت رد قیمت، مطابق جهت ستاپ.',
 'حجم هم‌جهت':'آخرین کندل کامل روزانه هم‌جهت موقعیت بوده و حجم آن دست‌کم ۱٫۱ برابر میانگین ۲۰ روز قبلی است.',
 'EMA':'میانگین متحرک نمایی که به قیمت‌های تازه وزن بیشتری می‌دهد. عدد کنار آن تعداد کندل‌های بازه انتخابی است.',
 'RSI':'شاخص قدرت نسبی از صفر تا صد، برای سنجش شدت رشد و افت اخیر قیمت. به تنهایی مجوز ورود نیست.',
 'ATR':'میانگین دامنه واقعی نوسان با احتساب فاصله از بسته‌شدن قبلی. درصد آن نسبت به قیمت فعلی است.',
 'حمایت':'ناحیه‌ای که قبلاً در آن تقاضا دیده شده است. خط نمودار مرکز نزدیک‌ترین ناحیه روزانه است.',
 'مقاومت':'ناحیه‌ای که قبلاً در آن عرضه دیده شده است. خط نمودار مرکز نزدیک‌ترین ناحیه روزانه است.',
 'تماس':'تعداد دفعاتی که مدل در این محدوده واکنش قیمتی شناسایی کرده است.',
 'روند هفتگی':'جهت اصلی مدل بر اساس هفته‌های کامل. تغییرات هفته جاری پس از پایان هفته در محاسبه وارد می‌شود.',
 'ساختار سوئینگ':'جهت حرکت سقف‌ها و کف‌های محلی روی نمودار روزانه. ممکن است با روند هفتگی متفاوت باشد.',
 'هشدار روزانه':'نشانه اولیه تغییر جهت، با اعتبار حداکثر ۲۸ روز. تأیید هفتگی جداگانه بررسی می‌شود.',
 'سطح ابطال':'مرزی که با بسته‌شدن روز در سمت مخالف آن، هشدار اعتبارش را از دست می‌دهد.',
 'عمر هشدار':'تعداد روزهای سپری‌شده از فعال شدن هشدار.',
 'فشار صعودی':'شدت شواهد حرکت به بالا در مدل روزانه از ۴ امتیاز.',
 'فشار نزولی':'شدت شواهد حرکت به پایین در مدل روزانه از ۴ امتیاز.',
 'خروج هفتگی از نزول':'مرز لازم برای خروج مدل از وضعیت نزولی در پایان هفته بعد. خروج می‌تواند به وضعیت خنثی منجر شود.',
 'تأیید صعود هفتگی':'سطح مورد نیاز برای تأیید وضعیت صعودی با بسته‌شدن هفته بعد، طبق شرایط فعلی مدل.',
 'سوگیری':'جمع‌بندی جهت غالب بر اساس چند معیار روند. جهت تک‌تک ستاپ‌ها ممکن است فرق کند.',
 'جایگاه در بازه داده':'صفر درصد یعنی نزدیک کف و صد درصد یعنی نزدیک سقف تاریخچه موجود.',
 'جهت میانگین‌ها':'برداشت مدل از چیدمان و حرکت میانگین‌های قیمت.',
 'روند بلندمدت':'برآورد جهت حرکت قیمت در تاریخچه موجود. طول داده می‌تواند روی نتیجه اثر بگذارد.',
 'ناحیه ورود':'بازه قیمت مورد نظر مدل به تتر. نزدیک بودن قیمت به آن به تنهایی تأیید معامله نیست.',
 'میانگین ورود':'قیمت مبنای محاسبه حجم و ریسک، با فرض اجرای برنامه ورود.',
 'حد ضرر':'سطح خروج برای محدود کردن زیان. قیمت اجرای واقعی ممکن است متفاوت باشد.',
 'هدف':'قیمت خروج مرحله‌ای. درصد کنار هر هدف، سهم آن از کل حجم اولیه است.',
 'سود به زیان خالص':'نسبت سود احتمالی سه خروج با وزن‌های ۴۰، ۳۵ و ۲۵ درصد به زیان در حد ضرر، پس از هزینه اجرا.',
 'اندازه موقعیت':'مقدار دارایی متناسب با بودجه ریسک، فاصله حد ضرر و محدودیت سرمایه.',
 'مقدار':'تعداد واحد دارایی در برنامه فرضی معامله.',
 'حجم':'ارزش کل موقعیت به تتر پیش از در نظر گرفتن اهرم.',
 'اهرم ایزوله':'ضریب ارزش موقعیت نسبت به وجه تضمین اختصاصی همان معامله.',
 'مارجین':'وثیقه تخمینی مورد نیاز برای موقعیت با اهرم نمایش‌داده‌شده، به تتر.',
 'لیکویید تقریبی':'برآورد قیمت بسته‌شدن اجباری موقعیت. برای رقم دقیق، قوانین و وثیقه حساب صرافی را بررسی کنید.',
 'هزینه اجرا':'برآورد هزینه ورود و خروج به تتر با نرخ تعیین‌شده در تنظیمات.',
 'زیان تخمینی':'زیان برآوردی در صورت اجرای حد ضرر، همراه با هزینه معامله. امکان زیان بیشتر وجود دارد.',
 'سود در سه هدف':'برآورد سود پس از هزینه اجرا در صورت رسیدن به هر سه هدف با سهم‌های تعیین‌شده.',
 'ریسک هر معامله':'درصدی از سرمایه که برای زیان احتمالی یک موقعیت در نظر گرفته‌اید.',
 'هزینه هر سمت':'درصد هزینه برآوردی برای یک بار ورود یا خروج. مدل هر دو سمت را محاسبه می‌کند.',
 'سقف اهرم':'حد بالای ضریب اهرم در محاسبه حجم فیوچرز.',
 'بودجه ریسک':'حاصل ضرب سرمایه در درصد ریسک انتخابی برای یک معامله.',
 'خلاف روند':'جهت ستاپ با روند غالب متفاوت است و مدل بودجه ریسک آن را نصف می‌کند.',
 'بررسی ورود':'قیمت داخل ناحیه و امتیاز دست‌کم ۶۵ است. شرط اختصاصی الگو را نیز بررسی کنید.'
}
const helpBox=document.createElement('div')
helpBox.id='definition';helpBox.hidden=true;helpBox.setAttribute('role','tooltip')
let helpTarget
function hideDef(){
 helpBox.hidden=true;helpTarget?.removeAttribute('aria-describedby');helpTarget=null
}
function showDef(t){
 if(!t)return
 hideDef();helpTarget=t
 const host=t.closest('dialog')||document.body
 host.append(helpBox);helpBox.textContent=glossary[t.dataset.word];helpBox.hidden=false
 t.setAttribute('aria-describedby','definition')
 const r=t.getBoundingClientRect(),w=helpBox.offsetWidth,h=helpBox.offsetHeight
 helpBox.style.left=Math.max(8,Math.min(innerWidth-w-8,(r.left+r.right-w)/2))+'px'
 helpBox.style.top=Math.max(6,r.top>h+12?r.top-h-8:Math.min(innerHeight-h-6,r.bottom+8))+'px'
}
const keyFor=t=>Object.keys(glossary).sort((a,b)=>b.length-a.length).find(k=>t.includes(k))
function annotate(){
 if(!helpTarget?.isConnected)hideDef()
 document.querySelectorAll('.pair>span:first-child,#stats small,#legend span,.criteria span,.condition b,.rule,.choices button span,#marketmode button,#filters button,.block h3,#riskform label,.decisionHead small,.condition span,#contents details p,#contents .callout,.subname:has(.bullmark)').forEach(el=>{
 if(el.dataset.word||el.querySelector('[data-word]'))return
 const key=el.classList.contains('subname')?'ستاپ':keyFor(el.textContent)
 if(!key)return
 if(el.matches('.rule,.condition span,.decisionHead small,#contents details p,#contents .callout')){
  const pattern=new RegExp('('+Object.keys(glossary).sort((a,b)=>b.length-a.length).join('|')+')','g')
  for(const child of [...el.childNodes]){
   if(child.nodeType!==3)continue
   const parts=child.data.split(pattern)
   child.replaceWith(...parts.map((part,i)=>{
    if(i%2===0)return document.createTextNode(part)
    const word=document.createElement('span');word.dataset.word=part;word.tabIndex=0;word.textContent=part;return word
   }))
  }
  return
 }
 el.dataset.word=key
 if(!el.closest('button,label'))el.tabIndex=0
 })
}
document.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')showDef(e.target.closest('[data-word]'))})
document.addEventListener('pointerout',e=>{if(e.pointerType==='mouse'&&helpTarget&&!helpTarget.contains(e.relatedTarget))hideDef()})
document.addEventListener('focusin',e=>showDef(e.target.closest('[data-word]')||e.target.closest('label[data-word]')))
document.addEventListener('focusout',hideDef)
document.addEventListener('click',e=>{
 let t=e.target.closest('[data-word]')
 if(t&&!t.closest('button')&&!e.target.matches('input,select'))showDef(t)
 else hideDef()
},true)
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideDef()})
window.addEventListener('resize',hideDef);document.addEventListener('scroll',hideDef,true)
document.addEventListener('close',hideDef,true)
