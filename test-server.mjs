import {api} from './main.mjs'
import fs from 'node:fs'
import p from 'node:path'
import http from 'node:http'
import {randomBytes} from 'node:crypto'
const ui=import.meta.dirname
function check(ok){if(!ok)throw Error('Rejected')}
const token=randomBytes(32).toString('hex')
let origin,last=Date.now()
const server=http.createServer(async(req,res)=>{
 try{
 check('http://'+req.headers.host===origin)
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src data: blob:; style-src 'self' 'unsafe-inline'; frame-src blob:; frame-ancestors 'none'")
 if(req.method==='GET'&&['/','/app.js','/style.css'].includes(req.url)){
 res.setHeader('Content-Type',(req.url==='/'?'text/html':req.url.endsWith('js')?'text/javascript':'text/css')+'; charset=utf-8')
 const asset=req.url==='/'?'index.html':req.url.slice(1)
 return res.end(fs.readFileSync(p.join(ui,asset)))
 }
 check(req.headers.authorization===token&&req.headers.origin===origin)
 last=Date.now()
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;check(body.length<4000000)}
 res.end(JSON.stringify({value:await api(JSON.parse(body))}))
 }catch(e){res.end(JSON.stringify({error:e.message}))}
})
server.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+server.address().port
 const url=origin+'/#'+token
 if(process.argv.includes('--test'))return console.log(url)
})
