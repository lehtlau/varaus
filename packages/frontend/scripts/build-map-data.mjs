#!/usr/bin/env node
/**
 * Generates src/lib/uusimaaData.ts, the geography behind the 3D job map.
 *
 * Usage: node scripts/build-map-data.mjs <data-dir>
 *
 * <data-dir> must contain these downloads (GeoJSON, EPSG:4326):
 *   maakunta.json  Statistics Finland regions, 1:1 000 000
 *     https://geo.stat.fi/geoserver/tilastointialueet/wfs?service=WFS&version=2.0.0&request=GetFeature&typeName=tilastointialueet:maakunta1000k_2026&outputFormat=json&srsName=EPSG:4326
 *   kunta.json     Statistics Finland municipalities (only the names are used)
 *     (same URL with typeName=tilastointialueet:kunta1000k_2026)
 *   pno.json       Statistics Finland postal code areas
 *     https://geo.stat.fi/geoserver/postialue/wfs?service=WFS&version=2.0.0&request=GetFeature&typeName=postialue:pno_tilasto_2026&outputFormat=json&srsName=EPSG:4326&propertyName=postinumeroalue,nimi,namn,kunta,euref_x,euref_y,geom
 * and optionally these OpenStreetMap Overpass results (`[out:json]`, `out geom`):
 *   roads.json          area["ISO3166-2"="FI-18"]; way["highway"~"^(motorway|trunk|primary)$"]
 *   lakes.json          area["ISO3166-2"="FI-18"]; wr["natural"="water"]["water"~"^(lake|reservoir)$"]
 *   lakes-untyped.json  area["ISO3166-2"="FI-18"]; wr["natural"="water"][!"water"]
 *                       (many lakes, e.g. Lapinjärvi and Kytäjärvi, have no water=* tag)
 *
 * Statistics Finland data: CC BY 4.0. OpenStreetMap data: © OpenStreetMap contributors, ODbL.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dataDir = process.argv[2]
if (!dataDir) {
  console.error('usage: node scripts/build-map-data.mjs <data-dir>')
  process.exit(1)
}
const read = (name) => {
  const file = path.join(dataDir, name)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

const UUSIMAA = '01'
// Varsinais-Suomi, Kanta-Häme, Päijät-Häme, Kymenlaakso, Etelä-Karjala
const NEIGHBOUR_REGIONS = ['02', '05', '07', '08', '09']
/** Statistics Finland codes of the 26 municipalities of Uusimaa (2026). */
const municipalityCodes = new Set(
  '018 049 078 091 092 106 149 186 224 235 245 257 407 434 444 504 505 543 611 616 638 710 753 755 858 927'.split(
    ' ',
  ),
)

/**
 * Municipal centres: the administrative centre of each of the 26 municipalities, plus Karjaa
 * (Raasepori's second town). WGS84 latitude / longitude of the town centre; size is a rough
 * town size for the 3D scenery. Curated by hand.
 */
const CENTRES = [
  ['Helsinki', 60.1699, 24.9384, 10],
  ['Espoo', 60.2055, 24.6559, 7],
  ['Vantaa', 60.2925, 25.044, 7],
  ['Kauniainen', 60.2108, 24.7286, 2],
  ['Kerava', 60.4034, 25.105, 4],
  ['Järvenpää', 60.4737, 25.0899, 4],
  ['Tuusula', 60.4019, 25.0225, 3],
  ['Nurmijärvi', 60.4646, 24.8073, 3],
  ['Hyvinkää', 60.6305, 24.8599, 4],
  ['Mäntsälä', 60.6336, 25.3193, 3],
  ['Pornainen', 60.4757, 25.3737, 1],
  ['Sipoo', 60.3772, 25.2683, 2],
  ['Porvoo', 60.3932, 25.665, 4],
  ['Askola', 60.5297, 25.5992, 1],
  ['Pukkila', 60.645, 25.58, 1],
  ['Myrskylä', 60.6683, 25.8506, 1],
  ['Lapinjärvi', 60.625, 26.2072, 1],
  ['Loviisa', 60.4564, 26.225, 2],
  ['Vihti', 60.3333, 24.3236, 2],
  ['Karkkila', 60.5333, 24.2083, 2],
  ['Lohja', 60.2486, 24.0653, 3],
  ['Siuntio', 60.1381, 24.2264, 1],
  ['Kirkkonummi', 60.1236, 24.4385, 3],
  ['Inkoo', 60.0458, 24.0056, 1],
  ['Raasepori', 59.9737, 23.4366, 2],
  ['Karjaa', 60.0714, 23.6614, 2],
  ['Hanko', 59.8236, 22.9681, 2],
].map(([name, lat, lon, size]) => ({ name, lat, lon, size }))

