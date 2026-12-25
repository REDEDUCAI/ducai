import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import trabalhador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
maplibregl.setWorkerUrl(trabalhador)

const LIMITES = '/expedicao/es-municipios.json'
// Mapa das missões: só os limites do IBGE, sem nomes e sem depender de serviço externo
const SIMPLES = { version: 8, sources: { es: { type: 'geojson', data: LIMITES, attribution: 'Limites: IBGE' } }, layers: [
  { id: 'mar', type: 'background', paint: { 'background-color': '#a9d6e5' } },
  { id: 'terra', type: 'fill', source: 'es', paint: { 'fill-color': '#d8e8cd' } },
  { id: 'linhas', type: 'line', source: 'es', paint: { 'line-color': '#6f8f63', 'line-width': 1 } }] }
// Mapa livre: OpenFreeMap (gratuito, sem chave), dados do OpenStreetMap
const MUNDO = 'https://tiles.openfreemap.org/styles/liberty'

const marca = (texto, classe) => { const e = document.createElement('div'); e.className = classe; e.textContent = texto; return e }
// Missões de tocar em um estado do Brasil ou em um país: sem nomes no mapa
const AREAS = { br: { dados: '/expedicao/brasil-estados.json', centro: [-54, -14], zoom: 2.6, fonte: 'Limites: IBGE' }, mu: { dados: '/expedicao/mundo.json', centro: [10, 15], zoom: 0, fonte: 'Limites: Natural Earth' } }
const estiloAreas = (a) => ({ version: 8, sources: { a: { type: 'geojson', data: a.dados, attribution: a.fonte } }, layers: [
  { id: 'mar', type: 'background', paint: { 'background-color': '#a9d6e5' } },
  { id: 'area', type: 'fill', source: 'a', paint: { 'fill-color': '#d8e8cd' } },
  { id: 'escolhida', type: 'fill', source: 'a', paint: { 'fill-color': '#f59e0b' }, filter: ['==', ['get', 'c'], ''] },
  { id: 'linhas', type: 'line', source: 'a', paint: { 'line-color': '#4d6b42', 'line-width': 1 } }] })

const linha = (c) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c } })

export default function Mapa({ livre, camada, escolhido, toqueArea, pontos = [], centro, zoom, grade, escala = livre, toque, marcado, rota, aoIniciar }) {
  const aoArea = useRef(toqueArea)
  aoArea.current = toqueArea
  const caixa = useRef(null), ref = useRef(null), aoTocar = useRef(toque)
  aoTocar.current = toque
  useEffect(() => {
    const m = new maplibregl.Map({ container: caixa.current, style: camada ? estiloAreas(AREAS[camada]) : livre ? MUNDO : SIMPLES, center: camada ? AREAS[camada].centro : centro, minZoom: camada === 'mu' ? -1 : 0, zoom: camada ? AREAS[camada].zoom : zoom, attributionControl: { compact: false }, dragRotate: livre, pitchWithRotate: false })
    ref.current = m
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: false }))
    if (escala) m.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 140 }))
    pontos.forEach(([x, y, nome]) => new maplibregl.Marker({ element: marca(nome, 'ex-ponto'), anchor: 'left', offset: [-9, 0] }).setLngLat([x, y]).addTo(m))
    if (grade) {
      for (let lon = -42; lon <= -39; lon++) new maplibregl.Marker({ element: marca(-lon + '° O', 'ex-grau') }).setLngLat([lon, -18.3]).addTo(m)
      for (let lat = -21; lat <= -18; lat++) new maplibregl.Marker({ element: marca(-lat + '° S', 'ex-grau') }).setLngLat([-41.6, lat]).addTo(m)
      m.on('load', () => {
        const l = []
        for (let lon = -43; lon <= -38; lon++) l.push(linha([[lon, -23], [lon, -16]]))
        for (let lat = -23; lat <= -16; lat++) l.push(linha([[-43, lat], [-38, lat]]))
        m.addSource('grade', { type: 'geojson', data: { type: 'FeatureCollection', features: l } })
        m.addLayer({ id: 'grade', type: 'line', source: 'grade', paint: { 'line-color': '#12306b', 'line-width': 1, 'line-dasharray': [3, 2] } })
      })
    }
    m.on('click', (e) => {
      aoTocar.current?.([e.lngLat.lng, e.lngLat.lat])
      if (camada && aoArea.current) { const c = m.queryRenderedFeatures(e.point, { layers: ['area'] })[0]?.properties.c; if (c) aoArea.current(c) }
    })
    if (camada === 'mu') m.fitBounds([[-170, -58], [178, 78]], { padding: 4, duration: 0 })
    aoIniciar?.(m)
    return () => m.remove()
  }, [])
  useEffect(() => {
    if (!marcado) return
    const p = new maplibregl.Marker({ color: '#c1121f' }).setLngLat(marcado).addTo(ref.current)
    return () => p.remove()
  }, [marcado])
  useEffect(() => {
    const m = ref.current
    if (!camada || !escolhido) return
    m.setFilter('escolhida', ['==', ['get', 'c'], escolhido])
  }, [escolhido])
  // Rota: linha ligando os pontos, com um marcador numerado em cada um
  useEffect(() => {
    const m = ref.current
    if (!rota?.length) return
    const marcas = rota.map((p, i) => new maplibregl.Marker({ element: marca(String(i + 1), 'ex-num') }).setLngLat(p).addTo(m))
    const desenhar = () => {
      if (m.getSource('rota')) return m.getSource('rota').setData(linha(rota))
      m.addSource('rota', { type: 'geojson', data: linha(rota) })
      m.addLayer({ id: 'rota', type: 'line', source: 'rota', paint: { 'line-color': '#c1121f', 'line-width': 4, 'line-dasharray': [2, 1] } })
    }
    if (m.isStyleLoaded()) desenhar(); else m.once('load', desenhar)
    return () => marcas.forEach((x) => x.remove())
  }, [JSON.stringify(rota)])
  return <div className="ex-mapa" ref={caixa} />
}
