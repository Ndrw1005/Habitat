import { sunshade, partRing, leaves, visibleLeaves, glazed } from '../model/openings'
import { stairLayout, nosingGuide } from '../model/stairs'
import { roomName } from '../locale/names'
import { boundary, contours, surfaceMesh } from '../model/site'
import {
  type Level,
  type Project,
  type P,
  type Item,
  type Wall,
  fmt,
  walls,
  openings,
} from '../model/schema'
import {
  itemRing,
  angle,
  bounds,
  dist,
  geometry,
  length,
  lerp,
  rad,
  roofFaces,
  wallRing,
  type Room,
} from '../model/geometry'
import { layer, type Layer } from '../store'
export const accent = '#ed582c'
export const path = (rings: P[][]) =>
  rings.map((r) => 'M' + r.map((p) => p.join(' ')).join('L') + 'Z').join('')
export const pointstr = (ps: P[]) => ps.map((p) => p.join(',')).join(' ')
export function Dim({
  a,
  b,
  text,
  offset = 0,
  size = 0.23,
  color = '#47504d',
}: {
  a: P
  b: P
  text: string
  offset?: number
  size?: number
  color?: string
}) {
  const len = dist(a, b)
  if (len < 1e-6) return null
  const r = angle(a, b) / rad,
    rev = Math.abs(r) > 90
  return (
    <g
      transform={`translate(${a}) rotate(${r})`}
      stroke={color}
      strokeWidth={size * 0.06}
      fill={color}
      pointerEvents="none"
    >
      <path d={`M0 0V${offset}h${len}V0`} fill="none" />
      {[0, len].map((x) => (
        <path
          key={x}
          transform={`translate(${x} ${offset}) scale(${size})`}
          d="M-.32 .32L.32 -.32M0 -.48V.48"
          strokeWidth=".085"
        />
      ))}
      <text
        fontSize={size}
        transform={`translate(${len / 2} ${offset}) rotate(${rev ? 180 : 0})`}
        y={-size * 0.42}
        textAnchor="middle"
        stroke="none"
      >
        {text}
      </text>
    </g>
  )
}
export function Symbol2D({
  e,
  color,
  selected = false,
}: {
  e: Item
  color: string
  selected?: boolean
}) {
  const { w, d, kind: k } = e,
    x = -w / 2,
    y = -d / 2
  const stroke = selected ? accent : '#646660'
  const tree = ['plant', 'tree', 'pine', 'stone'].includes(k)
  const count = ['screen', 'shelf', 'sofa', 'pergola', 'rail'].includes(k) ? e.count : 0
  return (
    <g
      transform={`translate(${e.p}) rotate(${e.r})`}
      stroke={stroke}
      strokeWidth={selected ? 0.06 : 0.023}
      fill={color}
      strokeLinejoin="round"
    >
      {k === 'stair' ? (
        <g>
          {stairLayout(e).treads.map((t, j) => (
            <polygon key={j} points={pointstr(t.ring)} fillOpacity={0.72} />
          ))}
          <polyline points={pointstr(nosingGuide(e))} fill="none" strokeWidth=".041" />
          {nosingGuide(e)
            .slice(-1)
            .map((pt, i) => (
              <path
                key={i}
                d="M-.18 -.1L0 0L-.18 .1"
                transform={`translate(${pt}) rotate(${angle(nosingGuide(e).at(-2)!, pt) / rad})`}
                fill="none"
                strokeWidth=".045"
              />
            ))}
        </g>
      ) : k === 'mass' ? (
        <polygon points={pointstr(itemRing(e))} fillOpacity={0.75} />
      ) : tree ? (
        <g opacity={k === 'tree' ? 0.66 : 0.83}>
          <ellipse rx={w / 2} ry={d / 2} strokeOpacity=".5" />
          <path
            fill="none"
            d={Array.from({ length: 14 }, (_, i) => {
              const a = i * 2.4
              return 'M0 0L' + Math.cos(a) * w * 0.44 + ' ' + Math.sin(a) * d * 0.44
            }).join('')}
            stroke="#fff"
            opacity=".6"
          />
          <circle r={0.055} fill={stroke} />
        </g>
      ) : (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={d}
            rx={['sofa', 'chair', 'bed', 'bath', 'wc'].includes(k) ? 0.12 : 0}
            fill={k === 'void' ? '#fff' : color}
            fillOpacity={selected ? 0.9 : 0.7}
            strokeDasharray={k === 'void' ? '.12 .08' : undefined}
          />
          {k === 'void' && <path d={`M${x} ${y}l${w} ${d}M${x} ${-y}l${w} ${-d}`} />}
          {Array.from({ length: count }, (_, i) => (
            <path key={i} d={`M${x + (w * i) / count} ${y}v${d}`} />
          ))}
          {['bed', 'sofa', 'chair', 'bench'].includes(k) && (
            <rect
              x={x + 0.04}
              y={y + 0.03}
              width={Math.max(0.01, w - 0.08)}
              height={d * 0.23}
              fill="#fff"
              fillOpacity=".45"
              rx=".06"
            />
          )}
          {['sink', 'bath', 'wc', 'lamp'].includes(k) && (
            <ellipse rx={w * 0.38} ry={d * 0.38} fill="#faf9f5" />
          )}
          {k === 'range' &&
            [-1, 1].flatMap((i) =>
              [-1, 1].map((j) => (
                <circle
                  key={i + ',' + j}
                  cx={i * w * 0.22}
                  cy={j * d * 0.22}
                  r={d * 0.16}
                  stroke="white"
                />
              )),
            )}
        </>
      )}
    </g>
  )
}
function hosted(w: Wall, l: Level, sel: string[]) {
  return openings(l, w.id).map((o) => {
    const dir = o.flip ? -1 : 1,
      rev = o.reverse ? -1 : 1
    const swing = ['single', 'glass', 'double', 'casement'].includes(o.style)
    const width = (o.w - 2 * o.frame) / (['double', 'casement'].includes(o.style) ? 2 : 1)
    const parts = visibleLeaves(o, w.t)
    return (
      <g
        key={o.id}
        data-id={o.id}
        transform={`translate(${lerp(w.a, w.b, o.u)}) rotate(${angle(w.a, w.b) / rad})`}
        stroke={sel.includes(o.id) ? accent : '#454840'}
        strokeWidth={sel.includes(o.id) ? 0.06 : 0.025}
        fill="#fcfbf7"
      >
        <rect x={-o.w / 2} y={-w.t / 2 - 0.015} width={o.w} height={w.t + 0.03} stroke="none" />
        <g transform={'scale(' + rev + ' ' + dir + ')'} fill="none">
          {swing &&
            [1, ...(['double', 'casement'].includes(o.style) ? [-1] : [])].map((k) => (
              <g key={k} transform={'scale(' + k + ' 1) translate(' + (-o.w / 2 + o.frame) + ' 0)'}>
                <path
                  d={'M0 0 v' + width + ' A' + width + ' ' + width + ' 0 0 0 ' + width + ' 0'}
                  strokeDasharray=".065 .035"
                />
                {o.type === 'door' && !o.open && <path d={'M0 0v' + width} strokeWidth=".06" />}
              </g>
            ))}
          {o.style === 'pocket' && (
            <rect x={-o.w * 1.5} y={-0.035} width={o.w} height={0.07} strokeDasharray=".06 .05" />
          )}
          {o.style === 'sliding' && (
            <path
              d={
                'M' +
                -o.w * 0.28 +
                ' ' +
                (w.t / 2 + 0.08) +
                'h' +
                o.w * 0.42 +
                'l-.11 -.075m.11 .075l-.11 .075'
              }
            />
          )}
        </g>
        {o.style === 'folding' &&
          !o.open &&
          leaves(o, w.t, 0.62).map(({ a, b }, k) => (
            <polyline key={k} points={pointstr([a, b])} fill="none" strokeDasharray=".05 .045" />
          ))}
        {o.style === 'bay' && (
          <polygon
            points={pointstr([parts[0].a, ...parts.map((v) => v.b)])}
            fill="#e6edeb"
            stroke="none"
          />
        )}
        {sunshade(o, w.t).map((q, j) => (
          <polygon
            key={j}
            data-shade={o.id}
            points={pointstr(partRing(q))}
            fill="#b78752"
            fillOpacity=".11"
            strokeDasharray=".12 .085"
            pointerEvents="none"
          />
        ))}
        <g data-opening-style={o.style}>
          {(!swing || o.type === 'window' || !!o.open) &&
            parts.map(({ a, b }, j) => (
              <g key={j}>
                <polyline points={pointstr([a, b])} strokeWidth={0.072} fill="none" />
                {glazed(o) && (
                  <polyline points={pointstr([a, b])} strokeWidth={0.034} stroke="#d9f1f1" fill="none" />
                )}
                <circle cx={a[0]} cy={a[1]} r={0.042} fill="currentColor" stroke="none" />
              </g>
            ))}
        </g>
        <path d={`M${-o.w / 2} ${-w.t / 2}v${w.t}m${o.w} 0v${-w.t}`} />
      </g>
    )
  })
}
export function Drawing({
  p,
  l,
  sel = [],
  hidden = [],
  labels = true,
  dimensions = false,
  size = 0.235,
  site = false,
  onRoom,
  activeRoof = false,
}: {
  p: Project
  l: Level
  sel?: string[]
  hidden?: Layer[]
  labels?: boolean
  dimensions?: boolean
  size?: number
  site?: boolean
  onRoom?: (r: Room) => void
  activeRoof?: boolean
}) {
  const { rooms } = geometry(l),
    ws = walls(l),
    es = l.entities.filter((e) => !hidden.includes(layer(e))),
    color = (id: string) => p.materials[id]?.color || '#ccc'
  const b = bounds(ws.flatMap((w) => [w.a, w.b]))
  const items = es.filter((e): e is Item => e.type === 'item').sort((a, b) => a.z - b.z)
  const roofs = es.filter((e) => e.type === 'roof')
  return (
    <g fontFamily="Inter Variable,Arial,sans-serif">
      {site && !hidden.includes('Site') && (
        <g>
          <polygon
            points={pointstr(boundary(p.site))}
            fill={color(p.site.mat)}
            fillOpacity=".13"
            stroke="#909389"
            strokeDasharray=".16 .11"
            strokeWidth=".025"
          />
          {!!p.site.spots?.length &&
            surfaceMesh(p.site).active.map(([x, y, z], i) => (
              <g
                key={'spot' + i}
                data-survey={i}
                pointerEvents="none"
                transform={`translate(${x} ${y})`}
                fill="#356358"
              >
                <circle r={size * 0.33} stroke="white" strokeWidth={size * 0.1} />
                {labels && (
                  <text x={size * 0.52} y={size * 0.25} fontSize={size * 0.78}>
                    {fmt(z, p.units)}
                  </text>
                )}
              </g>
            ))}
          {contours(p.site).map(({ a, b, z }, i) => (
            <g key={i} pointerEvents="none">
              <line
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
                strokeWidth=".018"
                stroke="#828572"
                opacity=".55"
              />
              {!p.site.spots?.length && (
                <text x={a[0]} y={a[1] - 0.06} fill="#636956" fontSize={size * 0.78}>
                  {fmt(z, p.units, 1, 1)}
                </text>
              )}
            </g>
          ))}
        </g>
      )}
      {!hidden.includes('Rooms') &&
        rooms.map((r, i) => (
          <path
            key={i}
            data-room={i}
            data-id={r.tag?.id}
            d={path(r.poly)}
            fillRule="evenodd"
            fill={r.tag && sel.includes(r.tag.id) ? '#fbd5bd' : color(r.mat)}
            opacity={r.tag?.usage === 'Outside' ? 0.32 : 0.33}
            onClick={(e) => {
              if (onRoom) {
                e.stopPropagation()
                onRoom(r)
              }
            }}
          />
        ))}
      {items.map((e) => (
        <g key={e.id} data-id={e.id}>
          <Symbol2D e={e} color={color(e.mat)} selected={sel.includes(e.id)} />
        </g>
      ))}
      {!hidden.includes('Walls') &&
        ws.map((w) => (
          <polygon
            key={w.id}
            data-id={w.id}
            points={pointstr(wallRing(w, l))}
            fill={sel.includes(w.id) ? accent : '#303330'}
          />
        ))}
      {!hidden.includes('Openings') && ws.flatMap((w) => hosted(w, l, sel))}
      {roofs.map((e) => (
        <g
          key={e.id}
          data-id={e.id}
          transform={`translate(${e.p}) rotate(${e.r})`}
          fill={color(e.mat)}
          stroke={sel.includes(e.id) ? accent : '#656866'}
          strokeWidth={sel.includes(e.id) ? 0.075 : 0.03}
          strokeDasharray={activeRoof ? undefined : '.16 .12'}
          fillOpacity={activeRoof ? 0.89 : 0.045}
          pointerEvents={activeRoof || sel.includes(e.id) ? 'all' : 'stroke'}
        >
          {roofFaces(e).map((face, i) => (
            <polygon key={i} points={pointstr(face.map(([x, y]) => [x, y]))} />
          ))}
          {e.skylight && (
            <rect
              x={e.skylight.x - e.skylight.w / 2}
              y={e.skylight.y - e.skylight.d / 2}
              width={e.skylight.w}
              height={e.skylight.d}
              stroke="#363934"
              strokeWidth={0.06}
              fill="#d4e6e5"
              fillOpacity=".8"
            />
          )}
        </g>
      ))}
      {labels &&
        !hidden.includes('Rooms') &&
        !activeRoof &&
        rooms.map((r, i) => (
          <g
            key={i}
            transform={`translate(${r.p})`}
            textAnchor="middle"
            fill="#232722"
            fontSize={size}
            fontWeight="600"
            stroke="#faf8f2"
            strokeWidth={size * 0.31}
            paintOrder="stroke"
            data-room={i}
            data-id={r.tag?.id}
            onClick={(e) => {
              if (onRoom) {
                e.stopPropagation()
                onRoom(r)
              }
            }}
          >
            <text y={-size * 0.08}>{roomName(r)}</text>
            <text y={size * 1.17} fontWeight="450" fontSize={size * 0.86}>
              {fmt(r.area, p.units, 2, 1)}
            </text>
          </g>
        ))}
      {es.map((e) =>
        e.type === 'dimension' || e.type === 'note' ? (
          <g key={e.id} data-id={e.id}>
            {e.type === 'dimension' ? (
              <>
                <Dim
                  a={e.a}
                  b={e.b}
                  text={fmt(dist(e.a, e.b), p.units)}
                  size={size}
                  color={sel.includes(e.id) ? accent : undefined}
                />
                <line
                  x1={e.a[0]}
                  y1={e.a[1]}
                  x2={e.b[0]}
                  y2={e.b[1]}
                  stroke="transparent"
                  strokeWidth=".22"
                />
              </>
            ) : (
              <text
                x={e.a[0]}
                y={e.a[1]}
                fontSize={size * 1.12}
                fill={sel.includes(e.id) ? accent : '#242824'}
              >
                {e.name}
              </text>
            )}
          </g>
        ) : null,
      )}
      {dimensions && ws.length > 0 && (
        <>
          <Dim a={[b.x, b.y]} b={[b.x + b.w, b.y]} text={fmt(b.w, p.units)} offset={-0.95} size={size} />
          <Dim a={[b.x, b.y]} b={[b.x, b.y + b.d]} text={fmt(b.d, p.units)} offset={1.1} size={size} />
          {ws.map((w) => (
            <Dim
              key={w.id}
              a={w.a}
              b={w.b}
              text={fmt(length(w), p.units)}
              offset={0.4}
              size={size * 0.74}
            />
          ))}
        </>
      )}
    </g>
  )
}
