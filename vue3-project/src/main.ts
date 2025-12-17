import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

const app = createApp(App)
console.log(app.config)
app.config.globalProperties.devicePixelRatio = devicePixelRatio
app.use(createPinia())
app.use(router)

app.mount('#app')