// ---- projection ------------------------------------------------------------------------------

const regions = read('maakunta.json')
const uusimaa = regions.features.find((f) => f.properties.maakunta === UUSIMAA)
const lonLats = uusimaa.geometry.coordinates.flat(2)
const lons = lonLats.map((c) => c[0])
const lats = lonLats.map((c) => c[1])
// Rounded so the origin is easy to state; it only needs to be near the middle
const LAT0 = Math.round(((Math.min(...lats) + Math.max(...lats)) / 2) * 100) / 100
const LON0 = Math.round(((Math.min(...lons) + Math.max(...lons)) / 2) * 100) / 100
// Length of a degree at the origin latitude on the WGS84 ellipsoid (meridian and parallel radii)
const KM_PER_DEG_LAT = (() => {
  const e2 = 0.00669438
  const sin = Math.sin((LAT0 * Math.PI) / 180)
  const meridian = (6378.137 * (1 - e2)) / (1 - e2 * sin * sin) ** 1.5
  return Math.round(((meridian * Math.PI) / 180) * 1000) / 1000
})()
const KM_PER_DEG_LON = (() => {
  const e2 = 0.00669438
  const phi = (LAT0 * Math.PI) / 180
  const normal = 6378.137 / Math.sqrt(1 - e2 * Math.sin(phi) ** 2)
  return Math.round(((normal * Math.cos(phi) * Math.PI) / 180) * 1000) / 1000
})()

/** Same equirectangular projection as `project()` in uusimaa.ts: +x east, -z north, km. */
const project = ([lon, lat]) => [(lon - LON0) * KM_PER_DEG_LON, -(lat - LAT0) * KM_PER_DEG_LAT]

/** ETRS-TM35FIN (EPSG:3067) → [lon, lat] on GRS80. Inverse transverse Mercator (Snyder). */
function tm35finToLonLat(easting, northing) {
  const a = 6378137
  const f = 1 / 298.257222101
  const k0 = 0.9996
  const lon0 = (27 * Math.PI) / 180
  const e2 = f * (2 - f)
  const ep2 = e2 / (1 - e2)
  const x = easting - 500000
  const m = northing / k0
  const mu = m / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256))
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2))
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu)
  const sin1 = Math.sin(phi1)
  const cos1 = Math.cos(phi1)
  const tan1 = Math.tan(phi1)
  const c1 = ep2 * cos1 ** 2
  const t1 = tan1 ** 2
  const n1 = a / Math.sqrt(1 - e2 * sin1 ** 2)
  const r1 = (a * (1 - e2)) / (1 - e2 * sin1 ** 2) ** 1.5
  const d = x / (n1 * k0)
  const lat =
    phi1 -
    ((n1 * tan1) / r1) *
      (d ** 2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * ep2) * d ** 4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * ep2 - 3 * c1 ** 2) * d ** 6) / 720)
  const lon =
    lon0 +
    (d -
      ((1 + 2 * t1 + c1) * d ** 3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * ep2 + 24 * t1 ** 2) * d ** 5) / 120) /
      cos1
  return [(lon * 180) / Math.PI, (lat * 180) / Math.PI]
}

// ---- geometry helpers -----------------------------------------------------------------------

function simplify(points, tolerance) {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    const [ax, az] = points[first]
    const [bx, bz] = points[last]
    const len2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1e-18
    let max = 0
    let index = -1
    for (let i = first + 1; i < last; i++) {
      const [px, pz] = points[i]
      // Distance to the segment, not the infinite line: a road that runs out and back along the
      // same line (both carriageways of a stretch) would otherwise be dropped as "straight"
      const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / len2))
      const d = Math.hypot(px - (ax + t * (bx - ax)), pz - (az + t * (bz - az)))
      if (d > max) {
        max = d
        index = i
      }
    }
    if (max > tolerance) {
      keep[index] = 1
      stack.push([first, index], [index, last])
    }
  }
  return points.filter((_, i) => keep[i])
}

const ringArea = (ring) => {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1])
  }
  return Math.abs(sum / 2)
}

const pathLength = (points) =>
  points
    .slice(1)
    .reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0)

