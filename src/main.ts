import {createApp} from 'vue'
import {createRouter,createWebHashHistory} from 'vue-router'
import App from './App.vue'
import './style.css'
const router=createRouter({history:createWebHashHistory(),routes:[{path:'/:id?',component:App},{path:'/:pathMatch(.*)*',redirect:'/1'}]})
createApp(App).use(router).mount('#app')
