import { tr, isChinese } from '../locale'
import {
  uid,
  type Project,
  type Kind,
  type Item,
  type P,
  type Surface,
  type Wall,
  type Opening,
  type Roof,
} from './schema'
export const palette: Record<string, Surface> = {}
for (const [key, name, color, texture = 'plain', rough = 0.84, metal = 0, opacity = 1] of [
  ['lime', 'Lime plaster', '#eeeae0'],
  ['chalk', 'Porcelain', '#faf9f6'],
  ['sand', 'Travertine', '#d4c3aa', 'stone'],
  ['cement', 'Cast concrete', '#b9b7ae', 'concrete'],
  ['ash', 'Ash concrete', '#88847f', 'concrete'],
  ['brick', 'Fired brick', '#ab6346', 'brick'],
  ['coal', 'Graphite', '#383a39', 'metal', 0.48, 0.33],
  ['zinc', 'Zinc', '#757876', 'metal', 0.4, 0.5],
  ['oak', 'White oak', '#d0a171', 'wood'],
  ['cedar', 'Red cedar', '#ac6037', 'wood'],
  ['teak', 'Teak', '#995e35', 'wood'],
  ['walnut', 'Black walnut', '#66432d', 'wood'],
  ['birch', 'Birch ply', '#e3c296', 'wood'],
  ['clay', 'Terracotta', '#b55539', 'tile'],
  ['slate', 'Basalt', '#48494a', 'tile'],
  ['tile', 'Limestone tile', '#dfd7c7', 'tile'],
  ['linen', 'Oat linen', '#dbcfbc', 'fabric'],
  ['olive', 'Olive wool', '#727553', 'fabric'],
  ['rust', 'Paprika', '#bb563c', 'fabric'],
  ['ink', 'Midnight', '#34424e', 'fabric'],
  ['glass', 'Smoke glass', '#859b99', 'plain', 0.15, 0.15, 0.39],
  ['water', 'Water', '#6bacaf', 'water', 0.22, 0.1, 0.86],
  ['lawn', 'Meadow', '#99a271', 'grass'],
  ['gravel', 'Pale gravel', '#d8cfbb', 'concrete'],
  ['leaf', 'Laurel', '#627243', 'grass'],
  ['spruce', 'Juniper', '#384f39', 'grass'],
  ['moss', 'Moss', '#899439', 'grass'],
  ['earth', 'Umber', '#876b50', 'stone'],
  ['carrara', 'Carrara marble', '#e7e3de', 'marble', 0.31],
  ['verde', 'Green marble', '#395951', 'marble', 0.29],
  ['aggregate', 'Exposed aggregate', '#a9a193', 'gravel'],
  ['granite', 'Flamed granite', '#63605c', 'granite', 0.58],
  ['opal', 'Terrazzo', '#e5ddd2', 'terrazzo', 0.4],
  ['rose', 'Rose terrazzo', '#ba7969', 'terrazzo', 0.55],
  ['roofslate', 'Slate shingles', '#47545c', 'slate', 0.77],
  ['steel', 'Brushed steel', '#aeb5b7', 'plain', 0.29, 0.88],
  ['aluminium', 'Aluminium', '#ccd0cc', 'metal', 0.34, 0.75],
  ['copper', 'Weathered copper', '#50827a', 'metal', 0.59, 0.55],
  ['smoke', 'Bronze glazing', '#80593a', 'plain', 0.14, 0.28, 0.42],
  ['indigo', 'Indigo twill', '#2e4867', 'fabric'],
  ['bronze', 'Bronze', '#ba9157', 'metal', 0.38, 0.65],
] as [string, string, string, Surface['texture']?, number?, number?, number?][])
  palette[key] = { name, color, texture, rough, metal, opacity, scale: 2.4, angle: 0 }
