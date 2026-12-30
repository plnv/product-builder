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
 #screen{position:relative;background:#141820;border-radius:16px;overflow:hidden}
 #remote{width:100%;display:block;max-height:32dvh;min-height:145px}
 #local{position:absolute;width:26%;bottom:8px;right:8px;border-radius:9px;transform:scaleX(-1)}
 #actions{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
 #actions button{font-size:13px;padding:8px 12px}
 #end,#actions [aria-pressed=true]{background:#b12d3a}
 #info{font-weight:600}
 </style><button id="open">${admin?'Inbox':ru?'Написать Евгению':'Chat with Evgeny'}</button>
 <section hidden><header><strong>${admin?'Inbox':ru?'Евгений Пальянов':'Evgeny Palyanov'}</strong><button aria-label="Close">×</button></header>
 <p role="status"></p><div id="info" role="status"></div>
 <div id="screen" hidden><video id="remote" playsinline autoplay controls></video><video id="local" playsinline autoplay muted></video></div>
 <div id="actions"><button id="dial" disabled>${ru?'Видеозвонок':'Video call'}</button><button id="answer" hidden>Принять</button><button id="mute" hidden>${ru?'Без звука':'Mute'}</button><button id="cam" hidden>${ru?'Без видео':'Hide video'}</button><button id="end" hidden></button></div>
 <details id="metrics" hidden open style="margin:12px 0"><summary style="cursor:pointer;font-weight:bold">Посещаемость</summary><div id="numbers" style="white-space:pre-line;font-size:14px;line-height:1.55;max-height:36dvh;overflow:auto"></div></details><div id="feed" aria-live="polite"></div><form><textarea maxlength="700" required rows="2" aria-label="Message"></textarea><button disabled aria-label="Send">↑</button></form>
 <p><a href="https://t.me/plnv1" target="_blank" rel="noopener">Telegram · @plnv1 ↗</a></p></section>`
 const get=s=>ui.querySelector(s),open=get('#open'),box=get('section'),status=get('p'),feed=get('#feed'),input=get('textarea'),send=get('form button')
 let ws,to,pending
 const tr=(r,e)=>ru?r:e
 const dial=get('#dial'),answer=get('#answer'),end=get('#end'),mute=get('#mute'),cam=get('#cam'),local=get('#local'),remote=get('#remote'),info=get('#info')
 let call=null,online=false,relay=false
 input.placeholder=tr('Ваше сообщение…','Your message…')
 function controls(){
  dial.hidden=admin||!!call
  dial.disabled=!online
  answer.hidden=call?.phase!=='incoming'
  end.hidden=!call
  end.textContent=answer.hidden?tr('Завершить','End'):tr('Отклонить','Decline')
  mute.hidden=cam.hidden=get('#screen').hidden=!call?.stream
 }
 function signal(kind,sdp){
  if(ws?.readyState===1)ws.send(JSON.stringify({call:kind,id:call?.id,sdp}))
 }
 function hangup(reason='',notify=true){
  const old=call
  if(!old)return
  if(notify&&old.id)signal('end')
  call=null
  clearTimeout(old.timeout)
  old.pc?.close()
  old.stream?.getTracks().forEach(t=>t.stop())
  local.srcObject=remote.srcObject=null
  info.textContent=reason
  controls()
 }
 function begin(phase,id){
  call={phase,id,timeout:setTimeout(()=>hangup(tr('Нет ответа','No answer')),30000)}
  controls()
 }
 function toggle(kind,button){
  const track=call?.stream?.getTracks().find(t=>t.kind===kind)
  if(track){track.enabled=!track.enabled;button.setAttribute('aria-pressed',String(!track.enabled))}
 }
 mute.onclick=()=>toggle('audio',mute)
 cam.onclick=()=>toggle('video',cam)
 dial.onclick=()=>{
  if(!online||call)return
  begin('outgoing')
  info.textContent=tr('Вызываю Евгения…','Calling Evgeny…')
  count('call');signal('ring')
 }
 end.onclick=()=>hangup(tr('Вызов завершён','Call ended'))
 addEventListener('pagehide',()=>hangup())
 async function describe(c,type){
  const pc=c.pc
  await pc.setLocalDescription(type==='offer'?await pc.createOffer():await pc.createAnswer())
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const timer=setTimeout(resolve,5000)
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}
  })
  if(call===c)signal(type,pc.localDescription.sdp)
 }
 async function startVideo(c){
  c.phase='connecting'
  clearTimeout(c.timeout)
  c.timeout=setTimeout(()=>hangup(tr('Не удалось соединиться','Could not connect')),45000)
  controls()
  info.textContent=tr('Подключение камеры и микрофона…','Connecting camera and microphone…')
  const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:true})
  if(call!==c){stream.getTracks().forEach(t=>t.stop());return}
  c.stream=stream
  const pc=c.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
  for(const track of stream.getTracks()){
   pc.addTrack(track,stream)
   track.onended=()=>{if(call===c)hangup(tr('Устройство отключено','Device disconnected'))}
  }
  local.muted=true;local.srcObject=stream
  mute.setAttribute('aria-pressed','false');cam.setAttribute('aria-pressed','false')
  controls()
  info.textContent=tr('Устанавливаю соединение…','Connecting…')
  pc.ontrack=event=>{if(call===c)remote.srcObject=event.streams[0]}
  pc.onconnectionstatechange=()=>{
   if(call!==c)return
   if(pc.connectionState==='connected'){
    clearTimeout(c.timeout)
    info.textContent=tr('Видеозвонок','Video call')
   }
   if(pc.connectionState==='failed')hangup(tr('Связь прервалась','Connection failed'))
  }
  if(admin)signal('accept')
  else await describe(c,'offer')
 }
 function failedVideo(c){
  if(c===call)hangup(tr('Проверьте доступ к камере, микрофону и сети','Check camera, microphone and network access'))
 }
 answer.onclick=()=>{
  const c=call
  if(c?.phase==='incoming')startVideo(c).catch(()=>failedVideo(c))
 }
 async function receiveVideo(m){
  if(m.call==='ring'&&admin&&!call){
   begin('incoming',m.id)
   info.textContent='Входящий видеозвонок · '+m.from.slice(0,8)
   box.scrollTop=0
   return
  }
  if(m.call==='ringing'&&!call){ws.send(JSON.stringify({call:'end',id:m.id}));return}
  const c=call
  if(!c)return
  if(m.call==='busy')return hangup(tr('Занято. Попробуйте позже','Busy. Try later'),false)
  if(m.call==='ringing'){c.id=m.id;return}
  if(c.id!==m.id)return
  try{
   if(m.call==='end')return hangup(tr('Вызов завершён','Call ended'),false)
   if(m.call==='accept'&&!admin)return await startVideo(c)
   if(m.call==='offer'||m.call==='answer'){
    await c.pc.setRemoteDescription({type:m.call,sdp:m.sdp})
    if(call===c&&m.call==='offer')await describe(c,'answer')
   }
  }catch{failedVideo(c)}
 }
 controls()

 function line(text){const p=document.createElement('p');p.textContent=text;feed.append(p);feed.scrollTop=feed.scrollHeight;return p}
 function offline(){send.disabled=true;status.textContent=ru?'Сейчас вне чата. Напишите в Telegram.':'Offline. Reach me on Telegram.'}
 get('header button').onclick=()=>{hangup();online=false;info.textContent="";controls();ws?.close();ws=null;open.hidden=false;box.hidden=true}
 open.onclick=()=>{
  const once=ticket;ticket=null
  const key=admin&&!once?prompt('Admin key'):null
  if(admin&&!key&&!once)return
  count('chat');open.hidden=true;box.hidden=false;send.disabled=true
  status.textContent='…';pending=null;to=null
  const s=ws=new WebSocket('wss://'+host+'/chat')
  s.onopen=()=>s.send(JSON.stringify(once?{ticket:once}:admin?{key}:{hello:true}))
  s.onclose=()=>{if(s===ws){online=false;hangup("",false);controls();send.disabled=true;status.textContent=ru?'Нет связи с чатом. Напишите в Telegram.':'Connection lost. Reach me on Telegram.'}}
  s.onmessage=e=>{
   if(s!==ws)return
   const m=JSON.parse(e.data)
   if(m.call)return receiveVideo(m)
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
    controls()
    if(!online&&!relay)return offline()
    send.disabled=!!pending
    status.textContent=relay
     ? tr('Я получу сообщение в Telegram. Оставьте чат открытым для ответа или укажите контакт для связи.','I’ll receive your message in Telegram. Keep this chat open for my reply or leave a way to reach you.')
     : tr('В сети · диалог до закрытия окна','Online · session only')
   }
   if(m.text){
    const p=line((admin?m.from.slice(0,8):tr('Евгений','Evgeny'))+' · '+m.text)
    if(admin){const btn=document.createElement('button');btn.textContent='Ответить';btn.onclick=()=>{to=m.from;status.textContent='→ '+to.slice(0,8);send.disabled=false;input.focus()};p.append(btn)}
   }
   if((m.sent||m.failed)&&pending){
    line(m.sent?'✓ '+(to?to.slice(0,8)+' · ':'')+pending:tr('Не доставлено. Попробуйте позже.','Not delivered. Please try again later.'))
    if(m.sent&&input.value.trim()===pending)input.value=''
    pending=null
    send.disabled=!(admin||online||relay)
   }
  }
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
