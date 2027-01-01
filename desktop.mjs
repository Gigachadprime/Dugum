import {app,BrowserWindow,Menu,ipcMain,dialog,session} from 'electron'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {api,selectAgy} from './main.mjs'

const file=path.join(import.meta.dirname,'index.html')
const url=pathToFileURL(file).href
let win
if(app.isPackaged)app.setPath('userData',path.join(app.getPath('appData'),'Dugum-1.6.0'))
app.setAppUserModelId('local.dugum.desktop')
if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',()=>{if(win?.isMinimized())win.restore();win?.focus()})
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(async()=>{
 Menu.setApplicationMenu(null)
 session.defaultSession.setPermissionRequestHandler((_wc,_permission,done)=>done(false))
 session.defaultSession.setPermissionCheckHandler(()=>false)
 win=new BrowserWindow({
  width:1480,height:930,minWidth:990,minHeight:690,backgroundColor:'#0c1018',
  webPreferences:{preload:path.join(import.meta.dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webviewTag:false,devTools:!app.isPackaged}
 })
 const wc=win.webContents
 wc.setWindowOpenHandler(()=>({action:'deny'}))
 wc.on('will-navigate',event=>event.preventDefault())
 wc.on('context-menu',(_,p)=>{
  const tr=wc.getTitle().includes('Proje atlası')
  const rows=[]
  if(p.isEditable)rows.push({role:'undo',label:tr?'Geri al':'Undo'},{role:'redo',label:tr?'Yinele':'Redo'},{type:'separator'},{role:'cut',label:tr?'Kes':'Cut'})
  if(p.isEditable||p.selectionText)rows.push({role:'copy',label:tr?'Kopyala':'Copy'})
  if(p.isEditable)rows.push({role:'paste',label:tr?'Yapıştır':'Paste'},{role:'selectAll',label:tr?'Tümünü seç':'Select all'})
  if(rows.length)Menu.buildFromTemplate(rows).popup({window:win})
 })
 ipcMain.handle('dugum:request',async(event,data)=>{
  if(event.sender!==wc||event.senderFrame!==wc.mainFrame||event.senderFrame.url!==url)throw Error('Invalid frame')
  if(data.op==='selectAgy'){
   const {filePaths}=await dialog.showOpenDialog(win,{title:'Antigravity CLI · agy.exe',properties:['openFile'],filters:[{name:'Antigravity CLI',extensions:['exe']}]})
   if(filePaths[0])selectAgy(filePaths[0])
   return api({op:'agyPath'})
  }
  if(data.op==='pick'||data.op==='file'){
   const folder=data.op==='pick'
   const {filePaths}=await dialog.showOpenDialog(win,{properties:[folder?'openDirectory':'openFile']})
   const f=filePaths[0]
   return folder?f||'':f?{path:path.dirname(f),id:path.basename(f)}:null
  }
  return api(data)
 })
 await win.loadFile(file)
 }).catch(e=>{console.error(e);app.exit(1)})
}

