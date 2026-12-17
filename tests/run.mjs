import vue from '@vitejs/plugin-vue'
import {build} from 'vite'
import {createRenderer,nextTick} from 'vue'
import {createRouter,createMemoryHistory} from 'vue-router'
import assert from 'node:assert/strict'
import {rmSync} from 'node:fs'
const out='tests/.runtime'
await build({configFile:false,plugins:[{name:'test-state',enforce:'pre',transform(s,id){if(id.endsWith('/App.vue'))return s.replace('</script>','defineExpose({f,current,msg,page,modal,cancel,report,reports,selected,log,db})\n</script>')}},vue()],logLevel:'error',build:{outDir:out,lib:{entry:'tests/entry.ts',formats:['es'],fileName:()=> 'app.js'},rolldownOptions:{external:['vue','vue-router']}}})
const {App,defaults,change,login,initial,allowed,calculate,csv,journal,label,check,titles}=await import('./.runtime/app.js')
rmSync(out,{recursive:true})
let count=0
function ok(s){console.log('PASS',++count,s)}
const d=initial(),v=n=>defaults(n,d,'admin1')
assert.deepEqual(d,initial())
assert.equal(d.reports.length,16)
assert.throws(()=>login(d,{login:'analyst1',password:'x'}))
for(const u of d.accounts.slice(0,2))assert.equal(login(d,{login:u[0],password:u[3]})[1],u[1])
ok('Начальные данные и вход')
for(let i=2;i<=36;i++){
 assert.equal(allowed('ADMIN',i),i===4||i>=28)
 assert.equal(allowed('ANALYST',i),i<=25)
}
ok('Матрица ролей')
function update(n,f,order){return change(n,d,{...v(n),...f},'admin1',order)}
for(const [n,bad,good] of [[5,{code:'REG',name:'Тест'},{code:'HELP',name:'Справка'}],[6,{name:''},{name:'Профиль'}],[7,{code:'v1',date:'2026-11-01',note:'Тест'},{code:'v3',date:'2026-11-01',note:'Тест'}],[8,{days:'91'},{days:'30'}]]){
 const order=['REG','HELP','FEED']
 assert.throws(()=>update(n,bad,order))
 if(n===7)assert.throws(()=>update(n,good,['FEED','REG']))
 update(n,good,order)
 ok(titles[n])
}
assert.equal(d.days,30);assert.equal(d.steps[3][1],'Профиль');assert.equal(d.versions[2].steps[1],'HELP')
assert.throws(()=>calculate(10,d,{...v(10),version:'v3'}),/Нет данных/)
assert.throws(()=>calculate(10,d,{...v(10),to:'2025-01-01'}),/порядок/)
assert.throws(()=>calculate(10,d,{...v(10),from:'2027-01-01',to:'2027-02-01'}),/Нет данных/)
ok('Пустой период, неверный интервал, версия без данных')
for(const [n,bad] of [[10,{days:'0'}],[11,{count:'-1'}],[12,{power:'1'}],[13,{second:'v1'}],[14,{repeat:'1.5'}],[15,{start:'2026-09-10'}]]){
 const before=d.reports.length
 assert.throws(()=>calculate(n,d,{...v(n),...bad}))
 const r=calculate(n,d,v(n))
 assert.equal(r.type,n===10?17:n+9)
 assert.equal(d.reports.length,before+(n===10?3:1))
 assert.ok(r.rows.length)
 ok(titles[n])
}
const run=device=>calculate(10,d,{...v(10),device})
const all=run('Все'),mobile=run('Телефон')
assert.notDeepEqual(all.rows,mobile.rows)
assert.deepEqual(run('Телефон').rows,mobile.rows)
for(const r of d.reports){
 assert.ok(r.rows.every(x=>x.length===r.columns.length))
 assert.ok(!/NaN|undefined|Infinity/.test(csv(r)))
 assert.ok(csv(r).includes(r.params))
 if(r.type===18)for(const row of r.rows)assert.ok(Math.abs(row.slice(1).reduce((s,x)=>s+Number(x.replace(',','.')),0)-1)<.001)
}
assert.throws(()=>check(25,d,{...v(25),format:'XLS'}))
check(25,d,v(25))
ok('Сегмент, повторяемость, матрица и CSV всех отчётов')
for(const [n,bad,good] of [[31,{name:' '},{name:'Демо'}],[32,{key:'№ 1'},{}],[34,{login:'admin1',password:'x'},{login:'test1',password:'password'}],[35,{account:'admin1'},{account:'test1'}]]){
 assert.throws(()=>update(n,bad))
 update(n,good)
 if(n===34)assert.equal(login(d,good)[1],'ANALYST')
 ok(titles[n])
}
assert.throws(()=>login(d,{login:'test1',password:'password'}),/заблокирована/)
assert.equal(d.keys[1][4],'Отозван')
assert.throws(()=>journal(d,{...v(36),to:'2025-02-01'}))
assert.equal(journal(d,{...v(36),reason:'DUPLICATE',from:'2026-10-28'}).rows.length,1)
assert.equal(journal(d,{...v(36),from:'2026-10-01',to:'2026-10-02'}).rows.length,0)
ok('Блокировка и журнал')