export const catalog: Record<Kind, [string, number, number, number, string, number?, number?]> = {
  mass: ['Polygon', 3, 2, 1, 'cement'],
  block: ['Volume', 2, 2, 2, 'cement'],
  column: ['Column', 0.24, 0.24, 3.2, 'cement'],
  beam: ['Beam', 4, 0.2, 0.26, 'teak', 1, 2.94],
  deck: ['Terrace', 4, 3, 0.15, 'oak', 1, -0.15],
  pergola: ['Pergola', 4, 3, 2.8, 'teak', 14],
  rail: ['Railing', 3, 0.06, 1, 'coal', 18],
  stair: ['Stair', 1.15, 4.5, 3.2, 'oak', 18],
  void: ['Slab opening', 1.3, 4.6, 0.1, 'chalk'],
  screen: ['Fin screen', 3, 0.12, 3, 'cedar', 22],
  sofa: ['Sofa', 2.35, 0.94, 0.8, 'linen', 3],
  bed: ['Bed', 1.8, 2.1, 1, 'linen'],
  chair: ['Chair', 0.52, 0.54, 0.83, 'oak'],
  table: ['Dining table', 2, 0.92, 0.76, 'oak'],
  desk: ['Desk', 1.45, 0.68, 0.75, 'teak'],
  shelf: ['Shelves', 1.8, 0.38, 2.1, 'walnut', 5],
  island: ['Cabinet', 2.4, 0.9, 0.91, 'sand', 4],
  range: ['Cooktop', 0.72, 0.53, 0.06, 'coal', 1, 0.91],
  fridge: ['Fridge', 0.85, 0.72, 1.94, 'zinc'],
  sink: ['Basin', 0.82, 0.48, 0.84, 'chalk'],
  bath: ['Bathtub', 1.72, 0.78, 0.62, 'chalk'],
  wc: ['Toilet', 0.42, 0.69, 0.79, 'chalk'],
  rug: ['Rug', 3, 2, 0.02, 'linen'],
  lamp: ['Lamp', 0.42, 0.42, 1.6, 'bronze'],
  plant: ['Plant', 0.68, 0.68, 1.16, 'leaf'],
  tree: ['Tree', 3.6, 3.6, 5, 'leaf'],
  pine: ['Pine', 2.5, 2.5, 6, 'spruce'],
  pool: ['Pool', 6, 3, 0.15, 'water', 1, -0.08],
  path: ['Paving', 4, 1.5, 0.08, 'tile', 1, -0.06],
  stone: ['Boulder', 0.85, 0.65, 0.6, 'ash'],
  bench: ['Bench', 1.8, 0.55, 0.44, 'teak'],
}
export function objectName(name: string) {
  return name === 'Volume' && isChinese() ? tr('Volume (object)') : tr(name)
}
export function makeItem(kind: Kind, p: P, opts: Partial<Item> = {}): Item {
  const [name, w, d, h, mat, count = 1, z = 0] = catalog[kind]
  return {
    type: 'item',
    id: uid(),
    kind,
    p,
    name: objectName(name),
    w,
    d,
    h,
    z,
    mat,
    count,
    r: 0,
    light: kind === 'lamp' ? 180 : 0,
    ...opts,
  }
}
export function makeWall(a: P, b: P, mat = 'lime', t = 0.2): Wall {
  return { type: 'wall', id: uid(), name: tr('Wall'), a, b, h: 0, t, mat }
}
export function makeRoof(p: P, w: number, d: number, opts: Partial<Roof> = {}): Roof {
  return {
    type: 'roof',
    id: uid(),
    name: tr('Roof'),
    p,
    w,
    d,
    h: 0.23,
    z: 0,
    over: 0.48,
    shape: 'flat',
    r: 0,
    pitch: 20,
    mat: 'coal',
    ...opts,
  }
}
export function makeOpening(
  host: string,
  u: number,
  type: Opening['type'],
  opts: Partial<Opening> = {},
): Opening {
  const door = type === 'door'
  return {
    type,
    id: uid(),
    name: tr(door ? 'Door' : 'Window'),
    host,
    u,
    style: door ? 'single' : 'fixed',
    w: door ? 0.95 : 1.8,
    h: door ? 2.2 : 1.55,
    z: door ? 0 : 0.85,
    mat: door ? 'oak' : 'coal',
    flip: false,
    reverse: false,
    frame: 0.055,
    ...opts,
  }
}
export function blank(name = tr('Untitled project')): Project {
  return {
    version: 1,
    units: 'm',
    name,
    id: uid(),
    levels: [{ name: tr('Ground floor'), height: 3.2, id: uid(), slab: 0.2, entities: [] }],
    base: 0,
    materials: structuredClone(palette),
    views: [],
    description: '',
    site: { w: 30, d: 24, slope: 0, latitude: 25, north: 0, mat: 'lawn' },
    sun: { day: 90, time: 15, sky: 'Clear', exposure: 1 },
  }
}
