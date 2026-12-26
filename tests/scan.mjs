import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',timeout:120000})
try{
const p=await browser.newPage()
p.setDefaultTimeout(120000)
const url=process.env.NUSA_TEST_URL||'http://127.0.0.1:3292'
const messages=[]
p.on('pageerror',e=>console.log(e.message))
await p.setContent('<canvas width="680" height="200"></canvas>')
await p.evaluate(()=>{const c=document.querySelector('canvas').getContext('2d');c.font='bold 32px Arial';c.fillText('Pengalaman kerja administrasi',30,80);c.fillText('Laporan stok gudang',30,140)})
const bytes=await p.pdf({format:'A4'})
await p.route('**/api/action',async route=>{
const b=route.request().postDataJSON()
if(b.op==='info')return route.fulfill({json:{ready:true,provider:'gemini'}})
if(b.op==='screen'){
 messages.push(...b.lines)
 return route.fulfill({json:{ticket:'test',cv:{coverage:1,score:25,tip:'Coba',evidence:[{label:'Bukti',quote:b.lines[0],weight:25,points:25}]}}})
}
return route.abort()
})
await p.goto(url+'/?job=admin',{waitUntil:'domcontentloaded'})
await p.locator('input[type=file]').setInputFiles({name:'scan.pdf',mimeType:'application/pdf',buffer:bytes})
await p.check('input[name=consent]')
await p.getByRole('button',{name:'Unggah'}).click()
await p.locator('output,aside').first().waitFor()
console.log(messages,await p.locator('output,aside').first().innerText())
assert.match(messages.join(' '),/administrasi/i)
}finally{await browser.close()}
