import { createRouter, createWebHashHistory } from 'vue-router'
import HomePagina from './ui/views/HomePagina.vue'

export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomePagina },
    { path: '/kansenkaart', component: () => import('./ui/views/KansenkaartPagina.vue') },
    { path: '/woning', component: () => import('./ui/views/WoningPagina.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})
