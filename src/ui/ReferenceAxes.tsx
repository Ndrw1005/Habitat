import { type ReferenceGrid } from '../model/schema'
import { gridLines } from '../model/guides'
import { unit, sub, mul, add, dist } from '../model/geometry'
export function ReferenceAxes({
  grid,
  scale,
  paper = false,
}: {
  grid: ReferenceGrid
  scale: number
  paper?: boolean
}) {
  const { lines } = gridLines(grid)
  const ink = paper ? '#4f615e' : '#16776e'
  const size = paper ? 8 : 10
  return (
    <g pointerEvents="none" data-axes={paper ? 'sheet' : 'plan'} stroke={ink} strokeWidth={0.78 / scale}>
      {lines.map(({ id, a, b }, j) => {
        const vector = mul(unit(sub(b, a)), (size + 6) / scale)
        const start = sub(a, vector),
          end = add(b, vector)
        const crowded =
          j > 0 && j !== grid.x.length + 1 && dist(a, lines[j - 1].a) * scale < 2 * size + 2
        return (
          <g key={id} data-axis={id}>
            <path
              d={`M${start}L${end}`}
              strokeDasharray={[12, 3, 2, 3].map((n) => n / scale).join(' ')}
              opacity=".72"
            />
            {!crowded &&
              [start, end].map((p, k) => (
                <g key={k} transform={`translate(${p}) scale(${1 / scale})`}>
                  <circle r={size} strokeWidth="1" fill="#fff" />
                  <text
                    fontSize={size * 1.1}
                    fontWeight="600"
                    textAnchor="middle"
                    fill={ink}
                    stroke="none"
                    y={size * 0.38}
                  >
                    {id}
                  </text>
                </g>
              ))}
          </g>
        )
      })}
    </g>
  )
}
