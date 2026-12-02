import * as THREE from 'three'
import {
  BOUNDS,
  isInLake,
  isOnLand,
  LAKE_ISLANDS,
  LAKES,
  NEIGHBOURS,
  NORTHERN_LAND,
  type Point,
  REGION,
  ROADS,
  seededRandom,
  TOWNS,
} from '../../lib/uusimaa'

export interface MapSite {
  id: number
  point: Point
  label: string
  /** Has open jobs (orange beacon); otherwise only the worker's own jobs (green). */
  open: boolean
}

export interface SceneCallbacks {
  /** Called when the car drives into or out of a site's parking circle. */
  onNearSite: (id: number | null) => void
}

const COLOR = {
  sky: 0xbfdcf0,
  sea: 0x4f8fc7,
  outside: 0xa9b59a,
  outsideSide: 0x87927a,
  land: 0x8cbf68,
  landSide: 0x6b8f4e,
  lake: 0x5a9bd0,
  road: [0x4a4f55, 0x5d6268, 0x777c82],
  tree: 0x2f6b34,
  car: 0xf57c00,
  glass: 0x263238,
  open: 0xf57c00,
  mine: 0x2e7d32,
}

const BUILDING_COLORS = [0xf2efe9, 0xe8dcc8, 0xc9a27e, 0xb5513a, 0x9aa5ad, 0xd8d2c4]
/** Road ribbon width (km) by kind: motorway, trunk, other main road. Exaggerated to be visible. */
const ROAD_WIDTH = [0.32, 0.26, 0.18]
const NEAR_DISTANCE = 2.2
const START = TOWNS[0].point

const keyMap: Record<string, 'up' | 'down' | 'left' | 'right' | 'boost' | 'brake' | 'reset'> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'brake',
  KeyR: 'reset',
}

/** Shape coordinates are (x, -z) so that rotating the shape flat puts north at -z. */
const toShape = (points: Point[]) =>
  new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.z)))

function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz))
}

/**
 * Road segments bucketed into a 2 km grid, for quick "is there a road here" checks: scenery avoids
 * roads, and the car may drive on roads where they leave the land (bridges and causeways).
 */
const roadGrid = (() => {
  const CELL = 2
  const cells = new Map<string, [a: Point, b: Point, halfWidth: number][]>()
  for (const { kind, points } of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]
      const b = points[i]
      const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)].map((v) => Math.floor(v / CELL))
      const [z0, z1] = [Math.min(a.z, b.z), Math.max(a.z, b.z)].map((v) => Math.floor(v / CELL))
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const key = `${x},${z}`
          cells.set(key, [...(cells.get(key) ?? []), [a, b, ROAD_WIDTH[kind] / 2]])
        }
      }
    }
  }
  /** True if a road's edge is within `margin` (at most 1 km) of the point. */
  return (p: Point, margin: number) => {
    const cx = Math.floor(p.x / CELL)
    const cz = Math.floor(p.z / CELL)
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let z = cz - 1; z <= cz + 1; z++) {
        for (const [a, b, halfWidth] of cells.get(`${x},${z}`) ?? []) {
          if (distanceToSegment(p, a, b) < halfWidth + margin) return true
        }
      }
    }
    return false
  }
})()

/**
 * Land, or a road over water: the simplified coast leaves many bridges over the sea. Over water
 * the drivable strip reaches 0.25 km past each road edge (about half the car's width), so the
 * car doesn't bump off a bridge as soon as it drifts off-centre.
 */
const BRIDGE_MARGIN = 0.25
const isDrivable = (p: Point) => isOnLand(p) || roadGrid(p, BRIDGE_MARGIN)