// Minimal in-memory Vue host. No layout or browser APIs are tested here.
class Element {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.props={};this.events={};this.style={};this.value=''}
 get options(){return this.children.filter(x=>x.tagName==='OPTION')}
 get text(){return (this.content||'')+this.children.map(x=>x.text).join('')}
 get isConnected(){return true}
 showModal(){this.open=true}
 close(){this.open=false}
 addEventListener(k,fn){this.events[k]=fn}
 removeEventListener(k){delete this.events[k]}
 getAttribute(k){return this.props[k]}
 setAttribute(k,v){this.props[k]=v}
 removeAttribute(k){delete this.props[k]}
}
const root=new Element('root')
const tree=x=>[x,...x.children.flatMap(tree)]
const find=fn=>tree(root).find(fn)
function remove(x){if(x.parent)x.parent.children=x.parent.children.filter(y=>y!==x)}
const {createApp}=createRenderer({
 createElement:t=>new Element(t),createText:content=>Object.assign(new Element('text'),{content}),createComment:()=>new Element('comment'),
 insert(x,p,b){remove(x);x.parent=p;p.children.splice(b?p.children.indexOf(b):p.children.length,0,x)},
 remove,parentNode:x=>x.parent,nextSibling:x=>x.parent?.children[x.parent.children.indexOf(x)+1],
 setText(x,t){x.content=t},setElementText(x,t){x.children=[];x.content=t},
 patchProp(x,k,old,v){x.props[k]=v;if(k==='value')x.value=v},
 querySelector:s=>find(x=>x.props.id===s.slice(1)),
 insertStaticContent(s,p,b){let x=new Element('static');x.content=s;x.parent=p;p.children.push(x);return [x,x]}
})
const store=new Map()
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
globalThis.window={scrollTo(){},addEventListener(k,fn){this[k]=fn},removeEventListener(k){delete this[k]}}
const router=createRouter({history:createMemoryHistory(),routes:[{path:'/:id?',component:App}]})
await router.push('/1')
const app=createApp(App).use(router)
const errors=[]
app.config.errorHandler=e=>{errors.push(e);console.error(e)}
const vm=app.mount(root)
const tick=async()=>{await new Promise(r=>setImmediate(r));await nextTick();if(errors.length)throw errors[0]}
const state=vm

