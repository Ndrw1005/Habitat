import {useStore} from '../store'
import {Drawing} from './Drawing'
import {bounds,footprint} from '../model/geometry'
export function Sheets(){
 const {p,i}=useStore(),l=p.levels[i],b=bounds(l.entities.flatMap(e=>footprint(e,l)))
 return <div className="sheetbox"><button className="wide" onClick={()=>window.print()}>Print plan</button><svg width="100%" height="80%" viewBox={[b.x-2,b.y-2,b.w+4,b.d+4].join(' ')}><Drawing p={p} l={l} dimensions/></svg><h2>{p.name} · {l.name}</h2></div>
}
