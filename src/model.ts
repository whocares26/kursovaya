import seed from './seed.json'
import titles from './titles.json'
export {titles}
export type Values=Record<string,string>
export type Sheet={columns:string[],rows:(string|number)[][],note?:string}
export type Report=Sheet & {id:number,type:number,params:string,date:string}
export function fresh(){return {...structuredClone(seed),reports:[] as Report[]}}
export type DB=ReturnType<typeof fresh>
export const menus:Record<number,number[]>={2:[3,9,16],3:[4,5,6,7,8],9:[10,11,12,13,14,15],16:[17,18,19,20,21,22,23,24,25],28:[29,36,4],29:[30,31,32,33,34,35]}
export const verbs:Record<number,string>={1:'Войти',5:'Сохранить',6:'Сохранить',7:'Зарегистрировать',8:'Сохранить',10:'Рассчитать',11:'Рассчитать',12:'Рассчитать',13:'Рассчитать',14:'Выполнить',15:'Выполнить',25:'Сформировать',31:'Выпустить',32:'Отозвать',34:'Создать',35:'Заблокировать',36:'Показать'}
export function allowed(role:string,n:number){
 return n===1||(['ADMIN','ANALYST'].includes(role)&&(n===4||n===38||(role==='ADMIN'?n>=28&&n<=36:n>=2&&n<=25)))
}
export const date=(s:string)=>s.split('-').reverse().join('.')
export const now=()=>new Date().toLocaleDateString('ru-RU')
export const label=(r:Report)=>'№ '+r.id+' · '+titles[r.type]+' · '+r.date
export function login(db:DB,f:Values){
 const u=db.accounts.find(x=>x[0]===f.login&&x[3]===f.password&&f.password)
 if(!u)throw Error('Неверный логин или пароль')
 if(u[2]!=='Активна')throw Error('Учётная запись заблокирована')
 return u
}
export function fields(n:number,d:DB,user=''){
 const list:{key:string,name:string,type:string,options:string[],value:string}[]=[]
 function add(key:string,name:string,spec:string|string[]='text',value=''){
 const options=typeof spec==='string'?[]:spec
 list.push({key,name,type:typeof spec==='string'?spec:'select',options,value:value||options[0]||''})
 }
 const vs=d.versions.map(v=>v.code), days=()=>add('days','Окно неактивности, сут.','number',String(d.days))
 const period=(name:string,a='2026-09-01',b='2026-10-28')=>{
 add('from',name+' с','date',a);add('to',name+' по','date',b)}
 const confidence=()=>add('confidence','Уровень доверия',['0,95','0,90','0,99'])
 const alpha=()=>add('alpha','Уровень значимости','number','0.05')
 if(n===1||n===34){
 add('login','Логин')
 if(n===34)add('role','Роль',['ANALYST','ADMIN'])
 add('password',n===1?'Пароль':'Временный пароль','password')}
 if(n===5||n===6){
 add('code',n===5?'Код шага':'Шаг',n===5?'text':d.steps.map(x=>x[0]),n===6?'PROFILE':'')
 add('name','Наименование шага','text',n===6?d.steps.find(x=>x[0]==='PROFILE')![1]:'')
 add('target','Целевой шаг (продуктовая активация)','checkbox',n===6?d.steps.find(x=>x[0]==='PROFILE')![2]:'')}
 if(n===7){add('code','Код версии');add('date','Дата ввода в действие','date');add('note','Описание изменений')}
 if(n===8)days()
 if([10,11,12,13,15].includes(n)){
 add('version',n===13?'Версия A (базовая)':'Версия сценария',vs,n===13?'v1':'v2')
 if(n===13)add('second','Версия B',vs,'v2')
 if(n===15){period('Период оценки','2026-09-01','2026-09-30');add('start','Период проверки с','date','2026-10-01');add('end','Период проверки по','date','2026-10-28')}
 else period('Период регистрации')
 }
 if([10,11,15].includes(n))days()
 if(n===10)confidence()
 if(n===11){add('unit','Период когорты',['Неделя','День','Месяц']);add('count','Число отслеживаемых периодов','number','6')}
 if(n===10||n===11){
 add('device','Тип устройства',['Все','Компьютер','Телефон','Планшет'])
 add('method','Способ регистрации',['Все','Email','OAuth'])
 add('source','Источник привлечения',['Все','Поиск','Реклама','Соцсети'])}
 if(n===12||n===13){add('effect','Минимальный обнаруживаемый эффект, п. п.','number','10');alpha();add('power','Мощность','number','0.8')}
 if(n===14){add('matrix','Матрица переходов',d.reports.filter(r=>r.type===18).map(label));add('users','Число моделируемых пользователей','number','120');add('repeat','Число повторов','number','1000');confidence();add('seed','Начальное значение генератора','number','42')}
 if(n===15)alpha()
 if(n===25){add('result','Результат',d.reports.map(label));add('format','Формат файла',['CSV','PDF через печать'])}
 if(n===31)add('name','Наименование источника')
 if(n===32)add('key','Ключ источника',d.keys.filter(x=>x[4]==='Действует').map(x=>'№ '+x[0]+' — '+x[1]))
 if(n===35)add('account','Учётная запись',d.accounts.filter(x=>x[2]==='Активна'&&x[0]!==user).map(x=>x[0]))
 if(n===36){period('Период','2026-10-01');add('reason','Код причины',['Все',...new Set(d.log.map(x=>x[3]))])}
 return list
}
export const defaults=(n:number,d:DB,user=''):Values=>Object.fromEntries(fields(n,d,user).map(x=>[x.key,x.value]))
export function check(n:number,d:DB,f:Values,user=''){
 for(const x of fields(n,d,user)){
 const v=f[x.key]
 if(x.type==='checkbox')continue
 if(!v?.trim()||x.type==='select'&&!x.options.includes(v)||x.type==='number'&&!Number.isFinite(+v)||x.type==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(v)||isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))throw Error('Проверьте поле «'+x.name+'»')
 }
 if(f.from>f.to||f.start>f.end||f.start<=f.to)throw Error('Проверьте порядок дат. Периоды оценки и проверки не должны пересекаться.')
 if(n===13&&f.version===f.second)throw Error('Выберите разные версии')
 for(const [k,min,max] of [['days',1,90],['count',1,12],['users',1,1000000],['repeat',1,1000000],['seed',0,2147483647]] as const)
 if(k in f&&(!Number.isInteger(+f[k])||+f[k]<min||+f[k]>max))throw Error('Допустимы целые значения от '+min+' до '+max)
 if(+f.alpha<=0||+f.alpha>=1||+f.power<=0||+f.power>=1||+f.effect<=0||+f.effect>=100)throw Error('Значимость и мощность должны быть между 0 и 1, эффект — между 0 и 100 п. п.')
 if(n===34&&(!/^[a-z0-9]{3,63}$/i.test(f.login)||f.password.length<8||d.accounts.some(x=>x[0].toLowerCase()===f.login.toLowerCase())))throw Error('Нужны уникальный логин (3–63 латинские буквы или цифры) и пароль от 8 символов.')
 if([5,7].includes(n)&&(!/^[a-z0-9_-]{1,32}$/i.test(f.code)||(n===5?d.steps.map(x=>x[0]):d.versions.map(x=>x.code)).includes(f.code)))throw Error('Код должен быть уникальным. Используйте латиницу, цифры, дефис или подчёркивание.')
}
export function change(n:number,d:DB,f:Values,user:string,order:string[]=[]){
 check(n,d,f,user)
 if(n===5)d.steps.push([f.code,f.name.trim(),f.target])
 if(n===6){
 const step=d.steps.find(x=>x[0]===f.code)!
 if(step[2]!==f.target&&d.versions.some(v=>v.steps.includes(f.code)))throw Error('Изменение нарушит состав целевых шагов версии.')
 step.splice(1,2,f.name.trim(),f.target)}
 if(n===7){
 const targets=order.filter(c=>d.steps.find(x=>x[0]===c)?.[2])
 if(order[0]!=='REG'||targets.length!==1||order.at(-1)!==targets[0]||new Set(order).size!==order.length||order.some(c=>!d.steps.some(x=>x[0]===c)))throw Error('Начните с регистрации и завершите единственным целевым шагом.')
 d.versions.push({code:f.code,date:f.date,note:f.note,steps:[...order]})}
 if(n===8){d.days=+f.days;d.changed=now()}
 if(n===31){const id=String(d.keys.length+1);d.keys.push([id,f.name,now(),'—','Действует',user]);return 'Ключ источника выпущен. Значение показано один раз — demo_source_'+id+'_sample'}
 if(n===32)d.keys.find(x=>x[0]===f.key.split(' ')[1])!.splice(3,2,now(),'Отозван')
 if(n===34)d.accounts.push([f.login,f.role,'Активна',f.password])
 if(n===35)d.accounts.find(x=>x[0]===f.account)![2]='Заблокирована'
 return n<9?'Справочник изменён':'Подтверждение операции. '+({32:'Ключ отозван',34:'Учётная запись создана',35:'Учётная запись заблокирована'} as Record<number,string>)[n]
}
export function journal(d:DB,f:Values){
 check(36,d,f)
 const rows=d.log.filter(x=>x[0].slice(0,10)>=f.from&&x[0].slice(0,10)<=f.to&&(f.reason==='Все'||x[3]===f.reason))
 const summary=[...new Set(rows.map(x=>x[3]))].map(k=>[k,rows.filter(x=>x[3]===k).length] as const).sort((a,b)=>b[1]-a[1])
 return {columns:['Время приёма','Пакет','Событие','Код причины','Поле','Ключ'],rows,note:summary.map(x=>x.join(' × ')).join('   ·   ')}
}