async function click(fn){const b=find(x=>x.tagName==='BUTTON'&&fn(x));assert.ok(b,'Button missing '+fn);await b.props.onClick({});await tick()}
const open=n=>click(x=>x.props['data-open']===n)
const nav=n=>click(x=>+x.props['data-go']===n)
const close=()=>click(x=>x.props['aria-label']==='Закрыть окно')
const ack=()=>click(x=>x.text==='ОК')
async function submit(data={}){
 Object.assign(state.f,data)
 const form=find(x=>x.tagName==='FORM')
 assert.ok(form,'Form missing '+state.current)
 await form.props.onSubmit({preventDefault(){}})
 await tick()
}
await tick()
await submit({login:'analyst1',password:'no'})
assert.equal(state.msg,26);await ack()
await submit({login:'analyst1',password:'analysis'})
assert.equal(state.page,2)
await nav(38);assert.equal(state.modal,38);state.cancel();await tick()
await open(3);await open(4);assert.ok(root.text.includes('Настройка поиска'));await close()
for(const n of [5,6,7,8]){
 await open(n)
 assert.equal(state.modal,n)
 await submit(({5:{code:'HELP',name:'Справка'},6:{name:'Профиль'},7:{code:'v3',note:'Копия',date:'2026-11-01'},8:{days:'12'}})[n])
 assert.equal(state.msg,27);await ack()
}
ok('Vue — вход, справка, справочник, подтверждения')
await nav(9)
for(let n=10;n<=15;n++){
 await open(n);await submit()
 assert.equal(state.page,n===10?17:n+9)
 assert.ok(root.text.includes(state.report.note))
 await close()
 assert.equal(state.page,16)
 await nav(9)
}
await nav(16)
for(let i=17;i<=24;i++){await open(i);assert.equal(state.report.type,i);state.selected=state.reports.at(-1).id;await tick();assert.equal(state.report.id,state.selected);await close()}
await open(25);assert.equal(state.modal,25);state.cancel();await tick()
ok('Vue — расчёты, 8 отчётов, смена результата и отмена выгрузки')
await open(25)
const anchor={click(){this.clicked=true}}
globalThis.document={createElement:()=>anchor}
await submit()
assert.equal(state.msg,27)
assert.ok(anchor.clicked)
assert.match(anchor.download,/^activation-\d+\.csv$/)
const blob=await (await fetch(anchor.href)).text()
assert.ok(blob.includes(state.db.reports[0].params))
await ack()
let printed=false
window.print=()=>{printed=true;assert.ok(root.text.includes(state.db.reports[0].params))}
await open(25);await submit({format:'PDF через печать'})
assert.equal(state.msg,27);assert.ok(printed);await ack()
document.createElement=()=>{throw Error('test')}
await open(25);await submit()
assert.equal(state.msg,26);assert.equal(state.modal,25)
await ack();state.cancel();await tick()
ok('Vue — Blob CSV, вызов печати и ошибка записи с подменой DOM')
await router.push('/29');await tick()
assert.equal(state.page,1);assert.equal(state.msg,26);await ack()
await submit({login:'admin1',password:'admin123'})
assert.equal(state.msg,37);await ack()
await open(29)
for(const n of [30,31,32,33,34,35]){
 await open(n)
 if(n===30||n===33){await close();continue}
 await submit(({31:{name:'Источник'},34:{login:'test2',password:'password'},35:{account:'test2'}})[n])
 assert.equal(state.msg,27);await ack()
}
await nav(36);await submit({reason:'DUPLICATE'});assert.equal(state.log.rows.length,3)
await nav(4);await close();assert.equal(state.page,28)
assert.ok(JSON.parse(store.get('activation.v1')).accounts.find(x=>x[0]==='test2'&&x[2]==='Заблокирована'))
await nav(38);assert.ok(root.text.includes('Блокировка'));state.cancel();await tick()
await click(x=>x.text==='Выйти из системы');assert.equal(state.page,1)
await click(x=>x.text==='Сбросить демоданные');assert.equal(store.size,0);assert.equal(state.db.days,14)
ok('Vue — отказ, уведомление, доступ, журнал, справка, выход и сброс')
await ack()
await submit({login:'analyst1',password:'analysis'})
const blocked=initial()
blocked.accounts[1][2]='Заблокирована'
window.storage({key:'activation.v1',newValue:JSON.stringify(blocked)})
await tick();assert.equal(state.page,1);assert.equal(state.msg,26);await ack()
await submit({login:'admin1',password:'admin123'});await ack();await close()
assert.equal(state.page,1);assert.ok(!find(x=>x.tagName==='FORM'))
await click(x=>x.text==='Вход в систему')
assert.ok(find(x=>x.tagName==='FORM'))
ok('Vue — блокировка в другом сеансе и закрытие рабочего места')
app.unmount()
