import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import os from 'node:os'
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dugum-test-'))
const mock=path.join(tmp,'mock.mjs')
fs.writeFileSync(mock,`globalThis.fetch=async(url,{body,signal})=>{
 const data=JSON.parse(body)
 if(data.input?.endsWith('cancel-test'))await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('cancel'))))
 if(data.input?.endsWith('bad-test'))return Response.json({output:[{content:[{text:'{"note":"truncated'}]}]})
 if(data.input?.endsWith('değiştir')&&(data.model!=='custom-test'||!data.input.includes('language of the latest user message')))throw Error('model or language missing')
 const note=data.input?'ilk karar':data.messages[0].content.includes('ilk karar')?'devralındı':'eksik'
 const content=JSON.stringify({note,files:[{id:'main.js',description:'ana giriş',code:'// updated'}]})
 return Response.json({output:[{content:[{text:content}]}],choices:[{message:{content}}]})
}`)
const proc=spawn(process.execPath,['--import','./mock.mjs',path.join(import.meta.dirname,'test-server.mjs'),'--test'],{cwd:tmp,env:{...process.env,LOCALAPPDATA:tmp}})
proc.stderr.pipe(process.stderr)
try{
 const url=new URL(String((await once(proc.stdout,'data'))[0]).trim())
 const project=path.join(tmp,'örnek')
 fs.mkdirSync(project)
 const file=path.join(project,'main.js')
 fs.writeFileSync(file,"import './utils.js'")
 fs.writeFileSync(path.join(project,'utils.js'),'// yardımcı')
 fs.writeFileSync(path.join(project,'a.luau'),'require(script.Parent.B)')
 fs.writeFileSync(path.join(project,'B.luau'),'return {}')
 async function call(op,data={}){
 const res=await fetch(url,{method:'POST',headers:{Authorization:url.hash.slice(1),Origin:url.origin},body:JSON.stringify({op,project,path:project,ids:['main.js'],keys:{Gemini:'mock',Astra:'mock'},...data})})
 const r=await res.json()
 if(r.error)throw Error(r.error)
 return r.value
 }
 const chat={ids:[],project:'',text:'Merhaba'}
 assert.deepEqual(await call('ask',{...chat,by:'Astra'}),[])
 await call('ask',{...chat,by:'Gemini'})
 assert.match((await call('state')).events.at(-1).text,/devralındı/)
 await assert.rejects(call('apply',chat))
 const s=await call('open')
 assert.equal(s.events.length,0)
 await call('note',{ids:[],text:'proje sohbeti'})
 assert.equal(s.nodes.length,4)
 assert.deepEqual(s.nodes.find(x=>x.id==='main.js').links,['utils.js'])
 assert.deepEqual(s.nodes.find(x=>x.id==='a.luau').links,['B.luau'])
 fs.writeFileSync(path.join(project,'new.ts'),"const load = import('./utils.js')")
 fs.writeFileSync(path.join(project,'empty.ts'),'')
 const scanned=(await call('state')).nodes
 assert.deepEqual(scanned.find(x=>x.id==='new.ts').links,['utils.js'])
 assert.deepEqual(scanned.find(x=>x.id==='empty.ts').links,[])
 await call('role',{by:'Codex',role:'Designer'})
 assert.equal((await call('state')).roles.Designer,'Codex')
 const invalid=await call('check',{drafts:[{id:'main.js',code:'let a = ;'}]})
 assert.ok(invalid[0].includes('✗'))
 await call('assign',{by:'Codex'})
 await call('note',{text:'kalıcı'})
 assert.equal((await call('open')).events.at(-1).text,'kalıcı')
 await call('model',{role:'Lead',by:'Antigravity',model:'claude-opus-5-5-high'})
 await call('model',{role:'Developer',by:'Antigravity',model:'gemini-4-neon-high'})
 const {picks}=await call('state')
 assert.equal(picks['Lead|Antigravity'],'claude-opus-5-5-high')
 assert.equal(picks['Developer|Antigravity'],'gemini-4-neon-high')
 const [change]=await call('ask',{by:'Astra',model:'custom-test',text:'değiştir'})
 await assert.rejects(call('ask',{by:'Astra',text:'bad-test'}),/Incomplete/)
 assert.deepEqual((await call('open')).recovered,[change])
 const pending=assert.rejects(call('ask',{by:'Astra',text:'cancel-test'}),/Stopped/)
 await new Promise(resolve=>setTimeout(resolve,150))
 await call('cancel')
 await pending
 assert.deepEqual((await call('open')).recovered,[change])
 await call('ask',{by:'Gemini',text:'incele'})
 assert.match((await call('state')).events.at(-1).text,/devralındı/)
 assert.equal(fs.readFileSync(file,'utf8'),change.old)
 fs.writeFileSync(file,'changed')
 await assert.rejects(call('autoApply',{drafts:[change]}),/Conflict/)
 await assert.rejects(call('apply',change),/değişmiş/)
 fs.writeFileSync(file,change.old)
 await assert.rejects(call('autoApply',{drafts:[{...change,code:'const =;'}]}),/✗/)
 const extra={...change,id:'utils.js',rev:'wrong'}
 await assert.rejects(call('autoApply',{ids:['main.js','utils.js'],drafts:[change,extra]}),/Conflict/)
 assert.equal(fs.readFileSync(file,'utf8'),change.old)
 assert.deepEqual((await call('autoApply',{drafts:[change]})).applied,['main.js'])
 assert.equal(fs.readFileSync(file,'utf8'),change.code)
 assert.deepEqual((await call('open')).recovered,[])
 await assert.rejects(call('read',{ids:['../mock.mjs']}))
 console.log('OK: scan, Luau, JS, notes, handoff, conflict, apply, scope')
}finally{proc.kill()}

