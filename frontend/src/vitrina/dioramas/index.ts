/*
 * Un diorama por logro, cada uno en su archivo. Cada pieza pertenece a un objetivo: con el objetivo cumplido está
 * construida y pintada, y si no queda grabada en líneas. Los objetivos se reconocen por su región (`ARG`, `AR-A`) y
 * no por el nombre. Un logro que no está acá se muestra con el pedestal tapado: para sumarle diorama, un archivo
 * nuevo y una línea en DIORAMAS (la skill `crear-diorama` lleva el paso a paso).
 * Las medidas son de un diorama de radio ~0,75 parado en y = 0.
 */
import type { Constructor } from '../piezas'
import { asiria } from './asiria'
import { bosforo } from './bosforo'
import { campania_libertadora } from './campania_libertadora'
import { continentes } from './continentes'
import { cuyo } from './cuyo'
import { jurisdicciones } from './jurisdicciones'
import { litoral } from './litoral'
import { mercosur } from './mercosur'
import { noa } from './noa'
import { pacto_de_varsovia } from './pacto_de_varsovia'
import { patagonia } from './patagonia'
import { plata } from './plata'
import { qhapaq_nan } from './qhapaq_nan'
import { ruta_de_la_seda } from './ruta_de_la_seda'
import { sudamerica } from './sudamerica'
import { virreinato } from './virreinato'

export const DIORAMAS: Record<string, Constructor> = {
  plata,
  mercosur,
  noa,
  litoral,
  cuyo,
  jurisdicciones,
  continentes,
  qhapaq_nan,
  patagonia,
  bosforo,
  asiria,
  sudamerica,
  virreinato,
  campania_libertadora,
  pacto_de_varsovia,
  ruta_de_la_seda,
}

/** Las piezas del diorama de un logro, sin las de objetivos que el logro no tiene. null si todavía no tiene diorama. */
export function armarDiorama(...[logro, vitrina]: Parameters<Constructor>) {
  const constructor = DIORAMAS[logro.id]
  if (!constructor) return null
  const diorama = constructor(logro, vitrina)
  return { ...diorama, piezas: diorama.piezas.filter((p) => p.o !== -1) }
}
