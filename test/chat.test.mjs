import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const script=readFileSync(new URL('../live.js',import.meta.url),'utf8').replace('import.meta.url',"'https://plnv.github.io/product-builder/live.js?host=plnv-live.plnv-studio.workers.dev'")
function page(lang,localStorage){
 const nodes={},messages=[],el=s=>nodes[s]??={append:p=>messages.push(p.textContent),replaceChildren:()=>messages.length=0}
 let sock
 const noop=()=>{}
 vm.runInNewContext(script,{URL,URLSearchParams,localStorage,confirm:()=>true,location:{pathname:'/product-builder/',hash:''},navigator:{doNotTrack:'1'},document:{documentElement:{lang},addEventListener:noop,body:{append:noop},createElement:()=>({removeAttribute:noop,attachShadow:()=>({querySelector:el})})},setInterval:noop,addEventListener:noop,WebSocket:class{constructor(){sock=this;this.readyState=1}send(m){this.sent=JSON.parse(m)}}})
 el('#open').onclick();sock.onopen()
 const recv=x=>sock.onmessage({data:JSON.stringify(x)})
 return {el,messages,recv}
}
for(const lang of ['ru','en'])test(lang+' visitor history',()=>{
 let data=JSON.stringify([{text:'old',at:Date.now()-8*86400000,mine:true}])
 const storage={getItem:()=>data,setItem:(_,s)=>data=s,removeItem:()=>data=null}
 const {el,recv,messages}=page(lang,storage)
 assert.equal(messages.length,0)
 recv({online:false});assert(el('form button').disabled)
 recv({online:false,telegram:true});assert(!el('form button').disabled)
 el('textarea').value='Test';el('form').onsubmit({preventDefault(){}})
 recv({failed:true});assert.equal(el('textarea').value,'Test');assert.equal(data,null)
 el('form').onsubmit({preventDefault(){}});recv({sent:true})
 el('header button').onclick()
 recv({text:'hello',from:'Evgeny'})
 el('#open').onclick()
 assert.deepEqual(messages,['Test','hello'])
 const next=page(lang,storage)
 assert.deepEqual(next.messages,messages)
 next.el('#clear').onclick()
 assert.equal(page(lang,storage).messages.length,0)
})
test('storage unavailable',()=>{
 const {messages,recv}=page('ru')
 recv({text:'hello'});recv({text:'again'})
 assert.deepEqual(messages,['hello','again'])
})
