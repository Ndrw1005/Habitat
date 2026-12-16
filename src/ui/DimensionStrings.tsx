import { type P } from '../model/schema'
import { type dimensionLayout } from '../model/dimensions'
import { type bounds } from '../model/geometry'

type Chain = ReturnType<typeof dimensionLayout>['chains'][number]
export function DimensionStrings({
  chains,
  scale,
  extent,
}: {
  chains: Chain[]
  scale: number
  extent: ReturnType<typeof bounds>
}) {
  return (
    <g
      data-dimensions="exterior"
      transform={`scale(${1 / scale})`}
      stroke="#4b5450"
      fill="#313c36"
      strokeWidth={0.75}
      fontSize={10.5}
      textAnchor="middle"
      fontVariant="tabular-nums"
    >
      {chains.map(({ points, labels, total, axis, sign }, j) => {
        const pt = (x: number, y: number): P => (axis ? [sign * y, x] : [x, sign * y])
        const origin = (extent.c[1 - axis] * sign + (axis ? extent.w : extent.d) / 2) * scale
        const line = origin + 16
        const overall = line + (labels.length ? 23 + 14 * Math.max(0, ...labels.map((v) => v.lane)) : 0)
        const start = points[0][0] * scale,
          end = points.at(-1)![0] * scale
        const rule = (y: number) => <path d={`M${pt(start - 4, y)}L${pt(end + 4, y)}`} />
        const tick = (x: number, y: number) => (
          <path transform={`translate(${pt(x, y)})`} d="M-2.8 2.8L2.8 -2.8" strokeWidth={1.4} />
        )
        const label = (x: number, y: number, text: string, bold = false) => (
          <text
            transform={`translate(${pt(x, y)}) rotate(${axis ? -90 : 0})`}
            y="3.6"
            fontWeight={bold ? 600 : 450}
            stroke="white"
            strokeWidth="3"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {text}
          </text>
        )
        return (
          <g key={j} data-string={j}>
            {rule(overall)}
            {!!labels.length && rule(line)}
            {points.map(([x, y], k) => {
              const edge = !k || k === points.length - 1
              const station = x * scale
              return (
                <g key={k} data-station={x}>
                  <path
                    d={`M${pt(station, y * scale + 4)}L${pt(station, (edge ? overall : line) + 4)}`}
                    stroke="#747b76"
                    strokeWidth=".57"
                  />
                  {!!labels.length && tick(station, line)}
                  {edge && tick(station, overall)}
                </g>
              )
            })}
            {labels.map(({ center, lane }, k) =>
              lane < 1 ? null : (
                <path
                  key={k}
                  d={`M${pt(center, line)}L${pt(center, line + 6 + lane * 14)}`}
                  strokeWidth=".6"
                />
              ),
            )}
            {labels.map(({ center, lane, text }, k) =>
              lane < 0 ? null : (
                <g data-lane={lane} key={k}>
                  {label(center, line + 10 + lane * 14, text)}
                </g>
              ),
            )}
            <g data-overall={total}>{label((start + end) / 2, overall + 10, total, true)}</g>
          </g>
        )
      })}
    </g>
  )
}
