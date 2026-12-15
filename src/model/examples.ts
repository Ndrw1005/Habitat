import {blank,makeWall,makeItem,makeOpening,makeRoof} from './catalog'
import {uid,type Wall,type Project,type Level,type Kind,type Item,type Opening,type P,type Roof} from './schema'
import {length} from './geometry'

function builder(name:string,w:number,d:number,base=0){
 const p=blank(name);p.base=base;p.site={...p.site,w,d,mat:'gravel'}
 let l=p.levels[0]
 function floor(name:string,height=3.2){
 l={id:uid(),name,height,entities:[],slab:.22};p.levels.push(l)
 }
 function wall(x:number,y:number,X:number,Y:number,mat='lime',t=.22){
 const v=makeWall([x,y],[X,Y],mat,t);l.entities.push(v);return v
 }
 function rect(x:number,y:number,X:number,Y:number,m='lime'){
 return [wall(x,y,X,y,m),wall(X,y,X,Y,m),wall(x,Y,X,Y,m),wall(x,y,x,Y,m)] as const
 }
 function label(x:number,y:number,name:string,mat='oak',outside=false){
 l.entities.push({id:uid(),type:'room',p:[x,y],name,mat,usage:outside?'Outside':'Interior'})
 }
 function item(kind:Kind,x:number,y:number,w?:number,d?:number,h?:number,mat?:string,r=0,z?:number,count?:number){
 const o=makeItem(kind,[x,y]);Object.assign(o,{w:w??o.w,d:d??o.d,h:h??o.h,mat:mat??o.mat,r,z:z??o.z,count:count??o.count})
 l.entities.push(o);return o
 }
 function open(w:Wall,u=.5,width=.96,style:Opening['style']='single',h=2.24,z=0,mat=style==='single'?'walnut':'coal'){
 l.entities.push(makeOpening(w.id,u,['single','double','glass','sliding','pocket'].includes(style)?'door':'window',{style,w:width,h,z,mat}))
 }
 function glass(w:Wall,u=.5,width=length(w)-.65,h=2.82,z=.04){open(w,u,width,'curtain',h,z)}
 function roof(x:number,y:number,X:number,Y:number,mat='lime',h=.32,over=.5,shape:Roof['shape']='flat',pitch=18){
 l.entities.push(makeRoof([(x+X)/2,(y+Y)/2],X-x,Y-y,{mat,h,over,shape,pitch}))
 }
 function tree(x:number,y:number,h=4.5,mat='leaf',pine=false,z=0){item(pine?'pine':'tree',x,y,h*(pine?.37:.71),h*(pine?.37:.68),h,mat,0,z)}
 function dining(x:number,y:number){item('table',x,y);for(const dx of [-.65,0,.65])for(const dy of [-.77,.77])item('chair',x+dx,y+dy,.48,.49,.79,'walnut',dy<0?0:180)}
 function living(x:number,y:number){item('rug',x,y,3.6,2.6,.025,'sand');item('sofa',x,y-.99,2.9,1,.78,'linen');item('table',x,y+.15,1.45,.65,.36,'teak');item('chair',x+1.45,y+.45,.7,.68,.74,'olive',110);item('lamp',x-1.65,y-.73)}
 function kitchen(x:number,y:number){item('island',x,y,3.4,.75,.91,'oak');item('range',x-.65,y);item('sink',x+.82,y,.76,.57,.12,'chalk',0,.91);item('fridge',x+2.22,y);item('island',x,y+1.8,3.2,.9,.93,'sand')}
 function bath(x:number,y:number){item('wc',x-.68,y-.95);item('sink',x+.45,y-1);item('bath',x,y+.94)}
 function bed(x:number,y:number){item('rug',x,y+.55,2.8,2,.02,'linen');item('bed',x,y);item('lamp',x-1.28,y-.65);item('desk',x,y+1.9)}
 return {p,floor,wall,rect,label,item,open,glass,roof,tree,dining,living,kitchen,bath,bed}
}
function courtyard(){
 const {p,floor,wall,rect,label,item,open,glass,roof,tree,dining,living,kitchen,bath,bed}=builder('Courtyard House',24,19)
 p.description='A sheltered garden mediates between the living pavilion and a quiet sleeping wing. Oak fins filter afternoon light across the pool terrace.'
 const [north,east,south,west]=rect(-8,-6,8,4)
 glass(north,.35,8);glass(east,.23,3.65);glass(east,.73,4.75);glass(south,.255,7.45);open(south,.594,2.5,'sliding',2.86);glass(south,.86,3.6);glass(west)
 const [n,e,s,w]=rect(-2,-2,2,1.6,'teak')
 for(const a of [n,e,s,w])glass(a)
 label(0,0,'Garden','gravel',true);tree(0,-.2,2.75,'moss')
 label(-5,2,'Living & dining')
 const part=wall(3,-6,3,4,'lime',.14);open(part,.24);open(part,.76)
 const cut=wall(3,-1.5,8,-1.5,'lime',.14);open(cut,.3)
 label(5,-4,'Kitchen','tile');label(5,1,'Study')
 kitchen(5.12,-5.3);living(-5.4,1.45);dining(-5.38,-3.6)
 item('shelf',5.6,-1,3.2);item('desk',5.52,1.2,2,.88);item('chair',5.5,.45);item('plant',7.3,3.22)
 item('stair',.4,-4.8,1.2,4.5,3.2,'oak',90)
 roof(-8,-6,-2,4,'lime',.31,.53);roof(-2,1.6,2,4,'lime',.31,.52)
 roof(-2,-6,2,-2,'lime',.24,.13);roof(2,-6,8,4,'lime',.28,.53)
 item('deck',0,5.3,17,2.6,.23,'teak');item('pool',-3.7,7.22,9.5,2.5,.16)
 item('deck',-4,5.97,10,1,.14,'sand',0,-.05)
 for(const i of [0,1,2,3,4])item('path',3.7,6.45+i*.65,2.4,.56,.12,'cement',0,-.05)
 item('screen',5.6,4.49,3.3,.2,3.2,'cedar',0,0,19)
 item('screen',8.39,1.66,4.3,.19,3.2,'teak',90,0,24)
 item('beam',0,4.42,17,.52,.34,'lime',0,2.9)
 for(const x of [-8,-.1,7.94])item('column',x,4.48,.32,.35,3.1,'lime')
 item('bench',-5,5.12,2.8,.56,.4,'linen');item('plant',-7.55,5.2)
 for(const [x,y,h,m] of [[-10,3,5,0],[-10,-4,7,1],[-7,-7,4,1],[-3,-7.8,6,0],[4,-7.3,6.8,1],[7.5,-7.2,5,0],[9.8,-5.4,7.2,1],[10,-.4,4.8,0],[9,6.6,3.6,0],[-9.95,7.42,2.9,1]]){
 tree(x,y,h,m?'leaf':'moss');tree(x-.65,y+.38,h*.5,'spruce')
 }
 for(const x of [-10.1,10.12]){item('deck',x,0,3.1,17,.11,'lawn',0,-.118);for(let i=0;i<14;i++)tree(x+Math.sin(i*45)*.86,i*1.21-8,1.45+i%4*.24,i%2?'moss':'leaf',false,-.52)}
 floor('Private floor',3)
 const [a,b,c,d]=rect(-3,-6,7.95,1.36,'teak')
 glass(a,.725,5.24,2.52);glass(c,.725,5.28,2.72);glass(c,.22,3.73,2.72);glass(b,.5,5.8,2.74);open(d,.75,2.4,'fixed',1.65,.92)
 const part2=wall(2,-6,2,1.36,'lime',.15);open(part2,.38)
 const bathwall=wall(-3,-2.16,2,-2.16,'lime',.15); open(bathwall,.76)
 item('void',.39,-4.8,1.24,4.51,.05,'chalk',-90)
 label(-1,-3,'Landing');label(-1,0,'Bath','tile');label(5,0,'Principal suite');bath(-.6,-.43);bed(5,-3.74)
 item('screen',-1,1.7,3.7,.22,3.02,'cedar',0,0,20)
 item('screen',8.22,-4.5,3,.16,3,'cedar',90,0,17)
 item('deck',2.45,2.6,11.9,2.47,.16,'oak',0,.33)
 item('rail',2.45,3.82,11.85,.055,.96,'glass',0,.48,9)
 item('rail',8.33,2.57,2.54,.055,.96,'glass',90,.48,2)
 item('plant',7.47,2.6,1.36,1.3,1.9,'spruce',0,.49)
 roof(-3,-6,8,1.36,'lime',.36,.69)
 return p
}
function cabin(){
 const {p,rect,wall,glass,open,label,bed,roof,living,tree,item,kitchen,bath}=builder('Pine Cabin',19,16)
 p.description='A compact timber retreat under a single folded roof. The long glass elevation opens onto a low deck in the pines.'
 p.site.mat='lawn';p.site.latitude=51
 const [a,b,c,d]=rect(-5.5,-3.6,5.5,3.6,'cedar')
 glass(c,.33,6.45);open(c,.826,2.34,'sliding',2.82);glass(d,.48,4.7);open(b,.7,2.1,'fixed',1.3,1.12);open(a,.32,2.4,'ribbon',.85,1.42)
 const v=wall(1.8,-3.6,1.8,3.6);open(v,.23);open(v,.68)
 wall(1.8,-.45,5.5,-.45)
 label(0,0,'Great room');label(4,-2,'Bath','slate');label(4,1,'Bedroom')
 kitchen(-3.2,-3);living(-2,1.54);bed(3.64,.95);bath(3.64,-1.98)
 roof(-5.5,-3.6,5.5,3.6,'coal',.21,.76,'gable',30)
 item('deck',0,4.7,12,2.36,.17,'oak')
 item('block',-4,-1,.76,.84,5.8,'brick')
 item('bench',1,5)
 for(let i=0;i<16;i++){const x=i<6?-7.6:i<12?7.55:(i-13.5)*3,y=i<12?i%6*2.26-6:-6.38;tree(x+Math.sin(i)*.68,y,4+i%4,i%2?'leaf':'spruce',true)}
 return p
}
function loft(){
 const {p,floor,wall,rect,glass,open,label,item,dining,living,kitchen,bed,bath,roof}=builder('Foundry Loft',22,17)
 p.description='A masonry shell with a lightweight steel mezzanine. Repeated factory glazing gives the studio a double-height outlook.'
 p.site.mat='cement'
 for(let i=0;i<2;i++){
 if(i)floor('Mezzanine')
 const [n,e,s,w]=rect(-7,-5,7,5,'brick')
 for(let k=0;k<6;k++){glass(s,(k+.5)/6,1.94,2.5,.38);glass(n,(k+.5)/6,1.94,2.5,.38)}
 for(let k=0;k<4;k++){glass(e,(k+.5)/4,k===1&&i?1.36:2.1,2.5,.38);if(!i&&!k)open(w,.125,1.48,'double');else glass(w,(k+.5)/4,2.1,2.5,.38)}
 for(const x of [-4.6,0,4.6]){item('column',x,-.4,.22,.22,3.2,'coal');item('beam',x,0,10,.21,.26,'coal',90,2.94)}
 if(!i){kitchen(1.5,-4.3);dining(3.52,1.86);living(-2.6,2.32);item('stair',-6,-1.86,1.2,4.8,3.2,'walnut');label(1,1,'Studio','cement');item('shelf',-2.5,-4.55,3)}
 else{
 item('void',0,2.28,13.9,5.35);item('void',-6,-2.32,1.22,3.88)
 item('rail',.76,-.52,12.28)
 open(wall(2.33333,-5,2.33333,-.4),.78);wall(2.33333,-.4,7,-.4)
 label(-2,-2,'Bedroom');label(5,-2,'Bath','tile');bed(-1,-3.5);bath(5.1,-2.78)
 roof(-7,-5,7,5,'zinc',.2,.16,'shed',7)
 }
 }
 return p
}
function hillside(){
 const {p,rect,wall,open,glass,item,tree,roof,label,floor,bed,dining,kitchen,living,bath}=builder('Hillside Residence',28,24,-3.2)
 p.description='A stepped home on a south-facing slope. A double-height living space opens toward the valley, below a bridge of bedrooms.'
 p.levels[0].name='Lower ground';p.site.slope=-16;p.site.mat='lawn';p.site.latitude=35
 const [a,b,c]=rect(-7,0,7,8,'cement');open(c,.22,4.8,'sliding',2.64);glass(c,.75,6.12);glass(b,.79,2.8)
 open(wall(0,0,0,8),.72);label(-2,5,'Guest suite');label(3,5,'Family room','tile');living(3.2,5.3);bed(-3.6,3.5)
 const stairs=()=>item('stair',-5.8,3,1.26,4.5,3.2,'teak',180)
 stairs()
 const cut=()=>item('void',-5.8,3,1.32,4.56)
 floor('Garden floor')
 const [n,e,s,w]=rect(-7,-5,7,8,'lime')
 glass(s,.21,5.4);open(s,.5,2.16,'sliding',2.86);glass(s,.774,5.46);glass(e,.63,8.3);glass(w,.7,6);open(n,.36,1.45,'double');glass(n,.68,6.92)
 cut();item('stair',-4.24,3,1.26,4.5,3.2,'teak',180)
 kitchen(2.75,-4.32);dining(2,-.4);living(3.48,5.35);label(1,1,'Living hall','oak')
 const bathwall=wall(-3.4,-5,-3.4,-1.3);open(bathwall,.5);wall(-7,-1.3,-3.4,-1.3)
 bath(-5.16,-3.15);label(-5,-3,'Bath','tile')
 item('deck',0,9.35,15,2.75,.3,'teak',0,-.3)
 item('rail',0,10.67,15,.07,1.04,'glass',0,0,12)
 item('pergola',-3.7,9.29,7.2,2.75,3,'teak')
 for(const x of [-6.85,-.4,6.85])item('column',x,10.51,.32,.32,3.2,'cement',0,-3.2)
 for(const x of [-6,5,6])item('lamp',x,9.7,.35,.35,.77,'coal')
 for(let i=0;i<20;i++){const x=i<10?-10.46:10.46,y=(i%10)*2.2-10;tree(x+Math.sin(i)*1.5,y,3+i%5,i%3?'leaf':'moss',i%2===0,y*Math.tan(-16*Math.PI/180))}
 floor('Bedroom floor')
 const [N,E,S,W]=rect(-7,-5,7,8,'teak')
 glass(S,.52,12.9);glass(E,.68,7.5);glass(N,.16,3.84);glass(N,.5,4.4);glass(N,.84,3.84);glass(W,.68,7.5)
 item('void',-4.24,3,1.32,4.56);item('void',3.4,5,6.8,5.68);item('rail',3.4,2,6.8);item('rail',-.1,5,5.86,.06,1,'coal',90)
 const pts=[-7,-2.5,2.5,7]
 for(let i=0;i<3;i++){const x=(pts[i]+pts[i+1])/2;open(wall(pts[i],-.18,pts[i+1],-.18),.8);if(i)wall(pts[i],-5,pts[i],-.18);label(x,-2,i===1?'Bath':'Bedroom '+(i?2:1),i===1?'tile':'oak');if(i===1)bath(x,-2.86);else bed(x,-3.34)}
 label(-2,2,'Gallery');item('desk',-2,6.53,2.5);item('chair',-2,5.85);item('shelf',-5.44,7.46)
 roof(-7,-5,7,.2,'coal',.23,.5,'shed',12);roof(-7,.5,7,8,'lime',.3,.64)
 return p
}
export const samples=[courtyard,cabin,loft,hillside]
export const titles=['Courtyard House','Pine Cabin','Foundry Loft','Hillside Residence']
