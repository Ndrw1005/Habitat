import { gridLines } from '../model/guides'
import { ReferenceAxes } from './ReferenceAxes'
import { dimensionModes } from '../model/schema'
import { fitDimensions } from '../model/dimensions'
import { DimensionStrings } from './DimensionStrings'
import { openingSolids } from '../model/openings'
import { Board } from './Board'
import { BoardTools } from './BoardTools'
import { layout, replaceFrame, sheetShots, missingFrame } from '../model/boards'
import { tr, isChinese } from '../locale'
import { roomName, materialName } from '../locale/names'
import { fitText, wrapText } from '../locale/typography'
import { roomUse, connections, areaSummary, paletteByUse } from '../model/program'
import { RoomMap } from './RoomMap'
import { ceiling } from '../model/ceilings'
import { path } from './Drawing'
import {
  bookPages,
  defaultSheet,
  sheetLevel,
  openingMarks,
  illustrated,
  schedulePages,
  sheetScale,
  sheetsFor,
  schedulesList,
} from '../model/documentation'
import { lerp, rot } from '../model/geometry'
import { sheetTypes as types, scaleOptions, tones, walls, type Sheet, type P } from '../model/schema'
import { volumeOf } from '../model/envelope'
import { elevationGrade, gradeModes, type GradeMode } from '../model/grade'
import { boundary } from '../model/site'
import { useMemo, useRef, useState } from 'react'
import {
  ImageDown,
  FileArchive,
  Printer,
  Download,
  FileSpreadsheet,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import { commit, get, useStore, level, notify } from '../store'
import { Drawing, pointstr, Dim } from './Drawing'
import { bounds, footprint } from '../model/geometry'
import { directions, projection, groundSection, elevationView } from '../model/drawings'
import { metrics, interior } from '../model/analysis'
import { type Project, fmt, elevation, openings } from '../model/schema'
import { download } from '../io/download'
import { schedules, dxf } from '../io/exchange'
import { OpeningPlate } from './OpeningPlate'
import { Range, Pick, Check } from './Sidebars'
import { BlockEditor, BlockStamp, SheetBook, figureKey, sheetName, useSheetImages } from './SheetBook'
import { exportPacket, exportPNG, exportSVG } from '../io/sheetFiles'
type Kind = (typeof types)[number]
const ink = '#272c29',
  mute = '#70776e',
  orange = '#d3572b',
  line = '#d3d6ce'
type Tone = (typeof tones)[number]
function tint(color: string, tone: Tone) {
  if (tone === 'Materials') return color
  if (tone === 'Linework') return '#fff'
  const rgb = Number.parseInt(color.slice(1), 16)
  const v = Math.round(
    60 + 0.74 * (0.2126 * (rgb >> 16) + 0.7152 * ((rgb >> 8) & 255) + 0.0722 * (rgb & 255)),
  )
  return 'rgb(' + v + ',' + v + ',' + v + ')'
}
function Frame({
  p,
  i,
  kind,
  x,
  y,
  w,
  h,
  direction,
  cut,
  tags = false,
  axes = false,
  dimensions = 'Wall axes',
  grade = 'Façade',
  tone = 'Materials',
  offset = 0,
  preferred = 0,
}: {
  p: Project
  i: number
  kind: Kind
  x: number
  y: number
  w: number
  h: number
  direction: number
  cut: number
  tags?: boolean
  axes?: boolean
  dimensions?: Sheet['dimensions']
  grade?: GradeMode
  tone?: Tone
  offset?: number
  preferred?: number
}) {
  const source = p.levels[i],
    l =
      kind === 'Floor plan' || kind === 'Ceiling plan' || kind === 'Area plan'
        ? {
            ...source,
            entities: source.entities.filter(
              (e) => e.type !== 'item' || !['tree', 'stone', 'pine', 'path'].includes(e.kind),
            ),
          }
        : source,
    vertical = kind === 'Elevation' || kind === 'Section',
    site = kind === 'Site plan',
    roof = kind === 'Roof plan'
  const view = vertical ? elevationView(p, direction, kind === 'Section' ? cut : undefined) : undefined
  const faces = kind === 'Section' ? projection(p, direction, cut) : (view?.faces ?? [])
  const context = kind === 'Section' ? view!.faces : []
  const annotated = vertical && w > 700 && h > 300
  const pts = vertical
    ? [...context, ...faces].flatMap((e) => e.points)
    : site
      ? [...boundary(p.site), ...l.entities.flatMap((e) => footprint(e, l))]
      : l.entities.flatMap((e) => (kind === 'Floor plan' && e.type === 'roof' ? [] : footprint(e, l)))
  const grid = kind === 'Floor plan' && axes ? p.guides : undefined
  if (grid) pts.push(...gridLines(grid).lines.flatMap((g) => [g.a, g.b]))
  const exterior =
    kind === 'Floor plan' &&
    (dimensions === 'Exterior chains' || dimensions === 'Overall extents') &&
    walls(l).length > 0
  if (exterior)
    for (const wall of walls(l))
      for (const opening of openings(l, wall.id))
        for (const solid of openingSolids(opening, wall)) pts.push(...solid.ring)
  const model = bounds(pts)
  const margin = Math.max(3, model.w * 0.18)
  const window: P | undefined = pts.length ? [model.x - margin, model.x + model.w + margin] : undefined
  const traces = kind === 'Elevation' ? elevationGrade(p, direction, grade, offset, window) : []
  const ground = kind === 'Section' ? groundSection(p, direction, cut, window) : []
  const b = vertical
      ? bounds([...pts, ...ground.flatMap((g) => g.band), ...traces.flatMap((g) => g.profile)])
      : model,
    pad = vertical ? (annotated ? 0.9 : 1.2) : 1.95,
    fit = Math.min(
      (w - (annotated ? 196 : 0)) / (b.w + pad * 2),
      (h - (annotated ? 112 : 0)) / (b.d + pad * 2),
    )
  const layout = exterior
    ? fitDimensions(
        l,
        p.units,
        b,
        grid ? w - 50 : w,
        grid ? h - 50 : h,
        preferred,
        dimensions === 'Overall extents',
      )
    : null
  const { scale, ratio } =
    layout ?? (w > 800 && h > 300 ? sheetScale(fit, preferred) : { scale: fit, ratio: 0 })
  const marks = openingMarks(p)
  const bar = [0.5, 1, 2, 5, 10, 20, 50, 100].find((n) => n * scale > w * 0.115) || 100
  const [cx, cy] = b.c
  return (
    <g transform={`translate(${x} ${y})`}>
      <svg
        width={w}
        height={h}
        viewBox={`${cx - w / scale / 2} ${cy - h / scale / 2} ${w / scale} ${h / scale}`}
      >
        {vertical ? (
          <g data-tone={tone}>
            {context.length > 0 && (
              <g opacity=".45">
                {context.map((f, j) => (
                  <path
                    key={j}
                    fillRule="evenodd"
                    d={path([f.points, ...(f.holes ?? [])])}
                    fill={tint(f.mat === 'glass' || f.mat === 'smoke' ? '#bdcccf' : '#f1f0eb', tone)}
                    stroke="#7e8380"
                    strokeWidth={1 / scale}
                  />
                ))}
              </g>
            )}
            {p.levels.map((l, j) => (
              <path
                key={l.id}
                d={`M${b.x - 0.8} ${-elevation(p, j)}h${b.w + 1.6}`}
                stroke="#a5aca5"
                strokeWidth={0.9 / scale}
                strokeDasharray=".18 .12"
              />
            ))}
            {faces.map((f, j) => (
              <path
                data-surface={f.mat}
                key={j}
                fillRule="evenodd"
                d={path([f.points, ...(f.holes ?? [])])}
                fill={
                  f.cut
                    ? f.mat === 'glass' || f.mat === 'smoke'
                      ? tint('#b5d2d6', tone)
                      : ink
                    : tint(p.materials[f.mat]?.color || mute, tone)
                }
                stroke={ink}
                strokeWidth={0.75 / scale}
                strokeLinejoin="round"
              />
            ))}
            {traces.map(({ profile }, j) => {
              const a = profile[0],
                end = profile.at(-1)!
              const floor = b.y + b.d + 12 / scale
              const color = tone === 'Materials' ? '#435638' : ink
              return (
                <g key={j} data-grade="elevation">
                  <polygon
                    points={pointstr([...profile, [end[0], floor], [a[0], floor]])}
                    fill={tone === 'Materials' ? '#f2f1eb' : '#fafafa'}
                    fillOpacity=".84"
                  />
                  <polygon
                    points={pointstr([
                      ...profile,
                      ...profile
                        .slice()
                        .reverse()
                        .map(([x, y]): P => [x, y + 6 / scale]),
                    ])}
                    fill={tone === 'Materials' ? '#c3c4af' : '#d4d5d1'}
                  />
                  <polyline
                    points={pointstr(profile)}
                    fill="none"
                    stroke={color}
                    strokeWidth={1.9 / scale}
                    strokeLinejoin="round"
                  />
                  {annotated &&
                    (end[0] - a[0]) * scale > 150 &&
                    [a, end].map(([x, y], k) => (
                      <g key={k} fill={color}>
                        <circle cx={x} cy={y} r={2.5 / scale} />
                        <path d={`M${x} ${y}v${13 / scale}`} stroke={color} strokeWidth={1 / scale} />
                        <text
                          x={x}
                          y={y + 26 / scale}
                          textAnchor={k ? 'end' : 'start'}
                          fontSize={11 / scale}
                          paintOrder="stroke"
                          stroke="#fff"
                          strokeWidth={3 / scale}
                        >
                          {(-y > 0 ? '+' : '') + fmt(-y, p.units)}
                        </text>
                      </g>
                    ))}
                </g>
              )
            })}
            {annotated &&
              p.levels.map((l, j) => {
                const z = -elevation(p, j),
                  x = b.x + b.w + 15 / scale
                return (
                  <g key={j}>
                    <path d={`M${x} ${z}h${76 / scale}`} stroke={mute} strokeWidth={0.9 / scale} />
                    <path d={`M${x} ${z}l${-3 / scale} ${-5 / scale}h${6 / scale}Z`} fill={ink} />
                    <text x={x + 5 / scale} y={z - 5 / scale} fontSize={13 / scale} fill={ink}>
                      {(z <= 0 ? '+' : '') + fmt(-z, p.units)}
                    </text>
                    <text x={x + 5 / scale} y={z + 13 / scale} fontSize={11 / scale} fill={mute}>
                      {fitText(l.name, 14)}
                    </text>
                    <Dim
                      a={[b.x, z - l.height]}
                      b={[b.x, z]}
                      text={fmt(l.height, p.units)}
                      size={14 / scale}
                      offset={40 / scale}
                    />
                  </g>
                )
              })}
            {ground.map(({ a, b, band }, idx) => {
              const right = idx === ground.length - 1 && idx > 0
              const [x, y] = right ? b : a
              const mark = annotated && (idx === 0 || right) && (b[0] - a[0]) * scale > 48
              return (
                <g key={idx} data-grade="section">
                  <polygon points={pointstr(band)} fill={tone === 'Materials' ? '#c3c4af' : '#d4d5d1'} />
                  <polyline
                    points={pointstr([a, b])}
                    fill="none"
                    stroke={tone === 'Materials' ? '#46503e' : ink}
                    strokeWidth={1.8 / scale}
                  />
                  {mark && (
                    <>
                      <circle
                        cx={x}
                        cy={y}
                        r={2.5 / scale}
                        fill={tone === 'Materials' ? '#46503e' : ink}
                      />
                      <path
                        d={`M${x} ${y}v${13 / scale}`}
                        stroke={tone === 'Materials' ? '#63705b' : mute}
                        strokeWidth={1 / scale}
                      />
                      <text
                        x={x}
                        y={y + 26 / scale}
                        textAnchor={right ? 'end' : 'start'}
                        fontSize={11 / scale}
                        fill={tone === 'Materials' ? '#48533f' : ink}
                      >
                        {(-y > 0 ? '+' : '') + fmt(-y, p.units)}
                      </text>
                    </>
                  )}
                </g>
              )
            })}
          </g>
        ) : kind === 'Ceiling plan' ? (
          <>
            {interior(l).map((r, j) => {
              const c = ceiling(p, l, r)
              return (
                <g key={j}>
                  {c?.panels.map((poly, k) => (
                    <path
                      key={k}
                      d={path(poly)}
                      fillRule="evenodd"
                      fill={p.materials[c.mat].color}
                      stroke={mute}
                      strokeWidth={0.02}
                    />
                  ))}
                  <g
                    transform={`translate(${r.p})`}
                    fill={ink}
                    textAnchor="middle"
                    fontSize={14 / scale}
                    stroke="#fff"
                    strokeWidth={3 / scale}
                    paintOrder="stroke"
                  >
                    <text y={-8 / scale}>{roomName(r)}</text>
                    <text y={11 / scale}>
                      {c
                        ? fmt(c.height, p.units) + ' · ' + materialName(c.mat, p.materials[c.mat])
                        : tr('No suspended lining')}
                    </text>
                  </g>
                </g>
              )
            })}
            <Drawing p={p} l={l} labels={false} hidden={['Rooms', 'Objects', 'Notes', 'Roofs']} />
          </>
        ) : kind === 'Area plan' ? (
          <RoomMap p={p} l={l} size={15 / scale} />
        ) : (
          <Drawing
            p={p}
            l={l}
            dimensions={!site && !roof && dimensions === 'Wall axes'}
            labels={!roof}
            site={site}
            activeRoof={roof}
            hidden={site ? ['Roofs'] : roof ? ['Rooms', 'Objects', 'Openings', 'Notes'] : ['Roofs']}
            size={Math.min(0.34, Math.max(0.14, 14 / scale))}
          />
        )}
        {grid && <ReferenceAxes grid={grid} scale={scale} paper />}
        {layout && (
          <DimensionStrings
            chains={layout.chains}
            scale={scale}
            extent={grid ? { ...b, w: b.w + 50 / scale, d: b.d + 50 / scale } : b}
          />
        )}
        {tags &&
          kind === 'Floor plan' &&
          walls(l).flatMap((w) =>
            openings(l, w.id).map((o) => (
              <g
                key={o.id}
                data-mark={marks.get(o.id)}
                transform={`translate(${lerp(w.a, w.b, o.u)}) scale(${1 / scale})`}
              >
                <rect
                  x={-markWidth(marks.get(o.id)!) / 2}
                  y="-7.5"
                  rx="3"
                  width={markWidth(marks.get(o.id)!)}
                  height="15"
                  fill="#fff"
                  stroke={mute}
                  strokeWidth=".8"
                />
                <text fontSize="10.5" y="3.6" textAnchor="middle">
                  {marks.get(o.id)}
                </text>
              </g>
            )),
          )}
      </svg>
      {layout && (
        <text x={w / 2} textAnchor="middle" y={h - 10} fontSize="11.5" fill={mute} data-units={p.units}>
          {tr('Projected wall dimensions')} · {p.units === 'm' ? 'mm' : 'ft'}
          {layout.omitted > 0 && (
            <tspan fill={orange}>　{tr('{n} tight labels omitted', { n: layout.omitted })}</tspan>
          )}
        </text>
      )}
      {view?.fallback && annotated && (
        <text x={w - 12} y={20} fontSize={12} fill={orange} textAnchor="end">
          {tr('Approximate depth order')}
        </text>
      )}
      {preferred > 0 && ratio > 0 && ratio !== preferred && (
        <text x={w - 12} y={h - 28} fontSize={11} fill={orange} textAnchor="end">
          {tr('Scale reduced to fit')}
        </text>
      )}
      {ratio > 0 && (
        <text x={w - 12} y={h - 9} textAnchor="end" fontSize={13} fill={mute}>
          1 : {ratio}　{tr('/ A3 at 100%')}
        </text>
      )}
      <g transform={`translate(12 ${h - 12})`} fontSize="11">
        <rect width={bar * scale} height="3" />
        <path stroke={ink} d={`M0 -4v8M${bar * scale} -4v8`} />
        <text y="-9">0</text>
        <text x={bar * scale} y="-9" textAnchor="end">
          {bar} m
        </text>
      </g>
      {!vertical && (
        <g transform={`translate(${w - 24} 32) rotate(${p.site.north})`}>
          <path d="M0 -12L6 10L0 6L-6 10Z" />
          <text fontSize="10" textAnchor="middle" y="-16">
            N
          </text>
        </g>
      )}
    </g>
  )
}
function markWidth(mark: string) {
  return Math.max(
    28,
    6 +
      Array.from(mark).reduce(
        (n, c) =>
          n + (/[A-Z0-9]/.test(c) ? (c === 'W' || c === 'M' ? 10 : 7.6) : /[-_.]/.test(c) ? 5 : 11),
        0,
      ),
  )
}
function table(p: Project, group: string) {
  const u = p.units,
    marks = openingMarks(p)
  if (group === 'Room program')
    return [
      ['Room', 'Level', 'Function', 'Area', 'Target area', 'Variance', 'Doors to open air'].map(
        (label) => tr(label),
      ),
      ...p.levels.flatMap((l) =>
        interior(l).map((r) => [
          roomName(r),
          l.name,
          tr(roomUse(r)),
          fmt(r.area, u, 2),
          r.tag?.target ? fmt(r.tag.target, u, 2) : '—',
          r.tag?.target ? fmt(r.area - r.tag.target, u, 2) : '—',
          String(connections(l).depth.get(r) ?? '—'),
        ]),
      ),
    ]
  if (group === 'Rooms')
    return [
      [isChinese() ? 'Space (room)' : 'Space', 'Level', 'Finish', 'Perimeter', 'Area', 'Volume'].map(
        (v) => tr(v),
      ),
      ...p.levels.flatMap((l) =>
        interior(l).map((r) => [
          roomName(r),
          l.name,
          materialName(r.mat, p.materials[r.mat]),
          fmt(r.perimeter, u),
          fmt(r.area, u, 2),
          fmt(volumeOf(p, l, r), u, 3),
        ]),
      ),
    ]
  if (group === 'Materials')
    return [
      ['Finish', 'Scope', 'Area'].map((v) => tr(v)),
      ...[...metrics(p).quantities].map(([key, v]) => [
        materialName(key, p.materials[key]),
        tr('Walls, floors and ceilings'),
        fmt(v, u, 2),
      ]),
    ]
  return [
    ['ID', 'Level', 'Type', 'Width', 'Height', 'Sill', 'Area'].map((v) => tr(v)),
    ...p.levels.flatMap((l) =>
      openings(l)
        .filter((o) => o.type === (group === 'Doors' ? 'door' : 'window'))
        .map((o) => [
          marks.get(o.id)!,
          l.name,
          tr(o.style),
          fmt(o.w, u),
          fmt(o.h, u),
          fmt(o.z, u),
          fmt(o.w * o.h, u, 2),
        ]),
    ),
  ]
}
function SectionPreview({
  p,
  i,
  dir,
  cut,
  grade,
}: {
  p: Project
  i: number
  dir: number
  cut: number
  grade?: GradeMode
}) {
  const l = p.levels[i],
    b = bounds([...l.entities.flatMap((e) => footprint(e, l)), ...boundary(p.site)])
  const size = Math.hypot(b.w, b.d) + Math.hypot(...b.c)
  const point = (x: number): P => rot([x, cut], (dir * Math.PI) / 2)
  return (
    <svg
      className="cutPreview"
      aria-label={grade ? tr('Grade position on plan') : tr('Section position on plan')}
      viewBox={[b.x, b.y, b.w, b.d].join(' ')}
    >
      <Drawing p={p} l={l} labels={false} hidden={['Roofs', 'Notes']} site />
      {(grade
        ? elevationGrade(p, dir, grade, cut).map((t) => t.plan)
        : [[point(-size), point(size)]]
      ).map((pts, index) => (
        <polyline
          key={index}
          stroke={orange}
          fill="none"
          strokeWidth="2.25"
          vectorEffect="non-scaling-stroke"
          points={pointstr(pts)}
        />
      ))}
    </svg>
  )
}
export function Sheets() {
  const p = useStore((s) => s.p)
  const selectedLevel = useStore((s) => s.i)
  const [draft, editDraft] = useState(() => defaultSheet(p, selectedLevel))
  const [active, setActive] = useState<string>()
  const [printBook, setPrintBook] = useState(true)
  const [packet, bundle] = useState(false)
  const [boardEdit, setBoardEdit] = useState(true)
  const [figure, setFigure] = useState<string>()
  const [cursor, go] = useState(0)
  const saved = p.sheets?.find((entry) => entry.id === active)
  const settings = saved ?? { ...draft, level: p.levels[selectedLevel].id }
  const board = settings.kind === 'Presentation board'
  const frames = settings.frames ?? []
  const selectedFigure = frames.find((f) => f.id === figure) ?? frames[0]
  const index = sheetLevel(p, settings)
  const i = index < 0 ? selectedLevel : index
  const { kind, dir, cut, grade, offset, tone, group, roof, exploded, tags, title, ratio } = settings
  const l = p.levels[i],
    m = metrics(p)
  const text = settings.description ?? p.description
  const camera = settings.camera
    ? p.views.findIndex((v) => JSON.stringify(v) === JSON.stringify(settings.camera))
    : -1
  const portfolio = kind === 'Portfolio',
    axon = kind === 'Axonometric',
    schedule = kind === 'Schedule'
  const tables = useMemo(() => {
    const cache = new Map<string, ReturnType<typeof table>>()
    return (group: string) => {
      if (!cache.has(group)) cache.set(group, table(p, group))
      return cache.get(group)!
    }
  }, [p.levels, p.materials, p.units, p.base, p.register, isChinese()])
  const pagesFor = (group: string) => tables(group).length - 1
  const pages = schedule ? schedulePages(settings, pagesFor(group)) : 1
  const page = Math.min(pages - 1, cursor)
  const book = bookPages(p, pagesFor)
  const starts = (p.sheets ?? []).map((entry) => book.findIndex((b) => b.sheet === entry) + 1)
  const specs = !saved && portfolio && packet ? sheetsFor(p, i, dir, pagesFor) : []
  const paper = useRef<HTMLDivElement>(null),
    ref = useRef<SVGSVGElement>(null)
  function select(id?: string) {
    setActive(id)
    go(0)
  }
  function patch(change: Partial<Sheet>) {
    if (!saved) return editDraft((s) => ({ ...s, ...change }))
    const project = get().p
    commit({
      ...project,
      sheets: project.sheets?.map((v) => (v.id === saved.id ? { ...v, ...change } : v)),
    })
  }
  const number = book.findIndex((v) => v.sheet === saved && v.page === page)
  const drawings =
    saved && printBook
      ? book
      : [
          { sheet: settings, i: index, page },
          ...specs.map((spec) => ({
            i: spec.level,
            page: spec.page,
            sheet: {
              ...settings,
              kind: spec.kind,
              group: spec.group,
              illustrated: false,
              dir: spec.direction,
              level: p.levels[spec.level].id,
            },
          })),
        ]
  const renders = useSheetImages(
    p,
    drawings.flatMap((v) => sheetShots(v.sheet)),
  )
  const broken = drawings.some((v) => v.i < 0 || missingFrame(p, v.sheet))
  const invalid = index < 0 || missingFrame(p, settings)
  const filename =
    p.name +
    ' ' +
    tr(kind) +
    ' ' +
    (schedule ? tr(group) : kind === 'Elevation' || kind === 'Section' ? tr(directions[dir]) : l.name)
  function failed() {
    notify('Sheet export failed. Try a smaller set or export SVG.')
  }
  const offsets = boundary(p.site)
    .concat(p.levels.flatMap((l) => l.entities.flatMap((e) => footprint(e, l))))
    .map((v) => rot(v, (-dir * Math.PI) / 2)[1])
  const minCut = Math.floor(Math.min(0, ...offsets)),
    maxCut = Math.ceil(Math.max(0, ...offsets))
  function sheet(settings: Sheet, i: number, page: number, number: number, selected: boolean) {
    const { kind, dir, group, grade, offset, tone, flip, title, exploded, cut, tags, ratio } = settings
    const presentation = { grade, offset, tone, preferred: ratio }
    const text = settings.description ?? p.description
    const render = renders.get(figureKey(settings))
    const sx = flip ? 45 : 794,
      rx = flip ? 482 : 45
    const missing = i < 0
    if (missing) i = 0
    const axon = kind === 'Axonometric',
      portfolio = kind === 'Portfolio',
      schedule = kind === 'Schedule',
      l = p.levels[i]
    const rows = schedule ? tables(group) : [],
      pages = schedulePages(settings, rows.length - 1)
    const direction = tr(directions[dir])
    const subtitle = axon
      ? exploded
        ? tr('Exploded axonometric')
        : tr('Axonometric')
      : portfolio
        ? tr('Design study')
        : schedule
          ? tr(group)
          : kind === 'Section'
            ? tr('{direction} · Cut {cut} m', { direction, cut: Number(cut.toFixed(3)) })
            : kind === 'Elevation'
              ? direction
              : l.name
    const key = String(saved || specs.length ? number + 1 : types.indexOf(kind) + 1).padStart(2, '0')
    const caption =
      subtitle +
      (kind === 'Elevation' && grade !== 'Off'
        ? '　/　' +
          (grade === 'Site profile' ? tr('Site profile at {offset} m', { offset }) : tr('Façade grade'))
        : '')
    return (
      <svg
        data-testid={selected ? 'sheet' : 'sheet-page'}
        data-number={key}
        data-filename={sheetName(p, settings)}
        key={number}
        ref={selected ? ref : undefined}
        xmlns="http://www.w3.org/2000/svg"
        width="420mm"
        height="297mm"
        viewBox="0 0 1260 891"
        fontFamily="Arial, PingFang TC, Microsoft JhengHei, Noto Sans TC, sans-serif"
        fill={ink}
      >
        <rect width="1260" height="891" fill="#fff" />
        <path stroke={line} d="M45 102H1215M45 811H1215" />
        <text x="45" y="75" fontSize="37" letterSpacing="-1.7">
          {fitText(title || p.name, 46)}
        </text>
        <text x="1215" y="68" textAnchor="end" fontSize="14" fontWeight="bold" letterSpacing="2">
          {tr(kind).toUpperCase()}　 /　 A–
          {key}
        </text>
        {missing ? (
          <text x={630} y={445} textAnchor="middle" fontSize="24" fill={orange}>
            {tr('Missing level. Select a replacement level.')}
          </text>
        ) : kind === 'Presentation board' ? (
          <Board
            p={p}
            s={settings}
            i={i}
            edit={boardEdit && selected}
            active={selectedFigure?.id}
            choose={setFigure}
            renders={renders}
            update={(frame) => patch({ frames: replaceFrame(frames, frame) })}
            drawing={(f, index, height) => (
              <Frame
                p={p}
                i={index}
                kind={f.kind as Kind}
                x={0}
                y={0}
                w={f.w}
                h={height}
                direction={f.dir ?? dir}
                cut={f.cut ?? cut}
                tags={f.labels}
                tone={tone}
                grade={grade}
                offset={offset}
              />
            )}
          />
        ) : axon ? (
          render ? (
            <image x="45" y="118" width="1170" height="680" href={render} />
          ) : (
            <text x="45" y="150">
              {tr('WebGL required for axonometric views')}
            </text>
          )
        ) : portfolio ? (
          <>
            <rect x={rx} y="135" width="733" height="473" fill="#f4f4ef" />
            {render ? (
              <image x={rx} y="149" width="733" height="445" href={render} />
            ) : (
              <Frame
                p={p}
                i={i}
                kind="Elevation"
                {...presentation}
                x={rx}
                y={135}
                w={733}
                h={460}
                direction={dir}
                cut={cut}
              />
            )}
            <text x={rx} y="652" fontSize="14" letterSpacing="1.4" fill={orange}>
              {tr('01 / DESIGN INTENT')}
            </text>
            {wrapText(text, 82)
              .slice(0, 5)
              .map((v, j) => (
                <text key={j} x={rx} y={683 + j * 23} fontFamily="Georgia,serif" fontSize="17">
                  {v}
                </text>
              ))}
            <Frame
              p={p}
              i={i}
              tags={tags}
              kind="Floor plan"
              x={sx}
              y={132}
              w={421}
              h={345}
              direction={dir}
              cut={cut}
            />
            <text x={sx} y="513" fontSize="14" letterSpacing="1.4" fill={orange}>
              02　/　{fitText(l.name.toUpperCase(), 26)}
            </text>
            {['Net area', 'Footprint', 'Levels'].map((v, j) => (
              <g transform={`translate(${sx + j * 145} 555)`} key={v}>
                <text fontSize="13" fill={mute}>
                  {tr(v)}
                </text>
                <text fontSize="21" y="29">
                  {[fmt(m.net, p.units, 2, 1), fmt(m.footprint, p.units, 2, 1), p.levels.length][j]}
                </text>
              </g>
            ))}
            <Frame
              p={p}
              i={i}
              kind="Elevation"
              {...presentation}
              x={sx}
              y={603}
              w={421}
              h={180}
              direction={dir}
              cut={cut}
            />
          </>
        ) : illustrated(settings) ? (
          <OpeningPlate p={p} group={group} page={page} />
        ) : schedule ? (
          <g>
            {[rows[0], ...rows.slice(1 + page * 15, 16 + page * 15)].map((row, j) => (
              <g key={j} transform={'translate(45 ' + (163 + j * 40) + ')'}>
                <path stroke={line} d="M0 13H1170" />
                {row.map((v, k) => (
                  <g key={k} transform={`translate(${(k * 1170) / row.length} 0)`}>
                    {group === 'Materials' && j > 0 && k === 0 && (
                      <rect
                        width="25"
                        height="19"
                        y="-15"
                        fill={p.materials[[...m.quantities.keys()][page * 15 + j - 1]]?.color}
                        stroke={line}
                        rx="2"
                      />
                    )}
                    <text
                      fill={j ? ink : orange}
                      fontSize={
                        j > 0 && k === 0 && (group === 'Windows' || group === 'Doors')
                          ? Math.min(16, 1500 / markWidth(v))
                          : 16
                      }
                      x={group === 'Materials' && j > 0 && k === 0 ? 36 : 0}
                    >
                      {j > 0 && k === 0 && (group === 'Windows' || group === 'Doors')
                        ? v
                        : fitText(v, Math.floor(123 / row.length))}
                    </text>
                  </g>
                ))}
              </g>
            ))}
          </g>
        ) : kind === 'Area plan' ? (
          <g>
            <Frame
              p={p}
              i={i}
              kind={kind}
              x={45}
              y={125}
              w={910}
              preferred={ratio}
              h={653}
              direction={dir}
              cut={cut}
            />
            <g transform="translate(985 160)" fontSize="15">
              <text fontSize="17" fontWeight="600">
                {tr('Room program')}
              </text>
              <path stroke={line} d="M0 20H230" />
              {[...areaSummary(interior(l)).groups].map(([k, v], j) => (
                <g key={k} transform={`translate(0 ${55 + j * 42})`}>
                  <rect x="0" y="-15" width="17" height="17" fill={paletteByUse[k]} />
                  <text x="28">{tr(k)}</text>
                  <text textAnchor="end" x="230">
                    {fmt(v, p.units, 2, 1)}
                  </text>
                </g>
              ))}
              <path stroke={line} d="M0 410H230" />
              <text y="446">{tr('Net area')}</text>
              <text y="446" x="230" textAnchor="end" fontWeight="600">
                {fmt(areaSummary(interior(l)).area, p.units, 2, 1)}
              </text>
            </g>
          </g>
        ) : (
          <Frame
            tags={tags}
            axes={settings.axes}
            dimensions={settings.dimensions}
            {...presentation}
            p={p}
            i={i}
            kind={kind}
            x={45}
            y={125}
            w={1170}
            h={653}
            direction={dir}
            cut={cut}
          />
        )}
        <text x="45" y="851" fontSize="19" fontWeight="bold" letterSpacing="-.7">
          Habitat
        </text>
        <text x="165" y="851" fontSize="14">
          {fitText(caption, p.titleBlock ? 44 : 78)}
        </text>
        <BlockStamp p={p} />
        <text x="1215" y="851" fontSize="13" textAnchor="end" fill={mute}>
          {tr('Concept design / Use figured dimensions /')}　{' '}
          {schedule ? tr('{n} of {total}', { n: page + 1, total: pages }) : 'A3'}
        </text>
      </svg>
    )
  }
  return (
    <div className={'sheets' + (board ? ' boardOpen' : '')}>
      <aside className="sheettools">
        <div className="scroll">
          <SheetBook p={p} settings={settings} select={select} active={saved?.id} starts={starts} />
          {!saved && (
            <section>
              <h3>{tr('Drawing set')}</h3>
              {types.map((v, j) => (
                <button
                  key={v}
                  className={'listButton ' + (v === kind ? 'active' : '')}
                  onClick={() => {
                    patch({
                      kind: v,
                      title: '',
                      frames:
                        v === 'Presentation board'
                          ? (draft.frames ?? layout(p, 'Studio review'))
                          : draft.frames,
                    })
                    go(0)
                  }}
                >
                  <small>A · {String(j + 1).padStart(2, '0')}</small>
                  {tr(v)}
                </button>
              ))}
            </section>
          )}
          <section>
            {saved && <h3>{tr(kind)}</h3>}
            {!saved && board && (
              <p>{tr('Save this board to the drawing set to keep changes and enable Undo.')}</p>
            )}
            <label className="field">
              <span>{tr('Level')}</span>
              <select
                value={index}
                onChange={(e) =>
                  saved ? patch({ level: p.levels[+e.target.value].id }) : level(+e.target.value)
                }
              >
                {index < 0 && (
                  <option disabled value={-1}>
                    {tr('Missing level')}
                  </option>
                )}
                {p.levels.map((l, i) => (
                  <option key={l.id} value={i}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{tr('Title')}</span>
              <input
                placeholder={p.name}
                value={title}
                maxLength={44}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            {!board && !portfolio && !axon && !schedule && (
              <label className="field">
                <span>{tr('Print scale')}</span>
                <select
                  value={ratio}
                  onChange={(e) => patch({ ratio: +e.target.value as Sheet['ratio'] })}
                >
                  {scaleOptions.map((n) => (
                    <option key={n} value={n}>
                      {n ? '1 : ' + n : tr('Fit to sheet')}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(portfolio || axon) && (
              <>
                <button className="wide" onClick={() => patch({ exploded: !exploded })}>
                  {exploded ? tr('Stack levels') : tr('Explode levels')}
                </button>
                <button className="wide" onClick={() => patch({ roof: !roof })}>
                  {roof ? tr('Remove') : tr('Show')} {tr('roof')}
                </button>
              </>
            )}
            {portfolio && (
              <>
                {(!!p.views.length || !!settings.camera) && (
                  <label className="field">
                    <span>{tr('Camera')}</span>
                    <select
                      value={settings.camera && camera === -1 ? -2 : camera}
                      onChange={(e) => patch({ camera: p.views[+e.target.value] })}
                    >
                      {settings.camera && camera === -1 && (
                        <option value={-2} disabled>
                          {settings.camera.name}
                        </option>
                      )}
                      <option value={-1}>{tr('Axonometric')}</option>
                      {p.views.map((v, i) => (
                        <option key={i} value={i}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  aria-label={tr('Description')}
                  value={text}
                  placeholder={tr('Add a design statement…')}
                  rows={5}
                  maxLength={350}
                  onChange={(e) => patch({ description: e.target.value })}
                  onBlur={() => {
                    if (!saved && p.description !== text) commit({ ...p, description: text })
                  }}
                />
                <button className="wide" onClick={() => patch({ flip: !settings.flip })}>
                  {tr('Swap layout')}
                </button>
              </>
            )}
            {kind === 'Floor plan' && (
              <>
                <Pick
                  name="Dimensions"
                  value={settings.dimensions ?? 'Wall axes'}
                  values={dimensionModes}
                  onChange={(v) => patch({ dimensions: v })}
                />
                {p.guides && (
                  <Check name="Grid axes" value={!!settings.axes} onChange={(axes) => patch({ axes })} />
                )}
                {settings.dimensions === 'Exterior chains' && (
                  <p>
                    {tr(
                      'Outside faces and exposed openings projected along plan axes. Dimensions use millimetres or decimal feet.',
                    )}
                  </p>
                )}
              </>
            )}
            {(kind === 'Floor plan' || portfolio) && (
              <label className="field">
                <span>{tr('Opening marks')}</span>
                <input
                  type="checkbox"
                  checked={tags}
                  onChange={(e) => patch({ tags: e.target.checked })}
                />
              </label>
            )}
            {schedule && (
              <>
                <Pick
                  name="Schedule"
                  values={schedulesList}
                  value={group}
                  onChange={(v) => {
                    patch({ group: v })
                    go(0)
                  }}
                />
                {(group === 'Windows' || group === 'Doors') && (
                  <Check
                    name="Illustrated schedule"
                    value={!!settings.illustrated}
                    onChange={(v) => {
                      patch({ illustrated: v })
                      go(0)
                    }}
                  />
                )}
                <div className="row">
                  <button title={tr('Previous page')} disabled={!page} onClick={() => go(page - 1)}>
                    <ArrowLeft />
                  </button>
                  {page + 1} / {pages}
                  <button
                    title={tr('Next page')}
                    disabled={page + 1 >= pages}
                    onClick={() => go(page + 1)}
                  >
                    <ArrowRight />
                  </button>
                </div>
              </>
            )}
            {(['Section', 'Elevation'].includes(kind) || portfolio) && (
              <Pick
                name="View"
                values={directions}
                value={directions[dir]}
                onChange={(v) => {
                  patch({ dir: directions.indexOf(v), cut: 0, offset: 0 })
                }}
              />
            )}
            {(kind === 'Elevation' || kind === 'Section' || portfolio || board) && (
              <Pick
                name="Drawing style"
                values={tones}
                value={tone}
                onChange={(tone) => patch({ tone })}
              />
            )}
            {(kind === 'Elevation' || portfolio || board) && (
              <Pick
                name="Exterior grade"
                values={gradeModes}
                value={grade}
                onChange={(grade) => patch({ grade })}
              />
            )}
            {(kind === 'Elevation' || ((portfolio || board) && grade === 'Site profile')) &&
              grade !== 'Off' && (
                <>
                  <SectionPreview p={p} i={i} dir={dir} cut={offset} grade={grade} />
                  {grade === 'Site profile' ? (
                    <>
                      <Range
                        name="Profile offset"
                        unit=" m"
                        value={offset}
                        onChange={(offset) => patch({ offset })}
                        step={0.1}
                        min={minCut}
                        max={maxCut}
                      />
                      <p>
                        {tr(
                          'Sample the original slope along the orange line. Areas below it are faded.',
                        )}
                      </p>
                    </>
                  ) : (
                    <p>
                      {tr(
                        'Grade follows the nearest slab at or below ground. Gaps between wings are interpolated.',
                      )}
                    </p>
                  )}
                  {!elevationGrade(p, dir, grade, offset).length && (
                    <p>{tr('Profile outside the site')}</p>
                  )}
                </>
              )}
            {(kind === 'Section' || (portfolio && packet)) && (
              <>
                <SectionPreview p={p} i={i} dir={dir} cut={cut} />
                <Range
                  name="Cut offset"
                  unit=" m"
                  value={cut}
                  onChange={(cut) => patch({ cut })}
                  step={0.1}
                  min={minCut}
                  max={maxCut}
                />
              </>
            )}
          </section>
          <BlockEditor p={p} />
          <section>
            {saved && (
              <label className="field">
                <span>
                  {tr('Print saved set')} · {book.length}
                </span>
                <input
                  type="checkbox"
                  checked={printBook}
                  onChange={(e) => setPrintBook(e.target.checked)}
                />
              </label>
            )}
            {broken && <p role="alert">{tr('Missing level. Select a replacement level.')}</p>}
            {!saved && portfolio && (
              <label className="field">
                <span>{tr('Full drawing set')}</span>
                <input type="checkbox" checked={packet} onChange={(e) => bundle(e.target.checked)} />
              </label>
            )}
            {specs.length > 0 && (
              <p>
                {tr('Print')} {specs.length + 1}{' '}
                {tr(
                  'A3 pages including the cover, site, plans, elevations, section and schedules. Download individual sheets or the complete ZIP.',
                )}
              </p>
            )}
            <button className="wide primary" disabled={broken} onClick={() => window.print()}>
              <Printer />
              {tr('Print / Save PDF')}
            </button>
            <button
              className="wide"
              disabled={invalid}
              onClick={() => exportSVG(ref.current!, filename)}
            >
              <Download />
              {tr('Export sheet SVG')}
            </button>
            <button
              className="wide"
              disabled={invalid}
              onClick={() => void exportPNG(ref.current!, filename).catch(failed)}
            >
              <ImageDown />
              {tr('Export sheet PNG')}
            </button>
            {drawings.length > 1 && (
              <button
                className="wide"
                disabled={broken}
                onClick={() =>
                  void exportPacket(paper.current!, p.name + ' ' + tr('Drawing set')).catch(failed)
                }
              >
                <FileArchive />
                {tr('SVG set ZIP')}
              </button>
            )}
            <button className="wide" onClick={() => download(schedules(p), p.name + '.csv', 'text/csv')}>
              <FileSpreadsheet />
              {tr('Schedule CSV')}
            </button>
            <button
              className="wide"
              onClick={() => download(dxf(p, i), p.name + ' ' + l.name + '.dxf', 'application/dxf')}
            >
              {tr('Level DXF · metres')}
            </button>
          </section>
        </div>
      </aside>
      <div className="paper" ref={paper}>
        {drawings.map((entry, j) =>
          sheet(
            entry.sheet,
            entry.i,
            entry.page,
            saved && !printBook ? number : j,
            saved && printBook ? number === j : j === 0,
          ),
        )}
      </div>
      {board && (
        <aside className="boardTools">
          <div className="scroll">
            <BoardTools
              key={settings.id}
              p={p}
              s={settings}
              active={selectedFigure?.id}
              edit={boardEdit}
              choose={setFigure}
              setEdit={setBoardEdit}
              apply={(frames) => patch({ frames })}
            />
          </div>
        </aside>
      )}
    </div>
  )
}
