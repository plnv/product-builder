const host=new URL(import.meta.url).searchParams.get('host')
if(!host||!/^plnv-live\.[a-z0-9-]+\.workers\.dev$/.test(host))throw Error('Missing endpoint')
const lake=location.pathname.includes('plnv-canvas'),page=lake?'lake':'portfolio'
let ticket=location.hash.match(/^#inbox=([a-f0-9-]{36})$/)?.[1]
const admin=!!ticket||location.hash==='#inbox'
if(ticket)history.replaceState(null,'',location.pathname+location.search+'#inbox')
function count(type){
 if(!admin&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl)fetch('https://'+host+'/event',{method:'POST',body:page+'.'+type,keepalive:true,referrerPolicy:'origin',credentials:'omit'}).catch(()=>{})
}
function source(){
 const tags=['hh','habr','setka','github','telegram','linkedin','youtube','getmatch','medium','instagram','tiktok','email']
 const tag=new URLSearchParams(location.search).get('utm_source')?.toLowerCase()
 if(tags.includes(tag))return tag
 if(!document.referrer)return 'direct'
 try{
  const h=new URL(document.referrer).hostname
  if(h===location.hostname)return 'internal'
  const domains={'hh.ru':'hh','habr.com':'habr','setka.ru':'setka','github.com':'github','t.me':'telegram','telegram.org':'telegram','linkedin.com':'linkedin','lnkd.in':'linkedin','youtube.com':'youtube','youtu.be':'youtube','getmatch.ru':'getmatch','medium.com':'medium','instagram.com':'instagram','tiktok.com':'tiktok','google.com':'search','ya.ru':'search','yandex.ru':'search','bing.com':'search'}
  for(const [domain,id] of Object.entries(domains))if(h===domain||h.endsWith('.'+domain))return id
 }catch{}
 return 'other'
}
count('view.'+source())
let elapsed=0
const timer=setInterval(()=>{
 if(document.hidden)return
 if(++elapsed===30)count('engaged')
 if(elapsed===60){clearInterval(timer);count('minute')}
},1000)
document.addEventListener('click',e=>{
 const a=e.composedPath().find(n=>n instanceof HTMLAnchorElement)
 if(a?.href.includes('/plnv-canvas/'))count('demo')
 if(a?.hostname==='github.com')count('github')
 if(a&&/^(mailto:|tel:|https:\/\/t\.me\/)/.test(a.href)){
  count('contact')
  count(a.protocol==='tel:'?'phone':a.protocol==='mailto:'?'email':'telegram')
 }
 if(lake&&e.target.closest('.transport,.modes'))count('demo')
 if(lake&&e.target.closest('.camera'))count('camera')
 if(lake&&e.target.closest('.mic'))count('wind')
})
if(lake){
 let held=false
 document.addEventListener('lakepalm',e=>{
  const active=e.detail?.state==='held'
  if(active&&!held)count('grip')
  held=active
 },true)
}
if(!lake){
 const ru=document.documentElement.lang!=='en'
 const root=document.createElement('aside')
 document.body.append(root)
 const ui=root.attachShadow({mode:'open'})
 ui.innerHTML=`<style>
 :host{position:fixed;bottom:18px;right:18px;z-index:500;font:15px/1.45 system-ui;color:#172135}
 button,a{cursor:pointer;color:#2634ed}button,input,textarea{font:inherit;border:0;border-radius:20px;padding:10px 16px}
 button{background:#2634ed;color:white}button:disabled{opacity:.45}
 section{background:white;border:1px solid #ddd;border-radius:24px;padding:20px;width:min(310px,calc(100vw - 80px));box-shadow:0 12px 60px #10205026}
 header,form{display:flex;gap:8px;align-items:center;justify-content:space-between}
 #feed{overflow:auto;max-height:36dvh;overflow-wrap:anywhere;white-space:pre-wrap}
 input,textarea{background:#f2f4fa;min-width:0;flex:1;resize:none}p{margin:12px 0}
 section{max-height:calc(100dvh - 84px);overflow:auto}
 #history{font-size:12px;color:#535970;margin-top:10px}
 #clear{font:inherit;background:none;color:#2634ed;padding:4px 0;text-decoration:underline}
 #feed p{padding:9px 12px;border-radius:14px;background:#f2f4fa;margin:8px 0;max-width:85%}
 #feed p.mine{background:#2634ed;color:white;margin-left:auto}
 @media(max-width:800px){:host([data-inline]) #open{display:none}}
 </style><button id="open">${admin?'Inbox':ru?'Написать Евгению':'Chat with Evgeny'}</button>
 <section hidden><header><strong>${admin?'Inbox':ru?'Евгений Пальянов':'Evgeny Palyanov'}</strong><button aria-label="Close">×</button></header>
 <p role="status"></p>
 <details id="metrics" hidden open style="margin:12px 0"><summary style="cursor:pointer;font-weight:bold">Посещаемость</summary><div id="numbers" style="white-space:pre-line;font-size:14px;line-height:1.55;max-height:36dvh;overflow:auto"></div></details><div id="feed" aria-live="polite"></div><form><textarea maxlength="700" required rows="2" aria-label="Message"></textarea><button disabled aria-label="Send">↑</button></form>
 <div id="history" hidden><span></span> <button id="clear" hidden></button></div>
 </section>`
 const get=s=>ui.querySelector(s),open=get('#open'),box=get('section'),status=get('p'),feed=get('#feed'),input=get('textarea'),send=get('form button')
 let ws,to,pending
 const tr=(r,e)=>ru?r:e
 let online=false,relay=false
 input.placeholder=tr('Ваше сообщение…','Your message…')
 const storageKey='plnv.product-builder.chat.v1'
 const clear=get('#clear'),notice=get('#history span')
 const title=open.textContent
 const recent=items=>items.filter(m=>m&&Number.isFinite(m.at)&&m.at>Date.now()-7*86400000&&typeof m.mine==='boolean'&&typeof m.text==='string'&&m.text.length<=4096).slice(-100)
 let historyItems=[],persistent=true
 function render(){
  feed.replaceChildren()
  for(const item of historyItems){
   const el=line(item.text)
   el.className=item.mine?'mine':''
   el.title=new Date(item.at).toLocaleString(ru?'ru':'en')
  }
  clear.hidden=!historyItems.length
  notice.textContent=persistent
   ?tr('История за 7 дней в этом браузере.','Last 7 days in this browser.')
   :tr('История доступна только на этой странице.','History is available only on this page.')
 }
 function restore(){
  if(admin)return
  try{
   const stored=JSON.parse(localStorage.getItem(storageKey)||'[]')
   historyItems=recent(Array.isArray(stored)?stored:[])
   if(!historyItems.length)localStorage.removeItem(storageKey)
   else if(historyItems.length!==stored.length)localStorage.setItem(storageKey,JSON.stringify(historyItems))
  }catch{persistent=false}
  render()
 }
 function remember(text,mine){
  if(persistent)restore()
  historyItems=recent([...historyItems,{text,mine,at:Date.now()}])
  try{localStorage.setItem(storageKey,JSON.stringify(historyItems))}catch{persistent=false}
  render()
 }
 if(!admin){
  get('#history').hidden=false
  clear.textContent=tr('Очистить историю','Clear history')
  clear.onclick=()=>{
   if(!confirm(tr('Удалить историю из этого браузера? Копии в Telegram останутся.','Clear this browser’s history? Copies in Telegram will remain.')))return
   try{localStorage.removeItem(storageKey)}catch{persistent=false}
   historyItems=[]
   render()
  }
  restore()
  addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)restore()})
 }
 function line(text){const p=document.createElement('p');p.textContent=text;feed.append(p);feed.scrollTop=feed.scrollHeight;return p}
 function offline(){send.disabled=true;status.textContent=ru?'Сейчас вне чата. Контакты внизу страницы.':'Offline. See contacts below.'}
 get('header button').onclick=()=>{
  if(admin){ws?.close();ws=null}
  open.hidden=false;box.hidden=true
 }
 open.onclick=()=>{
  if(!admin){
   open.textContent=title
   box.hidden=false;open.hidden=true
   if(persistent)restore()
   feed.scrollTop=feed.scrollHeight
   if(ws&&ws.readyState<2)return
  }
  const once=ticket;ticket=null
  const key=admin&&!once?prompt('Admin key'):null
  if(admin&&!key&&!once)return
  count('chat');open.hidden=true;box.hidden=false;send.disabled=true
  status.textContent='…';pending=null;to=null
  const s=ws=new WebSocket('wss://'+host+'/chat')
  s.onopen=()=>s.send(JSON.stringify(once?{ticket:once}:admin?{key}:{hello:true}))
  s.onclose=()=>{if(s===ws){online=relay=false;send.disabled=true;status.textContent=ru?'Нет связи с чатом. Контакты внизу страницы.':'Connection lost. See contacts below.'}}
  s.onmessage=e=>{
   if(s!==ws)return
   const m=JSON.parse(e.data)
   if(m.call)return
   if(admin&&m.stats){
    if(!to)status.textContent='На связи · последние 7 дней, UTC'
    const panel=get('#metrics')
    panel.hidden=false
    const week=new Date(Date.now()-6*86400000).toISOString().slice(0,10)
    const names={direct:'Без источника',internal:'Между сайтами',unknown:'Неизвестно',other:'Прочие',desktop:'Компьютер',mobile:'Телефон',tablet:'Планшет',search:'Поиск',XX:'Неизвестно'}
    const regions=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['ru'],{type:'region'}):null
    const rows=[]
    for(const [id,title] of [['portfolio','Портфолио'],['lake','Озеро']]){
     const total=type=>m.stats.filter(r=>r.day>=week&&r.event===id+'.'+type).reduce((n,r)=>n+r.n,0)
     rows.push(title+'  ·  '+total('view')+' просмотров','30 с — '+total('engaged')+'   /   60 с — '+total('minute'))
     const actions=id==='portfolio'?{demo:'Демо',github:'GitHub',contact:'Контакты',phone:'Телефон',email:'Почта',telegram:'Telegram',chat:'Открытия чата',message:'Сообщения',call:'Вызовы'}:{demo:'Управление',camera:'Кнопка камеры',wind:'Кнопка микрофона',grip:'Захваты паруса'}
     rows.push(Object.entries(actions).map(([k,v])=>v+' '+total(k)).join('  ·  '))
     for(const [dim,label] of Object.entries({country:'Страны',source:'Переходы',device:'Устройства',browser:'Браузеры'})){
      const list=(m.groups||[]).filter(r=>r.event.startsWith(id+'.'+dim+'.')).map(r=>{
       const key=r.event.split('.')[2]
       return (names[key]||(dim==='country'?regions?.of(key):key)||key)+' '+r.n
      })
      rows.push(label+' — '+(list.join(', ')||'ещё нет данных'))
     }
     rows.push('Просмотры по дням (UTC)\n'+m.stats.filter(r=>r.event===id+'.view').map(r=>r.day.slice(5)+'  ·  '+r.n).join('\n'),'')
    }
    get('#numbers').textContent=rows.join('\n')+'Считаем события. Разбивка с 28 декабря, страна по сети, VPN влияет на результат. Обновлено '+new Date().toLocaleTimeString('ru')
    return
   }
   if('online' in m){
    online=!!m.online
    relay=!!m.telegram
    if(!online&&!relay)return offline()
    send.disabled=!!pending
    status.textContent=relay
     ? tr('Я получу сообщение в Telegram. Для ответа оставьте вкладку открытой или укажите контакт.','I’ll receive your message in Telegram. Keep this tab open for my reply or leave a way to reach you.')
     : tr('В сети · оставьте вкладку открытой','Online · keep this tab open')
   }
   if(m.text){
    if(!admin){
     remember(m.text,false)
     if(box.hidden)root.removeAttribute('data-inline')
     if(box.hidden)open.textContent=tr('Новое сообщение · Евгений','New message · Evgeny')
     return
    }
    const p=line(m.from.slice(0,8)+' · '+m.text)
    if(admin){const btn=document.createElement('button');btn.textContent='Ответить';btn.onclick=()=>{to=m.from;status.textContent='→ '+to.slice(0,8);send.disabled=false;input.focus()};p.append(btn)}
   }
   if((m.sent||m.failed)&&pending){
    if(m.sent&&!admin)remember(pending,true)
    else line(m.sent?'✓ '+(to?to.slice(0,8)+' · ':'')+pending:tr('Не доставлено. Попробуйте позже.','Not delivered. Please try again later.'))
    if(m.sent&&input.value.trim()===pending)input.value=''
    pending=null
    send.disabled=!(admin||online||relay)
   }
  }
 }
 if(!admin&&document.getElementById?.('heroChat')){
  root.setAttribute('data-inline','')
  for(const id of ['heroChat','startChat'])document.getElementById(id).addEventListener('click',e=>{
   e.preventDefault()
   if(box.hidden)open.click()
   input.focus()
  })
 }
 get('form').onsubmit=e=>{
  e.preventDefault()
  if(!input.value.trim()||pending||send.disabled||ws.readyState!==1)return
  pending=input.value.trim();send.disabled=true;ws.send(JSON.stringify({text:pending,to}))
 }
 if(admin){
  open.click()
  setInterval(()=>{if(!document.hidden&&ws?.readyState===1)ws.send(JSON.stringify({refresh:true}))},60000)
 }
}
