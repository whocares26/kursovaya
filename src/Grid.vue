<script setup lang="ts">
import type {Sheet} from './model'
defineProps<{sheet:Sheet,kind?:number}>()
const num=(v:string|number)=>parseFloat(String(v).replace(',','.'))
</script>
<template>
<div class="scroll"><table :class="{numbers:kind}">
<thead><tr><th v-for="(c,i) in sheet.columns" :key="i">{{c}}</th></tr></thead>
<tbody><tr v-for="(row,j) in sheet.rows" :key="j">
<td v-for="(v,i) in row" :key="i" :class="{loss:kind===17&&i===4&&num(v)===Math.max(...sheet.rows.map(r=>num(r[4]))),status:['Да','Активна','Действует'].includes(String(v))}"
:style="(kind===20&&i>1||kind===18&&i>0)&&num(v)>0?{backgroundColor:'rgba(0,128,116,'+num(v)*(kind===20?.0028:.28)+')'}:{}">
{{v||v===0?v:'—'}}
<div class="track" v-if="(kind===17&&i===5)||(kind===22&&i===3)||(kind===19&&i===1)"><div :style="{width:num(v)*(kind===19?100:1)+'%'}"></div></div>
</td></tr></tbody></table></div>
<p v-if="!sheet.rows.length" class="note">Нет записей за выбранный период</p>
<p v-if="sheet.note" class="note">{{sheet.note}}</p>
</template>
