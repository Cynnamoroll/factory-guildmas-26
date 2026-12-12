import * as T from "three";
import { bake, box, cylinder, group, mesh, oval, pipe, ring, type Workshop } from "./workshop";

export const crew = ["dispatch", "radio", "village", "parcel"] as const;
export type Role = typeof crew[number];

export function makeCookie(w: Workshop, parent: T.Group, role: Role, x:number, y:number, z:number, size:number) {
  const { icing, red, brass, chocolate, ebony, green, biscuit } = w;
  const pivot = group(parent,x,y,z);
  pivot.scale.setScalar(size);
  pivot.rotation.y=role==="village"?-.367:role==="parcel"?-.356:role==="dispatch"?-.285:.187;
  const body = group(pivot);
  const dough = new T.Shape();
  dough.moveTo(-.21,.92);
  const holding=role==="dispatch"||role==="radio";
  if(holding) {
    dough.bezierCurveTo(-.56,1.319,-.739,1.113,-.558,.865);
    dough.quadraticCurveTo(-.392,.681,-.23,.68);
  } else {
    dough.bezierCurveTo(-.44,1.11,-.67,.89,-.48,.72);
    dough.quadraticCurveTo(-.38,.63,-.23,.68);
  }
  dough.lineTo(-.33,.26);
  dough.bezierCurveTo(-.41,.04,-.12,-.04,-.065,.16);
  dough.quadraticCurveTo(0,.36,.065,.16);
  dough.bezierCurveTo(.12,-.04,.41,.04,.33,.26);
  dough.lineTo(.23,.68);
  if(role==="radio") dough.bezierCurveTo(.741,.692,.76,1.453,.301,.965);
  else if(role==="parcel" || role==="village") dough.bezierCurveTo(.482,.273,.773,.734,.36,.99);
  else dough.bezierCurveTo(.51,.55,.72,.98,.36,.99);
  dough.lineTo(.14,.93);
  dough.closePath();
  mesh(body,new T.ExtrudeGeometry(dough,{depth:.14,bevelSize:.041,bevelThickness:.034,bevelSegments:4,curveSegments:10}),biscuit,0,0,-.08);
  const head = group(pivot,0,1.27,0);
  const features = group(head);
  cylinder(features,biscuit,0,0,0,.376,.2).rotation.x = Math.PI/2;
  ring(features,biscuit,0,0,.035,.34,.075);
  ring(features,icing,0,0,.104,.343,.018);
  const eyes=group(head,0,.025,.104);
  for(const sign of [-1,1]) {
    oval(eyes,ebony,sign*.14,0,.018,.045,.061,.039);
    oval(eyes,icing,sign*.145,.022,.052,.014);
    oval(features,red,sign*.237,-.067,.11,.052,.036,.017);
    pipe(body,icing,[[sign*.107,.19,.102],[sign*.17,.245,.104],[sign*.23,.213,.105],[sign*.34,.262,.105]],.022);
    const cuff=group(body,sign*.403,.832,0);
    if((sign<0&&holding)||role==="radio") {
      cuff.position.y+=.073;
      cuff.rotation.z=sign*.637;
    } else if(sign>0&&role!=="dispatch") {
      cuff.position.y-=.146;
      cuff.rotation.z=-.54;
    }
    pipe(cuff,icing,[[0,-.115,.101],[.036,.001,.106],[-.018,.051,.106],[0,.158,.106]],.023);
  }
  pipe(features,chocolate,[[-.128,-.091,.111],[-.046,-.153,.112],[.033,-.155,.112],[.124,-.1,.111]],.022);
  for(const y of [.45,.655]) oval(body,role==="parcel"?green:red,0,y,.113,.058,.057,.043);
  w.bow(body,0,.901,.147,.33);
  if(role==="dispatch") {
    cylinder(features,w.pine,0,.364,0,.439,.175,.33);
    cylinder(features,brass,0,.289,0,.376,.041);
    oval(features,ebony,0,.245,.142,.375,.048,.207);
    oval(features,brass,0,.37,.377,.071,.071,.027);
    w.lantern(body,-.599,.784,.15,.413);
  } else if(role==="radio") {
    for(const sign of [-1,1]) {
      oval(body,biscuit,sign*.214,.158,.277,.154,.143,.355).rotation.x=.194;
      pipe(body,icing,[[sign*.083,.174,.445],[sign*.164,.252,.457],[sign*.215,.216,.474],[sign*.306,.226,.45]],.023);
    }
    pipe(features,ebony,[[-.44,.03,0],[-.36,.34,0],[0,.472,0],[.36,.34,0],[.44,.03,0]],.049);
    for(const sign of [-1,1]) {
      oval(features,ebony,sign*.421,.003,0,.103,.18,.128);
      oval(features,brass,sign*.46,0,.065,.074,.144,.097);
    }
    pipe(features,ebony,[[.45,-.05,.1],[.385,-.215,.171],[.201,-.204,.216]],.014);
    oval(features,ebony,.191,-.207,.216,.066,.043,.037);
  } else if(role==="village") {
    box(features,icing,0,.35,.02,.653,.222,.34,.074);
    for(let i=-1;i<=1;i++) oval(features,icing,i*.242,.499-.075*Math.abs(i),0,.216,.21,.173);
    pipe(body,icing,[[-.274,.44,.103],[0,.387,.105],[.274,.44,.103]],.026);
    box(body,icing,-.14,.308,.1,.144,.207,.064,.027).rotation.z=-.58;
    pipe(body,w.walnut,[[.382,.547,.094],[.283,.497,.506],[.074,.47,.858]],.038);
    oval(body,w.walnut,.448,.559,.079,.094,.113,.064);
  } else {
    oval(body,biscuit,-.537,1.043,.026,.125,.328,.099).rotation.z=.63;
    pipe(body,icing,[[-.513,1.171,.118],[-.606,1.161,.123],[-.659,1.093,.124]],.024);
    oval(features,green,0,.336,0,.363,.193,.23);
    oval(features,icing,0,.249,.111,.401,.078,.156);
    oval(features,icing,.276,.509,0,.104);
    box(body,chocolate,0,.666,.166,.073,.897,.043,.018).rotation.z=.71;
    box(body,w.walnut,.275,.394,.211,.407,.323,.14,.054);
    box(body,w.biscuit,.27,.434,.29,.421,.167,.042,.018);
    oval(body,brass,.27,.376,.327,.042);
  }
  bake(features);
  bake(body);
  const tilt=role==="parcel"?.278:role==="village"?.078:role==="dispatch"?-.084:0;
  if(role==="radio") pivot.rotation.x=-.235;
  return (time:number, reaction:number, still:boolean) => {
    if(still) {
      eyes.scale.y = 1;
      head.rotation.z = head.rotation.y = 0;
      pivot.rotation.z = tilt;
      pivot.position.y = y;
      return;
    }
    const t=time+crew.indexOf(role)*1.83;
    eyes.scale.y=.085+.915*Math.min(1,Math.abs(Math.sin(t*.777))*15);
    head.rotation.y=.14*Math.sin(t*.82);
    head.rotation.z=.085*Math.cos(t*1.1);
    const bounce= Math.sin(reaction*5*Math.PI)*reaction;
    pivot.rotation.z=tilt;
    if(role==="dispatch") pivot.rotation.z+=.165*bounce;
    if(role==="radio") head.rotation.z+=.103*Math.sin(t*3.6)+.21*bounce;
    if(role==="village") pivot.position.y=y+.145*Math.abs(bounce);
    if(role==="parcel") pivot.rotation.z+=.08*bounce;
  };
}
