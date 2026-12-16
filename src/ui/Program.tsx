import { useState } from 'react'
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  CornerDownRight,
  DoorOpen,
  FileSpreadsheet,
  LocateFixed,
} from 'lucide-react'
import { tr } from '../locale'
import { roomName } from '../locale/names'
import { bounds, geometry, type Room } from '../model/geometry'
import {
  areaSummary,
  connections,
  interiorSpace,
  paletteByUse,
  roomUse,
  toSquareMetres,
} from '../model/program'
import {
  roomFunctions,
  type RoomFunction,
  type RoomTag,
  type Level,
  type Project,
  uid,
  walls,
  fmt,
  round,
} from '../model/schema'
import { placeRoom, unplacedRooms } from '../model/roomLinks'
import { replaceLevel } from '../model/operations'
import { commit, level, select, set, switchMode, useStore } from '../store'
import { RoomMap } from './RoomMap'
import { download } from '../io/download'
import { schedules } from '../io/exchange'

function Editor({
  room,
  p,
  l,
  save,
  locked,
}: {
  room: Room
  p: Project
  l: Level
  save: (next: Level) => void
  locked: boolean
}) {
  const tag = room.tag
  const existing = tag?.target
  const target = existing ? String(round(existing / toSquareMetres(1, p.units), 3)) : ''
  const interior = interiorSpace(room)
  return (
    <form
      className="briefForm"
      onSubmit={(e) => {
        e.preventDefault()
        if (locked) return
        const fields = new FormData(e.currentTarget)
        const text = String(fields.get('area') ?? '')
        const label: RoomTag = {
          ...(tag ?? { id: uid(), p: room.p, type: 'room', mat: room.mat, usage: 'Interior' }),
          name: String(fields.get('label')).trim() || roomName(room),
          follow: fields.has('follow'),
          ...(interior
            ? {
                function: fields.get('category') as RoomFunction,
                target:
                  text === target ? existing : text ? toSquareMetres(Number(text), p.units) : undefined,
              }
            : {}),
        }
        save({
          ...l,
          entities: tag ? l.entities.map((e) => (e === tag ? label : e)) : [...l.entities, label],
        })
      }}
    >
      <label>
        {tr('Room name')}
        <input name="label" maxLength={150} required defaultValue={roomName(room)} disabled={locked} />
      </label>
      {interior && (
        <>
          <label>
            {tr('Function')}
            <select name="category" defaultValue={roomUse(room)} disabled={locked}>
              {roomFunctions.map((f) => (
                <option key={f} value={f}>
                  {tr(f)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr('Target area')} ({p.units}²)
            <input
              name="area"
              type="number"
              step="any"
              min=".001"
              max={1e8 / toSquareMetres(1, p.units)}
              placeholder="—"
              defaultValue={target}
              disabled={locked}
            />
          </label>
        </>
      )}
      <label className="row">
        <input name="follow" type="checkbox" defaultChecked={tag?.follow !== false} disabled={locked} />
        {tr('Follow boundary edits')}
      </label>
      <button className="primary" disabled={locked}>
        <Check />
        {tr('Apply room')}
      </button>
    </form>
  )
}

export function Program() {
  const { p, i, sel, locked } = useStore()
  const [index, story] = useState(i)
  const l = p.levels[index]
  const { rooms } = geometry(l)
  const [row, choose] = useState(() =>
    Math.max(
      0,
      rooms.findIndex((r) => r.tag && sel.includes(r.tag.id)),
    ),
  )
  const [network, toggle] = useState(false)
  const lost = unplacedRooms(l)
  const [placing, move] = useState(() => lost.find((t) => sel.includes(t.id))?.id)
  const pending = lost.find((t) => t.id === placing)
  const [status, report] = useState('')
  const total = areaSummary(p.levels.flatMap((level) => geometry(level).rooms))
  const split = areaSummary(rooms)
  const blocked = locked.includes('Rooms')
  const candidates = pending ? rooms.filter((r) => !r.tag) : rooms
  const active = candidates.includes(rooms[row]) ? rooms[row] : candidates[0]
  const { neighbors, depth } = connections(l)
  const model = bounds(walls(l).flatMap((w) => [w.a, w.b]))
  const pad = Math.max(0.7, Math.max(model.w, model.d) * 0.06)
  const box = [model.x - pad, model.y - pad, model.w + pad * 2, model.d + pad * 2].join(' ')
  const area = (n: number) => fmt(n, p.units, 2, 1)
  function save(next: Level) {
    if (blocked) return
    if (commit(replaceLevel(p, index, next))) {
      move(undefined)
      report(tr('Room saved'))
    }
  }
  function pick(room: Room) {
    choose(rooms.indexOf(room))
    report('')
  }
  const show = () => {
    set({
      dialog: null,
      showRight: true,
      focus: false,
      hidden: useStore.getState().hidden.filter((v) => v !== 'Rooms'),
      ...(window.innerWidth < 1000 ? { showLeft: false } : {}),
    })
    switchMode('Plan')
    level(index)
    if (active?.tag && !blocked) select([active.tag.id])
  }
  return (
    <div className="programView">
      <div className="programTotals">
        <div>
          <small>{tr('Project net area')}</small>
          <b>{area(total.area)}</b>
        </div>
        <div>
          <small>{tr('Rooms with targets')}</small>
          <b>{total.withTargets}</b>
        </div>
        <div>
          <small>{tr('Allocated / target')}</small>
          <b>{total.withTargets ? area(total.allocated) + ' / ' + area(total.target) : '—'}</b>
        </div>
        <div>
          <small>{tr('Total shortfall')}</small>
          <b>{total.withTargets ? area(total.shortfall) : '—'}</b>
        </div>
        <button onClick={() => download(schedules(p), p.name + '.csv', 'text/csv')}>
          <FileSpreadsheet />
          {tr('Schedules CSV')}
        </button>
      </div>
      <div className="programControls row">
        <select
          aria-label={tr('Program level')}
          value={index}
          onChange={(e) => {
            story(+e.target.value)
            choose(0)
            move(undefined)
            report('')
          }}
        >
          {p.levels.map((level, j) => (
            <option value={j} key={level.id}>
              {level.name}
            </option>
          ))}
        </select>
        <div className="spacer" />
        <button aria-pressed={!network} onClick={() => toggle(false)}>
          {tr('Area plan')}
        </button>
        <button aria-pressed={network} onClick={() => toggle(true)}>
          <DoorOpen />
          {tr('Door links')}
        </button>
      </div>
      {!!lost.length && (
        <div className="lostLabels">
          <strong>
            <CircleAlert />
            {tr('Unplaced room labels')}
          </strong>
          {lost.map((tag) => (
            <button
              key={tag.id}
              aria-pressed={pending === tag}
              disabled={blocked}
              onClick={() => {
                move(pending === tag ? undefined : tag.id)
                report('')
              }}
            >
              {tag.name}
            </button>
          ))}
          {pending && (
            <p>
              {candidates.length
                ? tr('Choose an unlabeled space on the map, then confirm placement.')
                : tr('No unlabeled space on this level. Draw a room or detach its current label first.')}
            </p>
          )}
        </div>
      )}
      {!rooms.length ? (
        <p>{tr('Enclose a room on this level to begin its area plan.')}</p>
      ) : (
        <>
          <div className="programGrid">
            <div>
              <svg className="programMap" aria-label={tr('Room map')} viewBox={box}>
                <RoomMap
                  p={p}
                  l={l}
                  size={Math.max(model.w / 42, model.d / 25)}
                  active={active}
                  pick={pick}
                  network={network}
                  placing={!!pending}
                />
              </svg>
              {network ? (
                <p>
                  {tr(
                    'Dashed lines show door connections, not walking paths. Solid dots lead to open air or an outdoor space. Counts exclude stairs and ignore obstacles, slopes and door clearances.',
                  )}
                </p>
              ) : (
                <>
                  <div className="programBar">
                    {[...split.groups].map(([k, v]) => (
                      <i
                        key={k}
                        style={{ background: paletteByUse[k], width: (v / split.area) * 100 + '%' }}
                      />
                    ))}
                  </div>
                  <div className="programKey">
                    {[...split.groups].map(([k, v]) => (
                      <span key={k}>
                        <i style={{ background: paletteByUse[k] }} />
                        {tr(k)} <b>{area(v)}</b>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="programList">
              <div className="programRow">
                <span>{tr('Room')}</span>
                <span>{tr('Area')}</span>
                <span>{network ? tr('Doors') : tr('Target area')}</span>
              </div>
              {rooms.map((r, j) => {
                const target = r.tag?.target
                return (
                  <button
                    key={j}
                    className="programRow"
                    disabled={!!pending && !!r.tag}
                    aria-pressed={r === active}
                    onClick={() => pick(r)}
                  >
                    <span>
                      <i style={{ background: interiorSpace(r) ? paletteByUse[roomUse(r)] : '#eee' }} />
                      {j + 1}. {roomName(r)}
                    </span>
                    <span>{area(r.area)}</span>
                    <span className={!network && target && target > r.area + 1e-6 ? 'short' : ''}>
                      {!interiorSpace(r)
                        ? tr(r.tag!.usage)
                        : network
                          ? (depth.get(r) ?? '—')
                          : target
                            ? area(target)
                            : '—'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          {blocked && <p>{tr('Unlock the layer to edit it.')}</p>}
          {active && (
            <div className="programDetail">
              <div className="row">
                <strong>{roomName(active)}</strong>
                <span>{fmt(active.area, p.units, 2)}</span>
                {interiorSpace(active) && active.tag?.target && (
                  <span>
                    {tr('Variance')} {fmt(active.area - active.tag.target, p.units, 2)}
                  </span>
                )}
                <div className="spacer" />
                <button onClick={show}>
                  {tr('Show in plan')} <ArrowUpRight />
                </button>
              </div>
              {network && (
                <div className="row programDoors">
                  {neighbors.get(active)?.map(({ from, to, door }) => {
                    const dest = from === active ? to : from
                    return (
                      <button key={door.id} onClick={() => dest && pick(dest)} disabled={!dest}>
                        <CornerDownRight />
                        {dest ? roomName(dest) : tr('Open air')} · {fmt(door.w, p.units)}
                      </button>
                    )
                  })}
                  {!neighbors.get(active)?.length && <small>{tr('No recorded door connection')}</small>}
                </div>
              )}
              {pending ? (
                <button
                  className="primary"
                  disabled={blocked}
                  onClick={() => {
                    choose(rooms.indexOf(active))
                    save(placeRoom(l, pending, active))
                  }}
                >
                  <LocateFixed />
                  {tr('Place {name} here', { name: pending.name })}
                </button>
              ) : (
                <Editor
                  key={l.id + '-' + row + '-' + active.tag?.id}
                  room={active}
                  p={p}
                  l={l}
                  save={save}
                  locked={blocked}
                />
              )}
              <div className="row programFeedback">
                <span role="status">{status}</span>
                <div className="spacer" />
                {active.tag && !pending && (
                  <button
                    disabled={blocked}
                    onClick={() => {
                      save({
                        ...l,
                        entities: l.entities.map((e) =>
                          e === active.tag ? { ...e, unplaced: true } : e,
                        ),
                      })
                      report(tr('Label detached'))
                    }}
                  >
                    {tr('Detach label')}
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