/** Projects, closes and simplifies a GeoJSON ring; drops the duplicated closing point. */
function prepareRing(lonLatRing, tolerance) {
  const ring = lonLatRing.map(project)
  const open = ring.slice(0, -1)
  // Simplify as two halves so the start point doesn't collapse the whole ring
  const half = Math.floor(open.length / 2)
  return [
    ...simplify(open.slice(0, half + 1), tolerance).slice(0, -1),
    ...simplify([...open.slice(half), open[0]], tolerance).slice(0, -1),
  ]
}

function polygonsOf(geometry) {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
}

/** Outer rings with at least `minArea` km², largest first. */
function outerRings(geometry, tolerance, minArea) {
  return polygonsOf(geometry)
    .map((polygon) => prepareRing(polygon[0], tolerance))
    .filter((ring) => ring.length >= 3 && ringArea(ring) >= minArea)
    .sort((a, b) => ringArea(b) - ringArea(a))
}

const r2 = (v) => Math.round(v * 100) / 100
const flat = (points) => points.flatMap(([x, z]) => [r2(x), r2(z)])

// ---- region, neighbours, municipalities, postal codes ---------------------------------------

const region = outerRings(uusimaa.geometry, 0.12, 1)
const neighbours = regions.features
  .filter((f) => NEIGHBOUR_REGIONS.includes(f.properties.maakunta))
  .flatMap((f) => outerRings(f.geometry, 0.35, 3))

const municipalityFeatures = read('kunta.json').features
const postcodeFeatures = read('pno.json').features
/** Even-odd test against a GeoJSON (Multi)Polygon in lon/lat, holes included. */
function inGeometry([lon, lat], geometry) {
  let inside = false
  for (const ring of polygonsOf(geometry).flat()) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i]
      const [bx, by] = ring[j]
      if (ay > lat !== by > lat && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside
    }
  }
  return inside
}

