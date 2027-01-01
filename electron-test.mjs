import {app,BrowserWindow,Menu} from 'electron'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dugum-electron-'))
process.env.DUGUM_TEST_DIR=tmp
app.setPath('userData',tmp)
async function smoke(){
try{
 await import('./desktop.mjs')
 await app.whenReady()
 const [win]=BrowserWindow.getAllWindows()
 const wc=win.webContents
 if(wc.isLoadingMainFrame())await new Promise(resolve=>wc.once('did-finish-load',resolve))
 assert.equal(Menu.getApplicationMenu(),null)
 assert.ok(wc.getURL().startsWith('file:'))
 const evaluate=s=>wc.executeJavaScript(s)
 assert.equal(await evaluate('typeof require'),'undefined')
 await evaluate("window.dugum.request({op:'state'})")
 await evaluate("startProject('UI Studio')")
 assert.equal(await evaluate('document.querySelectorAll(".card").length'),1)
 await evaluate("document.getElementById('team').click()")
 assert.equal(await evaluate('document.querySelectorAll("#members select[data-role]").length'),5)
 await evaluate("window.dugum.request({op:'language',text:'tr'}).then(()=>refresh())")
 assert.ok(wc.getTitle().includes('Proje atlası'))
 await evaluate("startProject('Roblox')")
 assert.equal(await evaluate(`(async()=>{
 const calls=[]
 const original=api
 api=async(op,data)=>op==='studios'?[{name:'test',id:'mock'}]:op==='studio'?calls.push(data.ids[0]):original(op,data)
 await afterSave(ids)
 if(!document.querySelector('dialog').open||calls.length)throw Error('Missing target selection')
 $('close').click()
 studioTarget={name:'test',id:'mock'}
 await afterSave(ids)
 changes=[{id:ids[0]}]
 await publish(ids,studioTarget)
 return calls.length
 })()`),2)
 console.log('PASS: Studio prompt, two sync calls, pending draft guard')
 assert.equal(await evaluate(`(async()=>{
 const seen=[]
 const real=api
 changes=[]
 window.confirm=()=>true
 $('msg').value='test'
 let fail=true
 api=async(op,data)=>{
 if(op!=='ask')return real(op,data)
 seen.push(data.role)
 if(data.role==='QA'&&fail){fail=false;throw Error('timeout')}
 return []
 }
 await runTeam()
 const retry=$('recovery button')||document.querySelector('#recovery button')
 await retry.onclick()
 return seen.join(',')
 })()`),'Developer,QA,QA')
 console.log('PASS: failed role retried without rerunning completed work')
 console.log('PASS: native window, IPC, project, team, Turkish')
 app.exit(0)
}catch(e){console.error(e);app.exit(1)}
}
smoke()
