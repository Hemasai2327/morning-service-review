import http from 'node:http'
import {readFileSync} from 'node:fs'
import {normalize,review} from './review.js'
const read = name => readFileSync(new URL(name,import.meta.url))
const rows = normalize(JSON.parse(read('service-usage.json')))
const page = read('index.html')
http.createServer((req,res)=>{
  const url = new URL(req.url,'http://localhost')
  if(url.pathname === '/') {res.setHeader('Content-Type','text/html; charset=utf-8'); return res.end(page)}
  if(url.pathname === '/api/review'){
    const filter = url.searchParams.get('service')
    res.setHeader('Content-Type','application/json')
    if(filter && !rows.some(r=>r.service===filter)){res.statusCode=400;return res.end('{"error":"Unknown service"}')}
    return res.end(JSON.stringify(review(rows,filter)))
  }
  res.writeHead(404).end()
}).listen(Number(process.env.PORT || 3000),'127.0.0.1',function(){console.log('Morning Service Review at http://127.0.0.1:'+this.address().port)})
