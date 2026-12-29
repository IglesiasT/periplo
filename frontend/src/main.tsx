import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
// La hoja de MapLibre va antes que la nuestra: si no, sus reglas pisan las del tema en la escala y los créditos.
import 'maplibre-gl/dist/maplibre-gl.css'
import './pantallas/pantalla.css'
import './index.css'
import { ErrorApi, reintentar } from './api'
import { avisar, avisarSueltos } from './avisos'
import App from './App.tsx'
import { cuidarCopia } from './copia'
import { SOLO_LECTURA } from './lectura'
import BarreraDeErrores from './components/BarreraDeErrores'
import { ProveedorConfirmacion } from './components/Confirmacion'
import { ProveedorTema } from './tema/ProveedorTema'

// Caché compartida de las respuestas de la API (ver hooks/consultas.ts).
const clienteConsultas = new QueryClient({
  // Un guardado que falla se avisa siempre, aunque ya se esté mirando otra cosa. Lo que el servidor rechaza por cómo
  // está escrito (400) o porque cambió en otro lado (409) lo cuenta el formulario, que es donde se arregla.
  mutationCache: new MutationCache({
    onError: (error, _variables, _resultado, mutacion) => {
      const que = mutacion.options.meta?.que
      if (!que || (error instanceof ErrorApi && [400, 409].includes(error.status))) return
      avisar(`${String(que)}. ${error.message}`)
    },
  }),
  // networkMode: el servidor es la compu (o la copia del celular), no internet. Sin red, pedir igual.
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: reintentar, networkMode: 'always' } },
})

// En el celular, una copia para verlo con la compu apagada. Solo en la app compilada: Vite cambia sus archivos todo el tiempo.
if (SOLO_LECTURA && import.meta.env.PROD) cuidarCopia(() => clienteConsultas.invalidateQueries())

avisarSueltos()

// Si algo falla antes de que se vea la app, o se la lleva puesta entera, se ve la pantalla que trae index.html
// (src/pantallas/arranque.html).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProveedorTema>
      <QueryClientProvider client={clienteConsultas}>
        <BarreraDeErrores>
          <ProveedorConfirmacion>
            <App />
          </ProveedorConfirmacion>
        </BarreraDeErrores>
      </QueryClientProvider>
    </ProveedorTema>
  </StrictMode>,
)
