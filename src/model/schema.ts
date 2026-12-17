import { z } from 'zod'
export const kinds = [
  'block',
  'column',
  'beam',
  'deck',
  'pergola',
  'rail',
  'stair',
  'void',
  'sofa',
  'bed',
  'chair',
  'table',
  'desk',
  'shelf',
  'island',
  'range',
  'fridge',
  'sink',
  'bath',
  'wc',
  'rug',
  'lamp',
  'plant',
  'tree',
  'pine',
  'pool',
  'path',
  'stone',
  'screen',
  'bench',
  'mass',
] as const
export type Kind = (typeof kinds)[number]
export const roofTypes = ['flat', 'gable', 'shed', 'butterfly', 'hip', 'mansard', 'gambrel'] as const
export const doorStyles = ['single', 'double', 'sliding', 'glass', 'pocket', 'folding'] as const
export const windowStyles = [
  'fixed',
  'casement',
  'sliding',
  'clerestory',
  'bay',
  'ribbon',
  'curtain',
] as const
export const styles = [
  ...doorStyles,
  'fixed',
  'casement',
  'clerestory',
  'bay',
  'ribbon',
  'curtain',
] as const
const number = z.number().finite().min(-10000).max(10000),
  positive = number.min(0.01).max(1000),
  id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  point = z.tuple([number, number]),
  name = z.string().max(150),
  color = z.string().regex(/^#[0-9a-f]{6}$/i)
const base = { id, name, mat: id }
const wall = z.object({
  ...base,
  type: z.literal('wall'),
  a: point,
  b: point,
  t: positive.max(5),
  back: id.optional(),
  h: number.min(0).max(100),
})
const shade = z.object({
  depth: number.min(0.05).max(5),
  gap: number.min(0).max(3),
  extra: number.min(0).max(3),
  fins: z.boolean(),
  reverse: z.boolean(),
  mat: id,
})
export type Shade = z.infer<typeof shade>
const opening = z.object({
  ...base,
  type: z.enum(['door', 'window']),
  host: id,
  typeId: id.optional(),
  u: number.min(0).max(1),
  w: positive,
  h: positive,
  z: number.min(0),
  style: z.enum(styles),
  open: z.number().min(0).max(1).optional(),
  panels: z.literal([2, 4, 6, 8]).optional(),
  bayDepth: z.number().min(0.15).max(2.5).optional(),
  glazing: id.optional(),
  shade: shade.optional(),
  flip: z.boolean(),
  reverse: z.boolean().default(false),
  frame: positive.max(0.3).default(0.055),
})
export const openingType = opening
  .pick({
    type: true,
    style: true,
    w: true,
    h: true,
    z: true,
    frame: true,
    mat: true,
    glazing: true,
    panels: true,
    bayDepth: true,
  })
  .extend({ id, name: name.trim().min(1) })
export type OpeningType = z.infer<typeof openingType>
const volume = { ...base, p: point, r: number, w: positive, d: positive, h: positive, z: number }
const item = z.object({
  ...volume,
  type: z.literal('item'),
  kind: z.enum(kinds),
  count: z.number().int().min(1).max(100),
  light: number.min(0).max(5000).default(0),
  group: id.optional(),
  flight: z.enum(['Straight', 'L-shaped', 'U-shaped', 'Spiral']).optional(),
  flightWidth: positive.optional(),
  rails: z.boolean().optional(),
  matchLevel: z.boolean().optional(),
  gradeOffset: number.optional(),
  stairCut: z.object({ stair: id, gap: number.min(0).max(5) }).optional(),
  outline: z.array(point).min(3).max(128).optional(),
})
const roof = z.object({
  ...volume,
  type: z.literal('roof'),
  shape: z.enum(roofTypes),
  pitch: number.min(0).max(75),
  follow: z.array(id).min(2).max(10000).optional(),
  upperPitch: number.min(0).max(75).optional(),
  breakRatio: number.min(0.05).max(0.95).optional(),
  over: number.min(0).max(10),
  skylight: z.object({ x: number, y: number, w: positive.min(0.2), d: positive.min(0.2) }).optional(),
})
const annotation = z.object({ ...base, type: z.enum(['note', 'dimension']), a: point, b: point })
export const roomFunctions = [
  'Unassigned',
  'Living',
  'Sleeping',
  'Work',
  'Service',
  'Circulation',
  'Shared',
  'Storage',
] as const
export type RoomFunction = (typeof roomFunctions)[number]
const room = z.object({
  ...base,
  type: z.literal('room'),
  // A detached label keeps its finishes, program and ceiling for later placement.
  unplaced: z.literal(true).optional(),
  follow: z.boolean().optional(),
  function: z.enum(roomFunctions).optional(),
  target: z.number().positive().max(1e8).optional(),
  p: point,
  ceiling: z.object({ mat: id, height: positive.min(0.1) }).optional(),
  usage: z.enum(['Interior', 'Outside', 'Void']).default('Interior'),
})
export const entity = z.discriminatedUnion('type', [wall, opening, item, roof, annotation, room])
const level = z.object({
  id,
  name,
  height: positive.min(0.5).max(100),
  slab: positive.max(2),
  miter: z.boolean().optional(),
  fitBranches: z.boolean().optional(),
  resolveOverlaps: z.boolean().optional(),
  sightline: z
    .object({
      target: point,
      height: number.min(0).max(100),
      eye: number.min(0.75).max(1.6),
      crown: number.min(0.05).max(0.25),
      radius: number.min(0.06).max(0.18),
      occupied: z.boolean(),
    })
    .optional(),
  entities: z.array(entity).max(5000),
})
export const surface = z.object({
  name,
  color,
  texture: z.enum([
    'plain',
    'wood',
    'concrete',
    'brick',
    'stone',
    'tile',
    'grass',
    'metal',
    'fabric',
    'water',
    'marble',
    'terrazzo',
    'gravel',
    'slate',
    'granite',
  ]),
  rough: number.min(0).max(1),
  metal: number.min(0).max(1),
  opacity: number.min(0.02).max(1),
  scale: positive,
  angle: number,
})
const camera = z.object({
  name,
  eye: z.tuple([number, number, number]),
  target: z.tuple([number, number, number]),
  fov: number.min(10).max(120),
})
export const sheetTypes = [
  'Portfolio',
  'Floor plan',
  'Site plan',
  'Roof plan',
  'Elevation',
  'Section',
  'Schedule',
  'Axonometric',
  'Ceiling plan',
  'Area plan',
  'Presentation board',
] as const
export const dimensionModes = ['Exterior chains', 'Overall extents', 'Wall axes', 'Off'] as const
export const tones = ['Materials', 'Monochrome', 'Linework'] as const
export const schedulesList = ['Rooms', 'Doors', 'Windows', 'Materials', 'Room program'] as const
export const gradeModes = ['Façade', 'Site profile', 'Off'] as const
export const scaleOptions = [0, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 500, 1000] as const
export const frameTypes = [
  'Model view',
  'Floor plan',
  'Elevation',
  'Section',
  'Site plan',
  'Roof plan',
  'Area plan',
  'Ceiling plan',
  'Text block',
  'Material sample',
  'Key figures',
  'Room legend',
] as const
const frame = z
  .object({
    id,
    kind: z.enum(frameTypes),
    x: z.number().int().min(45),
    y: z.number().int().min(120),
    w: z.number().int().min(108),
    h: z.number().int().min(72),
    caption: z.string().max(76).optional(),
    level: id.optional(),
    dir: z.number().int().min(0).max(3).optional(),
    cut: z.number().min(-25000).max(25000).optional(),
    text: z.string().max(1400).optional(),
    size: z.number().int().min(10).max(48).optional(),
    mat: id.optional(),
    camera: camera.optional(),
    exploded: z.boolean().optional(),
    roof: z.boolean().optional(),
    labels: z.boolean().optional(),
  })
  .refine((v) => v.x + v.w <= 1215 && v.y + v.h <= 792)
export type BoardFrame = z.infer<typeof frame>
const sheet = z.object({
  id,
  kind: z.enum(sheetTypes),
  title: z.string().max(44),
  level: id,
  dir: z.number().int().min(0).max(3),
  cut: z.number().finite().min(-25000).max(25000),
  offset: z.number().finite().min(-25000).max(25000),
  grade: z.enum(gradeModes),
  tone: z.enum(tones),
  tags: z.boolean(),
  dimensions: z.enum(dimensionModes).optional(),
  axes: z.boolean().optional(),
  ratio: z.literal(scaleOptions),
  group: z.enum(schedulesList),
  illustrated: z.boolean().optional(),
  roof: z.boolean(),
  exploded: z.boolean(),
  flip: z.boolean(),
  camera: camera.optional(),
  frames: z
    .array(frame)
    .max(30)
    .refine((v) => new Set(v.map((f) => f.id)).size === v.length)
    .optional(),
  description: z.string().max(3000).optional(),
})
const titleBlock = z.object({
  studio: z.string().max(30),
  author: z.string().max(30),
  code: z.string().max(16),
  revision: z.string().max(12),
  date: z.string().max(16),
})
export type Sheet = z.infer<typeof sheet>
export type TitleBlock = z.infer<typeof titleBlock>
const gridBays = z.array(z.number().min(0.1).max(500)).min(1).max(19)
const referenceGrid = z.object({
  origin: point,
  x: gridBays,
  y: gridBays,
  angle: z.number().min(-360).max(360),
})
export type ReferenceGrid = z.infer<typeof referenceGrid>
export const schema = z.object({
  guides: referenceGrid.optional(),
  openingTypes: z.array(openingType).max(500).optional(),
  version: z.literal(1),
  id,
  name,
  units: z.enum(['m', 'ft']),
  levels: z.array(level).min(1).max(50),
  base: number,
  site: z.object({
    w: positive,
    d: positive,
    slope: number.min(-60).max(60),
    spots: z
      .array(z.tuple([number, number, number]))
      .max(256)
      .optional(),
    contourInterval: number.min(0.05).max(1000).optional(),
    gradeTarget: number.optional(),
    aspect: number.optional(),
    center: point.optional(),
    boundary: z.array(point).min(3).max(128).optional(),
    north: number,
    latitude: number.min(-90).max(90),
    mat: id,
  }),
  sun: z.object({
    day: z.number().int().min(1).max(365),
    time: number.min(0).max(24),
    sky: z.enum(['Clear', 'Overcast', 'Studio']),
    exposure: positive.max(5),
  }),
  materials: z.record(id, surface),
  views: z.array(camera).default([]),
  sheets: z.array(sheet).max(100).optional(),
  titleBlock: titleBlock.optional(),
  register: z
    .object({
      door: z.number().int().min(0).max(999999999),
      window: z.number().int().min(0).max(999999999),
      rows: z.array(
        z.object({
          id,
          serial: z.number().int().positive(),
          mark: z.string().min(1).max(12).optional(),
        }),
      ),
    })
    .optional(),
  description: z.string().max(3000).default(''),
})
export type Project = z.infer<typeof schema>
export type Level = z.infer<typeof level>
export type Entity = z.infer<typeof entity>
export type Item = z.infer<typeof item>
export type Roof = z.infer<typeof roof>
export type Wall = z.infer<typeof wall>
export type Opening = z.infer<typeof opening>
export type RoomTag = z.infer<typeof room>
export type Surface = z.infer<typeof surface>
export type P = [number, number]
export type View = Project['views'][number]
export const uid = () => crypto.randomUUID()
export const walls = (l: Level) => l.entities.filter((e): e is Wall => e.type === 'wall')
export const openings = (l: Level, host?: string) =>
  l.entities.filter(
    (e): e is Opening => (e.type === 'door' || e.type === 'window') && (!host || e.host === host),
  )
export const elevation = (p: Project, i: number) =>
  p.base + p.levels.slice(0, i).reduce((s, l) => s + l.height, 0)
export const wallHeight = (l: Level, w: Wall) => w.h || l.height
export const round = (n: number, k = 3) => Number(n.toFixed(k))
export function fmt(n: number, units: Project['units'], power = 1, places = 2) {
  return (
    (n * (units === 'ft' ? 1 / 0.3048 : 1) ** power).toFixed(places) +
    ' ' +
    units +
    ['', '', '²', '³'][power]
  )
}