function makeLabel(text: string, opts: { height: number; background?: string; color: string }) {
  const font = 'bold 44px system-ui, "Segoe UI", Roboto, sans-serif'
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = font
  const padding = opts.background ? 24 : 8
  canvas.width = Math.ceil(ctx.measureText(text).width + padding * 2)
  canvas.height = 72
  ctx.font = font
  if (opts.background) {
    ctx.fillStyle = opts.background
    ctx.beginPath()
    ctx.roundRect(0, 0, canvas.width, canvas.height, 20)
    ctx.fill()
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 8
  }
  ctx.fillStyle = opts.color
  ctx.textBaseline = 'middle'
  ctx.fillText(text, padding, canvas.height / 2 + 2)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }))
  sprite.scale.set((opts.height * canvas.width) / canvas.height, opts.height, 1)
  return sprite
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    mesh.geometry?.dispose()
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : []
    for (const m of materials) {
      ;(m as THREE.MeshBasicMaterial).map?.dispose()
      m.dispose()
    }
  })
}

interface Beacon {
  site: MapSite
  group: THREE.Group
  diamond: THREE.Mesh
  ring: THREE.Mesh
}

/**
 * A small drivable 3D map of Uusimaa. The car is driven with WASD / arrow keys while the
 * container element has focus; job sites are shown as glowing beacons.
 */
