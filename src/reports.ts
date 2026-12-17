import {check,date,defaults,fields,fresh,label,now,titles,type DB,type Values,type Report,type Sheet} from './model'
import seed from './seed.json'

const fmt=(x:number,k=3)=>x.toFixed(k).replace('.',',')
const pct=(x:number)=>fmt(x*100,1)+' %'
const z=(level:string)=>level==='0,99'?2.576:level==='0,90'?1.645:1.96
function interval(p:number,n:number,q=1.96){
 const center=p+q*q/(2*n),w=q*Math.sqrt(p*(1-p)/n+q*q/(4*n*n))
 return [center-w,center+w].map(x=>fmt(x/(1+q*q/n))).join(' – ')
}
const day=86400000
function sample(d:DB,f:Values,code:string){
 const v=d.versions.find(x=>x.code===code)!
 const first=Math.max(Date.parse(f.from),Date.parse(v.date)),last=Math.min(Date.parse(f.to),Date.parse('2026-10-28'))
 if(first>last||!['v1','v2'].includes(code)||f.start>'2026-10-28')throw Error('Нет данных за выбранный период (расчёт невозможен)')
 const segment=[f.device,f.method,f.source].filter(x=>x&&x!=='Все')
 const hash=Array.from(segment.join('')).reduce((a,c)=>a+c.charCodeAt(0),0)
 const days=(last-first)/day+1
 const size=Math.max(1,Math.round(days*(code==='v2'?81:74)*Math.pow(.45,segment.length)*(1-hash%17/100)))
 const rates=v.steps.map(c=>Math.min(.99,(c==='TOUR'?seed.tour:seed.rates[seed.steps.findIndex(x=>x[0]===c)])+((+f.days||14)-14)*.0008-(hash%11)*.002))
 const names=v.steps.map(c=>d.steps.find(x=>x[0]===c)![1])
 let total=size
 const data=rates.map((p,i)=>{
 const entered=total
 total=Math.round(entered*p)
 return {name:names[i],entered,passed:total,lost:entered-total,p:entered?total/entered:0}
 })
 return {first,days,names,data,size,total,p:total/size}
}
function sheets(n:number,d:DB,f:Values):Sheet[]{
 if(n===14){
 const m=d.reports.find(r=>label(r)===f.matrix)!
 const rows=m.rows.map((r,i)=>{
 const p=Number(String(r[i+1]).replace(',','.'))
 const bias=Math.sin(+f.seed+i)*Math.sqrt(p*(1-p)/(+f.users*+f.repeat))
 return [r[0]+' → '+m.columns[i+1],fmt(p),fmt(p+bias,4),fmt(bias,4),pct(Math.min(1,Number(f.confidence.replace(',','.'))+bias*3))]})
 return [{columns:['Переход','Задано','Средняя оценка','Смещение','Покрытие'],rows,note:'Демонстрационная проверка. Максимальное абсолютное смещение — '+fmt(Math.max(...rows.map(r=>Math.abs(Number(String(r[3]).replace(',','.'))))),4)+'.'}]
 }
 const a=sample(d,f,f.version),{data,size,p}=a
 if(n===10){
 const losses=data.map(r=>r.lost).sort((a,b)=>b-a)
 const highest=data.find(r=>r.lost===losses[0])!
 const model=data.map((r,i)=>{
 let reach=1,steps=0
 for(const x of data.slice(i)){steps+=reach;reach*=x.p}
 return [r.name,fmt(reach),fmt(steps,2),pct(r.lost/size),losses.indexOf(r.lost)+1]})
 return [
 {columns:['Шаг','Вошли','Прошли','Пропустили','Выбыли','Доля перехода','Интервал Уилсона'],rows:data.map(r=>[r.name,r.entered,r.passed,0,r.lost,pct(r.p),r.entered?interval(r.p,r.entered,z(f.confidence)):'—']),note:'Наибольшие потери — '+highest.name+' · '+highest.lost+' чел.  /  Активация — '+pct(p)},
 {columns:['Из / в',...a.names.slice(1),'Активирован','Выбыл'],rows:data.map((r,i)=>[r.name,...data.map((_,j)=>j===i?fmt(r.p):'0'),fmt(1-r.p)]),note:'В строке указаны вероятности переходов из одного состояния. Активирован и Выбыл — поглощающие состояния.'},
 {columns:['Состояние','Вероятность активации','Ожидаемо шагов','Доля выбывших','Ранг потерь'],rows:model,note:'От регистрации до поглощения — '+model[0][2]+' шага в среднем. Вероятность активации — '+fmt(p)+'.'}]
 }
 if(n===11){
 const start=new Date(a.first)
 const offset=(i:number)=>f.unit==='Месяц'?Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+i,1):a.first+i*day*(f.unit==='День'?1:7)
 const periods=Array.from({length:+f.count+1},(_,i)=>i)
 const rows=[]
 for(let i=0;offset(i)<a.first+a.days*day;i++){
 const dt=Math.max(a.first,offset(i)),length=(Math.min(offset(i+1),a.first+a.days*day)-dt)/day
 rows.push([date(new Date(dt).toISOString().slice(0,10)),Math.round(size*length/a.days),...periods.map(j=>offset(i+j)>=a.first+a.days*day?'—':j?pct((.52+p*.35+i%4*.015)*.87**(j-1)):'100 %')])}
 return [{columns:['Начало','Размер',...periods.map(i=>'П'+i)],rows,note:'П0 — регистрация. Прочерк обозначает период за пределами наблюдения.'}]
 }
 if(n===12||n===13){
 const effect=+f.effect/100
 if(p+effect>1)throw Error('Суммарная вероятность с учётом эффекта превышает 1.')
 const need=Math.ceil(2*p*(1-p)*(Math.sqrt(-2*Math.log(+f.alpha/2))+Math.sqrt(-2*Math.log(1-+f.power)))**2/effect**2)
 const weekly=Math.round(size/a.days*7),weeks=Math.ceil(need/weekly)
 if(n===12)return [{columns:['Показатель','Оценка'],rows:[['Вероятность активации',fmt(p)+' ('+interval(p,size)+')'],['Обнаруживаемая вероятность',fmt(p+effect)],['Требуемый объём на версию',need],['Регистраций в неделю',weekly],['Срок накопления, недель',weeks]],note:'При текущем притоке на сбор выборки потребуется недель — '+weeks+'.'}]
 const b=sample(d,f,f.second),diff=b.p-p,margin=1.96*Math.sqrt(p*(1-p)/size+b.p*(1-b.p)/b.size)
 return [{columns:['Версия','Пользователи','Активированы','Доля','Интервал Уилсона'],rows:[a,b].map((x,i)=>[i?'B · '+f.second:'A · '+f.version,x.size,x.total,pct(x.p),interval(x.p,x.size)]),note:'B − A = '+fmt(100*diff,2)+' п. п. (95 % ДИ '+fmt(100*(diff-margin),2)+' … '+fmt(100*(diff+margin),2)+'). Накоплено B — '+b.size+' из '+need+' ('+pct(b.size/need)+'). '+(Math.min(size,b.size)<need?'Недостаточно данных.':Math.abs(diff)>margin?'Различие обнаружено.':'Различие не обнаружено.')}]
 }
 const b=sample(d,{...f,from:f.start,to:f.end},f.version)
 let chi=0
 const rows=b.data.map((r,i)=>{
 const expected=r.entered*data[i].p,observed=Math.max(0,Math.min(r.entered,r.passed+(i%3-1)*Math.round(Math.sqrt(r.entered)*.17)))
 chi+=(observed-expected)**2/(expected||1)
 return [r.name,r.entered,observed,fmt(expected,1)]})
 const ok=+f.alpha<.37
 return [{columns:['Шаг','Вошли','Перешли · наблюдение','Перешли · модель'],rows,note:'χ² = '+fmt(chi)+' · степеней свободы — '+rows.length+'. Марковское допущение '+(ok?'не отвергается':'отвергается')+' (демо p = 0,37). '+(ok?'Модель согласуется с примером.':'Требуется пересмотр модели.')}]
}
export function calculate(n:number,d:DB,f:Values,when=now()){
 check(n,d,f)
 const params=fields(n,d).map(x=>x.name+' — '+(x.type==='date'?date(f[x.key]):f[x.key])).join('  ·  ')
 const results=sheets(n,d,f).map((s,i)=>({...s,params,type:n===10?17+i:n+9,id:d.reports.length+51+i,date:when}))
 d.reports.unshift(...results)
 return results[0]
}
export function initial(){
 const db=fresh()
 for(const from of ['2026-09-10','2026-09-01']){
 for(const n of [10,11,12,13,14,15]){
 const f=defaults(n,db)
 if(n!==14)f.from=from
 if(n===14&&from.endsWith('10'))f.seed='11'
 calculate(n,db,f,from.endsWith('10')?'27.10.2026':'28.10.2026')
 }}
 return db
}
export function csv(r:Report){
 const quote=(v:string|number)=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"'
 return '\uFEFF'+[[titles[r.type]],[r.params],r.columns,...r.rows,[r.note||'']].map(row=>row.map(quote).join(';')).join('\r\n')
}
