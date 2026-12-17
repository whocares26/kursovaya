<script setup lang="ts">
import {ref,computed,watch,nextTick,onMounted,onUnmounted} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {titles,menus,verbs,allowed,login,change,journal,fields,defaults,label,date,check,type DB,type Values,type Report} from './model'
import {calculate,csv,initial} from './reports'
import Grid from './Grid.vue'
const router=useRouter(),route=useRoute(),storage='activation.v1'
const db=ref<DB>(JSON.parse(localStorage.getItem(storage)||'null')||initial())
const user=ref<string[]>([]),admin=computed(()=>user.value[1]==='ADMIN'),home=computed(()=>admin.value?28:2)
const page=ref(1),modal=ref(0),msg=ref(0),text=ref(''),closed=ref(false)
const dialog=ref<HTMLDialogElement>(),alertBox=ref<HTMLDialogElement>()
const current=computed(()=>modal.value||page.value)
const f=ref<Values>({}),version=ref('v2'),selected=ref(0),printing=ref<Report>()
const order=ref<string[]>([]),left=ref(''),right=ref('')
const catalog=computed(()=>db.value.steps.filter(x=>!order.value.includes(x[0])))
const steps=computed(()=>db.value.versions.find(v=>v.code===version.value)!.steps)
const step=(c:string)=>db.value.steps.find(x=>x[0]===c)!
const specs=computed(()=>fields(current.value,db.value,user.value[0]))
const log=ref(journal(db.value,defaults(36,db.value)))
const reports=computed(()=>db.value.reports.filter(r=>r.type===page.value))
const report=computed(()=>reports.value.find(r=>r.id===selected.value)||reports.value[0])
const latest=computed(()=>db.value.reports.find(r=>r.type===17)!)
const parent=computed(()=>page.value===4&&!admin.value?3:page.value>=17&&page.value<=24?16:[30,33].includes(page.value)?29:home.value)
const commands:Record<number,string>={5:'Добавить шаг',6:'Изменить шаг',7:'Зарегистрировать версию сценария',8:'Задать окно неактивности',14:'Имитационная проверка',25:'Выгрузить результат',31:'Выпустить ключ источника',32:'Отозвать ключ источника',34:'Создать учётную запись',35:'Заблокировать учётную запись'}
const command=(i:number)=>commands[i]||titles[i>=10&&i<=15?i===10?17:i+9:i]
const hints:Record<number,string>={3:'Шаги, версии и окно неактивности',9:'Параметры анализа и проверки модели',16:'Сохранённые отчёты и выгрузка',29:'Ключи источника и учётные записи',36:'Причины и время отклонения',4:'Состав и порядок шагов',10:'Прохождение шагов и потери',11:'Возвращаемость по периодам',12:'Размер выборки и срок накопления',13:'Разность долей активации',14:'Смещение и покрытие интервала',15:'Сопоставление модели с наблюдениями',8:'От 1 до 90 суток. После этого срока без событий пользователь считается выбывшим.',34:'Логин — 3–63 латинские буквы или цифры. Пароль — от 8 символов. Используйте только учебные данные.',32:'Доступны действующие ключи. Отозванный ключ останется в журнале ключей.',35:'Собственная запись исключена. Вход для выбранной записи будет закрыт.',7:'Первый шаг — регистрация, последний — единственный целевой шаг.',25:'CSV сохраняется локально. Для PDF выберите «Сохранить как PDF» в окне печати.'}
const icons:Record<number,string>={2:'M3 10 12 3 21 10V21H14V14H10V21H3Z',3:'M4 3H10V9H4ZM14 15H20V21H14ZM7 9V18H14',9:'M3 4H21L14 12V19L10 21V12Z',16:'M3 20H21M6 16V10M12 16V4M18 16V7',29:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',36:'M4 3H20V21H4ZM8 8H16M8 12H16M8 16H13',4:'M3 5H21V19H3ZM3 10H21M10 5V19'}
const save=()=>localStorage.setItem(storage,JSON.stringify(db.value))
function message(id:number,s:string){
 msg.value=id;text.value=s
 nextTick(()=>alertBox.value?.showModal())
}
function dismiss(){alertBox.value?.close();msg.value=0;text.value=''}
function cancel(){dialog.value?.close();modal.value=0;f.value=defaults(page.value,db.value,user.value[0])}
function go(n:number){
 if(!allowed(user.value[1],n)){logout();message(26,'Недостаточно прав');return}
 if(verbs[n]&&![1,36].includes(n)||n===38){
 modal.value=n;f.value=defaults(n,db.value,user.value[0])
 order.value=[...db.value.versions[1].steps];left.value=catalog.value[0]?.[0];right.value='REG'
 nextTick(()=>dialog.value?.showModal())
 }else router.push('/'+n)
}
function logout(){user.value=[];closed.value=false;router.replace('/1');page.value=1;f.value=defaults(1,db.value)}
async function finish(){
 user.value=[];f.value=defaults(1,db.value)
 await router.replace('/1')
 closed.value=true
}
function sync(event:StorageEvent){
 if(event.key!==storage)return
 db.value=event.newValue?JSON.parse(event.newValue):initial()
 if(!db.value.versions.some(x=>x.code===version.value))version.value='v2'
 if(modal.value)cancel()
 if(user.value.length&&!db.value.accounts.some(x=>x[0]===user.value[0]&&x[1]===user.value[1]&&x[2]==='Активна')){
 logout()
 message(26,'Недостаточно прав')
 }
 if(page.value===36){f.value=defaults(36,db.value);log.value=journal(db.value,f.value)}
}
onMounted(()=>window.addEventListener('storage',sync))
onUnmounted(()=>window.removeEventListener('storage',sync))
function reset(){localStorage.removeItem(storage);db.value=initial();version.value='v2';logout();message(27,'Демонстрационные данные восстановлены')}
watch(()=>route.fullPath,()=>{
 if(!route.matched.length)return
 const n=Number(route.params.id||1)
 if(modal.value)cancel()
 if(!allowed(user.value[1],n)||![1,2,3,4,9,16,17,18,19,20,21,22,23,24,28,29,30,33,36].includes(n)){logout();message(26,'Недостаточно прав');return}
 if(n===1){user.value=[];closed.value=false}
 page.value=n;f.value=defaults(n,db.value,user.value[0])
 if(n===36)log.value=journal(db.value,f.value)
 window.scrollTo(0,0)
},{immediate:true})
function edit(){
 const s=step(f.value.code)
 f.value.name=s[1];f.value.target=s[2]
}
function move(k:number){
 const a=order.value,i=a.indexOf(right.value)
 if(k===2&&left.value){a.push(left.value);right.value=left.value;left.value=catalog.value[0]?.[0]||''}
 if(k===-2&&i>=0){left.value=a.splice(i,1)[0];right.value=a[0]||''}
 if(Math.abs(k)===1&&i>=0&&a[i+k])a.splice(i+k,0,a.splice(i,1)[0])
}
async function submit(){
 const n=current.value,d=db.value,v=f.value
 try{
 if(!allowed(user.value[1],n))throw Error('Недостаточно прав')
 if(n===1){
 user.value=login(d,v);await router.replace('/'+home.value)
 if(admin.value){const j=journal(d,defaults(36,d));if(j.rows.length)message(37,'Отклонено событий — '+j.rows.length+'. Основная причина — '+j.note.split('   ·')[0])}
 return}
 if(n===36){log.value=journal(d,v);return}
 if(n>=10&&n<=15){const r=calculate(n,d,v);save();selected.value=r.id;cancel();go(r.type);return}
 let result=''
 if(n===25){
 check(n,d,v)
 const r=d.reports.find(x=>label(x)===v.result)!
 if(v.format==='CSV'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv(r)],{type:'text/csv;charset=utf-8'}));a.download='activation-'+r.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 result='Файл сформирован'
 }else{dialog.value?.close();printing.value=r;await nextTick();try{window.print()}finally{printing.value=undefined};result='Печатная форма подготовлена. Сохранение зависит от выбора в окне печати.'}
 }else{result=change(n,d,v,user.value[0],order.value);save()}
 cancel();message(27,result)
 }catch(e){if(n===25&&!dialog.value?.open)dialog.value?.showModal();message(26,n===25?'Ошибка формирования файла. '+(e as Error).message:(e as Error).message)}
}
</script>
<template>
<div class="workspace" :class="{entry:page===1}">
<aside v-if="page!==1">
<div class="brand"><i></i>Activation Analytics</div>
<small>Навигация</small>
<nav><button v-for="i in [home,...menus[home]]" :key="i" :data-go="i" :class="{active:page===i||page!==home&&parent===i&&i!==home}" @click="go(i)">
<svg viewBox="0 0 24 24"><path :d="icons[i===28?2:i]"/></svg>{{i===home?'Рабочее место':titles[i]}}</button></nav>
<div class="bottom">
<button data-go="38" @click="go(38)">Справка</button>
<button @click="reset">Сбросить демоданные</button>
<div class="identity"><b>{{user[0]}}</b><span>{{user[1]}}</span></div>
<button @click="logout">Выйти из системы</button></div>
</aside>
<main v-if="page!==1">
<header><div><button @click="go(home)">{{admin?'Администратор':'Аналитик'}}</button><span v-if="page!==home"> / </span><button v-if="page!==home" @click="go(parent)">{{parent===home?'Рабочее место':titles[parent]}}</button></div><span class="demo">Демонстрационные данные</span></header>
<article>
<div class="line"><h1>{{titles[page]}}</h1><button class="close" aria-label="Закрыть окно" @click="page===home?finish():go(parent)">×</button></div>
<template v-if="menus[page]">
<div class="panel actions" :class="{compact:page===16}">
<button v-for="i in menus[page]" :key="i" :data-open="i" @click="selected=0;go(i)">
<span>{{command(i)}}</span><span class="hint">{{page===16&&i!==25?db.reports.filter(r=>r.type===i).length+' сохр.':hints[i]}}</span><strong>→</strong>
</button></div>
<template v-if="page===2">
<div class="line"><h2>Воронка активации</h2><span>№ {{latest.id}} · {{latest.date}}</span></div>
<section class="panel plot">
<div class="legend"><span>Шаг</span><span>Прошли от начала воронки</span><b>Чел.</b><span>Переход</span></div>
<div v-for="row in latest.rows" :key="row[0]"><span>{{row[0]}}</span><div class="bar"><div :style="{width:100*Number(row[2])/Number(latest.rows[0][1])+'%'}"></div></div><b>{{row[2]}}</b><span>{{row[5]}}</span></div>
<p>{{latest.note}}</p></section></template>
<template v-if="page===28"><h2>Причины отклонения событий</h2><section class="panel plot">
<div v-for="reason in new Set(db.log.map(x=>x[3]))" :key="reason"><span>{{reason}}</span><div class="bar"><div :style="{width:100*db.log.filter(x=>x[3]===reason).length/db.log.length+'%'}"></div></div><b>{{db.log.filter(x=>x[3]===reason).length}}</b></div></section></template>
<template v-if="page===3"><h2>Версии сценария</h2><Grid :sheet="{columns:['Код','Дата ввода','Шагов','Описание изменений'],rows:db.versions.map(v=>[v.code,date(v.date),v.steps.length,v.note])}"/></template>
<template v-if="page===16"><h2>Сохранённые результаты</h2><Grid :sheet="{columns:['Номер','Отчёт','Дата','Параметры'],rows:db.reports.map(r=>[r.id,titles[r.type],r.date,r.params])}"/></template>
</template>
<template v-if="page===4">
<div class="split"><div><h2>Шаги сценария</h2><Grid :sheet="{columns:['Код','Наименование шага','Целевой'],rows:db.steps}"/></div>
<div><h2>Версии сценария</h2><Grid :sheet="{columns:['Код','Дата ввода','Шагов','Изменения'],rows:db.versions.map(v=>[v.code,date(v.date),v.steps.length,v.note])}"/>
<p class="note">Окно неактивности — {{db.days}} сут. · изменено {{db.changed}}</p></div></div>
<section class="panel sequence"><label>Версия сценария<select v-model="version"><option v-for="v in db.versions" :key="v.code">{{v.code}}</option></select></label>
<ol><li v-for="c in steps" :key="c">{{step(c)[1]}}{{step(c)[2]?' (целевой)':''}}</li></ol></section>
</template>
<Grid v-if="page===30" :sheet="{columns:['Идентификатор','Источник','Выпущен','Отозван','Состояние','Администратор'],rows:db.keys}"/>
<Grid v-if="page===33" :sheet="{columns:['Логин','Роль','Статус'],rows:db.accounts.map(x=>x.slice(0,3))}"/>
<template v-if="report">
<label class="selector">Результат<select :value="report.id" @change="selected=Number(($event.target as HTMLSelectElement).value)"><option v-for="r in reports" :key="r.id" :value="r.id">{{label(r)}}</option></select></label>
<p class="params">{{report.params}}</p>
<Grid :sheet="report" :kind="page"/>
</template>
<div v-if="page===36" id="filters"></div>
<Grid v-if="page===36" :sheet="log"/>
</article></main>
<div v-else class="login"><div class="brand"><i></i>Activation Analytics</div><div id="signin"></div>
<button v-if="closed" class="primary" @click="closed=false">Вход в систему</button>
<button @click="reset">Сбросить демоданные</button></div>
<dialog ref="dialog" @cancel.prevent="cancel" aria-labelledby="modal-heading"><div id="form"></div>
<template v-if="modal===38"><div class="line"><h2 id="modal-heading">Справка</h2><button class="close" aria-label="Закрыть" @click="cancel">×</button></div>
<h3>{{titles[home]}}</h3>
<template v-if="admin"><p>В разделе «Доступ» выпустите ключ и скопируйте его из подтверждения. Для отзыва выберите действующий ключ.</p><p>Создайте оператора с временным паролем. Блокировка запрещает следующий вход. Справочник доступен для чтения.</p><p>В журнале задайте даты и причину, затем нажмите «Показать».</p></template>
<template v-else><p>В «Сценариях» задайте окно неактивности и проверьте порядок шагов. Зарегистрировать можно путь от регистрации до целевого шага.</p><p>Откройте «Расчёты», выберите задачу и период. Для v1 есть примеры с июня, для v2 — с сентября по 28 октября 2026 года.</p><p>В «Результатах» выберите отчёт и номер расчёта. Воронка также формирует матрицу и показатели. Для выгрузки используйте CSV или печать.</p></template>
<p class="note">Учебные оценки. Сброс удалит локальные изменения обеих ролей и завершит сеанс.</p></template>
</dialog>
<Teleport defer v-if="verbs[current]&&!closed" :to="page===1?'#signin':current===36?'#filters':'#form'">
<form novalidate @submit.prevent="submit" :class="{filters:current===36}">
<div v-if="current!==36" class="line"><h2 id="modal-heading">{{titles[current]}}</h2><button type="button" class="close" aria-label="Закрыть" @click="page===1?closed=true:cancel()">×</button></div>
<div class="fields" :class="{double:current>=10&&current<=15}">
<label v-for="x in specs" :key="x.key" :class="{wide:['matrix','effect'].includes(x.key),check:x.type==='checkbox'}">
{{x.name}}
<select v-if="x.type==='select'" v-model="f[x.key]" :name="x.key" @change="current===6&&edit()">
<option v-for="o in x.options" :key="o" :value="o">{{current===6?o+' — '+step(o)[1]:o}}</option></select>
<input v-else-if="x.type==='checkbox'" type="checkbox" v-model="f[x.key]" true-value="Да" false-value="">
<input v-else :type="x.type" :name="x.key" :value="f[x.key]" step="any" @input="f[x.key]=($event.target as HTMLInputElement).value">
</label></div>
<div v-if="current===7" class="order">
<label>Шаги справочника<select size="7" v-model="left"><option v-for="s in catalog" :key="s[0]" :value="s[0]">{{s[1]}}</option></select></label>
<div><button v-for="(k,i) in [2,-2,-1,1]" :key="k" type="button" :aria-label="['Добавить','Убрать','Выше','Ниже'][i]" @click="move(k)">{{['→','←','▲','▼'][i]}}</button></div>
<label>Шаги версии<select size="7" v-model="right"><option v-for="(c,i) in order" :key="c" :value="c">{{i+1}}. {{step(c)[1]}}</option></select></label></div>
<p v-if="current===1" class="note">Демонстрационный вход<br>analyst1 / analysis<br>admin1 / admin123</p>
<p v-else-if="hints[current]&&![10,11,12,13,14,15,36].includes(current)">{{hints[current]}}</p>
<footer><button v-if="current!==1&&current!==36" type="button" @click="cancel">Отмена</button><button class="primary">{{verbs[current]}}</button></footer>
</form>
</Teleport>
<dialog ref="alertBox" class="message" aria-labelledby="message-title" @cancel.prevent="dismiss">
<div class="line"><h2 id="message-title"><em aria-hidden="true" :class="{error:msg===26}">{{msg===26?'!':'i'}}</em>{{titles[msg]}}</h2><button aria-label="Закрыть" class="close" @click="dismiss">×</button></div>
<p>{{text}}</p><footer><button class="primary" @click="dismiss">ОК</button></footer></dialog>
</div>
<div v-if="printing" class="print"><h2>{{label(printing)}}</h2><p>{{printing.params}}</p><Grid :sheet="printing"/></div>
</template>
