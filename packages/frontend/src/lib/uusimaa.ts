/**
 * Geography of Uusimaa for the 3D job map.
 *
 * Borders, coastline, postal code areas (Statistics Finland), roads and lakes (OpenStreetMap)
 * and curated municipal centres come from the generated `uusimaaData.ts`; see
 * `scripts/build-map-data.mjs`.
 *
 * Everything is projected to a flat plane where 1 unit = 1 km: +x is east and -z is north, so a
 * three.js camera looking down -z faces north. The projection is equirectangular around
 * `ORIGIN`; east–west distances are off by at most about 1.5 % at the region's north and
 * south edges.
 */
import {
  CENTRES,
  LAKE_ISLANDS as LAKE_ISLAND_DATA,
  LAKES as LAKE_DATA,
  MUNICIPALITIES as MUNICIPALITY_DATA,
  NEIGHBOURS as NEIGHBOUR_DATA,
  ORIGIN,
  POSTCODES,
  REGION as REGION_DATA,
  ROADS as ROAD_DATA,
} from './uusimaaData'

export interface Point {
  x: number
  z: number
}

export function project(lat: number, lon: number): Point {
  return { x: (lon - ORIGIN.lon) * ORIGIN.kmPerDegLon, z: -(lat - ORIGIN.lat) * ORIGIN.kmPerDegLat }
}

const toPoints = (flat: number[]): Point[] =>
  Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[2 * i], z: flat[2 * i + 1] }))

/** Uusimaa's land: the mainland first, then the larger islands. */
export const REGION: Point[][] = REGION_DATA.map(toPoints)
/** Neighbouring regions, drawn as muted land around Uusimaa. */
export const NEIGHBOURS: Point[][] = NEIGHBOUR_DATA.map(toPoints)
export const LAKES: Point[][] = LAKE_DATA.map(toPoints)
/** Islands inside the lakes; they're land, not water. */
export const LAKE_ISLANDS: Point[][] = LAKE_ISLAND_DATA.map(toPoints)

/**
 * Everything north of 60.85°N and east of the Bothnian Sea (21.6°E) is land, so the inaccessible
 * north runs on to the horizon instead of ending in sea where the neighbouring regions stop.
 * Uusimaa itself ends at about 60.8°N.
 */
export const NORTHERN_LAND: Point[] = (() => {
  const corner = project(60.85, 21.6)
  const far = 3000
  return [{ x: corner.x, z: -far }, { x: far, z: -far }, { x: far, z: corner.z }, corner]
})()

/** kind: 0 motorway, 1 trunk road, 2 other main road. */
export const ROADS: { kind: number; points: Point[] }[] = ROAD_DATA.map((r) => ({
  kind: r.kind,
  points: toPoints(r.points),
}))

export const BOUNDS = (() => {
  const all = REGION.flat()
  return {
    minX: Math.min(...all.map((p) => p.x)),
    maxX: Math.max(...all.map((p) => p.x)),
    minZ: Math.min(...all.map((p) => p.z)),
    maxZ: Math.max(...all.map((p) => p.z)),
  }
})()

export function pointInRing(p: Point, ring: Point[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside
    }
  }
  return inside
}

/** True if the point is on Uusimaa's land (lakes count as land: they're frozen in winter). */
export const isOnLand = (p: Point) => REGION.some((ring) => pointInRing(p, ring))

export const isInLake = (p: Point) =>
  LAKES.some((ring) => pointInRing(p, ring)) && !LAKE_ISLANDS.some((ring) => pointInRing(p, ring))

export interface Town {
  name: string
  point: Point
  /** Rough size, controls how many buildings are drawn. */
  size: number
}

/** Municipal centres, plus Karjaa. */
export const TOWNS: Town[] = CENTRES.map(({ name, lat, lon, size }) => ({
  name,
  point: project(lat, lon),
  size,
}))

const townByName = new Map(TOWNS.map((t) => [t.name, t]))

/** Finnish and Swedish municipality names (lowercase) → municipal centre. */
const centreByMunicipality = new Map<string, Town>()
for (const m of MUNICIPALITY_DATA) {
  const town = townByName.get(m.name)
  if (town) {
    centreByMunicipality.set(m.name.toLowerCase(), town)
    centreByMunicipality.set(m.sv.toLowerCase(), town)
  }
}
// Towns in addresses that aren't municipalities of their own
centreByMunicipality.set('karis', townByName.get('Karjaa')!)
centreByMunicipality.set('karjaa', townByName.get('Karjaa')!)
centreByMunicipality.set('tammisaari', townByName.get('Raasepori')!)
centreByMunicipality.set('ekenäs', townByName.get('Raasepori')!)

/** Small deterministic pseudo-random generator, so the scenery looks the same every time. */
export function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Where on the map a site is. Sites don't store coordinates, so the address is used: its postal
 * code gives the postal code area (typically 1–5 km across in towns), otherwise the municipality
 * named in the address gives its centre. The site is offset a little by its id so sites in the
 * same area don't overlap, and kept out of the sea and lakes. Returns `null` if the address
 * can't be placed in Uusimaa.
 */
export function locateSite(site: { id: number; address: string }): Point | null {
  const address = site.address.toLowerCase()
  const isDry = (p: Point) => isOnLand(p) && !isInLake(p)
  // The last 5-digit number, so a PO box number ("PL 12345, 02400 Kirkkonummi") is skipped
  const postal = POSTCODES[[...address.matchAll(/\b(\d{5})\b/g)].at(-1)?.[1] ?? '']
  const postalPoint = postal && { x: postal[0], z: postal[1] }
  const town = address
    .split(/[\s,]+/)
    .map((word) => centreByMunicipality.get(word))
    .findLast((t) => t != null)

  const bases: { point: Point; spread: number }[] = []
  if (postalPoint) bases.push({ point: postalPoint, spread: 0.4 })
  if (town) bases.push({ point: town.point, spread: 1 + town.size * 0.2 })
  if (!bases.length) return null

  // Some postal reference points are in the sea or a lake (Katajanokka, Suomenlinna, Fiskari):
  // search outwards from the postal point first (up to about 3 km), then around the town centre
  const random = seededRandom(site.id * 7919)
  for (const { point, spread } of bases) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = random() * Math.PI * 2
      const distance = (0.3 + random() * 0.7) * spread * (1 + attempt * 0.3)
      const p = { x: point.x + Math.cos(angle) * distance, z: point.z + Math.sin(angle) * distance }
      if (isDry(p)) return p
    }
  }
  // Still in water (Suomenlinna's islands are too small to be on the map): nearest dry land, so
  // the site can be driven to
  for (let r = 0.25; r <= 15; r += 0.25) {
    for (let k = 0; k < 32; k++) {
      const angle = (k / 32) * Math.PI * 2
      const { point } = bases[0]
      const p = { x: point.x + Math.cos(angle) * r, z: point.z + Math.sin(angle) * r }
      if (isDry(p)) return p
    }
  }
  return bases[0].point
}
