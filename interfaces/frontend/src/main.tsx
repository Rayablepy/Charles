import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { readInvisibility } from './lib/invisibility.ts'

if (window.charles?.platform === 'darwin') {
  document.documentElement.classList.add('platform-mac')
}

void window.charles?.setInvisibility?.(readInvisibility()).catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
