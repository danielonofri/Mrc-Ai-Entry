import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const serviceWorkerUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, window.location.origin)
    navigator.serviceWorker.register(serviceWorkerUrl.href)
      .catch(error => console.error('No se pudo registrar el servicio de la PWA:', error))
  })
}

createRoot(document.getElementById('root')!).render(<App />)
