import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {extname} from 'node:path'
import assert from 'node:assert/strict'
const titles=JSON.parse(readFileSync('src/titles.json'))
const plan=[0,1,2,3,4,3,3,3,3,9,9,9,9,9,9,9,16,17,18,19,20,21,22,23,24,16,9,29,28,29,30,29,29,33,29,29,36,28,2]
const filename=n=>n===38?'38_help.png':String(n).padStart(2,'0')+'.png'
const rows=titles.slice(1).map((title,i)=>{
 const n=i+1
 return [filename(n),n===38?'':n,title,n===1?'—':n>=27&&n<=37?'ADMIN':'ANALYST', '#/'+plan[n]+(n!==plan[n]?' · '+titles[n]:''),'Нет снимка — Chromium недоступен']
})
function manifest(){
 const quote=v=>'"'+String(v).replaceAll('"','""')+'"'
 writeFileSync('manifest.csv','\uFEFF'+[['screenshot filename','original LR2 figure number','window title','role','route/state','screenshot status'],...rows].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n')
}
if(process.argv.includes('--missing')){manifest();process.exit(0)}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--lang=ru-RU']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,locale:'ru-RU',timezoneId:'Europe/Moscow',reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.setDefaultTimeout(5000)
 await page.route('**/*',route=>{
 const file=new URL(route.request().url()).pathname
 const path=file==='/'?'dist/index.html':'dist'+file
 if(!existsSync(path))return route.abort()
 return route.fulfill({body:readFileSync(path),contentType:({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8'})[extname(path)]})
 })
 await page.goto('http://activation.test/#/1')
 mkdirSync('screenshots',{recursive:true})
 for(const r of rows)r[5]='Не снято'
 const field=k=>page.locator('form:visible [name="'+k+'"]')
 const fill=async values=>{for(const [k,v] of Object.entries(values))await field(k).fill(v)}
 const button=name=>page.getByRole('button',{name,exact:true}).click()
 const submit=()=>page.locator('form:visible .primary').click()
 const ok=()=>button('ОК')
 const open=n=>page.locator('[data-open="'+n+'"]').click()
 const nav=n=>page.locator('[data-go="'+n+'"]').click()
 const close=()=>button('Закрыть окно')
 const cancel=()=>button('Отмена')
 const shot=async n=>{
 await page.getByRole('heading',{name:titles[n],exact:true}).last().waitFor({state:'visible'})
 await page.mouse.move(0,0)
 await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur()})
 await page.evaluate(()=>document.fonts.ready)
 assert.equal(new URL(page.url()).hash,'#/'+plan[n])
 assert.deepEqual(errors,[])
 const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('dialog[open],.scroll,main')).filter(e=>e.scrollWidth>e.clientWidth+2||e.tagName==='DIALOG'&&e.scrollHeight>e.clientHeight+2).map(e=>e.className))
 assert.deepEqual(clipped,[],titles[n])
 const height=await page.evaluate(()=>document.querySelector('dialog[open]')?0:Math.ceil(document.querySelector('article')?.getBoundingClientRect().bottom||0))
 const png=await page.screenshot({path:'screenshots/'+filename(n),fullPage:height>900,animations:'disabled',caret:'hide'})
 assert.equal(png.readUInt32BE(16),2880)
 assert.ok(png.readUInt32BE(20)>=Math.max(1800,height*2))
 rows[n-1][4]='#/'+plan[n]+(n!==plan[n]?' · '+titles[n]:'')
 rows[n-1][5]='PNG '+png.readUInt32BE(16)+'×'+png.readUInt32BE(20)
 manifest()
 console.log('PNG',filename(n))
 }
 await fill({login:'analyst1',password:'analysis'});await shot(1);await submit();await shot(2)
 await nav(38);await shot(38);await button('Закрыть')
 await open(3);await shot(3);await open(4);await shot(4);await close()
 for(const n of [5,6,7,8]){
 await open(n)
 if(n===5)await fill({code:'HELP',name:'Просмотр справки'})
 if(n===6)await fill({name:'Заполнение профиля компании'})
 if(n===7){await fill({code:'v3',date:'2026-11-01',note:'Исключена настройка поиска'});await page.locator('.order select').last().selectOption('SEARCH');await button('Убрать')}
 await shot(n);await cancel()
 }
 await nav(9);await shot(9)
 for(let n=10;n<=15;n++){
 await open(n);await shot(n)
 if(n===10){await fill({from:'2027-01-01',to:'2027-01-31'});await submit();await shot(26);await ok()}
 await cancel()
 }
 await nav(16);await shot(16)
 for(let n=17;n<=24;n++){await open(n);await shot(n);await close()}
 await open(25);await shot(25)
 const download=page.waitForEvent('download');await submit()
 const file=await download
 assert.match(readFileSync(await file.path(),'utf8'),/Проверка адекватности модели/)
 await ok();await button('Выйти из системы')
 await fill({login:'admin1',password:'admin123'});await submit();await shot(37);await ok();await shot(28)
 await open(29);await shot(29);await open(30);await shot(30);await close()
 await open(31);await fill({name:'Контур интеграции'});await shot(31);await submit();await shot(27);await ok()
 await open(32);await shot(32);await cancel();await open(33);await shot(33);await close()
 await open(34);await fill({login:'analyst2',password:'temporary'});await shot(34);await submit();await ok()
 await open(35);await field('account').selectOption('analyst2');await shot(35);await cancel()
 await nav(36);await shot(36)
 assert.equal(rows.filter(r=>r[5].startsWith('PNG')).length,38)
 console.log('Chromium',browser.version(),new Date().toISOString())
}finally{await browser.close()}
