import { tr, isChinese } from '../locale'
import { roomName, materialName } from '../locale/names'
import { fitText, wrapText } from '../locale/typography'
import { roomUse, connections, areaSummary, paletteByUse } from '../model/program'
import { RoomMap } from './RoomMap'
import { ceiling } from '../model/ceilings'
import { path } from './Drawing'
import { openingMarks, sheetScale, sheetsFor, schedulesList } from '../model/documentation'
import { lerp, rot } from '../model/geometry'
import { walls, type P } from '../model/schema'
import { volumeOf } from '../model/envelope'
import { elevationGrade, gradeModes, type GradeMode } from '../model/grade'
import { boundary } from '../model/site'
import { useEffect, useRef, useState } from 'react'
import { Printer, Download, FileSpreadsheet, ArrowLeft, ArrowRight } from 'lucide-react'
import { commit, useStore, level, notify } from '../store'
import { Drawing, pointstr, Dim } from './Drawing'
import { bounds, footprint } from '../model/geometry'
import { directions, projection, groundSection, elevationView } from '../model/drawings'
import { metrics, interior } from '../model/analysis'
import { type Project, fmt, elevation, openings } from '../model/schema'
import { download } from '../io/download'
import { schedules, dxf } from '../io/exchange'
import { Range, Pick } from './Sidebars'
import { Viewport } from '../scene/viewport'
const types = [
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
] as const
type Kind = (typeof types)[number]
const ink = '#272c29',
  mute = '#70776e',
  orange = '#d3572b',
  line = '#d3d6ce'
