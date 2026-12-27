import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-ext-400.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-ext-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-ext-700.css'
import '@fontsource/lora/latin-400.css'
import '@fontsource/lora/latin-ext-400.css'
import '@fontsource/lora/latin-500.css'
import '@fontsource/lora/latin-ext-500.css'
import '@fontsource/lora/latin-600.css'
import '@fontsource/lora/latin-ext-600.css'
import './stil.css'
import { createRoot } from 'react-dom/client'
import './yukle'
import { App } from './App'
import { PencereSaglayici } from './ortak'
import { ilkGunuYaz } from './veri/islemler'
import { oturumDegisti, senkronKur } from './veri/senkron'
import { oturumBaslat } from './veri/supabase'

void ilkGunuYaz()
// iPhone'da düğmelerin basılınca tepki vermesi (:active) için gerekir.
document.addEventListener('touchstart', () => {}, { passive: true })
senkronKur()
oturumBaslat((s) => void oturumDegisti(s))
// Tarayıcı yer açmak için kayıtları silmesin.
void navigator.storage?.persist?.()
createRoot(document.getElementById('root')!).render(<PencereSaglayici><App /></PencereSaglayici>)
