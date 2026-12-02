import { createRouter, createWebHashHistory } from 'vue-router'
import HomePage from './ui/views/HomePage.vue'

export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomePage },
    { path: '/kansenkaart', component: () => import('./ui/views/OpportunityMapPage.vue') },
    { path: '/woning', component: () => import('./ui/views/WoningPage.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})
