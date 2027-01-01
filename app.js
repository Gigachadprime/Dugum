const $=id=>document.getElementById(id), token=location.hash.slice(1)
let state={nodes:[],events:[]},ids=[],keys={},scale=1,x=20,y=20,drag,working=false,changes=[],stamp='',loading=false
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const base=s=>s.split('/').pop()
const btn=(label,action)=>{let b=document.createElement('button');b.textContent=label;b.onclick=action;return b}
async function api(op,data={}){
 if(window.dugum)return window.dugum.request({op,ids,project:state.root,...data})
 const r=await fetch('/',{method:'POST',headers:{Authorization:token},body:JSON.stringify({op,ids,project:state.root,...data})})
 const a=await r.json()
 if(a.error)throw Error(a.error)
 return a.value
}
window.onunhandledrejection=e=>alert(e.reason.message)
function modal(title){
 $('heading').textContent=title
 $('body').replaceChildren()
 document.querySelector('dialog').showModal()
 return $('body')
}
$('close').onclick=()=>document.querySelector('dialog').close()
$('settings').onclick=()=>{
 const b=modal(t('Ajan bağlantıları'))
 b.innerHTML='<p>' + t('Codex, Claude Code ve Antigravity (agy) yerel Windows komutlarını ve mevcut oturumlarını kullanır. Diğer bağlantılar için API anahtarları yalnızca bu pencerenin belleğinde tutulur.') + '</p>'
 const agyPath=document.createElement('p')
 api('agyPath').then(path=>agyPath.textContent=path||L('Not found','Bulunamadı'))
 b.append(btn('Antigravity · '+L('Select agy.exe','agy.exe seç'),async()=>{
 agyPath.textContent=await api('selectAgy')
 await monitor()
 await api('models');await refresh()
 }),agyPath)
 for(const a of ['Astra','Gemini','Grok']){
 const line=document.createElement('div')
 line.textContent=a+' '
 for(const k of [a]){
 const input=document.createElement('input')
 input.type=k===a?'password':'text'
 input.placeholder=k===a?t('API anahtarı'):({Antigravity:'gemini-4-neon-low',Claude:t('Varsayılan CLI modeli'),Astra:'gpt-6.3-astra',Gemini:'gemini-4-neon',Grok:'grok-4'})[a]
 input.value=keys[k]||''
 input.oninput=()=>keys[k]=input.value.trim()
 line.append(input)
 }
 b.append(line)
 }
}
async function refresh(path){
 if(loading&&!path)return
 loading=true
 try{
 const next=await api(path?'open':'state',{path})
 if(!path&&state.root&&state.root!==next.root)return
 $('language').value=next.lang
 document.documentElement.lang=next.lang
 if(path){ids=[];changes=next.recovered||[];studioTarget=null;$('auto').checked=false;$('query').value='';$('progress').hidden=true;$('pipeline').hidden=true;$('recovery').replaceChildren()}
 const sig=JSON.stringify(next)
 if(!path&&sig===stamp)return
 stamp=sig;state=next;languageUI()
 if(!$('agent').length)for(const name of state.agents){
 $('agent').add(new Option(name,name))
 }
 const short=d=>d.split(/[\\/]/).pop()
 $('projects').replaceChildren(new Option(state.root?short(state.root):t('Son projeler'),''),...state.recent.filter(d=>d!==state.root).map(d=>new Option(short(d),d)))
 ids=ids.filter(i=>state.nodes.some(n=>n.id===i))
 setupRoles()
 render(!!path)
 }finally{loading=false}
}
async function openProject(path){
 $('projects').selectedIndex=0
 if(!path||working||changes.length&&!confirm(t('Taslaklar yerelde saklanacak. Proje değiştirilsin mi?')))return
 await refresh(path)
}
$('projects').onchange=e=>openProject(e.target.value)
$('pick').onclick=async()=>openProject(await api('pick'))
const canvas=$('canvas'),world=$('world')
const tree=$('tree')
document.querySelector('nav').prepend(btn('☷ Ağaç',()=>tree.hidden=!tree.hidden))
function drawTree(nodes){
 const expanded=new Set([...tree.querySelectorAll('details[open]')].map(d=>d.dataset.path))
 tree.replaceChildren()
 const branches=new Map()
 for(const n of nodes){
 let parent=tree,path=''
 for(const name of n.id.split('/').slice(0,-1)){
 path+='/'+name
 if(!branches.has(path)){
 const d=document.createElement('details'),s=document.createElement('summary')
 d.dataset.path=path;s.textContent=name;d.open=expanded.has(path)||!!$('query').value
 d.append(s);parent.append(d);branches.set(path,d)
 }
 parent=branches.get(path)
 }
 const item=btn(base(n.id),e=>{choose(n.id,e.ctrlKey,true);tree.hidden=true})
 if(ids.includes(n.id))item.className='active'
 parent.append(item)
 }
}
function move(){world.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'}
function zoom(k,cx=canvas.clientWidth/2,cy=canvas.clientHeight/2){
 const z=Math.max(.08,Math.min(2,scale*k))
 x=cx-(cx-x)*z/scale;y=cy-(cy-y)*z/scale;scale=z;move()
}
canvas.onwheel=e=>{e.preventDefault();const r=canvas.getBoundingClientRect();zoom(e.deltaY>0?.88:1.14,e.clientX-r.left,e.clientY-r.top)}
canvas.onpointerdown=e=>{if(!e.target.closest('button'))drag=[e.clientX-x,e.clientY-y]}
window.onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];move()}}
window.onpointerup=()=>drag=null
$('minus').onclick=()=>zoom(.8)
$('plus').onclick=()=>zoom(1.25)
$('fit').onclick=()=>render(true)
$('query').oninput=()=>render(true)
$('clear').onclick=()=>{if(!working){ids=[];render()}}
function choose(id,multi=false,focus=false){
 if(working)return
 ids=multi?(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]):[id]
 if(focus)$('query').value=''
 const owner=state.nodes.find(n=>n.id===ids[0])?.owner
 if(owner){$('agent').value=owner;soloModel()}
 render(focus)
}
function render(center=false){
 const q=$('query').value.toLowerCase(), nodes=state.nodes.filter(n=>(n.id+' '+(n.description||n.desc)).toLowerCase().includes(q))
 const positions=new Map(),cols=Math.ceil(Math.sqrt(nodes.length*.7))||1
 const byId=new Map(nodes.map(n=>[n.id,n])),seen=new Set(),ordered=[]
 for(const start of [...nodes].sort((a,b)=>b.links.length-a.links.length)){
 const queue=[start]
 for(let index=0;index<queue.length;index++){
 const n=queue[index]
 if(!n||seen.has(n.id))continue
 seen.add(n.id);ordered.push(n);for(const l of n.links)queue.push(byId.get(l))
 }}
 nodes.splice(0,nodes.length,...ordered)
 drawTree(nodes)
 const related=new Set(ids)
 let total=0
 nodes.forEach((n,i)=>{
 positions.set(n.id,[i%cols*300,Math.floor(i/cols)*150])
 for(const l of n.links){
 total++
 if(ids.includes(l))related.add(n.id)
 if(ids.includes(n.id))related.add(l)
 }
 })
 world.replaceChildren()
 let paths=''
 for(const n of nodes){
 const [a,b]=positions.get(n.id)
 for(const l of n.links){
 if(!positions.has(l))continue
 const [c,d]=positions.get(l),hot=ids.includes(l)||ids.includes(n.id)
 const start=a+(c>=a?218:0),end=c+(c>a?0:218),offset=c>=a?55:-55
 paths+='<path d="M '+start+' '+(b+50)+' C '+(start+offset)+' '+(b+50)+' '+(end+(a===c?offset:-offset))+' '+(d+50)+' '+end+' '+(d+50)+'" stroke="'+(hot?'#69e5c0':'#485d7b')+'" stroke-width="2" fill="none" marker-end="url(#arrow)"/>'
 }}
 world.innerHTML='<svg width="1" height="1"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#80bba9"/></marker></defs>'+paths+'</svg>'
 for(const n of nodes){
 const [a,b]=positions.get(n.id),card=btn('',e=>choose(n.id,e.ctrlKey||e.shiftKey))
 card.style.cssText='left:'+a+'px;top:'+b+'px;--accent:'+(['#71b7fc','#ffb07b','#65e7c1','#b29aff','#ee91c6'][state.agents.indexOf(n.owner)]||'#91a3be')
 card.className='card '+(ids.includes(n.id)?'chosen':ids.length&&!related.has(n.id)?'dim':'')
 card.title=n.id+'\n'+(n.description||n.desc)
 card.innerHTML='<em>'+esc(n.owner||t('Atanmadı'))+' · '+n.links.length+' → · '+n.lines+t(' satır')+'</em><b>'+esc(base(n.id))+'</b><small>'+esc(n.description||n.desc)+'</small>'
 card.ondblclick=()=>api('edit',{ids:[n.id]})
 world.append(card)
 }
 const W=canvas.clientWidth,H=canvas.clientHeight
 if(!nodes.length){
 world.innerHTML='<div class="welcome"><i>✣</i><h2>'+(state.root?t('Eşleşen dosya yok'):t('Projenin haritasını çıkar'))+'</h2><p>' + t('Yerel klasör seçerek dosyaları ve bağlantıları incele.') + '</p></div>'
 world.firstChild.append(btn(t('＋ Yeni proje'),()=> $('new').click()),btn(t('Klasör seç'),()=> $('pick').click()))
 if(!state.root){
 const grid=document.createElement('div');grid.className='quick'
 for(const [key,title] of [['UI Studio','◫  UI Studio'],['Desktop App','▣  Desktop App'],['Roblox','◈  Roblox Studio'],['Blender','◇  Blender']])grid.append(btn(title,()=>startProject(key)))
 world.firstChild.append(grid)
 }
 scale=Math.max(.45,Math.min(1,W/460,H/420));x=(W-430*scale)/2;y=(H-world.firstChild.offsetHeight*scale)/2
 }else if(center){
 const w=cols*300-82,h=Math.ceil(nodes.length/cols)*150-50
 scale=Math.max(.35,Math.min(1,(W-70)/w,(H-60)/h))
 x=Math.max(30,(W-w*scale)/2);y=Math.max(30,(H-h*scale)/2)
 if(ids.length===1&&positions.has(ids[0])){
 const [a,b]=positions.get(ids[0]);scale=1;x=W/2-a-109;y=H/2-b-50
 }
 }
 move()
 $('legend').textContent=state.lang==='en'?nodes.length+' files · '+total+' dependencies | Ctrl + click to select multiple · Double click to open':nodes.length+' dosya · '+total+' bağımlılık  |  Ctrl + tık çoklu seçim · Çift tık dosyayı açar'
 const selected=state.nodes.filter(n=>ids.includes(n.id))
 $('title').textContent=ids.length===1?base(ids[0]):ids.length?ids.length+t(' dosya seçildi'):state.root?t('Proje sohbeti'):t('Genel sohbet')
 const detail=$('detail')
 detail.replaceChildren()
 if(!ids.length)detail.textContent=L('Chat only. Select a file or start a project to create code.','Sadece sohbet. Kod oluşturmak için dosya seç veya proje başlat.')
 $('msg').placeholder=ids.length?t('Seçili dosyalar için görev yaz…'):t('Bir mesaj yaz…')
 document.querySelector('aside > small').textContent=ids.length?t('Seçili kod ve son 20 ilgili kayıt paylaşılır.'):t('Yalnızca mesaj ve son 20 sohbet kaydı paylaşılır.')
 for(const n of selected){
 const div=document.createElement('div')
 div.textContent=n.id+' · '+new Date(n.mtime).toLocaleString(state.lang==='en'?'en-US':'tr-TR')+' · '+(n.description||n.desc)
 detail.append(div)
 detail.append(btn(t('Kod'),async()=>{
 const code=await api('read',{ids:[n.id]})
 const pre=document.createElement('pre');pre.textContent=code.split('\n').map((s,i)=>String(i+1).padStart(4)+'   '+s).join('\n')
 modal(n.id).append(pre)
 }),btn(t('Dosyayı aç'),()=>api('edit',{ids:[n.id]})))
 for(const l of n.links)detail.append(btn('→ '+base(l),()=>choose(l,false,true)))
 for(const other of state.nodes)if(other.links.includes(n.id))detail.append(btn('← '+base(other.id),()=>choose(other.id,false,true)))
 }
 const events=state.events.filter(e=>!ids.length||e.ids.some(i=>ids.includes(i)))
 $('count').textContent=events.length
 $('feed').innerHTML=events.map(e=>'<article><b>'+esc(t(e.by))+' · '+new Date(e.time).toLocaleString(state.lang==='en'?'en-US':'tr-TR')+'</b><small>'+esc(e.ids.map(base).join(', '))+'</small>\n'+esc(e.text)+'</article>').join('')||'<small>' + t('Kararlar, ilerleme ve devir notları burada görünecek.') + '</small>'
 $('feed').scrollTop=$('feed').scrollHeight
 $('pending').replaceChildren(...changes.map(c=>btn(t('İncele · ')+base(c.id)+' · '+c.by,()=>review(c))))
 $('assign').disabled=!ids.length||working
 $('note').disabled=$('send').disabled=working
 if(!working)$('status').textContent=ids.length+t(' seçili')
 for(const k of ['new','pick','apps','language','projects'])$(k).disabled=working
 showTools()
}
function review(c){
 const b=modal(c.id+' · '+c.by)
 b.innerHTML='<p>' + t('Önceki sürüm / Önerilen sürüm') + '</p><div class="split"><pre>'+esc(c.old)+'</pre><pre>'+esc(c.code)+'</pre></div>'
 function remove(){changes=changes.filter(d=>d!==c);$('close').click();render()}
 if(c.id.endsWith('.html'))b.append(btn(L('Preview','Önizle'),()=>preview(c.code)))
 b.append(btn(t('Reddet'),async()=>{await api('reject',{ids:[c.id]});remove()}),btn(t('Dosyaya uygula'),async()=>{
 await api('apply',{ids:[c.id],rev:c.rev,code:c.code,by:c.by})
 changes=changes.filter(d=>d.id!==c.id);remove();stamp='';await refresh()
 report(L('Verified on disk','Diskte doğrulandı')+' · '+c.id)
 if(/\.luau?$/.test(c.id))await afterSave([c.id])
 }))
}
$('team').onclick=()=>{
 $('members').hidden=!$('members').hidden
 $('model').hidden=!$('members').hidden
 $('team').classList.toggle('active')
 $('send').textContent=$('members').hidden?t('Gönder ↗'):t('Ekip turu ↗')
}
$('assign').onclick=async()=>{await api('assign',{by:$('agent').value});await refresh()}
$('note').onclick=async()=>{if($('msg').value.trim()){await api('note',{text:$('msg').value});$('msg').value='';await refresh()}}
$('msg').onkeydown=e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('send').click()}
}
$('send').onclick=()=>runTeam()
async function runTeam(resume=null){
 if(working)return
 const draft=$('msg').value
 if(!ids.length&&!draft.trim())return $('msg').focus()
 const text=$('msg').value.trim()||t('Seçilen dosyaların işlevini ve bağlantılarını açıkla.')
 let team=$('members').hidden?[{by:$('agent').value,role:'Developer',model:$('model').value}]:[...$('members').querySelectorAll('select[data-role]')].filter(s=>s.value).map(s=>({by:s.value,role:s.dataset.role,model:s.nextElementSibling.value}))
 const selection=JSON.stringify([state.root,ids])
 if(resume){
 if(selection!==resume.selection||draft!==resume.draft||reference!==resume.image)return report(L('Selection or task changed. Start a new round.','Seçim veya görev değişti. Yeni bir tur başlat.'))
 const index=team.findIndex(s=>s.role===resume.role)
 if(index<0)return report(L('Restore the failed role or start a new round.','Hata veren rolü geri ekle veya yeni tur başlat.'))
 team=team.slice(index)
 }
 const auto=$('auto').checked&&ids.length>0
 const fresh=new Map((resume?.fresh||[]).filter(([id,c])=>changes.includes(c)))
 if(reference&&!team.some(({by})=>canSee(by)))return alert(L('Select Codex or a vision API for images.','Görsel için Codex veya görsel destekli API seç.'))
 if(team.length>1&&!confirm(team.map(({by,role,model})=>roleName(role)+' → '+by+' / '+(model||defaultName(by))+(reference&&canSee(by)?' + 🖼':'')).join('\n')+'\n'+L('Share context? Each call may cost money.','Bağlam paylaşılsın mı? Her çağrı ücretli olabilir.')))return
 if(!team.length)return alert(t('Ekipten ajan seçin.'))
 working=true;render()
 let cancelled=false,current=0
 const recovery=$('recovery')
 const stop=btn(L('Stop round','Turu durdur'),async()=>{
 cancelled=true;stop.disabled=true;await api('cancel')
 })
 recovery.replaceChildren(stop)
 const board=$('pipeline')
 board.replaceChildren()
 const stages=team.map(({by,role})=>{
 const stage=document.createElement('div')
 stage.innerHTML='<small>'+esc(roleName(role))+'</small><b>'+esc(by)+'</b><span>'+L('Queued','Sırada')+'</span>'
 board.append(stage);return stage
 })
 board.append(btn('×',()=>board.hidden=true));board.hidden=false
 let timer
 try{
 for(const [i,{by,role,model}] of team.entries()){
 current=i
 if(cancelled)throw Error(L('Stopped','Durduruldu'))
 $('status').textContent=by+t(' çalışıyor · ')+(i+1)+'/'+team.length
 const start=Date.now()
 stages[i].className='running'
 stages[i].lastChild.textContent=L('Working…','Çalışıyor…')
 const update=()=>report((i+1)+'/'+team.length+' · '+by+' / '+roleName(role)+' · '+Math.floor((Date.now()-start)/1000)+'s\n'+text.slice(0,90),true)
 update();timer=setInterval(update,1000)
 const result=await api('ask',{by,keys,role,model,text,drafts:changes.filter(c=>ids.includes(c.id)),image:canSee(by)?reference:null})
 clearInterval(timer)
 stages[i].className='done'
 stages[i].lastChild.textContent=result.length?result.length+L(' draft(s)',' taslak'):L('Reply received','Yanıt alındı')
 for(const item of result){fresh.set(item.id,item);changes=changes.filter(c=>c.id!==item.id);changes.push(item)}
 await refresh()
 }
 current=team.length
 recovery.replaceChildren()
 if(cancelled)throw Error(L('Stopped','Durduruldu'))
 report(changes.length?L('Review pending · nothing written','İnceleme bekliyor · henüz yazılmadı')+' ('+changes.length+')':L('Reply only · no files changed','Yalnızca yanıt · dosya değişmedi'))
 if(ids.length&&team.some(r=>r.role==='QA'))await $('checkCode').onclick()
 if(auto&&fresh.size){
 const batch=await api('autoApply',{drafts:[...fresh.values()]})
 changes=changes.filter(c=>!batch.applied.includes(c.id))
 await refresh()
 report(L('Verified on disk','Diskte doğrulandı')+' · '+batch.applied.join(', ')+(batch.error?'\n⚠ '+batch.error:''))
 if(!batch.error)await afterSave(batch.applied)
 }
 clearImage()
 if($('msg').value===draft)$('msg').value=''
 }catch(e){
 for(const stage of stages)if(stage.className!=='done'){
 stage.lastChild.textContent=stage.className==='running'?L('Failed','Hata'):L('Skipped','Atlandı')
 stage.className='failed'
 }
 const problem=e.message.replace(/^Error invoking remote method .*?: Error: /,'').replace(/[A-Z]:[\\/]Users[\\/][^\\/\s]+/gi,'~').slice(0,230)
 report('⚠ '+(cancelled?L('Stopped','Durduruldu'):problem))
 recovery.replaceChildren()
 if(current<team.length){
 const role=team[current].role
 const retry={selection,draft,role,image:reference,fresh:[...fresh]}
 recovery.append(btn(L('Retry from ','Tekrar dene · ')+roleName(role),()=>runTeam(retry)))
 }
 }finally{clearInterval(timer);working=false;render()}
}
const labels={
 '＋ Yeni proje':'+ New project','Proje aç':'Open project','Son projeler':'Recent projects','Uygulamalar':'Apps','⚙ Bağlantılar':'⚙ Connections','Odakla':'Fit','Seçimi temizle':'Clear selection','☷ Ağaç':'☷ Tree','Seçime ata':'Assign','Ekip':'Team','ORTAK HAFIZA ':'SHARED MEMORY ','Not bırak':'Add note','Gönder ↗':'Send ↗','Ekip turu ↗':'Team round ↗','Kapat ×':'Close ×','⌕  Dosya veya işlev ara':'⌕  Search files or functions',
 'Seçili dosyalar için görev yaz…':'Task for selected files…','Bir mesaj yaz…':'Write a message…','Klasör seç':'Choose folder',' seçili':' selected','Kod yazdırmak için yeni proje oluştur veya dosya seç. Aktarım için Uygulamalar menüsünü kullan.':'Create a project or select files to edit code. Use Apps to export.',
 'Atanmadı':'Unassigned','Eşleşen dosya yok':'No matching files','Projenin haritasını çıkar':'Map your project','Yerel klasör seçerek dosyaları ve bağlantıları incele.':'Create a project or open a local folder to explore dependencies.',
 'Proje sohbeti':'Project chat','Genel sohbet':'General chat','Seçili kod ve son 20 ilgili kayıt paylaşılır.':'Shares selected code and the last 20 related entries.','Yalnızca mesaj ve son 20 sohbet kaydı paylaşılır.':'Shares your message and the last 20 chat entries only.',
 'Kod':'Code','Dosyayı aç':'Open file','Kararlar, ilerleme ve devir notları burada görünecek.':'Decisions, progress and handoffs appear here.','İncele · ':'Review · ','Önceki sürüm / Önerilen sürüm':'Before / Proposed version','Reddet':'Reject','Dosyaya uygula':'Apply to file','Ekipten ajan seçin.':'Choose team members.','Taslaklar yerelde saklanacak. Proje değiştirilsin mi?':'Drafts will remain local. Switch projects?','Kod ve ilgili notlar':'Code and related notes','Mesaj ve sohbet geçmişi':'Message and chat history',' bu sırayla paylaşılacak. Her çağrı ücretli olabilir.\n':' will be shared in this order. Charges may apply.\n',' çalışıyor · ':' working · ',
 'Ajan bağlantıları':'Agent connections','API anahtarı':'API key','Varsayılan CLI modeli':'Default CLI model','Codex, Claude Code ve Antigravity (agy) yerel Windows komutlarını ve mevcut oturumlarını kullanır. Diğer bağlantılar için API anahtarları yalnızca bu pencerenin belleğinde tutulur.':'Codex, Claude Code and Antigravity (agy) use local Windows sessions. API keys for other connections stay in memory for this window only.',
 'Proje adı (isteğe bağlı)':'Project name (optional)','Oluştur':'Create','Şablon seç. Dosyalar kullanıcı klasöründeki DugumProjects altında oluşturulur ve otomatik seçilir.':'Choose a template. Files are created in DugumProjects in your home folder and selected automatically.',
 'Önce proje aç veya oluştur.':'Open or create a project first.','Klasörü göster':'Show folder','Açık Studio projeleri':'Open Studio projects','Bir Luau dosyası seç.':'Select one Luau file.','Yeni script olarak ekle':'Add as a new script','Blender sahnesi oluştur ve aç':'Build and open Blender scene','Açık proje bulunamadı.':'No open project found.','İşleniyor…':'Working…','Yeni script eklenecek. Önceki scriptler korunur. Devam edilsin mi?':'Add a new script? Existing scripts will be kept.',' dosya seçildi':' files selected',' satır':' lines','Ben':'Me','Atama':'Assignment','Değişiklik uygulandı · ':'Applied · ',
 'Seçilen dosyaların işlevini ve bağlantılarını açıkla.':'Explain the purpose and dependencies of the selected files.'
}
const t=s=>state.lang==='en'?(labels[s]??s):s
const staticText=['new','pick','apps','settings','fit','clear','assign','team','note','close'].map(id=>[$(id),$(id).textContent])
function languageUI(){
 for(const [element,key] of staticText)element.textContent=t(key)
 document.querySelector('nav button').textContent=t('☷ Ağaç')
 document.querySelector('h3').firstChild.nodeValue=t('ORTAK HAFIZA ')
 $('query').placeholder=t('⌕  Dosya veya işlev ara')
 $('send').textContent=t($('members').hidden?'Gönder ↗':'Ekip turu ↗')
 document.title='Düğüm 1.6.0 · '+(state.lang==='en'?'Project atlas':'Proje atlası')
}
$('language').onchange=async()=>{await api('language',{text:$('language').value});stamp='';await refresh()}
$('new').onclick=()=>{
 const b=modal(t('＋ Yeni proje'))
 const kind=document.createElement('select'),name=document.createElement('input')
 for(const k of state.kinds)kind.add(new Option(k==='Roblox'?'Roblox Studio':k,k))
 name.placeholder=t('Proje adı (isteğe bağlı)')
 const info=document.createElement('p')
 info.textContent=t('Şablon seç. Dosyalar kullanıcı klasöründeki DugumProjects altında oluşturulur ve otomatik seçilir.')
 const create=btn(t('Oluştur'),async()=>{
 if(changes.length&&!confirm(t('Taslaklar yerelde saklanacak. Proje değiştirilsin mi?')))return
 create.disabled=true
 try{
 const dir=await api('create',{by:kind.value,text:name.value})
 await refresh(dir)
 ids=state.nodes.map(n=>n.id)
 render(true);$('close').click();$('msg').focus()
 }finally{create.disabled=false}
 })
 create.className='primary'
 b.append(info,kind,name,create)
 name.onkeydown=e=>{if(e.key==='Enter')create.click()}
 name.focus()
}
$('apps').onclick=async()=>{
 const b=modal(t('Uygulamalar'))
 if(!state.root){b.append(t('Önce proje aç veya oluştur.'),btn(t('＋ Yeni proje'),()=>{$('close').click();$('new').click()}));return}
 const apps=await api('apps')
 const line=document.createElement('p')
 line.textContent=state.root
 b.append(line,btn(t('Klasörü göster'),()=>api('launch',{by:'Explorer'})))
 for(const by of apps.filter(x=>!['Blender','Roblox'].includes(x)))b.append(btn(by,()=>api('launch',{by})))
 const result=document.createElement('p')
 const id=ids.length===1?ids[0]:null
 if(apps.includes('Blender')&&state.nodes.some(n=>n.id==='scene.json')){
 b.append(btn(t('Blender sahnesi oluştur ve aç'),async e=>{
 const button=e.currentTarget;button.disabled=true;result.textContent=t('İşleniyor…')
 try{result.textContent=await api('blend',{ids:['scene.json']});result.className='online';report('✓ Blender · '+result.textContent)}catch(err){result.className='';result.textContent=err.message}finally{button.disabled=false}
 }))
 }
 if(apps.includes('Roblox'))b.append(btn('Roblox Studio',()=>{const scripts=ids.filter(id=>/\.luau?$/.test(id));if(!scripts.length)return alert(t('Bir Luau dosyası seç.'));document.querySelector('dialog').close();publish(scripts)}))
 b.append(result)
}