export class DrivingScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000)
  private readonly timer = new THREE.Timer()
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.2)
  private readonly car = new THREE.Group()
  private readonly wheels: THREE.Mesh[] = []
  private readonly arrow: THREE.Mesh
  private readonly keys = new Set<string>()
  private readonly resizeObserver: ResizeObserver
  private readonly minimapBase: HTMLCanvasElement
  private beacons: Beacon[] = []
  private position = new THREE.Vector3(START.x, 0, START.z)
  private heading = 0
  private speed = 0
  private cameraDistance = 6
  private nearId: number | null = null
  private frameId = 0
  private elapsed = 0
  private readonly townLabels: THREE.Sprite[] = []
  private readonly container: HTMLElement
  private readonly minimap: HTMLCanvasElement
  private readonly callbacks: SceneCallbacks

  constructor(container: HTMLElement, minimap: HTMLCanvasElement, callbacks: SceneCallbacks) {
    this.container = container
    this.minimap = minimap
    this.callbacks = callbacks
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.style.display = 'block'
    container.appendChild(this.renderer.domElement)

    this.scene.background = new THREE.Color(COLOR.sky)
    this.scene.fog = new THREE.Fog(COLOR.sky, 50, 160)

    this.scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5c7a45, 1.4))
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    const s = this.sun.shadow.camera
    s.left = s.bottom = -22
    s.right = s.top = 22
    s.near = 1
    s.far = 90
    this.sun.shadow.bias = -0.0005
    this.scene.add(this.sun, this.sun.target)

    this.buildTerrain()
    this.buildRoads()
    this.buildTowns()
    this.buildTrees()
    this.buildCar()

    const arrowGeometry = new THREE.ConeGeometry(0.22, 0.6, 4)
    arrowGeometry.rotateX(-Math.PI / 2)
    this.arrow = new THREE.Mesh(
      arrowGeometry,
      new THREE.MeshBasicMaterial({ color: COLOR.open, transparent: true, opacity: 0.85 }),
    )
    this.scene.add(this.arrow)

    this.minimapBase = this.drawMinimapBase()

    container.addEventListener('keydown', this.onKeyDown)
    container.addEventListener('keyup', this.onKeyUp)
    container.addEventListener('blur', this.onBlur)
    container.addEventListener('wheel', this.onWheel, { passive: false })
    minimap.addEventListener('mousedown', this.onMinimapMouseDown)
    minimap.addEventListener('click', this.onMinimapClick)
    minimap.addEventListener('mousemove', this.onMinimapMouseMove)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
    this.placeCamera(1)
    this.frameId = requestAnimationFrame(this.loop)
  }

  setSites(sites: MapSite[]) {
    for (const beacon of this.beacons) {
      this.scene.remove(beacon.group)
      disposeObject(beacon.group)
    }
    this.beacons = sites.map((site) => this.buildBeacon(site))
    // Re-evaluate: the site we're parked at may have disappeared
    this.nearId = null
    this.callbacks.onNearSite(null)
  }

  dispose() {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    this.container.removeEventListener('keydown', this.onKeyDown)
    this.container.removeEventListener('keyup', this.onKeyUp)
    this.container.removeEventListener('blur', this.onBlur)
    this.container.removeEventListener('wheel', this.onWheel)
    this.minimap.removeEventListener('mousedown', this.onMinimapMouseDown)
    this.minimap.removeEventListener('click', this.onMinimapClick)
    this.minimap.removeEventListener('mousemove', this.onMinimapMouseMove)
    disposeObject(this.scene)
    this.timer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  // ---- input --------------------------------------------------------------------------------

  private onKeyDown = (e: KeyboardEvent) => {
    const action = keyMap[e.code]
    if (!action) return
    e.preventDefault()
    if (action === 'reset') {
      this.position.set(START.x, 0, START.z)
      this.heading = 0
      this.speed = 0
    }
    this.keys.add(action)
  }

  private onKeyUp = (e: KeyboardEvent) => {
    const action = keyMap[e.code]
    if (action) this.keys.delete(action)
  }

  private onBlur = () => this.keys.clear()

  private onWheel = (e: WheelEvent) => {
    // Only zoom while driving, so scrolling the page over the map still works
    if (document.activeElement !== this.container) return
    e.preventDefault()
    this.cameraDistance = THREE.MathUtils.clamp(
      this.cameraDistance * Math.exp(e.deltaY * 0.001),
      3,
      60,
    )
  }

  // Clicking a site on the minimap teleports the car there

  /** Keeps keyboard focus on the map, so driving carries on after a jump. */
  private onMinimapMouseDown = (e: MouseEvent) => e.preventDefault()

  private onMinimapClick = (e: MouseEvent) => {
    const beacon = this.beaconAtMinimap(e)
    if (!beacon) return
    const { x, z } = beacon.site.point
    // Park just south of the beacon, facing north towards it, if that spot is drivable
    const parked = { x, z: z + 0.9 }
    this.position.set(isDrivable(parked) ? parked.x : x, 0, isDrivable(parked) ? parked.z : z)
    this.heading = 0
    this.speed = 0
    this.placeCamera(1)
    this.container.focus({ preventScroll: true })
  }

  private onMinimapMouseMove = (e: MouseEvent) => {
    this.minimap.style.cursor = this.beaconAtMinimap(e) ? 'pointer' : 'default'
  }

  /** The site dot under the mouse on the minimap, if any. */
  private beaconAtMinimap(e: MouseEvent): Beacon | null {
    const scale = this.minimap.width / (this.minimap.clientWidth || 1)
    const at = this.minimapTransform()
    let best: Beacon | null = null
    let bestDistance = 9 * scale
    for (const beacon of this.beacons) {
      const [bx, by] = at(beacon.site.point)
      const d = Math.hypot(bx - e.offsetX * scale, by - e.offsetY * scale)
      if (d < bestDistance) {
        best = beacon
        bestDistance = d
      }
    }
    return best
  }

  // ---- world --------------------------------------------------------------------------------

  private buildTerrain() {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2),
      new THREE.MeshPhongMaterial({ color: COLOR.sea, shininess: 80, specular: 0x335577 }),
    )
    sea.position.y = -0.3
    this.scene.add(sea)

    const slab = (rings: Point[][], top: number, color: number, side: number) =>
      new THREE.Mesh(
        new THREE.ExtrudeGeometry(rings.map(toShape), { depth: 0.3, bevelEnabled: false })
          .rotateX(-Math.PI / 2)
          .translate(0, top - 0.3, 0),
        [new THREE.MeshLambertMaterial({ color }), new THREE.MeshLambertMaterial({ color: side })],
      )
    // Neighbours sit slightly lower so they never z-fight with Uusimaa along the border, and the
    // endless northern land lower still, under the neighbours it overlaps
    this.scene.add(slab([NORTHERN_LAND], -0.06, COLOR.outside, COLOR.outsideSide))
    this.scene.add(slab(NEIGHBOURS, -0.04, COLOR.outside, COLOR.outsideSide))
    const land = slab(REGION, 0, COLOR.land, COLOR.landSide)
    land.receiveShadow = true
    this.scene.add(land)

    const lakes = new THREE.Mesh(
      new THREE.ShapeGeometry(LAKES.map(toShape)).rotateX(-Math.PI / 2),
      new THREE.MeshPhongMaterial({ color: COLOR.lake, shininess: 90 }),
    )
    lakes.position.y = 0.012
    this.scene.add(lakes)

    // Islands in lakes: land-coloured patches just above the lake surface
    const islands = new THREE.Mesh(
      new THREE.ShapeGeometry(LAKE_ISLANDS.map(toShape)).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: COLOR.land }),
    )
    islands.position.y = 0.014
    islands.receiveShadow = true
    this.scene.add(islands)
  }

  private buildRoads() {
    ROAD_WIDTH.forEach((width, kind) => {
      const roads = ROADS.filter((r) => r.kind === kind)
      // Bigger roads on top where they cross
      const y = 0.03 + (2 - kind) * 0.002
      const positions: number[] = []
      for (const { points } of roads) {
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1]
          const b = points[i]
          const len = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6
          const nx = (-(b.z - a.z) / len) * (width / 2)
          const nz = ((b.x - a.x) / len) * (width / 2)
          const [p1, p2, p3, p4] = [
            [a.x + nx, a.z + nz],
            [a.x - nx, a.z - nz],
            [b.x + nx, b.z + nz],
            [b.x - nx, b.z - nz],
          ]
          for (const [x, z] of [p1, p2, p3, p2, p4, p3]) positions.push(x, y, z)
        }
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geometry.computeVertexNormals()
      const material = new THREE.MeshLambertMaterial({
        color: COLOR.road[kind],
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.receiveShadow = true
      this.scene.add(mesh)

      // Round joints at every bend so the corners don't show gaps
      const nodes = roads.flatMap((r) => r.points)
      const joints = new THREE.InstancedMesh(
        new THREE.CircleGeometry(width / 2, 12).rotateX(-Math.PI / 2),
        material,
        nodes.length,
      )
      const m = new THREE.Matrix4()
      nodes.forEach((p, i) => joints.setMatrixAt(i, m.makeTranslation(p.x, y + 0.001, p.z)))
      this.scene.add(joints)
    })
  }

  private buildTowns() {
    const random = seededRandom(1)
    const matrices: THREE.Matrix4[] = []
    const colors: THREE.Color[] = []
    for (const town of TOWNS) {
      const count = town.size * 14
      const radius = 0.6 + town.size * 0.35
      // Coastal towns lose many spots to the sea and roads, so keep sampling until the count is met
      let placed = 0
      for (let attempt = 0; placed < count && attempt < count * 8; attempt++) {
        const angle = random() * Math.PI * 2
        // Keep a square clear at the center (the car starts in Helsinki's)
        const r = 0.8 + Math.sqrt(random()) * radius
        const p = { x: town.point.x + Math.cos(angle) * r, z: town.point.z + Math.sin(angle) * r }
        if (!isOnLand(p) || isInLake(p) || roadGrid(p, 0.1)) continue
        placed++
        const centrality = 1 - (r - 0.8) / radius
        const height = 0.15 + random() * 0.35 + centrality * centrality * town.size * 0.09
        const width = 0.15 + random() * 0.22
        const depth = 0.15 + random() * 0.22
        matrices.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(p.x, 0, p.z),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI),
            new THREE.Vector3(width, height, depth),
          ),
        )
        colors.push(new THREE.Color(BUILDING_COLORS[Math.floor(random() * BUILDING_COLORS.length)]))
      }

      const label = makeLabel(town.name, { height: 1.4, color: '#ffffff' })
      label.position.set(town.point.x, 2.4 + town.size * 0.15, town.point.z)
      this.scene.add(label)
      this.townLabels.push(label)
    }
    const buildings = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      new THREE.MeshLambertMaterial(),
      matrices.length,
    )
    matrices.forEach((matrix, i) => {
      buildings.setMatrixAt(i, matrix)
      buildings.setColorAt(i, colors[i])
    })
    buildings.castShadow = true
    buildings.receiveShadow = true
    this.scene.add(buildings)
  }

  private buildTrees() {
    const random = seededRandom(2)
    const matrices: THREE.Matrix4[] = []
    const colors: THREE.Color[] = []
    const base = new THREE.Color(COLOR.tree)
    for (let attempt = 0; attempt < 16000 && matrices.length < 5000; attempt++) {
      const p = {
        x: BOUNDS.minX + random() * (BOUNDS.maxX - BOUNDS.minX),
        z: BOUNDS.minZ + random() * (BOUNDS.maxZ - BOUNDS.minZ),
      }
      if (!isOnLand(p) || isInLake(p)) continue
      if (TOWNS.some((t) => Math.hypot(p.x - t.point.x, p.z - t.point.z) < 1.4 + t.size * 0.4))
        continue
      if (roadGrid(p, 0.3)) continue
      const scale = 0.7 + random() * 0.7
      matrices.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, 0, p.z),
          new THREE.Quaternion(),
          new THREE.Vector3(scale, scale, scale),
        ),
      )
      colors.push(base.clone().offsetHSL((random() - 0.5) * 0.05, 0, (random() - 0.5) * 0.12))
    }
    const trees = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.22, 0.75, 6).translate(0, 0.375, 0),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      matrices.length,
    )
    matrices.forEach((matrix, i) => {
      trees.setMatrixAt(i, matrix)
      trees.setColorAt(i, colors[i])
    })
    trees.castShadow = true
    this.scene.add(trees)
  }

  private buildCar() {
    const add = (
      geometry: THREE.BufferGeometry,
      color: number,
      x: number,
      y: number,
      z: number,
      emissive = 0,
    ) => {
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.5,
          emissive,
          emissiveIntensity: emissive ? 1 : 0,
        }),
      )
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      this.car.add(mesh)
      return mesh
    }
    add(new THREE.BoxGeometry(0.55, 0.2, 1.05), COLOR.car, 0, 0.22, 0)
    add(new THREE.BoxGeometry(0.47, 0.18, 0.5), COLOR.glass, 0, 0.41, 0.08)
    add(new THREE.BoxGeometry(0.5, 0.03, 0.42), COLOR.car, 0, 0.51, 0.08)
    add(new THREE.BoxGeometry(0.12, 0.06, 0.02), 0xfff6d5, -0.18, 0.24, -0.53, 0xfff6d5)
    add(new THREE.BoxGeometry(0.12, 0.06, 0.02), 0xfff6d5, 0.18, 0.24, -0.53, 0xfff6d5)
    add(new THREE.BoxGeometry(0.12, 0.05, 0.02), 0xd32f2f, -0.18, 0.25, 0.53, 0x7f0000)
    add(new THREE.BoxGeometry(0.12, 0.05, 0.02), 0xd32f2f, 0.18, 0.25, 0.53, 0x7f0000)
    const wheel = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 14).rotateZ(Math.PI / 2)
    for (const [x, z] of [
      [-0.29, -0.33],
      [0.29, -0.33],
      [-0.29, 0.33],
      [0.29, 0.33],
    ]) {
      this.wheels.push(add(wheel, 0x222222, x, 0.12, z))
    }
    this.scene.add(this.car)
  }

  private buildBeacon(site: MapSite): Beacon {
    const color = site.open ? COLOR.open : COLOR.mine
    const group = new THREE.Group()
    group.position.set(site.point.x, 0, site.point.z)

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.25, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 }),
    )
    ring.position.y = 0.05
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 6, 10).translate(0, 3, 0),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }),
    )
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.6,
        flatShading: true,
      }),
    )
    diamond.position.y = 6.6
    diamond.castShadow = true
    const label = makeLabel(site.label, {
      height: 0.9,
      background: 'rgba(255,255,255,0.92)',
      color: '#1a1a1a',
    })
    label.position.y = 7.8
    group.add(ring, column, diamond, label)
    this.scene.add(group)
    return { site, group, diamond, ring }
  }

  // ---- loop ---------------------------------------------------------------------------------

  private loop = (time: number) => {
    this.frameId = requestAnimationFrame(this.loop)
    this.timer.update(time)
    const dt = Math.min(this.timer.getDelta(), 0.05)
    this.elapsed += dt
    this.drive(dt)
    this.updateBeacons(dt)
    this.fadeTownLabels()
    this.placeCamera(1 - Math.exp(-dt * 4))
    this.renderer.render(this.scene, this.camera)
    this.drawMinimap()
  }

  private drive(dt: number) {
    const k = this.keys
    const boost = k.has('boost')
    const maxSpeed = boost ? 18 : 9
    const throttle = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0)
    const toward = (target: number, rate: number) => {
      this.speed +=
        Math.sign(target - this.speed) * Math.min(Math.abs(target - this.speed), rate * dt)
    }

    if (k.has('brake')) toward(0, 25)
    else if (throttle > 0) toward(maxSpeed, this.speed < 0 ? 20 : boost ? 14 : 8)
    else if (throttle < 0) toward(-4, this.speed > 0 ? 20 : 6)
    else toward(0, 4)
    if (this.speed > maxSpeed) toward(maxSpeed, 10)

    const steer = (k.has('left') ? 1 : 0) - (k.has('right') ? 1 : 0)
    const grip = THREE.MathUtils.clamp(Math.abs(this.speed) / 3, 0, 1)
    this.heading += steer * 1.9 * grip * Math.sign(this.speed) * dt

    const forward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading))
    const next = this.position.clone().addScaledVector(forward, this.speed * dt)
    if (isDrivable({ x: next.x, z: next.z })) {
      this.position.copy(next)
    } else {
      // Bump back from the coast / region border, unless a road carries on over the water
      this.speed *= -0.3
    }

    this.car.position.copy(this.position)
    this.car.rotation.set(0, this.heading, steer * grip * -0.06 * Math.sign(this.speed))
    for (const wheel of this.wheels) wheel.rotation.x -= (this.speed * dt) / 0.12

    this.sun.position.set(this.position.x + 20, 35, this.position.z + 12)
    this.sun.target.position.copy(this.position)
  }

  private updateBeacons(dt: number) {
    let near: Beacon | null = null
    let nearDistance = NEAR_DISTANCE
    let guide: Beacon | null = null
    let guideDistance = Infinity
    for (const beacon of this.beacons) {
      const d = Math.hypot(
        beacon.site.point.x - this.position.x,
        beacon.site.point.z - this.position.z,
      )
      if (d < nearDistance) {
        near = beacon
        nearDistance = d
      }
      if (beacon.site.open && d > NEAR_DISTANCE && d < guideDistance) {
        guide = beacon
        guideDistance = d
      }
      beacon.diamond.rotation.y += dt * 1.2
      beacon.diamond.position.y = 6.6 + Math.sin(this.elapsed * 2 + beacon.site.id) * 0.25
    }
    for (const beacon of this.beacons) {
      const scale = beacon === near ? 1 + Math.sin(this.elapsed * 5) * 0.08 + 0.15 : 1
      beacon.ring.scale.set(scale, 1, scale)
    }

    const nearId = near?.site.id ?? null
    if (nearId !== this.nearId) {
      this.nearId = nearId
      this.callbacks.onNearSite(nearId)
    }

    // Arrow above the car pointing to the closest site with open jobs
    this.arrow.visible = guide != null && near == null
    if (guide) {
      const dx = guide.site.point.x - this.position.x
      const dz = guide.site.point.z - this.position.z
      this.arrow.position.set(
        this.position.x,
        1.25 + Math.sin(this.elapsed * 3) * 0.06,
        this.position.z,
      )
      this.arrow.rotation.y = Math.atan2(-dx, -dz)
    }
  }

  /** Town names would fill the screen when driving through the town, so fade them out up close. */
  private fadeTownLabels() {
    for (const label of this.townLabels) {
      const d = this.camera.position.distanceTo(label.position)
      label.material.opacity = THREE.MathUtils.clamp((d - 9) / 7, 0, 1)
      label.visible = label.material.opacity > 0
    }
  }

  private placeCamera(alpha: number) {
    const forward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading))
    const d = this.cameraDistance + Math.max(0, this.speed) * 0.12
    const target = this.position
      .clone()
      .addScaledVector(forward, -d)
      .add(new THREE.Vector3(0, 0.8 + d * 0.45, 0))
    this.camera.position.lerp(target, alpha)
    this.camera.lookAt(this.position.clone().addScaledVector(forward, 2).setY(0.5))
    const fog = this.scene.fog as THREE.Fog
    fog.near = 40 + d * 2
    fog.far = 140 + d * 5
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  // ---- minimap ------------------------------------------------------------------------------

  private minimapTransform() {
    const pad = 4
    const w = this.minimap.width
    const scale = w / (BOUNDS.maxX - BOUNDS.minX + pad * 2)
    return (p: Point) =>
      [(p.x - BOUNDS.minX + pad) * scale, (p.z - BOUNDS.minZ + pad) * scale] as const
  }

  private drawMinimapBase() {
    const ratio = Math.min(window.devicePixelRatio, 2)
    const cssWidth = this.minimap.clientWidth || 200
    this.minimap.width = Math.round(cssWidth * ratio)
    const pad = 4
    this.minimap.height = Math.round(
      ((BOUNDS.maxZ - BOUNDS.minZ + pad * 2) / (BOUNDS.maxX - BOUNDS.minX + pad * 2)) *
        this.minimap.width,
    )
    const base = document.createElement('canvas')
    base.width = this.minimap.width
    base.height = this.minimap.height
    const ctx = base.getContext('2d')!
    const at = this.minimapTransform()
    const path = (points: Point[], close: boolean) => {
      ctx.beginPath()
      points.forEach((p, i) => (i ? ctx.lineTo(...at(p)) : ctx.moveTo(...at(p))))
      if (close) ctx.closePath()
    }
    const fillRings = (rings: Point[][], color: string) => {
      ctx.fillStyle = color
      for (const ring of rings) {
        path(ring, true)
        ctx.fill()
      }
    }
    ctx.fillStyle = '#4f8fc7'
    ctx.fillRect(0, 0, base.width, base.height)
    fillRings([NORTHERN_LAND, ...NEIGHBOURS], '#a9b59a')
    fillRings(REGION, '#8cbf68')
    fillRings(LAKES, '#5a9bd0')
    fillRings(LAKE_ISLANDS, '#8cbf68')
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = ratio
    path(REGION[0], true)
    ctx.stroke()
    ctx.strokeStyle = '#5d6268'
    // Only motorways and trunk roads: the minor ones would clutter the small map
    for (const road of ROADS.filter((r) => r.kind < 2)) {
      ctx.lineWidth = (road.kind === 0 ? 1.4 : 1) * ratio
      path(road.points, false)
      ctx.stroke()
    }
    return base
  }

  private drawMinimap() {
    const ctx = this.minimap.getContext('2d')
    if (!ctx) return
    const ratio = this.minimap.width / (this.minimap.clientWidth || 200)
    const at = this.minimapTransform()
    ctx.drawImage(this.minimapBase, 0, 0)
    for (const { site } of this.beacons) {
      const [x, y] = at(site.point)
      ctx.fillStyle = site.open ? '#f57c00' : '#2e7d32'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = ratio
      ctx.beginPath()
      ctx.arc(x, y, 3.2 * ratio, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    const [cx, cy] = at({ x: this.position.x, z: this.position.z })
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(-this.heading)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#1a1a1a'
    ctx.lineWidth = 1.5 * ratio
    ctx.beginPath()
    ctx.moveTo(0, -6 * ratio)
    ctx.lineTo(4.5 * ratio, 5 * ratio)
    ctx.lineTo(-4.5 * ratio, 5 * ratio)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}
