import * as T from 'three'
import earcut from 'earcut'
import pc,{type Polygon} from 'polygon-clipping'
import {elevation,walls,openings,type Project,type Item,type P,type Entity,type Opening,type Roof} from '../model/schema'
import {itemRing,angle,box,geometry,lerp,rad,roofFaces,wallPieces,union} from '../model/geometry'
import {layer,type State} from '../store'
import {random,texture} from './materials'
type V=[number,number,number]
type Options=Pick<State,'i'|'hidden'|'roof'|'isolated'|'explode'|'style'|'sel'> & {walking?:boolean}
export type Ref={id:string,index:number}
export function dispose(group:T.Object3D){
 const materials=new Set<T.Material>()
 group.traverse(o=>{
 if(o instanceof T.Mesh||o instanceof T.Line){o.geometry.dispose();for(const m of [o.material].flat())materials.add(m)}
 if(o instanceof T.InstancedMesh)o.dispose()
 })
 for(const m of materials){if('map'in m&&m.map instanceof T.Texture)m.map.dispose();m.dispose()}
 group.clear()
}
// All world coordinates here use (plan x, height, plan y).
export function build(p:Project,s:Options){
 const root=new T.Group(),materials=new Map<string,T.MeshStandardMaterial>(),rand=random(123)
 const batches=new Map<string,{g:T.BufferGeometry,m:T.Material,transforms:T.Matrix4[],refs:Ref[]}>()
 let index=0,ref:Ref={id:'',index},matrix=new T.Matrix4(),selected=false
 const basic=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,1),leaf=new T.IcosahedronGeometry(1,0),cylinder=new T.CylinderGeometry(.5,.5,1,12),cone=new T.ConeGeometry(.5,1,12)
 const colors:Record<string,string>={bark:'#59442e',shadow:'#302f28',light:'#fff6cf'}
 function material(key:string){
 const high=selected?'selected':key,k=high+(s.style==='Clay'?'clay':'')
 if(materials.has(k))return materials.get(k)!
 const v=p.materials[key],clay=s.style==='Clay'&&key!=='glass'&&!selected
 const map=!selected&&!clay&&v&&v.texture!=='plain'?texture(v):null
 const color=selected?'#ff7636':clay?'#e3dfd6':map?'#ffffff':v?.color||colors[key]||key
 const mat=new T.MeshStandardMaterial({color,map,roughness:clay?.9:v?.rough??.85,metalness:clay?0:v?.metal??0,transparent:(v?.opacity??1)<1,opacity:v?.opacity??1,side:T.DoubleSide,wireframe:s.style==='Wireframe',depthWrite:(v?.opacity??1)>.6,emissive:key==='light'?'#ffe4a3':selected?'#642310':'#000000'})
 mat.name=v?.name||key
 if(map){
 // Project metre-scaled UVs along the local axes before rotation.
 mat.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
 #include <uv_vertex>
 #ifdef USE_INSTANCING
 vec3 sizes=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 panel=abs(normal.y)>.7?sizes.xz:abs(normal.x)>.7?sizes.zy:sizes.xy;
 vMapUv=(mapTransform*vec3(uv*panel,1)).xy;
 #endif`)
 }
 }
 materials.set(k,mat);return mat
 }
 function origin(id:string,x:number,z:number,y:number,a=0){
 ref={id,index};matrix=new T.Matrix4().makeRotationY(-a).setPosition(x,z,y);selected=s.sel.includes(id)
 }
 function instance(g:T.BufferGeometry,m:string,x:number,y:number,z:number,w:number,d:number,h:number,rotation?:T.Quaternion){
 if(Math.min(w,d,h)<=0)return
 const mat=material(m),key=g.uuid+mat.uuid
 if(!batches.has(key))batches.set(key,{g,m:mat,transforms:[],refs:[]})
 const b=batches.get(key)!
 b.transforms.push(new T.Matrix4().compose(new T.Vector3(x,z,y),rotation||new T.Quaternion(),new T.Vector3(w,h,d)).premultiply(matrix));b.refs.push(ref)
 }
 function cube(x:number,y:number,z:number,w:number,d:number,h:number,m:string){instance(basic,m,x,y,z,w,d,h)}
 function branch(a:V,b:V,w:number,m:string){
 const v=new T.Vector3(...b).sub(new T.Vector3(...a)),len=v.length(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
 instance(cylinder,m,(a[0]+b[0])/2,(a[2]+b[2])/2,(a[1]+b[1])/2,w,w,len,q)
 }
 function triangles(v:number[],key:string){
 if(!v.length)return
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals()
 const uv=[]
 for(let i=0;i<v.length;i+=3)uv.push(v[i],v[i+2]+.2*v[i+1])
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const mesh=new T.Mesh(g,material(key));mesh.applyMatrix4(matrix);mesh.userData=ref;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
 }
 function slab(poly:Polygon,z:number,h:number,key:string,slope=0){
 const vs:number[]=[],holes:number[]=[],ps=poly.flatMap((ring,i)=>{if(i)holes.push(poly.slice(0,i).reduce((n,r)=>n+r.length,0));return ring})
 const faces=earcut(ps.flat(),holes),v=(pt:P,base=0)=>[pt[0],z+pt[1]*slope-base,pt[1]]
 for(let j=0;j<faces.length;j+=3){
 const [a,b,c]=faces.slice(j,j+3).map(i=>ps[i])
 vs.push(...v(c),...v(b),...v(a));if(h)vs.push(...v(a,h),...v(b,h),...v(c,h))
 }
 if(h)for(const ring of poly)for(let i=0;i<ring.length;i++){
 const a=ring[i],b=ring[(i+1)%ring.length]
 vs.push(...v(a),...v(b),...v(a,h),...v(b),...v(b,h),...v(a,h))}
 triangles(vs,key)
 }
 function roof(e:Roof){
 const out:number[]=[]
 for(const face of roofFaces(e)){
 const pt=(i:number,h=e.h)=>{const [x,y,z]=face[i];return [x,z+h,y]}
 for(let i=2;i<face.length;i++)out.push(...pt(0),...pt(i),...pt(i-1),...pt(0,0),...pt(i-1,0),...pt(i,0))
 for(let i=0;i<face.length;i++){
 const j=(i+1)%face.length
 if(face[i][0]!==face[j][0]&&face[i][1]!==face[j][1])continue
 if(Math.abs(face[i][0])<e.w/2&&Math.abs(face[i][1])<e.d/2)continue
 out.push(...pt(i),...pt(j),...pt(i,0),...pt(j),...pt(j,0),...pt(i,0))
 }}
 triangles(out,e.mat)
 if(e.shape!=='flat'&&e.shape!=='hip'){
 const height=(e.d/2+e.over)*Math.tan(e.pitch*rad),k=Math.tan(e.pitch*rad),edge=e.over*k
 const z=(y:number)=>e.shape==='gable'?height-Math.abs(y)*k:e.shape==='shed'?height-y*k:Math.abs(y)*k
 const a=-e.d/2,b=-a
 const v:number[]=[]
 for(const x of [-e.w/2,e.w/2])for(const [i,j]of [[a,0],[0,b]])v.push(x,0,i,x,z(i),i,x,z(j),j,x,0,i,x,z(j),j,x,0,j)
 triangles(v,'lime')
 for(const y of [a,b])cube(0,y,z(y)/2,e.w,.13,z(y),'lime')
 }else if(e.shape==='hip')cube(0,0,e.over*Math.tan(e.pitch*rad)/2,e.w,e.d,e.over*Math.tan(e.pitch*rad),'lime')
 }
 function opening(o:Opening,t:number){
 const {w,h,frame:f,mat:m}=o
 const n=o.style==='curtain'?Math.min(60,Math.ceil(w/1.32)):['sliding','casement','double','ribbon'].includes(o.style)?2:1
 const glazed=o.type==='window'||['sliding','glass'].includes(o.style)
 const frame=glazed?m:'walnut'
 for(let i=0;i<=n;i++)cube((w-f)*(i/n-.5),0,h/2,f,t*.92,h,frame)
 for(const y of [f/2,h-f/2])cube(0,0,y,w,t*.94,f,frame)
 if(o.style==='ribbon'||o.style==='casement')cube(0,0,h*.7,w,t*.89,f,m)
 if(s.walking&&o.type==='door')return
 if(glazed)cube(0,0,h/2,w-2*f,.018,h-2*f,'glass')
 else{
 cube(0,0,h/2,w-2*f,.06,h-2*f,m)
 for(const side of [-1,1])cube((o.reverse?-1:1)*(w/2-.17),side*.06,1,.14,.07,.03,'bronze')
 }}
 function vegetation(e:Item){
 const {w,d,h,mat:m,kind}=e,plant=kind==='plant'
 if(plant)instance(cylinder,'cement',0,0,h*.165,w*.47,d*.47,h*.33)
 branch([0,0,0],[0,h*.75,0],w*.044,'bark')
 if(kind==='pine'){
 for(let j=0;j<5;j++){const f=1-j*.145;instance(cone,m,j*.01,0,h*(.34+j*.117),w*f,d*f,h*.38)}
 return}
 const count=plant?7:17
 for(let i=0;i<count;i++){
 const theta=i*2.4,k=rand()*.33,x=Math.cos(theta)*w*k,y=Math.sin(theta)*d*k,z=h*(.53+rand()*.32-.32*k)
 branch([0,h*.27,0],[x,z,y],w*(plant?.016:.022),'bark')
 const scale=(plant?.14:.126)+rand()*.08
 const q=new T.Quaternion().setFromEuler(new T.Euler(rand(),theta,rand()))
 instance(plant?leaf:ball,m,x,y,z,w*scale,d*scale,h*scale,q)
 if(!plant)for(let j=0;j<5;j++)instance(leaf,j===1?'spruce':m,x+w*(rand()-.5)*.29,y+d*(rand()-.5)*.29,z+h*(rand()-.5)*.24,w*.114,d*.113,h*.103,q)
 }}
 function item(e:Item){
 const {w,d,h,mat:m,kind:k,count:n}=e
 const part=(x:number,y:number,z:number,a:number,b:number,c:number,mt=m)=>cube(x*w,y*d,z*h,a*w,b*d,c*h,mt)
 const legs=(z:number,mt='walnut')=>{for(const a of [-1,1])for(const b of [-1,1])cube(a*w*.424,b*d*.412,h*z/2,.056,.056,h*z,mt)}
 if(k==='mass')slab([itemRing(e)],h,h,m)
 else if(k==='tree'||k==='plant'||k==='pine')vegetation(e)
 else if(k==='stone')instance(leaf,m,0,0,h*.35,w/2,d/2,h*.64)
 else if(k==='screen'||k==='pergola'){
 for(let i=0;i<n;i++)part((i+.5)/n-.5,0,k==='screen'?.5:.96,.56/n,1,k==='screen'?1:.08)
 if(k==='pergola'){legs(.94,m);for(const j of [-.42,.42])part(0,j,.9,1,.052,.08)}
 }else if(k==='rail'){
 part(0,0,.97,1,1,.06,'coal');part(0,0,.07,1,1,.05,'coal')
 for(let i=0;i<=n;i++)cube((i/n-.5)*w,0,h*.5,.035,d,.97*h,'coal')
 if(m==='glass')part(0,0,.5,1,.3,.9)
 }else if(k==='stair'){
 for(let i=0;i<n;i++)part(0,.5-(i+.5)/n,(i+1)/n/2,1,1/n,(i+1)/n)
 for(const x of [-w*.48,w*.48]){branch([x,.9,d/2],[x,h+.9,-d/2],.047,'coal')
 for(let i=0;i<n;i+=2)cube(x,d*(.5-(i+.5)/n),h*(i+1)/n+.4,.025,.025,.83,'coal')}
 }else if(k==='chair'||k==='sofa'||k==='bench'){
 const sofa=k==='sofa',bench=k==='bench',z=bench?.91:.49
 legs(z-.09);part(0,0,z,1,1,.18)
 if(!bench)part(0,-.43,.73,1,.14,.54)
 if(sofa){
 for(const side of [-1,1])part(side*.46,0,.64,.08,1,.37)
 for(let i=0;i<n;i++){const x=.84*((i+.5)/n-.5);part(x,.05,.59,.82/n,.83,.16);part(x,-.28,.8,.82/n,.2,.39)}
 }}else if(k==='desk'||k==='table'){legs(.93,m);part(0,0,.95,1,1,.1)}
 else if(k==='bed'){part(0,0,.22,1,1,.38,'walnut');part(0,-.47,.61,1,.06,.78);part(0,.01,.47,.99,.96,.22,'chalk');part(0,.18,.56,1,.61,.11);for(const j of [-.24,.24])part(j,-.27,.62,.4,.22,.12,'linen')}
 else if(k==='island'||k==='fridge'||k==='shelf'){
 if(k==='shelf'){
 for(let i=0;i<=n;i++)part(0,0,.015+.97*i/n,1,1,.03)
 for(const j of [-.49,.49,0])part(j,0,.5,.02,1,1)
 }else{
 part(0,0,.49,.97,.96,.95);part(0,0,.97,1,1,.06,k==='island'?'tile':m)
 for(let i=1;i<n;i++)part(i/n-.5,.483,.48,.006,.01,.92,'walnut')
 if(k==='fridge'){part(0,.48,.34,1,.03,.01,'shadow');part(-.38,.51,.64,.029,.055,.3,'zinc')}
 }}else if(k==='range'){part(0,0,.5,1,1,1);for(const x of [-1,1])for(const y of [-1,1])instance(cylinder,'zinc',x*w*.24,y*d*.24,h,d*.34,d*.34,.016)}
 else if(k==='wc'){part(0,-.37,.5,.9,.26,1);instance(cylinder,m,0,.1*d,.27*h,w,d*.77,.54*h);instance(cylinder,'tile',0,.1*d,.55*h,w*.72,d*.57,.035)}
 else if(k==='bath'||k==='sink'){part(0,0,.43,1,1,.86);part(0,0,.87,.88,.79,.02,'sand');for(const j of [-1,1]){part(0,j*.45,.93,1,.1,.14);part(j*.47,0,.93,.06,1,.14)}}
 else if(k==='lamp'){
 instance(cylinder,m,0,0,.02,w*.66,d*.66,.04);instance(cylinder,m,0,0,h*.4,.035,.035,.8*h);instance(cylinder,'light',0,0,h*.88,w,d,.24*h)
 if(e.light&&root.children.filter(x=>x instanceof T.PointLight).length<12){const light=new T.PointLight(0xffce88,e.light/18,7,2);light.position.set(0,h*.75,0).applyMatrix4(matrix);root.add(light)}
 }
 else if(k==='pool'){part(0,0,.3,1,1,.6,'slate');part(0,0,.8,.97,.95,.4);for(const i of [-1,1]){part(i*.493,0,.53,.014,1,1,'sand');part(0,i*.48,.53,1,.04,1,'sand')}}
 else if(k!=='void')part(0,0,.5,1,1,1)
 }
 if(!s.hidden.includes('Site')&&!s.isolated){
 const slope=Math.tan(p.site.slope*rad),site=[box([0,0],p.site.w,p.site.d)]
 const cuts=union(p.levels.flatMap((l,i)=>elevation(p,i)<=.01?geometry(l).slab:[]))
 for(const poly of pc.difference(site,cuts))slab(poly,-.055,.33,p.site.mat,slope)
 }
 p.levels.forEach((l,i)=>{
 if(s.isolated&&i!==s.i)return
 index=i
 const base=elevation(p,i)+(s.explode?i*3.5:0)
 const geo=geometry(l)
 origin('',0,base,0)
 if(!s.hidden.includes('Rooms')){
 for(const poly of geo.slab)slab(poly,-.01,l.slab,'cement')
 for(const r of geo.rooms)if(!r.tag||r.tag.usage!=='Void'){origin(r.tag?.id||'',0,base,0);slab(r.poly,r.tag?.usage==='Outside'?-.045:0,0,r.mat)}
 }
 for(const e of l.entities){
 if(s.hidden.includes(layer(e)))continue
 if(e.type==='wall'){
 const [x,y]=lerp(e.a,e.b);origin(e.id,x,base,y,angle(e.a,e.b))
 for(const v of wallPieces(l,e))cube(v.x,0,v.z,v.w,e.t,v.h,e.mat)
 }else if('host'in e){
 const w=walls(l).find(w=>w.id===e.host)!
 const [x,y]=lerp(w.a,w.b,e.u)
 origin(e.id,x,base+e.z,y,angle(w.a,w.b));opening(e,w.t)
 }else if(e.type==='item'||e.type==='roof'){
 origin(e.id,e.p[0],base+e.z+(e.type==='roof'?l.height:0),e.p[1],e.r*rad)
 if(e.type==='item')item(e);else if(s.roof)roof(e)
 }}
 })
 for(const {g,m,transforms,refs}of batches.values()){
 const mesh=new T.InstancedMesh(g,m,refs.length)
 transforms.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
 mesh.userData={refs};mesh.castShadow=!m.transparent;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh)
 }
 return root
}