const tones = ['Materials', 'Monochrome', 'Linework'] as const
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
  grade = 'Façade',
  tone = 'Materials',
  offset = 0,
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
  grade?: GradeMode
  tone?: Tone
  offset?: number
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
  const annotated = vertical && w > 700
  const pts = vertical
    ? [...context, ...faces].flatMap((e) => e.points)
    : site
      ? [...boundary(p.site), ...l.entities.flatMap((e) => footprint(e, l))]
      : l.entities.flatMap((e) => footprint(e, l))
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
    ),
    { scale, ratio } = w > 800 ? sheetScale(fit) : { scale: fit, ratio: 0 }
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
                    fill={tint(f.mat === 'glass' ? '#bdcccf' : '#f1f0eb', tone)}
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
                    ? f.mat === 'glass'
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
            dimensions={!site && !roof}
            labels={!roof}
            site={site}
            activeRoof={roof}
            hidden={site ? ['Roofs'] : roof ? ['Rooms', 'Objects', 'Openings', 'Notes'] : ['Roofs']}
            size={Math.min(0.34, Math.max(0.14, 14 / scale))}
          />
        )}
        {tags &&
          kind === 'Floor plan' &&
          walls(l).flatMap((w) =>
            openings(l, w.id).map((o) => (
              <g key={o.id} transform={`translate(${lerp(w.a, w.b, o.u)}) scale(${1 / scale})`}>
                <rect
                  x="-14"
                  y="-7.5"
                  rx="3"
                  width="28"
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
      {view?.fallback && annotated && (
        <text x={w - 12} y={20} fontSize={12} fill={orange} textAnchor="end">
          {tr('Approximate depth order')}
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
  const s = useStore(),
    { p, i } = s,
    l = p.levels[i],
    m = metrics(p),
    [kind, change] = useState<Kind>('Portfolio'),
    [dir, look] = useState(0),
    [cut, slice] = useState(0)
  const [grade, setGrade] = useState<GradeMode>('Façade')
  const [offset, setOffset] = useState(0)
  const [tone, setTone] = useState<Tone>('Materials')
  const [group, choose] = useState('Rooms'),
    [page, go] = useState(0),
    [flip, swap] = useState(false),
    [render, src] = useState(''),
    [roof, cover] = useState(true)
  const [exploded, explode] = useState(false)
  const [camera, useCamera] = useState(-1)
  const [title, rename] = useState(''),
    [text, describe] = useState(p.description)
  const ref = useRef<SVGSVGElement>(null)
  const portfolio = kind === 'Portfolio',
    axon = kind === 'Axonometric',
    schedule = kind === 'Schedule',
    rows = table(p, group),
    pages = Math.max(1, Math.ceil((rows.length - 1) / 15))
  const direction = directions[dir]
  const [packet, bundle] = useState(false),
    [tags, label] = useState(true)
  const specs = portfolio && packet ? sheetsFor(p, i, dir, (group) => table(p, group).length - 1) : []
  const offsets = boundary(p.site)
    .concat(p.levels.flatMap((l) => l.entities.flatMap((e) => footprint(e, l))))
    .map((v) => rot(v, (-dir * Math.PI) / 2)[1])
  const minCut = Math.floor(Math.min(0, ...offsets)),
    maxCut = Math.ceil(Math.max(0, ...offsets))
  useEffect(() => {
    if (!portfolio && !axon) return
    const saved = portfolio ? p.views[camera] : undefined
    const canvas = document.createElement('canvas')
    canvas.width = 1320
    canvas.height = 800
    let view: Viewport | undefined
    try {
      view = new Viewport(
        canvas,
        {
          ...s,
          view: saved,
          fov: saved?.fov ?? s.fov,
          walking: false,
          sel: [],
          ortho: !saved,
          isolated: false,
          explode: exploded,
          cut: null,
          hidden: [],
          roof,
        },
        true,
      )
      view.w = 1320
      view.h = 800
      view.renderer.setPixelRatio(1)
      view.renderer.setSize(1320, 800, false)
      if (!saved) view.home()
      else view.projection()
      view.draw(performance.now())
      src(canvas.toDataURL('image/png'))
    } catch (e) {
      src('')
      notify('3D image unavailable. Plan retained.')
    }
    return () => view?.destroy()
  }, [portfolio, axon, p, roof, exploded, camera])
  function save() {
    const data = new XMLSerializer().serializeToString(ref.current!)
    download(
      data,
      p.name +
        ' ' +
        tr(kind) +
        ' ' +
        (schedule ? tr(group) : kind === 'Elevation' || kind === 'Section' ? tr(direction) : l.name) +
        '.svg',
      'image/svg+xml',
    )
  }
  const presentation = { tone, grade, offset }
  const sx = flip ? 45 : 794,
    rx = flip ? 482 : 45
  function sheet(kind: Kind, i: number, dir: number, group: string, page: number, number: number) {
    const axon = kind === 'Axonometric',
      portfolio = kind === 'Portfolio',
      schedule = kind === 'Schedule',
      l = p.levels[i]
    const rows = schedule ? table(p, group) : [],
      pages = Math.max(1, Math.ceil((rows.length - 1) / 15))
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
            ? tr('{direction} · Cut {cut} m', { direction, cut })
            : kind === 'Elevation'
              ? direction
              : l.name
    const key = String(types.indexOf(kind) + 1).padStart(2, '0')
    return (
      <svg
        data-testid={number === 0 ? 'sheet' : 'sheet-page'}
        key={number}
        ref={number === 0 ? ref : undefined}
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
          {(packet && kind === 'Portfolio') || number > 0 ? String(number + 1).padStart(2, '0') : key}
        </text>
        {axon ? (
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
                      fontSize="16"
                      x={group === 'Materials' && j > 0 && k === 0 ? 36 : 0}
                    >
                      {fitText(v, Math.floor(123 / row.length))}
                    </text>
                  </g>
                ))}
              </g>
            ))}
          </g>
        ) : kind === 'Area plan' ? (
          <g>
            <Frame p={p} i={i} kind={kind} x={45} y={125} w={910} h={653} direction={dir} cut={cut} />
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
          {subtitle}
          {kind === 'Elevation' &&
            grade !== 'Off' &&
            '　/　' +
              (grade === 'Site profile'
                ? tr('Site profile at {offset} m', { offset })
                : tr('Façade grade'))}
        </text>
        <text x="1215" y="851" fontSize="13" textAnchor="end" fill={mute}>
          {tr('Concept design / Use figured dimensions /')}　{' '}
          {schedule ? tr('{n} of {total}', { n: page + 1, total: pages }) : 'A3'}
        </text>
      </svg>
    )
  }
  return (
    <div className="sheets">
      <aside className="sheettools">
        <div className="scroll">
          <section>
            <h3>{tr('Drawing set')}</h3>
            {types.map((v, j) => (
              <button
                key={v}
                className={'listButton ' + (v === kind ? 'active' : '')}
                onClick={() => {
                  change(v)
                  rename('')
                }}
              >
                <small>A · {String(j + 1).padStart(2, '0')}</small>
                {tr(v)}
              </button>
            ))}
          </section>
          <section>
            <label className="field">
              <span>{tr('Level')}</span>
              <select value={i} onChange={(e) => level(+e.target.value)}>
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
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            {(portfolio || axon) && (
              <>
                <button className="wide" onClick={() => explode(!exploded)}>
                  {exploded ? tr('Stack levels') : tr('Explode levels')}
                </button>
                <button className="wide" onClick={() => cover(!roof)}>
                  {roof ? tr('Remove') : tr('Show')} {tr('roof')}
                </button>
              </>
            )}
            {portfolio && (
              <>
                {!!p.views.length && (
                  <label className="field">
                    <span>{tr('Camera')}</span>
                    <select value={camera} onChange={(e) => useCamera(+e.target.value)}>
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
                  onChange={(e) => describe(e.target.value)}
                  onBlur={() => commit({ ...p, description: text })}
                />
                <button className="wide" onClick={() => swap(!flip)}>
                  {tr('Swap layout')}
                </button>
              </>
            )}
            {(kind === 'Floor plan' || portfolio) && (
              <label className="field">
                <span>{tr('Opening marks')}</span>
                <input type="checkbox" checked={tags} onChange={(e) => label(e.target.checked)} />
              </label>
            )}
            {schedule && (
              <>
                <Pick
                  name="Schedule"
                  values={schedulesList}
                  value={group}
                  onChange={(v) => {
                    choose(v)
                    go(0)
                  }}
                />
                <div className="row">
                  <button disabled={!page} onClick={() => go(page - 1)}>
                    <ArrowLeft />
                  </button>
                  {page + 1} / {pages}
                  <button disabled={page + 1 >= pages} onClick={() => go(page + 1)}>
                    <ArrowRight />
                  </button>
                </div>
              </>
            )}
            {(['Section', 'Elevation'].includes(kind) || portfolio) && (
              <Pick
                name="View"
                values={directions}
                value={direction}
                onChange={(v) => {
                  look(directions.indexOf(v))
                  slice(0)
                  setOffset(0)
                }}
              />
            )}
            {(kind === 'Elevation' || kind === 'Section' || portfolio) && (
              <Pick name="Drawing style" values={tones} value={tone} onChange={setTone} />
            )}
            {(kind === 'Elevation' || portfolio) && (
              <Pick name="Exterior grade" values={gradeModes} value={grade} onChange={setGrade} />
            )}
            {(kind === 'Elevation' || (portfolio && grade === 'Site profile')) && grade !== 'Off' && (
              <>
                <SectionPreview p={p} i={i} dir={dir} cut={offset} grade={grade} />
                {grade === 'Site profile' ? (
                  <>
                    <Range
                      name="Profile offset"
                      unit=" m"
                      value={offset}
                      onChange={setOffset}
                      step={0.1}
                      min={minCut}
                      max={maxCut}
                    />
                    <p>
                      {tr('Sample the original slope along the orange line. Areas below it are faded.')}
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
                  onChange={slice}
                  step={0.1}
                  min={minCut}
                  max={maxCut}
                />
              </>
            )}
          </section>
          <section>
            {portfolio && (
              <label className="field">
                <span>{tr('Full drawing set')}</span>
                <input type="checkbox" checked={packet} onChange={(e) => bundle(e.target.checked)} />
              </label>
            )}
            {specs.length > 0 && (
              <p>
                {tr('Print')} {specs.length + 1}{' '}
                {tr(
                  'A3 pages including this cover, site, plans, elevations, section and schedules. SVG exports this sheet only.',
                )}
              </p>
            )}
            <button className="wide primary" onClick={() => window.print()}>
              <Printer />
              {tr('Print / Save PDF')}
            </button>
            <button className="wide" onClick={save}>
              <Download />
              {tr('Export sheet SVG')}
            </button>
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
      <div className="paper">
        {sheet(kind, i, dir, group, page, 0)}
        {specs.map((spec, j) =>
          sheet(spec.kind, spec.level, spec.direction, spec.group, spec.page, j + 1),
        )}
      </div>
    </div>
  )
}
