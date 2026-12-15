import { ceiling } from '../model/ceilings'
import { path } from './Drawing'
import { openingMarks, sheetScale, sheetsFor, schedulesList } from '../model/documentation'
import { lerp, rot } from '../model/geometry'
import { walls, type P } from '../model/schema'
import { volumeOf } from '../model/envelope'
import { boundary } from '../model/site'
import { useEffect, useRef, useState } from 'react'
import { Printer, Download, FileSpreadsheet, ArrowLeft, ArrowRight } from 'lucide-react'
import { commit, useStore, level, notify } from '../store'
import { Drawing, pointstr, Dim } from './Drawing'
import { bounds, footprint } from '../model/geometry'
import { directions, projection, groundSection } from '../model/drawings'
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
] as const
type Kind = (typeof types)[number]
const ink = '#272c29',
  mute = '#70776e',
  orange = '#d3572b',
  line = '#d3d6ce'
function words(text: string, len: number) {
  const result: string[] = []
  for (const w of text.split(/\s+/)) {
    if (!result.length || result.at(-1)!.length + w.length > len) result.push(w)
    else result[result.length - 1] += ' ' + w
  }
  return result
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
}) {
  const source = p.levels[i],
    l =
      kind === 'Floor plan' || kind === 'Ceiling plan'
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
  const faces = vertical ? projection(p, direction, kind === 'Section' ? cut : undefined) : []
  const context = kind === 'Section' ? projection(p, direction).filter((f) => f.depth < cut) : []
  const annotated = vertical && w > 700
  const pts = vertical
    ? [...context, ...faces].flatMap((e) => e.points)
    : site
      ? [...boundary(p.site), ...l.entities.flatMap((e) => footprint(e, l))]
      : l.entities.flatMap((e) => footprint(e, l))
  const model = bounds(pts)
  const margin = Math.max(3, model.w * 0.18)
  const ground =
    kind === 'Section'
      ? groundSection(
          p,
          direction,
          cut,
          pts.length ? [model.x - margin, model.x + model.w + margin] : undefined,
        )
      : []
  const b = ground.length ? bounds([...pts, ...ground.flatMap((g) => g.band)]) : model,
    pad = vertical ? (annotated ? 3.5 : 1.2) : 1.95,
    fit = Math.min(w / (b.w + pad * 2), h / (b.d + pad * 2)),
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
          <g>
            {context.length > 0 && (
              <g opacity=".45">
                {context.map((f, j) => (
                  <polygon
                    key={j}
                    points={pointstr(f.points)}
                    fill={f.mat === 'glass' ? '#bdcccf' : '#f1f0eb'}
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
              <polygon
                key={j}
                points={pointstr(f.points)}
                fill={f.cut ? (f.mat === 'glass' ? '#b5d2d6' : ink) : p.materials[f.mat]?.color || mute}
                stroke={ink}
                strokeWidth={0.75 / scale}
                strokeLinejoin="round"
              />
            ))}
            {annotated &&
              p.levels.map((l, j) => {
                const z = -elevation(p, j),
                  x = b.x + b.w + 0.48
                return (
                  <g key={j}>
                    <path d={`M${x} ${z}h2.52`} stroke={mute} strokeWidth={0.9 / scale} />
                    <path d={`M${x} ${z}l-.10 -.16h.2Z`} fill={ink} />
                    <text x={x + 0.14} y={z - 0.12} fontSize={13 / scale} fill={ink}>
                      {(z <= 0 ? '+' : '') + fmt(-z, p.units)}
                    </text>
                    <text x={x + 0.14} y={z + 0.34} fontSize={11 / scale} fill={mute}>
                      {l.name.slice(0, 16)}
                    </text>
                    <Dim
                      a={[b.x, z - l.height]}
                      b={[b.x, z]}
                      text={fmt(l.height, p.units)}
                      size={14 / scale}
                      offset={1.25}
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
                  <polygon points={pointstr(band)} fill="#c3c4af" />
                  <polyline
                    points={pointstr([a, b])}
                    fill="none"
                    stroke="#46503e"
                    strokeWidth={1.8 / scale}
                  />
                  {mark && (
                    <>
                      <circle cx={x} cy={y} r={2.5 / scale} fill="#46503e" />
                      <path d={`M${x} ${y}v${13 / scale}`} stroke="#63705b" strokeWidth={1 / scale} />
                      <text
                        x={x}
                        y={y + 26 / scale}
                        textAnchor={right ? 'end' : 'start'}
                        fontSize={11 / scale}
                        fill="#48533f"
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
                    <text y={-8 / scale}>{r.name}</text>
                    <text y={11 / scale}>
                      {c
                        ? fmt(c.height, p.units) + ' · ' + p.materials[c.mat].name
                        : 'No suspended lining'}
                    </text>
                  </g>
                </g>
              )
            })}
            <Drawing p={p} l={l} labels={false} hidden={['Rooms', 'Objects', 'Notes', 'Roofs']} />
          </>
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
      {ratio > 0 && (
        <text x={w - 12} y={h - 9} textAnchor="end" fontSize={13} fill={mute}>
          1 : {ratio}　/　A3 at 100%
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
  if (group === 'Rooms')
    return [
      ['Space', 'Level', 'Finish', 'Perimeter', 'Area', 'Volume'],
      ...p.levels.flatMap((l) =>
        interior(l).map((r) => [
          r.name,
          l.name,
          p.materials[r.mat].name,
          fmt(r.perimeter, u),
          fmt(r.area, u, 2),
          fmt(volumeOf(p, l, r), u, 3),
        ]),
      ),
    ]
  if (group === 'Materials')
    return [
      ['Finish', 'Scope', 'Area'],
      ...[...metrics(p).quantities].map(([key, v]) => [
        p.materials[key].name,
        'Walls, floors and ceilings',
        fmt(v, u, 2),
      ]),
    ]
  return [
    ['ID', 'Level', 'Type', 'Width', 'Height', 'Sill', 'Area'],
    ...p.levels.flatMap((l) =>
      openings(l)
        .filter((o) => o.type === (group === 'Doors' ? 'door' : 'window'))
        .map((o) => [
          marks.get(o.id)!,
          l.name,
          o.style,
          fmt(o.w, u),
          fmt(o.h, u),
          fmt(o.z, u),
          fmt(o.w * o.h, u, 2),
        ]),
    ),
  ]
}
function SectionPreview({ p, i, dir, cut }: { p: Project; i: number; dir: number; cut: number }) {
  const l = p.levels[i],
    b = bounds([...l.entities.flatMap((e) => footprint(e, l)), ...boundary(p.site)])
  const size = Math.hypot(b.w, b.d) + Math.hypot(...b.c)
  const point = (x: number): P => rot([x, cut], (dir * Math.PI) / 2)
  return (
    <svg
      className="cutPreview"
      aria-label="Section position on plan"
      viewBox={[b.x, b.y, b.w, b.d].join(' ')}
    >
      <Drawing p={p} l={l} labels={false} hidden={['Roofs', 'Notes']} site />
      <polyline
        stroke={orange}
        fill="none"
        strokeWidth="2.25"
        vectorEffect="non-scaling-stroke"
        points={pointstr([point(-size), point(size)])}
      />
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
        kind +
        ' ' +
        (schedule ? group : kind === 'Elevation' || kind === 'Section' ? direction : l.name) +
        '.svg',
      'image/svg+xml',
    )
  }
  const sx = flip ? 45 : 794,
    rx = flip ? 482 : 45
  function sheet(kind: Kind, i: number, dir: number, group: string, page: number, number: number) {
    const axon = kind === 'Axonometric',
      portfolio = kind === 'Portfolio',
      schedule = kind === 'Schedule',
      l = p.levels[i]
    const rows = schedule ? table(p, group) : [],
      pages = Math.max(1, Math.ceil((rows.length - 1) / 15))
    const direction = directions[dir]
    const subtitle = axon
      ? exploded
        ? 'Exploded axonometric'
        : 'Axonometric'
      : portfolio
        ? 'Design study'
        : schedule
          ? group
          : kind === 'Section'
            ? direction + ' · Cut ' + cut + ' m'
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
        fontFamily="Arial, sans-serif"
        fill={ink}
      >
        <rect width="1260" height="891" fill="#fff" />
        <path stroke={line} d="M45 102H1215M45 811H1215" />
        <text x="45" y="75" fontSize="37" letterSpacing="-1.7">
          {(title || p.name).slice(0, 46)}
        </text>
        <text x="1215" y="68" textAnchor="end" fontSize="14" fontWeight="bold" letterSpacing="2">
          {kind.toUpperCase()}　 /　 A–
          {(packet && kind === 'Portfolio') || number > 0 ? String(number + 1).padStart(2, '0') : key}
        </text>
        {axon ? (
          render ? (
            <image x="45" y="118" width="1170" height="680" href={render} />
          ) : (
            <text x="45" y="150">
              WebGL required for axonometric views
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
                x={rx}
                y={135}
                w={733}
                h={460}
                direction={dir}
                cut={cut}
              />
            )}
            <text x={rx} y="652" fontSize="14" letterSpacing="1.4" fill={orange}>
              01　/　DESIGN INTENT
            </text>
            {words(text, 82)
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
              02　/　{l.name.toUpperCase().slice(0, 26)}
            </text>
            {['Net area', 'Footprint', 'Levels'].map((v, j) => (
              <g transform={`translate(${sx + j * 145} 555)`} key={v}>
                <text fontSize="13" fill={mute}>
                  {v}
                </text>
                <text fontSize="21" y="29">
                  {[fmt(m.net, p.units, 2, 1), fmt(m.footprint, p.units, 2, 1), p.levels.length][j]}
                </text>
              </g>
            ))}
            <Frame p={p} i={i} kind="Elevation" x={sx} y={603} w={421} h={180} direction={0} cut={cut} />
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
                      {v.slice(0, Math.floor(123 / row.length))}
                    </text>
                  </g>
                ))}
              </g>
            ))}
          </g>
        ) : (
          <Frame
            tags={tags}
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
        </text>
        <text x="1215" y="851" fontSize="13" textAnchor="end" fill={mute}>
          Concept design　 /　 Use figured dimensions　 /　 {schedule ? page + 1 + ' of ' + pages : 'A3'}
        </text>
      </svg>
    )
  }
  return (
    <div className="sheets">
      <aside className="sheettools">
        <div className="scroll">
          <section>
            <h3>Drawing set</h3>
            {types.map((v, j) => (
              <button
                key={v}
                className={'listButton ' + (v === kind ? 'active' : '')}
                onClick={() => {
                  change(v)
                  rename('')
                }}
              >
                <small>A · 0{j + 1}</small>
                {v}
              </button>
            ))}
          </section>
          <section>
            <label className="field">
              <span>Level</span>
              <select value={i} onChange={(e) => level(+e.target.value)}>
                {p.levels.map((l, i) => (
                  <option key={l.id} value={i}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Title</span>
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
                  {exploded ? 'Stack levels' : 'Explode levels'}
                </button>
                <button className="wide" onClick={() => cover(!roof)}>
                  {roof ? 'Remove' : 'Show'} roof
                </button>
              </>
            )}
            {portfolio && (
              <>
                {!!p.views.length && (
                  <label className="field">
                    <span>Camera</span>
                    <select value={camera} onChange={(e) => useCamera(+e.target.value)}>
                      <option value={-1}>Axonometric</option>
                      {p.views.map((v, i) => (
                        <option key={i} value={i}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  aria-label="Description"
                  value={text}
                  placeholder="Add a design statement…"
                  rows={5}
                  maxLength={350}
                  onChange={(e) => describe(e.target.value)}
                  onBlur={() => commit({ ...p, description: text })}
                />
                <button className="wide" onClick={() => swap(!flip)}>
                  Swap layout
                </button>
              </>
            )}
            {(kind === 'Floor plan' || portfolio) && (
              <label className="field">
                <span>Opening marks</span>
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
            {(['Section', 'Elevation'].includes(kind) || (portfolio && packet)) && (
              <Pick
                name="View"
                values={directions}
                value={direction}
                onChange={(v) => {
                  look(directions.indexOf(v))
                  slice(0)
                }}
              />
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
                <span>Full drawing set</span>
                <input type="checkbox" checked={packet} onChange={(e) => bundle(e.target.checked)} />
              </label>
            )}
            {specs.length > 0 && (
              <p>
                Print {specs.length + 1} A3 pages including this cover, site, plans, elevations, section
                and schedules. SVG exports this sheet only.
              </p>
            )}
            <button className="wide primary" onClick={() => window.print()}>
              <Printer />
              Print / Save PDF
            </button>
            <button className="wide" onClick={save}>
              <Download />
              Export sheet SVG
            </button>
            <button className="wide" onClick={() => download(schedules(p), p.name + '.csv', 'text/csv')}>
              <FileSpreadsheet />
              Schedule CSV
            </button>
            <button
              className="wide"
              onClick={() => download(dxf(p, i), p.name + ' ' + l.name + '.dxf', 'application/dxf')}
            >
              Level DXF · metres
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
