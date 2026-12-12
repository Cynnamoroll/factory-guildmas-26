import * as T from "three";
import { createBrandOrnament3D, type BrandOrnamentKind } from "../../components/three-ornaments";
import { arch, bake, box, cylinder, finish, group, mesh, moonlight, oval, paint, pipe, place, ring, tau, type Workshop, type XYZ } from "./workshop";

export const gifts: BrandOrnamentKind[] = ["vercel","factory","e2e","omarchy"];

export function makeHearth(w:Workshop) {
  const scene = new T.Scene();
  const room=group(scene);
  const { brass, red, glow, walnut, chocolate, biscuit, icing, pine, lamp } = w;
  scene.background = new T.Color(0x271110);
  scene.add(new T.HemisphereLight(0xffe9d9,0xffaf89,.495));
  moonlight(scene,0xffdbac,1.34,[-4,8,7]);
  place(scene, new T.PointLight(0xaacedf,7,7),-4.81,3.76,-1.18);
  place(scene, new T.PointLight(0xffbd74,6,6),-3.72,2.68,.87);
  place(scene, new T.PointLight(0xffbd74,8,7),2.42,3.01,1.16);
  const firelight=place(scene,new T.PointLight(0xff9129,14,7),1.08,1.25,-2.53);
  const wall=finish(0x745745,.93,0,w.wallpaper);
  wall.map!.repeat.set(5,2);
  for(let i=0;i<25;i++) {
    box(room,walnut,0,-.107,i*.75-5,18,.2,.748,.025);
  }
  for(const side of [-1,0,1]){
    const panel=group(room,side*7,0,side===0?-4.5:3);
    panel.rotation.y= -side*Math.PI/2;
    box(panel,wall,0,5.4,0,16,12,.24);
    const scallop:XYZ[]=[];
    for(let j=0;j<=160;j++) scallop.push([-8+j*.1,5.73-.18*Math.abs(Math.sin(j*Math.PI/6)),.29]);
    pipe(panel,icing,scallop,.042);
    for(let i=-13;i<=13;i++) box(panel,biscuit,i*.574,1,.137,.555,2,.18,.038);
    for(const y of [.21,2.04,5.87,6.68]){
      box(panel,chocolate,0,y,.26,16,.25,.33,.038);
      box(panel,icing,0,y+.122,.417,16,.075,.09,.028);
    }
    for(let j=-2;j<=2;j++) box(panel,walnut,j*3.16,4,.18,.26,8,.33,.045);
  }
  box(room,walnut,0,7.1,-1,15,.4,8);
  for(let i=-3;i<=3;i++) box(room,chocolate,i*2,6.83,-1,.22,.36,8,.045);
  const windowFrame=group(room,-5.388,1.63,-1.524);
  windowFrame.rotation.y=.91;
  box(windowFrame,biscuit,0,1.62,-.34,5.51,7.62,.283);
  box(windowFrame,chocolate,0,1.79,0,3.62,3.89,.26,.122);
  const frosted=w.forest.clone();
  frosted.repeat.set(.5,1);
  frosted.offset.set(.25,0);
  mesh(windowFrame,new T.PlaneGeometry(3.25,3.53),new T.MeshBasicMaterial({map:frosted,toneMapped:false}),0,1.8,.14);
  for(const x of [-1.61,-.56,.56,1.61]) box(windowFrame,walnut,x,1.78,.19,.086,3.58,.09);
  for(const y of [.06,1.17,2.38,3.52]) box(windowFrame,walnut,0,y,.19,3.28,.09,.09);
  box(windowFrame,icing,0,-.06,.18,3.76,.17,.51,.08);
  for(const s of [-1,1]) {
    for(let i=0; i<6; i++) {
      const pleat=group(windowFrame,s*(1.43+.087*i),1.8,.31+.048*(i%2));
      oval(pleat, red,0,1.04,0,.144,1.16,.131).rotation.z=.32*s;
      oval(pleat,red,s*.16,-.92,0,.13,1.41,.12).rotation.z=-.167*s;
      oval(pleat,brass,s*.29,.033,.015,.127,.073,.151);
    }
  }

  const mantel=group(room,1.08,0,-4);
  w.shadow(room,1.08,.006,-2.91,5.58,1.913);
  box(mantel,biscuit,0,3.62,0,2.96,6.88,.65,.12);
  arch(mantel,chocolate,0,.09,.33,2.69,2.64,.18);
  arch(mantel,w.ebony,0,.125,.52,2.24,2.41,.09);
  for(let i=0; i<15; i++) {
    const spoke= group(mantel,0,1.414,.58);
    spoke.rotation.z= (i-7)*.218;
    box(spoke,biscuit,0,1.3,0,.272,.45,.24,.064);
    oval(spoke,icing,0,1.31,.134,.062);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) box(mantel,biscuit,s*1.31,.23+i*.264,.567,.44,.253,.28,.042);
    cylinder(mantel,brass,s*.893,.505,1.11,.05,.84);
    oval(mantel,brass,s*.893,.966,1.11,.105);
  }
  box(mantel,chocolate,0,.113,.691,3.39,.26,1.37,.106);
  box(mantel,walnut,0,2.913,.54,3.59,.23,.89,.073);
  box(mantel,icing,0,3.067,.526,3.63,.12,.9,.059);
  for(let i=-4;i<=4;i++) oval(mantel,icing,i*.397,3.022,.978,.222,.12+.04*Math.sin(i),.099);
  ring(mantel,brass,0,4.61,.345,.805,.076);
  cylinder(mantel,icing,0,4.61,.358,.76,.064,.76,48).rotation.x=Math.PI/2;
  for(let i=0;i<12;i++) {
    const hand=group(mantel,0,4.61,.409);
    hand.rotation.z=i*tau/12;
    box(hand,chocolate,0,.646,0,.038,i%3===0?.151:.087,.04);
  }
  for(const [a,h] of [[1,.445],[-.995,.571]]) {
    const hand=group(mantel,0,4.61,.465);
    hand.rotation.z=a;
    box(hand,w.ebony,0,h/2,0,.061,h,.049,.024);
  }
  oval(mantel,brass,0,4.61,.505,.095);
  for(let i=-2;i<=2;i++) cylinder(mantel,chocolate,0,.46+.09*Math.cos(i),.91+i*.087,.151,1.61).rotation.z=Math.PI/2+.274*Math.sin(i);
  for(const side of [-1,1]) {
    const candle=group(mantel,side*1.27,3.21,.605);
    cylinder(candle,brass,0,.041,0,.134,.22,.211);
    cylinder(candle,icing,0,.369,0,.109,.462);
    oval(candle,lamp,0,.712,0,.057,.144);
    glow(candle,0,.704,.037,1.087,.78);
  }
  for(let i=0;i<=32;i++) {
    const x=(i-16)*.105,y=3.174+.055*Math.cos(4*x);
    oval(mantel,pine,x,y,.952,.107,.186,.122).rotation.z=1.05*Math.sin(i*2);
    if(i%3===0) oval(mantel,red,x,y,1.068,.079);
    if(i%4===0) {
      oval(mantel,lamp,x,y+.065,1.129,.033);
      glow(mantel,x,y+.065,1.152,.411,.777);
    }
  }
  for(const y of [.36,.55,.76]) box(mantel,w.ebony,0,y,1.22,1.89,.046,.041);
  const flameColor=new T.MeshBasicMaterial({toneMapped:false,transparent:true,depthWrite:false,side:T.DoubleSide,map:paint(96,192,ctx=>{
    const gradient=ctx.createLinearGradient(0,0,0,192);
    gradient.addColorStop(0,"#ff531800");gradient.addColorStop(.38,"#ff8723da");gradient.addColorStop(.69,"#ffeb74");gradient.addColorStop(1,"#fff2a6");
    ctx.fillStyle=gradient;
    ctx.beginPath();ctx.moveTo(43,188);ctx.bezierCurveTo(-30,166,61,59,30,0);
    ctx.bezierCurveTo(106,94,41,108,86,144);ctx.quadraticCurveTo(101,188,43,188);ctx.fill();
  })});
  const flames=Array.from({length:11},(_,i)=>{
    const flame=group(scene,1.08+(i-5)*.13,.446,-3.089+.117*Math.cos(i*4));
    mesh(flame,new T.PlaneGeometry(.455,1.112),flameColor,0,.703,-.014);
    return flame;
  });
  glow(room,1.08,1.041,-2.69,4.62,.72);
  const garland:XYZ[]=[];
  for(let i=0;i<=100;i++) {
    const x=(i-50)*.107;
    const y=5.72+.39*Math.cos(x*1.04);
    garland.push([x,y,-1.592]);
    oval(room,pine,x,y,-1.592,.093,.309,.15).rotation.z=.64*Math.sin(i*5);
    if(i%4===0) {
      oval(room,lamp,x,y-.086,-1.412,.052);
      glow(room,x,y-.098,-1.41,.693,.74);
    }
  }
  pipe(room,pine,garland,.136);

  const rugMap=paint(768,768,ctx=>{
    ctx.fillStyle="#712c22";
    ctx.fillRect(0,0,768,768);
    ctx.lineWidth=8;
    for(let r=4;r<=384;r+=7) {
      ctx.strokeStyle=r<198?"#85382e":r<254?"#984039":r<297?"#624031":r<325?"#ac744a":r<354?"#334336":"#86291b";
      ctx.beginPath();ctx.arc(384,384,r,0,tau);ctx.stroke();
      for(let j=0;j<Math.floor(tau*r/6);j++) {
        const a=j/r*6;
        ctx.save();ctx.translate(384+r*Math.sin(a),384+r*Math.cos(a));ctx.rotate(-a+(r%2?.685:-.685));
        ctx.fillStyle=j%2?"#2f150b4f":"#ffd5a84a";ctx.fillRect(-1,-4,2,8);ctx.restore();
      }
    }
  });
  const rug=mesh(room,new T.CircleGeometry(3.75,80),finish(0xffffff,.92,0,rugMap),0,.012,.252);
  rug.rotation.x=-Math.PI/2;
  rug.scale.y=.81;
  const exit=group(room,6.4,0,1.66);
  exit.rotation.y=-1.12;
  arch(exit,icing,0,0,0,2.12,3.8,.092);
  arch(exit,pine,0,0,.081,1.85,3.631,.091);
  ring(exit,brass,0,2.45,.214,.464,.056);
  cylinder(exit,new T.MeshBasicMaterial({map:frosted}),0,2.45,.188,.445,.055).rotation.x=Math.PI/2;
  oval(exit,brass,.694,1.515,.277,.133);
  bake(room);

  const ornaments = gifts.map((id,i)=>{
    const x=[-4.47,-3.18,-2.086,2.56][i];
    const start=5.72+.39*Math.cos(x*1.04);
    const ornament=place(scene,createBrandOrnament3D(id,{scale:.576,stringLength:.53}),x,start-.669,-1.433);
    return {id,ornament};
  });
  return {
    scene, ornaments,
    update(time:number) {
      firelight.intensity=13+1.66*Math.sin(time*7)+1.26*Math.cos(time*13);
      flames.forEach((p,i)=>{
        p.rotation.z=.168*Math.sin(time*4.1+i);
        p.scale.y=.63+.53*Math.sin(i*3.122+time*4.9)**2+.54*Math.sin(i*tau/20);
      });
      ornaments.forEach(({ornament},i)=>ornament.rotation.z=.06*Math.sin(time*1.32+i));
    },
  };
}
