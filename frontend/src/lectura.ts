/** Desde otro dispositivo (el celular, por Tailscale) Periplo se lee y no se edita. Depende de por dónde se entra y no
 *  del ancho: en la compu se puede editar también con la ventana angosta. Django hace cumplir lo mismo de su lado
 *  (backend/mapa/middleware.py). */
const ESTA_MAQUINA = ['localhost', '127.0.0.1', '[::1]']

export const esEstaMaquina = (host: string) => ESTA_MAQUINA.includes(host)

export const SOLO_LECTURA = typeof window !== 'undefined' && !esEstaMaquina(window.location.hostname)
