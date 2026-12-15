import { volumeOf } from '../model/envelope'
import { boundary } from '../model/site'
import { useEffect, useRef, useState } from 'react'
import { Printer, Download, FileSpreadsheet, ArrowLeft, ArrowRight } from 'lucide-react'
import { commit, useStore, level, notify } from '../store'
import { Drawing, pointstr, Dim } from './Drawing'
import { bounds, footprint } from '../model/geometry'
import { directions, projection } from '../model/drawings'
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
}) {
  const source = p.levels[i],
    l =
      kind === 'Floor plan'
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
  const b = bounds(pts),
    pad = vertical ? (annotated ? 3.5 : 1.2) : 1.95,
    scale = Math.min(w / (b.w + pad * 2), h / (b.d + pad * 2))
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
            <path d={`M${b.x - 0.8} 0h${b.w + 1.6}`} stroke={ink} strokeWidth={1.5 / scale} />
          </g>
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
      </svg>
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
  const u = p.units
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
        'Walls and room floors',
        fmt(v, u, 2),
      ]),
    ]
  return [
    ['ID', 'Level', 'Type', 'Width', 'Height', 'Sill', 'Area'],
    ...p.levels.flatMap((l) =>
      openings(l)
        .filter((o) => o.type === (group === 'Doors' ? 'door' : 'window'))
        .map((o, i) => [
          group[0] + (i + 1),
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
    download(data, p.name + ' ' + kind + ' ' + subtitle + '.svg', 'image/svg+xml')
  }
  const sx = flip ? 45 : 794,
    rx = flip ? 482 : 45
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
            {schedule && (
              <>
                <Pick
                  name="Schedule"
                  values={['Rooms', 'Doors', 'Windows', 'Materials']}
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
            {['Section', 'Elevation'].includes(kind) && (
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
            {kind === 'Section' && (
              <Range
                name="Cut offset"
                unit=" m"
                value={cut}
                onChange={slice}
                step={0.1}
                min={-(dir % 2 ? p.site.w : p.site.d) / 2}
                max={(dir % 2 ? p.site.w : p.site.d) / 2}
              />
            )}
          </section>
          <section>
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
        <svg
          data-testid="sheet"
          ref={ref}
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
            {kind.toUpperCase()}　 /　 A–{key}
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
              <Frame
                p={p}
                i={i}
                kind="Elevation"
                x={sx}
                y={603}
                w={421}
                h={180}
                direction={0}
                cut={cut}
              />
            </>
          ) : schedule ? (
            <g>
              {[rows[0], ...rows.slice(1 + page * 15, 16 + page * 15)].map((row, j) => (
                <g key={j} transform={'translate(45 ' + (163 + j * 40) + ')'}>
                  <path stroke={line} d="M0 13H1170" />
                  {row.map((v, k) => (
                    <text key={k} fill={j ? ink : orange} fontSize="16" x={(k * 1170) / row.length}>
                      {v.slice(0, Math.floor(123 / row.length))}
                    </text>
                  ))}
                </g>
              ))}
            </g>
          ) : (
            <Frame p={p} i={i} kind={kind} x={45} y={125} w={1170} h={653} direction={dir} cut={cut} />
          )}
          <text x="45" y="851" fontSize="19" fontWeight="bold" letterSpacing="-.7">
            Habitat
          </text>
          <text x="165" y="851" fontSize="14">
            {subtitle}
          </text>
          <text x="1215" y="851" fontSize="13" textAnchor="end" fill={mute}>
            Concept design　 /　 Use figured dimensions　 /　{' '}
            {schedule ? page + 1 + ' of ' + pages : 'A3'}
          </text>
        </svg>
      </div>
    </div>
  )
}
