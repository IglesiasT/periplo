import { keepPreviousData, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '../api'
import type { DatosViaje, DatosVisita, EstadoMarca } from '../types'

// Cada dato de la API tiene una clave en la caché de TanStack Query.
const CLAVES = {
  estados: ['estados'],
  viajes: ['viajes'],
  visitasSueltas: ['visitas-sueltas'],
  estadisticas: ['estadisticas'],
  logros: ['logros'],
  repeticion: ['repeticion'],
  colecciones: ['colecciones'],
  fotos: ['fotos'],
  // Prefijo de los años disponibles y de cada época: invalidarlo recalcula las entidades pisadas.
  historia: ['historia'],
  // Prefijo del detalle de cada región: sus visitas cambian con cualquier visita.
  regiones: ['regiones'],
  fichas: ['fichas'],
  marcas: ['marcas'],
} as const

export const useEstados = () => useQuery({ queryKey: CLAVES.estados, queryFn: api.obtenerEstados })

export const useAniosHistoricos = () =>
  useQuery({ queryKey: [...CLAVES.historia, 'anios'], queryFn: api.obtenerAniosHistoricos })

/** El mapa en `anio`, o nada si es null (el presente). Al mover el slider se sigue viendo el año
 *  anterior hasta que llega el nuevo, en lugar de parpadear al color del presente. */
export const useEpoca = (anio: number | null) =>
  useQuery({
    queryKey: [...CLAVES.historia, anio],
    queryFn: () => api.obtenerEpoca(anio!),
    enabled: anio !== null,
    placeholderData: keepPreviousData,
    // Solo cambia con las visitas, y cualquier cambio en ellas invalida esta clave (ver useInvalidar).
    staleTime: Infinity,
  })

export function usePedirEpocaPorAdelantado() {
  const cliente = useQueryClient()
  return (anio: number) => void cliente.prefetchQuery({
    queryKey: [...CLAVES.historia, anio],
    queryFn: () => api.obtenerEpoca(anio),
    staleTime: Infinity,
  })
}

export const useEstadisticas = () => useQuery({ queryKey: CLAVES.estadisticas, queryFn: api.obtenerEstadisticas })

export const useLogros = () => useQuery({ queryKey: CLAVES.logros, queryFn: api.obtenerLogros })

export const useColecciones = () => useQuery({ queryKey: CLAVES.colecciones, queryFn: api.obtenerColecciones })

export const useRepeticion = () => useQuery({ queryKey: CLAVES.repeticion, queryFn: api.obtenerRepeticion })

export const useRegion = (codigo: string | null) =>
  useQuery({
    queryKey: [...CLAVES.regiones, codigo],
    queryFn: () => api.obtenerRegion(codigo!),
    enabled: codigo !== null,
  })

/** Para leer una región desde un handler (un click en el mapa): usa la misma caché que useRegion. */
export function usePedirRegion() {
  const cliente = useQueryClient()
  return (codigo: string) =>
    cliente.fetchQuery({ queryKey: [...CLAVES.regiones, codigo], queryFn: () => api.obtenerRegion(codigo) })
}

export const useMarcas = () => useQuery({ queryKey: CLAVES.marcas, queryFn: api.listarMarcas })

/** Fuera de CLAVES a propósito: el recuadro de una región no cambia con las visitas, no hace falta invalidarlo. */
export const useEncuadre = (codigos: string[] | null) =>
  useQuery({
    queryKey: ['encuadre', ...(codigos ?? [])],
    queryFn: () => api.obtenerEncuadre(codigos!),
    enabled: Boolean(codigos?.length),
    staleTime: Infinity,
  })

export const useFichas = () => useQuery({ queryKey: CLAVES.fichas, queryFn: api.listarFichas })

// Cada guardado dice en `meta.que` qué era, para el aviso de que falló (ver main.tsx).
export function useGuardarFicha(codigo: string) {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ texto, antes }: { texto: string; antes?: string }) => api.guardarFicha(codigo, texto, antes),
    meta: { que: 'No se guardó la ficha' },
    onSuccess: invalidar,
  })
}

/** Guarda la marca de una región, o la saca con `estado: null`. */
export function useMarcar() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ codigo, estado }: { codigo: string; estado: EstadoMarca | null }): Promise<unknown> =>
      estado === null ? api.borrarMarca(codigo) : api.guardarMarca(codigo, estado),
    meta: { que: 'No se guardó la marca' },
    onSuccess: invalidar,
  })
}

export const useFotos = () => useQuery({ queryKey: CLAVES.fotos, queryFn: api.listarFotos })

export const useVisitasSueltas = () => useQuery({ queryKey: CLAVES.visitasSueltas, queryFn: api.listarVisitasSueltas })

export const useViajes = () => useQuery({ queryKey: CLAVES.viajes, queryFn: api.listarViajes })

/** Vuelve a pedir todo lo que falló, y solo eso: una consulta deshabilitada (la época, en el presente) no se toca. */
export function useReintentarFallidas() {
  const cliente = useQueryClient()
  return () => void cliente.refetchQueries({ predicate: (consulta) => consulta.state.status === 'error' })
}

/** Cualquier cambio en viajes o visitas puede cambiar el color del mapa y las estadísticas:
 *  se invalidan todas las claves y TanStack Query las vuelve a pedir. */
function useInvalidar() {
  const cliente = useQueryClient()
  return () => Promise.all(Object.values(CLAVES).map((queryKey) => cliente.invalidateQueries({ queryKey })))
}

/** `guardando` también cuenta un guardado que empezó antes de salir de la pantalla y volver: si no, un viaje nuevo se
 *  podría crear dos veces. */
export function useGuardarViaje(id?: number) {
  const invalidar = useInvalidar()
  const mutationKey = ['guardar-viaje', id ?? 'nuevo']
  const guardando = useIsMutating({ mutationKey }) > 0
  const guardar = useMutation({
    mutationKey,
    // Al editar se manda solo lo que cambió; al crear, todo.
    mutationFn: ({ datos, antes }: { datos: Partial<DatosViaje>; antes?: Partial<DatosViaje> }) =>
      id === undefined ? api.crearViaje(datos as DatosViaje) : api.actualizarViaje(id, datos, antes),
    meta: { que: 'No se guardó el viaje' },
    onSuccess: invalidar,
  })
  return { guardar, guardando }
}

export function useBorrarViaje() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: api.borrarViaje, meta: { que: 'No se borró el viaje' }, onSuccess: invalidar })
}

export function useCrearVisita() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: (datos: DatosVisita) => api.crearVisita(datos), meta: { que: 'No se marcó la región' }, onSuccess: invalidar,
  })
}

export function useActualizarVisita() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, datos }: { id: number; datos: Partial<DatosVisita> }) => api.actualizarVisita(id, datos),
    meta: { que: 'No se guardó el cambio en la región' },
    onSuccess: invalidar,
  })
}

export function useBorrarVisita() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: api.borrarVisita, meta: { que: 'No se quitó la región' }, onSuccess: invalidar })
}

export function useSubirFoto() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ viaje, archivo }: { viaje: number; archivo: File }) => api.subirFoto(viaje, archivo),
    // Sin `que`: se suben de a varias y FotosLista avisa todo junto al final.
    onSuccess: invalidar,
  })
}

export function useBorrarFoto() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: api.borrarFoto, meta: { que: 'No se borró la foto' }, onSuccess: invalidar })
}
