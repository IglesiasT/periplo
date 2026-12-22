import { describe, expect, it } from 'vitest'
import type { Hecho } from '../../types'
import { htmlPopupEntidad, htmlPopupFoto, htmlPopupPersonajes, htmlPopupRegion, htmlPopupResumen } from './popup'

const base = { nombre: 'Jujuy', detalle: 'Visitada', marcando: false, tieneFicha: false }

describe('htmlPopupRegion', () => {
  it('avisa que el click abre la ficha', () => {
    expect(htmlPopupRegion(base)).toContain('Click para abrir su ficha')
  })

  it('marca las regiones que ya tienen ficha', () => {
    const html = htmlPopupRegion({ ...base, tieneFicha: true })
    expect(html).toContain('✎')
    expect(html).not.toContain('abrir su ficha')
  })

  it('en modo de marcar el click marca, tenga ficha o no', () => {
    const html = htmlPopupRegion({ ...base, marcando: true, tieneFicha: true })
    expect(html).toContain('Click para marcar')
    expect(html).not.toContain('✎')
  })

  it('muestra la entidad solo en un año histórico', () => {
    expect(htmlPopupRegion({ ...base, entidad: 'Virreinato del Perú' })).toContain('Virreinato del Perú</span></em>')
    expect(htmlPopupRegion(base).match(/<em>/g)).toHaveLength(1)
  })

  it('lleva la bandera del país solo si la tiene', () => {
    expect(htmlPopupRegion({ ...base, bandera: '/banderas/ARG.svg' })).toContain('<img class="bandera" src="/banderas/ARG.svg"')
    expect(htmlPopupRegion({ ...base, bandera: null })).not.toContain('<img')
  })

  it('en un año, la bandera histórica va con la entidad y lleva el crédito', () => {
    const html = htmlPopupRegion({ ...base, entidad: 'Virreinato', bandera: '/banderas-historicas/a.svg', credito: 'Bandera: X' })
    expect(html).toContain('<strong>Jujuy</strong>')
    expect(html).toContain('<em><span class="con-bandera"><img class="bandera historica" src="/banderas-historicas/a.svg" alt="" title="Bandera: X">Virreinato')
  })

  it('escapa los nombres', () => {
    const html = htmlPopupRegion({ ...base, nombre: '<img src=x>', entidad: 'A & B' })
    expect(html).not.toContain('<img')
    expect(html).not.toContain('A & B')
  })
})

describe('htmlPopupEntidad', () => {
  it('lleva la bandera de la entidad ese año, con su crédito', () => {
    const html = htmlPopupEntidad({ nombre: 'Yugoslavia', bandera: '/banderas-historicas/y.svg', credito: 'Bandera: <a>',
      pisada: false, marcando: false })
    expect(html).toContain('<img class="bandera historica" src="/banderas-historicas/y.svg"')
    expect(html).not.toContain('<a>')
  })

  it('nombra solo la entidad, sin bandera si no se conoce, y dice si la pisé', () => {
    const html = htmlPopupEntidad({ nombre: 'Yugoslavia', pisada: false, marcando: false })
    expect(html).toContain('>Yugoslavia</strong>')
    expect(html).toContain('Sin pisar')
    expect(html).not.toContain('<img')
    expect(htmlPopupEntidad({ nombre: 'Yugoslavia', pisada: true, marcando: false })).toContain('Pisaste su territorio')
  })

  it('escapa el nombre', () => {
    expect(htmlPopupEntidad({ nombre: '<b>', pisada: false, marcando: true })).not.toContain('<b>')
  })
})

describe('htmlPopupFoto', () => {
  it('escapa las rutas y el detalle', () => {
    expect(htmlPopupFoto('/a".jpg', '/b.jpg', '<x>')).not.toMatch(/a"|<x>/)
  })
})

describe('htmlPopupPersonajes', () => {
  const hecho = {
    persona: 'Gauss', tipo: 'trabajo', desde: 1809, hasta: 1855, lugar: 'Gotinga', texto: 'Dirigió <b>', region_nombre: 'Baja Sajonia',
    visitada: false,
  } as Hecho

  it('cuenta lo que pasó, y si estuve en la provincia', () => {
    const html = htmlPopupPersonajes([hecho])
    expect(html).toContain('<strong>Gauss</strong> · 1809 – 1855 · trabajo')
    expect(html).toContain('Abrir la ficha de Baja Sajonia')
    expect(html).not.toContain('Estuviste')
    expect(htmlPopupPersonajes([{ ...hecho, visitada: true }])).toContain('Estuviste en Baja Sajonia')
  })

  it('escapa los textos', () => {
    expect(htmlPopupPersonajes([hecho])).not.toContain('<b>')
  })
})

describe('htmlPopupResumen', () => {
  const hecho = (corto: string, lugar = 'Gotinga') => ({ persona: corto, corto, lugar, tipo: 'estudio' }) as Hecho

  it('un lugar: quiénes y qué hicieron', () => {
    expect(htmlPopupResumen([hecho('Gauss'), hecho('<b>')], false))
      .toBe('<strong>Gotinga</strong><br>Gauss · estudió<br>&#60;b&#62; · estudió<br><em>Click para leer más</em>')
  })

  it('un grupo dice cuántos lugares junta, y corta la lista larga', () => {
    const html = htmlPopupResumen([hecho('A'), ...['B', 'C', 'D', 'E', 'F', 'G'].map((n) => hecho(n, 'Hannover'))], true)
    expect(html).toContain('</strong> y 1 lugar más')
    expect(html).toContain('y 2 más<br><em>Click para acercarte</em>')
  })

  it('los lugares de una misma ciudad se leen como uno solo', () => {
    const html = htmlPopupResumen([hecho('Gauss'), hecho('Gauss', 'Cementerio Albani')], false)
    expect(html).toBe('<strong>Gotinga</strong><br>Gauss · estudió<br><em>Click para leer más</em>')
  })
})
