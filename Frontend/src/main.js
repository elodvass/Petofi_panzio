import './assets/main.css'

import { createApp } from 'vue'
import App from './App.vue'
import { installRequestLogger } from './utils/requestLogger'

const app = createApp(App)
installRequestLogger(app)
app.mount('#app')