const L=(en,tr)=>state.lang==='en'?en:tr
let reference=null,health={},availableStudios=[],healthAt=0
const canSee=by=>!['Antigravity','Claude Code'].includes(by)
function roleName(r){return ({Lead:L('Lead','Yönetici'),Designer:L('UI design','Arayüz'),Animation:L('Animation','Animasyon'),Developer:L('Developer','Kodlama'),QA:L('Code review','Kod denetimi')})[r]}
const defaultName=a=>({Antigravity:'gemini-4-neon-low',Gemini:'gemini-4-neon',Astra:'gpt-6.3-astra',Grok:'grok-4'})[a]||L('CLI default','CLI varsayılanı')
function modelOptions(el,by,role){
 el.replaceChildren()
 el.disabled=!by||working
 if(!by)return
 const key=role+'|'+by,selected=state.picks[key]||''
 el.add(new Option(defaultName(by),''))
 for(const m of new Set([...state.models[by],selected]))if(m&&m!==defaultName(by))el.add(new Option(m,m))
 el.add(new Option(L('Custom ID…','Özel kimlik…'),'*'))
 el.value=selected===defaultName(by)?'':selected
 el.title=el.value||defaultName(by)
 el.onchange=async()=>{
 let model=el.value
 if(model==='*'){
 model=await new Promise(resolve=>{
 const b=modal(L('Model ID','Model kimliği')),input=document.createElement('input')
 const d=document.querySelector('dialog')
 d.addEventListener('close',()=>resolve(null),{once:true})
 const submit=()=>{resolve(input.value.trim());d.close()}
 input.onkeydown=e=>{if(e.key==='Enter')submit()}
 b.append(input,btn(L('Save','Kaydet'),submit));input.focus()
 })
 if(!model)return modelOptions(el,by,role)
 }
 try{await api('model',{by,role,model});state.picks[key]=model}
 finally{modelOptions(el,by,role)}
 }
}
function soloModel(){modelOptions($('model'),$('agent').value,'Solo')}
$('agent').onchange=soloModel
$('auto').onchange=()=>{
 if($('auto').checked&&!confirm(L('Save new drafts to disk after each successful turn? Auto sync controls Studio transfer separately.','Her başarılı turda yeni taslaklar diske yazılsın mı? Studio aktarımı Oto aktar seçeneğine bağlıdır.')))$('auto').checked=false
}
function setupRoles(){
 const el=$('members')
 const sig=JSON.stringify([state.lang,state.models,state.picks,state.roles])
 if(el.dataset.lang===sig)return
 soloModel()
 el.dataset.lang=sig;el.replaceChildren()
 for(const role of ['Lead','Designer','Animation','Developer','QA']){
 const row=document.createElement('label'),s=document.createElement('select')
 s.dataset.role=role
 s.add(new Option('—',''))
 for(const a of state.agents)s.add(new Option(a,a))
 s.value=state.roles[role]||''
 const m=document.createElement('select')
 modelOptions(m,s.value,role)
 s.onchange=async()=>{modelOptions(m,s.value,role);await api('role',{role,by:s.value});state.roles[role]=s.value}
 row.append(roleName(role),s,m);el.append(row)
 }
}
function report(message,active=false){
 const el=$('progress');el.hidden=false;el.textContent=message;el.classList.toggle('pulse',active)
}
function clearImage(){reference=null;$('thumb').replaceChildren();$('image').value=''}
async function attach(file){
 if(!file||working)return
 if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>16000000)throw Error('PNG, JPEG, WebP · 16 MB')
 const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas')
 let ratio=Math.min(1,1440/Math.max(bitmap.width,bitmap.height))
 do{
 canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
 reference=canvas.toDataURL('image/png');ratio*=.8
 }while(reference.length>2500000)
 bitmap.close()
 const img=new Image();img.src=reference
 $('thumb').replaceChildren(img,btn('×',clearImage))
}
$('image').onchange=e=>attach(e.target.files[0])
$('attach').onclick=()=>$('image').click()
$('msg').onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();attach(e.clipboardData.files[0])}}
$('checkCode').onclick=async()=>{
 const lines=await api('check',{drafts:changes.filter(c=>ids.includes(c.id))})
 report((changes.length?L('Draft · ','Taslak · '):'')+L('Syntax only · — unsupported','Yalnız sözdizimi · — desteklenmiyor')+'\n'+lines.join('\n'))
}
function preview(html){
 const d=document.querySelector('dialog')
 if(d.open)d.close()
 const b=modal(L('Static preview · scripts off','Statik önizleme · scriptler kapalı'))
 const frame=document.createElement('iframe')
 frame.setAttribute('sandbox','')
 frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'+html
 b.append(frame)
}
async function startProject(kind){
 if(working||changes.length&&!confirm(t('Taslaklar yerelde saklanacak. Proje değiştirilsin mi?')))return
 const dir=await api('create',{by:kind})
 await refresh(dir);ids=state.nodes.map(n=>n.id);render(true);$('msg').focus()
}
function drawStatus(){
 const box=$('connections');box.replaceChildren()
 function tag(text,ok){const s=document.createElement('span');s.className=ok?'online':'';s.textContent='● '+text;box.append(s)}
 if(state.root)tag(state.root.split('\\').pop(),true)
 for(const [name,ok] of Object.entries(health))tag(name+' '+(ok?L('signed in','oturum açık'):L('unverified','doğrulanmadı')),ok)
 if(!availableStudios.length)tag('Studio '+L('offline','bağlı değil'),false)
 for(const s of availableStudios)tag('Studio · '+s.name.replace(/\s*\(placeId:.*$/i,''),true)
 box.title=L('Local sessions, not model availability. Last check: ','Yerel oturumlar, model erişimini göstermez. Son kontrol: ')+new Date(healthAt).toLocaleTimeString()
}
let checking=false
async function monitor(){
 if(checking||document.hidden)return
 checking=true
 try{
 const [h,s]=await Promise.all([api('health').catch(()=>({})),api('studios').catch(()=>[])])
 health=h;availableStudios=s;healthAt=Date.now();drawStatus()
 }finally{checking=false}
}
let studioTarget=null
async function afterSave(saved){
 const scripts=saved.filter(id=>/\.luau?$/.test(id))
 if(!scripts.length)return
 report(L('Disk saved · Studio pending','Diske yazıldı · Studio bekliyor'))
 await publish(scripts,studioTarget)
}
async function publish(selected,automatic=null){
 if(selected.some(id=>changes.some(c=>c.id===id)))return report(L('Review or apply pending drafts first. Studio has not changed.','Önce bekleyen taslakları incele veya uygula. Studio değişmedi.'))
 const files=selected.map(id=>({id,rev:state.nodes.find(n=>n.id===id)?.rev}))
 const project=state.root
 const targets=await api('studios')
 if(project!==state.root)return
 if(!targets.length)return report(L('Not sent · no Studio in Edit mode','Gönderilmedi · düzenleme modunda Studio yok'))
 async function transfer(target,info){
 const results=[]
 try{
 for(const {id,rev} of files){
 const status='Studio · '+id+' …'
 if(info)info.textContent=status
 report(status,true)
 const path=await api('studio',{project,ids:[id],rev,by:target.id})
 results.push('✓ '+path)
 }
 }catch(e){results.push('⚠ '+e.message)}
 const message=results.join('\n')
 if(info)info.textContent=message
 report(message);await refresh()
 }
 if(automatic){
 const match=targets.find(t=>t.id===automatic.id&&t.name===automatic.name)
 if(match)return transfer(match)
 studioTarget=null
 report(L('Studio target changed. Choose again.','Studio hedefi değişti. Yeniden seç.'))
 }
 const b=modal(L('Send saved scripts to Studio','Kaydedilen scriptleri Studio’ya aktar'))
 const info=document.createElement('p');info.textContent=selected.join(' · ')+' — '+L('Creates or updates scripts. Test with Play.','Script oluşturur veya günceller. Play ile test et.')
 b.append(info)
 for(const target of targets)b.append(btn('→ '+target.name,async()=>{
 for(const button of b.querySelectorAll('button'))button.disabled=true
 await transfer(target,info)
 }))
}
function showTools(){
 drawStatus()
 $('autoText').textContent=L('Auto apply · disk','Oto uygula · disk')
 $('auto').disabled=working||!state.root
 for(const key of ['model','team','agent','assign','settings'])$(key).disabled=working||(key==='assign'&&!ids.length)
 for(const s of $('members').querySelectorAll('select'))s.disabled=working||(!s.dataset.role&&!s.previousElementSibling.value)
 for(const b of $('pending').querySelectorAll('button'))b.disabled=working
 $('openFile').textContent=L('Open file','Dosya aç')
 $('openFile').disabled=working
 $('send').textContent=$('members').hidden?(ids.length?t('Gönder ↗'):L('Chat ↗','Sohbet ↗')):t('Ekip turu ↗')
 $('attach').textContent=L('＋ Reference','＋ Görsel')
 $('checkCode').textContent=L('Syntax check','Sözdizimi')
 $('checkCode').disabled=!ids.length||working
 $('attach').disabled=working
 const a=$('actions');a.replaceChildren()
 if(working)return
 const scripts=ids.filter(id=>/\.luau?$/.test(id))
 if(scripts.length){
 a.append(btn('↗ Roblox Studio · '+scripts.length,()=>publish(scripts)))
 const sync=btn('● '+L('Auto sync','Oto aktar')+' · '+(studioTarget?'ON':'OFF'),async()=>{
 if(studioTarget){studioTarget=null;showTools();return}
 const targets=await api('studios')
 if(!targets.length)return report(L('No Studio in Edit mode','Düzenleme modunda Studio yok'))
 const b=modal(L('Choose auto sync target','Otomatik aktarım hedefi seç'))
 b.append(L('After each apply, send saved Luau scripts to this Studio session. Existing files are not sent now.','Her uygulamadan sonra kaydedilen Luau scriptlerini bu Studio oturumuna gönder. Mevcut dosyalar şimdi gönderilmez.'))
 for(const target of targets)b.append(btn('→ '+target.name,()=>{studioTarget=target;$('close').click();showTools()}))
 })
 sync.title=studioTarget?.name||''
 sync.classList.toggle('active',!!studioTarget);a.append(sync)
 }
 const html=ids.find(id=>id.endsWith('.html'))
 if(html)a.append(btn(L('Preview','Önizle'),async()=>preview(changes.find(c=>c.id===html)?.code??await api('read',{ids:[html]}))))
 if(!ids.length&&state.root)a.append(btn(L('Select all','Tümünü seç'),()=>{ids=state.nodes.map(n=>n.id);render()}))
}
const openFile=btn('Open file',async()=>{
 const file=await api('file')
 if(!file||changes.length&&!confirm(t('Taslaklar yerelde saklanacak. Proje değiştirilsin mi?')))return
 await refresh(file.path)
 if(state.nodes.some(n=>n.id===file.id))choose(file.id,false,true)
 else report(L('Unsupported, excluded or too large: ','Desteklenmiyor, hariç tutulmuş veya çok büyük: ')+file.id)
})
openFile.id='openFile'
$('pick').after(openFile)
document.querySelector('nav').append(btn('↻',async()=>{if(working)return;await api('rescan');stamp='';await refresh();render(true);monitor()}))
monitor();setInterval(monitor,60000)


refresh().then(async()=>{await api('models');if(!working)await refresh()})
setInterval(()=>{if(!working&&!document.hidden)refresh()},5000)
window.onresize=()=>render(true)





