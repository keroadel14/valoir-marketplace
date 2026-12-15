import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { loadPhotoManifest } from '@/utils/productImages'

// The photo manifest is a tiny file; wait for it (at most 1.5 s) so the first paint already shows real photos when they exist.
const manifest = Promise.race([loadPhotoManifest(), new Promise<void>((r) => setTimeout(r, 1500))])

manifest.finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