// Statistics Finland's reference point is near the geometric middle of the area. A town's central
// postal area often also covers countryside or a lake (08100 Lohja reaches 10 km into
// Lohjanjärvi), so if the area contains a municipal centre, the centre is used instead.
const postcodes = {}
for (const f of postcodeFeatures) {
  const { postinumeroalue: code, euref_x: e, euref_y: n, kunta } = f.properties
  if (!municipalityCodes.has(kunta)) continue
  const centre = CENTRES.find((c) => inGeometry([c.lon, c.lat], f.geometry))
  postcodes[code] = project(centre ? [centre.lon, centre.lat] : tm35finToLonLat(e, n))
}
const missing = [...municipalityCodes].filter(
  (code) => !municipalityFeatures.some((f) => f.properties.kunta === code),
)
if (missing.length) throw new Error(`municipalities missing from kunta.json: ${missing}`)
const municipalities = municipalityFeatures
  .filter((f) => municipalityCodes.has(f.properties.kunta))
  .map((f) => ({
    code: f.properties.kunta,
    name: f.properties.nimi,
    sv: f.properties.namn,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'fi'))

// ---- OpenStreetMap roads and lakes (optional) -----------------------------------------------

const roadClass = { motorway: 0, trunk: 1, primary: 2 }
/** Joins lines that share an end point (OSM splits roads into many short ways). */
function mergeLines(lines) {
  const key = ([x, z]) => `${x.toFixed(6)},${z.toFixed(6)}`
  const remaining = new Set(lines.map((_, i) => i))
  const byEnd = new Map()
  lines.forEach((line, i) => {
    for (const p of [line[0], line[line.length - 1]]) {
      byEnd.set(key(p), [...(byEnd.get(key(p)) ?? []), i])
    }
  })
  const take = (p) => {
    const i = (byEnd.get(key(p)) ?? []).find((j) => remaining.has(j))
    if (i === undefined) return null
    remaining.delete(i)
    const line = lines[i]
    return key(line[0]) === key(p) ? line : [...line].reverse()
  }
  const merged = []
  for (const start of lines.keys()) {
    if (!remaining.has(start)) continue
    remaining.delete(start)
    let line = lines[start]
    for (let next; (next = take(line[line.length - 1]));) line = [...line, ...next.slice(1)]
    for (let prev; (prev = take(line[0]));) line = [...[...prev].reverse(), ...line.slice(1)]
    merged.push(line)
  }
  return merged
}

const roadWays = (read('roads.json')?.elements ?? []).filter(
  (e) => e.type === 'way' && e.geometry && e.tags?.highway in roadClass,
)
const mergedRoads = Object.values(roadClass).flatMap((kind) =>
  mergeLines(
    roadWays
      .filter((e) => roadClass[e.tags.highway] === kind)
      .map((e) => e.geometry.map((g) => project([g.lon, g.lat]))),
  ).map((points) => ({ kind, points })),
)

/**
 * OSM roads sometimes leave short gaps (a junction piece with another class, a missing way). A
 * road end that doesn't touch any other road is joined to the nearest end of another road of the
 * same class within 0.7 km, if the join carries straight on (within 45°) out of this road and
 * into the other: that closes real gaps without bridging the two carriageways of a motorway or
 * cutting across a junction. Ends that meet another road of the class mid-way (T junctions) count
 * as connected.
 */
function closeGaps(lines) {
  const key = ([x, z]) => `${x.toFixed(6)},${z.toFixed(6)}`
  const vertexOwners = new Map()
  lines.forEach(({ points }, i) => {
    for (const p of points) vertexOwners.set(key(p), [...(vertexOwners.get(key(p)) ?? []), i])
  })
  // Only roads of the same class count: a trunk road ending where a minor road joins still has a gap
  const connected = (p, i) =>
    (vertexOwners.get(key(p)) ?? []).some((j) => j !== i && lines[j].kind === lines[i].kind)
  /**
   * Unit direction pointing out of the line at one end, from the point 300 m back along the road:
   * junctions often leave a short stub at the end that doubles back, which a shorter look-back
   * would mistake for the road's direction.
   */
  const outward = (points, atStart) => {
    const ordered = atStart ? points : [...points].reverse()
    const end = ordered[0]
    let back = ordered[ordered.length - 1]
    for (let k = 1, walked = 0; k < ordered.length; k++) {
      walked += Math.hypot(ordered[k][0] - ordered[k - 1][0], ordered[k][1] - ordered[k - 1][1])
      if (walked >= 0.3) {
        back = ordered[k]
        break
      }
    }
    const len = Math.hypot(end[0] - back[0], end[1] - back[1]) || 1
    return [(end[0] - back[0]) / len, (end[1] - back[1]) / len]
  }
  const ends = lines.flatMap(({ points }, i) => [
    { i, p: points[0], out: outward(points, true) },
    { i, p: points[points.length - 1], out: outward(points, false) },
  ])
  const COS_45 = Math.SQRT1_2
  let closed = 0
  for (const [i, line] of lines.entries()) {
    for (const atStart of [true, false]) {
      const p = atStart ? line.points[0] : line.points[line.points.length - 1]
      if (connected(p, i)) continue
      const out = outward(line.points, atStart)
      let best = null
      for (const end of ends) {
        if (end.i === i || lines[end.i].kind !== line.kind) continue
        const d = Math.hypot(end.p[0] - p[0], end.p[1] - p[1])
        if (d >= 0.7 || d < 1e-9 || (best && d >= best.d)) continue
        const dir = [(end.p[0] - p[0]) / d, (end.p[1] - p[1]) / d]
        // Leaves this road straight ahead, and enters the other one against its outward direction
        const straightOut = out[0] * dir[0] + out[1] * dir[1] > COS_45
        const straightIn = -(end.out[0] * dir[0] + end.out[1] * dir[1]) > COS_45
        if (straightOut && straightIn) best = { ...end, d }
      }
      if (!best) continue
      line.points = atStart ? [best.p, ...line.points] : [...line.points, best.p]
      vertexOwners.set(key(best.p), [...(vertexOwners.get(key(best.p)) ?? []), i])
      closed++
    }
  }
  return closed
}
const gapsClosed = closeGaps(mergedRoads)

const roads = mergedRoads
  .map(({ kind, points }) => ({ kind, points: simplify(points, 0.05) }))
  .filter((r) => pathLength(r.points) > 0.3)

/** Joins way geometries end to end into closed rings (for multipolygon relations). */
function assembleRings(ways) {
  const rings = []
  const pending = ways.map((w) => w.map((g) => [g.lon, g.lat]))
  const same = (a, b) => a[0] === b[0] && a[1] === b[1]
  while (pending.length) {
    let ring = pending.shift()
    let grew = true
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false
      for (let i = 0; i < pending.length; i++) {
        const w = pending[i]
        const end = ring[ring.length - 1]
        if (same(w[0], end)) ring = [...ring, ...w.slice(1)]
        else if (same(w[w.length - 1], end)) ring = [...ring, ...[...w].reverse().slice(1)]
        else continue
        pending.splice(i, 1)
        grew = true
        break
      }
    }
    if (same(ring[0], ring[ring.length - 1])) rings.push(ring)
  }
  return rings
}

