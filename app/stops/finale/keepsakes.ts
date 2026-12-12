import * as T from "three";
import { createHeirloomGlobe } from "../../components/HeirloomGlobe";
import { makeCookie, type Role } from "./crew";
import { arch, bake, box, branchSkirt, cylinder, finish, group, mesh, oval, paint, pipe, place, ring, tau, type Workshop } from "./workshop";

export function makeKeepsakes(scene:T.Scene,w:Workshop) {
  const { walnut, brass, ebony, chocolate, red, icing, biscuit, lamp, green, glow, shadow } = w;
  const desk = group(scene,-4.676,0,-.944);
  const reading = group(scene,-1.138,0,-1.778);
  const cocoa = group(scene,-1.448,0,3.506);
  const presents = group(scene,3.825,0,-.666);
  desk.rotation.y=1.003;
  reading.rotation.y=.491;
  cocoa.rotation.y=.117;
  presents.rotation.y=-.328;
  const writing=group(desk), chair=group(reading), table=group(cocoa), tree=group(presents);
  const label=(name:string, detail:string, color="#41170e")=>finish(0xffffff,.83,0,paint(512,256,ctx=>{
    ctx.fillStyle="#ffe5b9";ctx.fillRect(0,0,512,256);
    ctx.strokeStyle="#c38547";ctx.lineWidth=6;ctx.strokeRect(10,10,492,236);
    ctx.textAlign="center";ctx.fillStyle=color;ctx.font="bold 45px Georgia";ctx.fillText(name,256,107,460);
    ctx.font="bold 34px monospace";ctx.fillText(detail,256,172,449);
  }));

  box(writing,walnut,0,1.42,0,3.11,.17,1.595,.063);
  box(writing,brass,0,1.36,0,3.14,.045,1.62,.016);
  for (const s of [-1,1]) {
    box(writing,walnut,s*.726,1.12,.052,1.413,.367,1.39,.041);
    oval(writing,brass,s*.726,1.12,.797,.074);
    for(const z of [-.587,.587]) cylinder(writing,chocolate,s*1.26,.613,z,.097,1.27,.132);
  }
  shadow(writing,0,.027,0,4.53,2.86);
  for(let i=0;i<3;i++) {
    const book = group(writing,-1.078,1.595+i*.146,-.207);
    book.rotation.y=i*.263;
    box(book,icing,0,0,0,.714,.135,.451,.025);
    for(const y of [-.063,.065]) box(book,i%2?red:green,0,y,0,.744,.027,.493);
  }
  w.lantern(writing,-1.095,2.222,-.206,.741);
  const ledger=group(writing,-.616,1.561,.368);
  ledger.rotation.y=-.244;
  ledger.rotation.x=.126;
  box(ledger,chocolate,0,0,0,1.44,.11,.722,.037);
  for(const side of [-1,1]){
    const leaf=group(ledger,side*.338,.083,0);
    leaf.rotation.z=side*.067;
    box(leaf,icing,0,0,0,.686,.041,.643,.017);
    const print=side<0?label("214","merged PRs"):label("1,699","stale issues");
    mesh(leaf,new T.PlaneGeometry(.655,.59),print,0,.023,0).rotation.x=-Math.PI/2;
  }
  pipe(ledger,red,[[0,.105,.031],[0,.094,.31],[.02,-.026,.397]],.022);
  box(writing,chocolate,.626,1.568,.416,1.099,.124,.55,.05);
  for(const x of [.274,.79,.99]) cylinder(writing,brass,x,1.75,.416,.076,.266);
  const lever=group(desk,.789,1.88,.414);
  box(lever,brass,-.179,0,0,.888,.057,.117,.016);
  cylinder(lever,ebony,-.559,.087,0,.123,.102);
  const signal=glow(desk,-1.06,2.235,.056,2.715,.662);
  const conductor=makeCookie(w,desk,"dispatch",.435,1.482,-.224,.889);
  shadow(writing,.435,1.509,-.224,1.19,.677);

  const tartan=finish(0xffffff,.98,0,paint(256,256,ctx=>{
    ctx.fillStyle="#117063";ctx.fillRect(0,0,256,256);
    for(let i=0;i<2;i++) {
      ctx.fillStyle="#0e233589";ctx.fillRect(90,0,107,256);
      ctx.fillStyle="#efb160";ctx.fillRect(37,0,7,256);
      ctx.fillStyle="#bd3735";ctx.fillRect(179,0,9,256);
      ctx.translate(256,0);ctx.rotate(Math.PI/2);
    }
  }));
  tartan.map!.repeat.set(4,6);
  const velvet=finish(0x83112e,.95);
  const seat=group(chair,-1.542,0,-.452);
  seat.rotation.y=.415;
  shadow(seat,0,.023,0,3.816,2.561);
  box(seat,velvet,0,1.405,-.574,1.986,2.39,.635,.303).rotation.x=-.165;
  for(const s of [-1,1]) {
    for(const z of [-.535,.51]) cylinder(seat,chocolate,s*.721,.245,z,.122,.51,.087);
    box(seat,velvet,s*.865,.895,0,.396,1.17,1.746,.191);
    for(let i=0;i<8;i++) oval(seat,brass,s*.866,.607+i*.099,.879,.028);
    for(const y of [1.61,1.986]) oval(seat,brass,s*.396,y,-.277-(y-1.605)*.16,.05);
  }
  box(seat,velvet,0,.606,.145,1.657,.44,1.524,.217);
  box(seat,red,0,.888,.157,1.522,.36,1.33,.173);
  box(seat,tartan,-.337,1.481,-.029,.76,.702,.217,.105).rotation.z=.229;
  box(seat,tartan,-.862,1.47,.333,.46,.095,1.189,.045);
  box(seat,tartan,-.861,.908,.919,.479,1.202,.105,.05);
  for(let i=0;i<8;i++) cylinder(seat,icing,-1.067+i*.059,.251,.915,.019,.143);
  const operator=makeCookie(w,reading,"radio",-1.255,1.044,-.193,.802);
  shadow(seat,0,1.071,.208,1.17,.737);

  shadow(chair,0,.026,0,2.533,1.968);
  cylinder(chair,walnut,0,.974,0,.826,.137);
  cylinder(chair,brass,0,.929,0,.841,.043);
  cylinder(chair,walnut,0,.515,0,.213,.89,.143);
  cylinder(chair,walnut,0,.102,0,.459,.143,.578);
  const radio=group(chair,0,1.056,0);
  arch(radio,walnut,0,0,-.368,1.257,1.372,.701);
  arch(radio,brass,0,.092,.34,1.11,1.167,.027);
  arch(radio,chocolate,0,.121,.356,1.044,1.099,.05);
  for(let j=-4;j<=4;j++) {
    const h=.52-.012*j*j;
    box(radio,ebony,j*.093,.648+h/2,.421,.055,h,.042,.018);
  }
  const scale=new T.MeshBasicMaterial({map:paint(512,136,ctx=>{
    ctx.fillStyle="#ffd176";ctx.fillRect(0,0,512,136);
    ctx.fillStyle="#462014";ctx.font="bold 36px monospace";ctx.fillText("88  92  96  100  104",21,68);
    for(let i=0;i<=40;i++) ctx.fillRect(15+12*i,91,3,i%5===0?37:17);
  }),toneMapped:false});
  box(radio,brass,0,.46,.451,1.001,.275,.061,.026);
  mesh(radio,new T.PlaneGeometry(.932,.223),scale,0,.46,.484);
  for(const x of [-.341,.341]) {
    cylinder(radio,brass,x,.193,.453,.112,.113).rotation.x=Math.PI/2;
    cylinder(radio,ebony,x,.193,.51,.083,.094).rotation.x=Math.PI/2;
  }
  box(radio,chocolate,0,.026,0,1.359,.097,.786,.037);
  const needle=box(reading,red,0,1.517,.498,.023,.215,.014);
  glow(chair,0,1.53,.678,.917,.27);

  shadow(table,0,.031,0,4.485,3.34);
  for(const x of [-1,1]) for(const z of [-.528,.528]) {
    cylinder(table,walnut,x,.404,z,.135,.672,.08);
    oval(table,chocolate,x,.109,z,.164,.109);
    cylinder(table,brass,x,.241,z,.119,.057);
  }
  const top=cylinder(table,walnut,0,.774,0,1.527,.157,1.527,64);
  top.scale.z=.77;
  const trim=cylinder(table,brass,0,.733,0,1.54,.035,1.54,64);
  trim.scale.z=.77;
  shadow(table,-.387,.854,0,2.308,1.988);
  const globe=createHeirloomGlobe();
  place(cocoa,globe.group,-.387,.858,0).scale.setScalar(.749);
  const baker=makeCookie(w,cocoa,"village",.808,.837,-.067,.739);
  shadow(table,.782,.854,-.064,1.13,.813);
  shadow(table,.713,.854,.556,.974,.643);
  cylinder(table,icing,.713,.886,.556,.311,.046);
  cylinder(table,red,.713,1.077,.556,.197,.366,.155);
  ring(table,red,.908,1.087,.556,.118,.039);
  cylinder(table,chocolate,.713,1.263,.556,.185,.01);
  for(let j=0;j<3;j++) box(table,icing,.604+.088*j,1.288,.556+.057*Math.sin(4*j),.085,.076,.093,.023);
  const steam=Array.from({length:4},()=>glow(cocoa,.722,1.341,.566,.213,.131,0xffedda));

  shadow(tree,0,.017,0,4,3);
  cylinder(tree,walnut,.151,.748,-.883,.193,1.368);
  const boughs=group(tree,.15,0,-.883);
  for(let k=0;k<9;k++) {
    const r=1.394-k*.117,y=1.02+k*.418;
    branchSkirt(boughs,w.pine,r,y,k);
    for(let j=0;j<13;j++) {
      const axis=group(tree,.15,y,-.883);
      axis.rotation.y=j*tau/13+.411*k;
      oval(axis,lamp,0,.052+.116*Math.sin(2*j+k),r*.973,.031);
      glow(axis,0,.051+.116*Math.sin(2*j+k),r,.426,.928);
      if(j%3===0) oval(axis,(j+k)%2?red:brass,0,-.057,r*.985,.095);
    }
  }
  const star=new T.Shape();
  for(let j=0;j<10;j++) {
    const a=tau*j/10,r=j%2?.163:.37;
    star.lineTo(Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  mesh(tree,new T.ExtrudeGeometry(star,{depth:.077,bevelSize:.027,bevelThickness:.027,bevelSegments:2}),brass,.15,5.101,-.906);
  glow(tree,.15,5.103,-.74,1.28,.72);

  const parcel=group(tree,-.387,.117,.448);
  shadow(tree,-.375,.038,.379,2.603,2.048);
  const paperMap=paint(256,256,ctx=>{
    ctx.fillStyle="#355848";ctx.fillRect(0,0,256,256);
    for(let i=0;i<256;i+=3){
      ctx.fillStyle="#f8eac936";ctx.fillRect(i,0,1,256);
      ctx.fillStyle="#0c1e2252";ctx.fillRect(0,i,256,1);
    }
    ctx.fillStyle="#edc079";
    for(let i=0;i<4;i++)for(let j=0;j<4;j++) {
      ctx.save();ctx.translate(i*64+16+22*(j%2),j*64+32);ctx.rotate(.78);ctx.fillRect(-2,-2,4,4);ctx.restore();
    }
  });
  box(parcel,finish(0xffffff,.91,0,paperMap),0,.498,0,1.582,1.051,1.117,.032);
  const wrap=new T.TextureLoader().load("/parcel/stag.webp");
  wrap.colorSpace=T.SRGBColorSpace;
  box(parcel,finish(0xffffff,.85,0,wrap),0,.937,0,1.628,.189,1.153,.017);
  box(parcel,red,0,.498,0,.262,1.085,1.167,.028);
  box(parcel,red,0,.498,0,1.648,1.093,.209,.021);
  box(parcel,brass,0,.5,.587,.046,1.072,.018);
  w.bow(parcel,0,1.104,.191,1.156);
  mesh(parcel,new T.PlaneGeometry(.764,.376),label("BAY 05","OMARCHY #16481"),.318,.646,.621).rotation.z=-.178;
  cylinder(parcel,red,-.289,.338,.591,.167,.068).rotation.x=Math.PI/2;
  ring(parcel,brass,-.289,.339,.639,.119,.012);
  pipe(parcel,brass,[[-.347,.361,.647],[-.311,.401,.647],[-.289,.369,.647],[-.245,.404,.647],[-.233,.364,.647],[-.285,.282,.647],[-.347,.361,.647]],.012);
  for(let i=0;i<2;i++) {
    const paper=group(tree,1.325+i*.273,.971,-.355);
    paper.rotation.z=-.44+i*.24;
    cylinder(paper,i?green:red,0,0,0,.108,1.986);
    for(let j=0;j<6;j++) cylinder(paper,brass,0,.838-j*.31,0,.111,.056);
  }
  const courier=makeCookie(w,presents,"parcel",1.015,.04,1.006,.859);
  shadow(tree,.77,.017,.938,1.164,.636);
  const sparks=Array.from({length:12},()=>glow(presents,0,.719,1.174,.153,0,0xffec86));
  for(const set of [writing,chair,table,tree]) bake(set);
  const reactions:Record<Role,number>={dispatch:0,radio:0,village:0,parcel:0};
  return {
    sets: {dispatch:desk,radio:reading,village:cocoa,parcel:presents},
    trigger(role:Role) {
      reactions[role]=1;
      if(role==="village") globe.shake();
    },
    update(time:number,dt:number,reduced:boolean) {
      globe.update(dt,reduced);
      conductor(time,reactions.dispatch,reduced);
      operator(time,reactions.radio,reduced);
      baker(time,reactions.village,reduced);
      courier(time,reactions.parcel,reduced);
      const pulse=Math.sin(6*Math.PI*reactions.dispatch)**2;
      lever.rotation.z=reduced ? 0 : .185*pulse;
      signal.material.opacity=.5+.484*pulse;
      needle.position.x=.31*Math.sin(time*.745+tau*reactions.radio);
      steam.forEach((p,i)=>{
        const life=(time*.452+i*.25)%1;
        p.position.y=1.331+.601*life;
        p.position.x=.72+.06*Math.cos(7*life);
        p.material.opacity=.222*(1-life);
      });
      sparks.forEach((p,i)=>{
        const r=1-reactions.parcel;
        p.position.set(-.677+.784*Math.sin(i*tau/12)*r,.479+1.33*r+.493*Math.cos(i*tau/12)*r,1.176);
        p.material.opacity=reduced?0:Math.sin(Math.PI*r);
      });
      for(const key of Object.keys(reactions) as Role[]) reactions[key]=Math.max(0,reactions[key]-dt*.5);
    },
    dispose(){
      globe.group.removeFromParent();
      globe.dispose();
    },
  };
}
