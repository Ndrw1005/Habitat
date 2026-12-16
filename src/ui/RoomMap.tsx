import { tr } from '../locale'
import { roomName } from '../locale/names'
import { fitText } from '../locale/typography'
import { bounds, geometry, type Room } from '../model/geometry'
import { connections, interiorSpace, paletteByUse, roomUse } from '../model/program'
import { type Project, type Level, fmt } from '../model/schema'
import { Drawing, path } from './Drawing'

export function RoomMap({
  p,
  l,
  size,
  active,
  pick,
  network = false,
  placing = false,
}: {
  p: Project
  l: Level
  size: number
  active?: Room
  pick?: (r: Room) => void
  network?: boolean
  placing?: boolean
}) {
  const { rooms } = geometry(l)
  const { links, depth } = connections(l)
  return (
    <>
      {rooms.map((r, j) => {
        const target = r.tag?.target
        const interior = interiorSpace(r)
        const fill = !interior
          ? '#f5f4ef'
          : network
            ? depth.has(r)
              ? '#c7ded5'
              : '#efd6bd'
            : paletteByUse[roomUse(r)]
        const locked = placing && !!r.tag
        return (
          <path
            key={j}
            d={path(r.poly)}
            fillRule="evenodd"
            fill={fill}
            opacity={locked ? 0.32 : 1}
            stroke={r === active ? '#dc491b' : 'none'}
            strokeWidth={size * 0.42}
            data-program-space={j}
            style={{ cursor: pick && !locked ? 'pointer' : undefined }}
            onClick={pick && !locked ? () => pick(r) : undefined}
          >
            <title>
              {roomName(r)} · {fmt(r.area, p.units, 2)}
              {target ? ' / ' + fmt(target, p.units, 2) : ''}
            </title>
          </path>
        )
      })}
      <g pointerEvents="none">
        <Drawing p={p} l={l} labels={false} hidden={['Rooms', 'Objects', 'Notes', 'Roofs']} />
        {network &&
          links.map(({ point, from, to, door }) => (
            <g key={door.id}>
              <polyline
                points={[from.p, point, ...(to ? [to.p] : [])].join(' ')}
                stroke="#346e64"
                strokeWidth={size * 0.12}
                strokeDasharray={size * 0.25 + ' ' + size * 0.16}
                fill="none"
              />
              <circle
                cx={point[0]}
                cy={point[1]}
                r={size * 0.38}
                fill={to ? '#fff' : '#346e64'}
                stroke="#346e64"
                strokeWidth={size * 0.13}
              />
            </g>
          ))}
        {rooms.map((r, j) => {
          const extent = bounds(r.poly[0])
          const small = extent.w < size * 4.3 || extent.d < size * 2.2
          const value =
            network && interiorSpace(r)
              ? depth.has(r)
                ? tr('Doors to open air · {n}', { n: depth.get(r)! })
                : tr('No door chain')
              : fmt(r.area, p.units, 2, 1)
          const width = Math.min(24, Math.max(4, Math.floor((extent.w / size) * 1.5)))
          return (
            <g
              key={j}
              transform={`translate(${r.p})`}
              textAnchor="middle"
              fontSize={size}
              fontWeight="600"
              fill="#252b26"
              stroke="#fff"
              strokeWidth={size * 0.26}
              paintOrder="stroke"
            >
              <text y={size * (small ? 0.3 : -0.2)}>{small ? j + 1 : fitText(roomName(r), width)}</text>
              {!small && (
                <text y={size * 1.02} fontSize={size * 0.85} fontWeight="500">
                  {value.length > width * 1.2 && network && interiorSpace(r)
                    ? String(depth.get(r) ?? '—')
                    : value}
                </text>
              )}
            </g>
          )
        })}
      </g>
    </>
  )
}