const lakes = []
/** Islands in lakes (inner rings of lake multipolygons), so they stay land. */
const lakeIslands = []
const seen = new Set()
const memberRings = (e, role) =>
  assembleRings(
    e.members
      .filter((m) => m.type === 'way' && m.role === role && m.geometry)
      .map((m) => m.geometry),
  )
for (const e of [
  ...(read('lakes.json')?.elements ?? []),
  ...(read('lakes-untyped.json')?.elements ?? []),
]) {
  if (seen.has(`${e.type}${e.id}`)) continue
  seen.add(`${e.type}${e.id}`)
  const isRelation = e.type === 'relation'
  const outer = isRelation
    ? memberRings(e, 'outer')
    : e.geometry
      ? [e.geometry.map((g) => [g.lon, g.lat])]
      : []
  const lakeRings = outer
    .map((ring) => prepareRing(ring, 0.06))
    .filter((ring) => ring.length >= 3 && ringArea(ring) >= 0.8)
  if (!lakeRings.length) continue
  lakes.push(...lakeRings)
  if (isRelation) {
    for (const ring of memberRings(e, 'inner')) {
      const projected = prepareRing(ring, 0.05)
      if (projected.length >= 3 && ringArea(projected) >= 0.3) lakeIslands.push(projected)
    }
  }
}
lakes.sort((a, b) => ringArea(b) - ringArea(a))
lakeIslands.sort((a, b) => ringArea(b) - ringArea(a))

// ---- output ---------------------------------------------------------------------------------

const out = `// Generated by scripts/build-map-data.mjs. Do not edit by hand; rerun the script instead.
// Region, municipality and postal code data: Statistics Finland (CC BY 4.0).
// Roads and lakes: © OpenStreetMap contributors (ODbL).
// Coordinates are km in the projection described in uusimaa.ts, as flat [x0, z0, x1, z1, ...].

/** Projection origin and the length of a degree there (km). */
export const ORIGIN = { lat: ${LAT0}, lon: ${LON0}, kmPerDegLat: ${KM_PER_DEG_LAT}, kmPerDegLon: ${KM_PER_DEG_LON} }

/** Uusimaa's land: the mainland first, then islands of at least 1 km². */
export const REGION: number[][] = ${JSON.stringify(region.map(flat))}

/** Neighbouring regions (Varsinais-Suomi, Kanta-Häme, Päijät-Häme, Kymenlaakso, Etelä-Karjala). */
export const NEIGHBOURS: number[][] = ${JSON.stringify(neighbours.map(flat))}

/** The 26 municipalities of Uusimaa (Finnish and Swedish names). */
export const MUNICIPALITIES: { code: string; name: string; sv: string }[] = ${JSON.stringify(
  municipalities,
)}

/** Municipal centres (curated in the script): WGS84 lat/lon and a rough town size. */
export const CENTRES: { name: string; lat: number; lon: number; size: number }[] = ${JSON.stringify(CENTRES)}

/**
 * Postal code → a point for the postal code area: the municipal centre if the area contains
 * one, otherwise Statistics Finland's reference point for the area.
 */
export const POSTCODES: Record<string, [number, number]> = ${JSON.stringify(
  Object.fromEntries(
    Object.entries(postcodes)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([code, [x, z]]) => [code, [r2(x), r2(z)]]),
  ),
)}

/** Main roads. kind: 0 motorway, 1 trunk, 2 primary. */
export const ROADS: { kind: number; points: number[] }[] = ${JSON.stringify(
  roads.map((r) => ({ kind: r.kind, points: flat(r.points) })),
)}

/** Lakes of at least 0.8 km². */
export const LAKES: number[][] = ${JSON.stringify(lakes.map(flat))}

/** Islands of at least 0.3 km² inside those lakes (e.g. Lohjansaari in Lohjanjärvi). */
export const LAKE_ISLANDS: number[][] = ${JSON.stringify(lakeIslands.map(flat))}
`

const target = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'lib',
  'uusimaaData.ts',
)
fs.writeFileSync(target, out)
console.log(
  `origin ${LAT0},${LON0}; region rings ${region.length} (${region.reduce((s, r) => s + r.length, 0)} pts), ` +
    `neighbour rings ${neighbours.length}, municipalities ${municipalities.length}, ` +
    `postcodes ${Object.keys(postcodes).length}, roads ${roads.length} (${gapsClosed} gaps closed), ` +
    `lakes ${lakes.length}, lake islands ${lakeIslands.length}; ` +
    `${(out.length / 1024).toFixed(0)} kB → ${target}`,
)
