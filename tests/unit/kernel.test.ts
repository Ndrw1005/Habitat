import 'fake-indexeddb/auto'
import {expect,test} from 'vitest'
import {blank,makeOpening,makeRoof,makeWall,makeItem} from '../../src/model/catalog'
import {geometry,box,intersect,roofFaces,totalArea,wallPieces} from '../../src/model/geometry'
import {merge,newLevel,remove,shift,split,decode} from '../../src/model/operations'
import {walls,openings,elevation} from '../../src/model/schema'
import {metrics,solar} from '../../src/model/analysis'
import {save,readProject,serialize,importProject,snapshot,snapshots} from '../../src/io/storage'
function fixture(){
 const p=blank(),l=p.levels[0],ps=box([0,0],6,4)
 l.entities=ps.map((a,i)=>makeWall(a,ps[(i+1)%4]))
 return {p,l,w:walls(l)[0]}
}
test('net, gross, volume from offset wall faces',()=>{
 const {p}=fixture()
 expect(metrics(p).net).toBeCloseTo(5.8*3.8)
 expect(metrics(p).gross).toBeCloseTo(6.2*4.2)
 expect(metrics(p).volume).toBeCloseTo(5.8*3.8*3.2)
})
test('cross and T junctions partition automatically',()=>{
 const {l}=fixture()
 l.entities.push(makeWall([0,-2],[0,2]),makeWall([-3,0],[3,0]))
 expect(intersect([0,-2],[0,2],[-3,0],[3,0])).toEqual([0,0])
 expect(geometry(l).rooms).toHaveLength(4)
 expect(geometry(l).rooms[0].area).toBeCloseTo(2.8*1.8)
})
test('internal islands and voids have no double-counted area',()=>{
 const {l,p}=fixture(),ps=box([0,0],2,2)
 l.entities.push(...ps.map((a,i)=>makeWall(a,ps[(i+1)%4])),makeItem('void',[0,0],{w:1,d:1}))
 expect(metrics(p).net).toBeCloseTo(5.8*3.8-2.2**2+1.8**2-1)
 expect(totalArea(geometry(l).slab)).toBeCloseTo(6.2*4.2-1)
})
test('openings preserved across split, merge, move and cascaded on deletion',()=>{
 const {l,w}=fixture(),o=makeOpening(w.id,.25,'door')
 l.entities.push(o)
 const parts=wallPieces(l,w)
 expect(parts.reduce((s,v)=>s+v.w*v.h,0)).toBeCloseTo(6.2*3.2-.95*2.2)
 const next=split(l,w)
 expect(openings(next)[0].u).toBe(.5)
 const combined=merge(next,walls(next)[0],walls(next).at(-1)!)
 expect(openings(combined)[0]).toEqual(o)
 const resized=shift(combined,[w.id],[0,-1])
 expect(geometry(resized).rooms[0].area).toBeCloseTo(5.8*4.8)
 expect(openings(remove(resized,[w.id]))).toHaveLength(0)
})
test('reject bad imports, overlapping openings and collapsed edges',()=>{
 const {p,l,w}=fixture()
 expect(()=>decode({...p,version:42})).toThrow()
 l.entities.push(makeOpening(w.id,.5,'door'),makeOpening(w.id,.55,'window'))
 expect(()=>decode(p)).toThrow(/separate/)
 l.entities.pop();w.b=w.a;expect(()=>decode(p)).toThrow()
})
test('copied story has fresh references and elevations track basement',()=>{
 const {p,l,w}=fixture();l.entities.push(makeOpening(w.id,.5,'window'))
 const q=decode(newLevel(newLevel(p,0,'copy'),1,'below'))
 expect(elevation(q,0)).toBe(-3.2);expect(elevation(q,2)).toBe(3.2)
 expect(openings(q.levels[2])[0].host).toBe(walls(q.levels[2])[0].id)
 expect(metrics(q).gross).toBeCloseTo(metrics(p).gross*2)
})
test('roof pitch, hip ridge, flat roof',()=>{
 const r=makeRoof([0,0],10,6,{pitch:45,over:.5})
 expect(roofFaces(r)[0][0][2]).toBe(0)
 expect(roofFaces({...r,shape:'gable'})[0][2][2]).toBeCloseTo(3.5)
 expect(roofFaces({...r,shape:'hip'})[0][2][0]).toBe(2)
})
test('equatorial equinox sunrise and northern summer noon',()=>{
 const p=blank();p.site.latitude=0
 expect(solar(p,6,81).azimuth).toBeCloseTo(90)
 expect(solar(p,12,81).altitude).toBeCloseTo(90)
 p.site.latitude=45;expect(solar(p,12,172).altitude).toBeCloseTo(68.45,1)
})
test('IndexedDB optimistic lock, snapshot and portable file',async()=>{
 const {p}=fixture()
 await save(p,0);await expect(save(p,0)).rejects.toThrow(/another tab/)
 expect((await readProject(p.id))?.project).toEqual(p)
 await snapshot(p,'first');expect((await snapshots(p.id))[0].project).toEqual(p)
 const copy=importProject(serialize(p));expect(copy.id).not.toBe(p.id);expect(copy.levels).toEqual(p.levels)
})
import {samples} from '../../src/model/examples'
import {issues} from '../../src/model/analysis'
for(const create of samples)test(create.name,()=>{
 const p=decode(create());expect(importProject(serialize(p)).levels).toEqual(p.levels)
 console.log(p.name,metrics(p).net,issues(p).map(x=>x.text),p.levels.map(l=>geometry(l).rooms.map(r=>r.name)))
 expect(metrics(p).net).toBeGreaterThan(50)
})
