import * as T from "three";
import { arch, bake, box, branchSkirt, cylinder, finish, group, mesh, moonlight, oval, pipe, place, ring, tau, type Workshop, type XYZ } from "./workshop";

export const doorCenter = new T.Vector3(-1.05, 1.6, 3.6);

export function makeClearing(w: Workshop) {
  const scene = new T.Scene();
  scene.background = w.forest;
  scene.fog = new T.FogExp2(0x53689e, .016);
  const cottage = group(scene);
  const { biscuit, chocolate, icing, snow, brass, red, green, lamp, walnut, glow } = w;

  scene.add(new T.HemisphereLight(0xa7bdff, 0x715164, .75));
  moonlight(scene,0x8daeff,2.33,[7,11,-6]);
  place(scene, new T.DirectionalLight(0xffd5a2, .54), -4, 6, 5);
  place(scene, new T.PointLight(0xff9343, 9, 8), -.7, 3, 5.2);
  place(scene, new T.PointLight(0xffab54, 7, 6), 4.5, 2, 3.5);

  function sash(parent: T.Group, x: number, y: number, z: number, width: number, height: number) {
    const pane = group(parent, x, y, z);
    arch(pane, icing, 0, -.09, 0, width + .34, height + .28, .09);
    arch(pane, chocolate, 0, -.02, .06, width + .16, height + .12, .12);
    arch(pane, w.glass, 0, 0, .15, width, height, .06);
    box(pane, walnut, 0, height / 2, .24, .055, height, .08);
    for (const f of [.36,.72]) box(pane, walnut, 0, height*f, .24, width, .055, .08);
    box(pane, chocolate, 0, -.09, .16, width+.56, .15, .52, .07);
    oval(pane, snow, 0, .01, .38, width*.64, .1, .15);
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        oval(pane, w.pine, sign*(width*.39 + j*.085), .13+j*.015, .47, .068, .16, .06).rotation.z = sign * (.48 - j*.68);
      }
      oval(pane, red, sign*width*.5, .1, .56, .09);
    }
    glow(pane, 0, height*.5, .31, width * 2.6, .32);
    return pane;
  }

  function gable(x: number, front: number, depth: number, width: number, edge: number, rise: number) {
    const g = group(cottage, x, 0, front);
    const half = width / 2;
    const walls = new T.Shape();
    walls.moveTo(-half, 0);
    walls.lineTo(half, 0);
    walls.lineTo(half, edge);
    walls.lineTo(0, edge + rise);
    walls.lineTo(-half, edge);
    walls.closePath();
    const geo = new T.ExtrudeGeometry(walls, { depth, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 4 });
    const uv = geo.getAttribute("uv");
    for (let i=0; i<uv.count; i++) uv.setXY(i, uv.getX(i)*.47, uv.getY(i)*.47);
    mesh(g, geo, biscuit, 0, 0, -depth);
    const len = Math.hypot(half, rise);
    const angle = Math.atan2(rise, half);
    for (const s of [-1,1]) {
      const roof = group(g, 0, edge + rise);
      roof.rotation.z = -s * angle;
      const mid = s * (len/2 + .19);
      box(roof, chocolate, mid, 0, -depth/2, len+.84, .36, depth+.86, .14);
      box(roof, snow, mid, .22, -depth/2, len+.96, .4, depth+1, .2);
      const n = Math.ceil(len / .43);
      for (let j=0; j<=n; j++) {
        const u = s * (len+.4) * j/n;
        const drip = .19 + .09 * Math.sin(j*3.5 + x) + (j%4 === 0 ? .12 : 0);
        oval(roof, snow, u, .2, .385, .35, .25, .22);
        oval(roof, icing, u, .09, .47, .16, drip, .16).rotation.z = s * angle;
        if (j%2 === 0) {
          oval(roof, lamp, u, -.14, .59, .056);
          glow(roof, u, -.14, .63, .55, .78);
        }
      }
      const wave: XYZ[] = [];
      for (let j = 0; j<=n*4; j++) {
        wave.push([s*len*j/(n*4), -.3-.13*Math.sin(j*Math.PI/4)**2, .19]);
      }
      pipe(roof, icing, wave, .057);
      cylinder(g, icing, s*half, edge/2, .08, .12, edge);
      for (let j=0; j<edge/.31; j++) oval(g, j%2===0 ? red : icing, s*half, j*.31, .16, .105);
    }
    oval(g, snow, 0, edge+rise+.32, -depth/2, .46, .27, depth/2+.63);
    return g;
  }

  const main = gable(-1.22, 1.9, 5.3, 5.4, 3.97, 3.27);
  sash(main, -1.79, .85, .11, 1.02, 1.78);
  const wing = gable(2.92, 2.24, 5, 3.56, 3.09, 2.4);
  for (const x of [-.72,.72]) sash(wing, x, .73, .1, .91, 1.62);
  for (const z of [-1.32,-3.44]) sash(wing, 1.82, .83, z, 1.02, 1.54).rotation.y = Math.PI / 2;
  const porch = gable(doorCenter.x, 3.27, 1.8, 2.48, 2.69, 1.32);
  for (const [g,y,scale] of [[main,5.29,.68],[wing,3.89,.38]] as const) {
    const p = group(g, 0, y, .16);
    p.scale.setScalar(scale);
    cylinder(p, w.glass, 0, 0, .04, .85, .12, .85, 48).rotation.x = Math.PI/2;
    ring(p, chocolate, 0, 0, .12, .87, .14);
    ring(p, icing, 0, 0, .17, 1.03, .11);
    ring(p, brass, 0, 0, .21, .84, .045);
    for (let i=0;i<12;i++) {
      const ray = group(p);
      ray.rotation.z = i*tau/12;
      oval(ray, icing, 0, 1.27, .04, .086);
      if(i%3===0) box(ray, walnut, 0, .43, .15, .086, .88, .11);
    }
    glow(p, 0, 0, .25, 4, .38);
  }
  for (const s of [-1,1]) {
    pipe(main, icing, [[0,4.27,.22],[s*.83,4.13,.22],[s*1.31,4.42,.22],[s*1.23,4.67,.22],[s*1,4.58,.22]], .06);
    pipe(porch, icing, [[0,3.18,.2],[s*.31,3.36,.2],[s*.36,3.18,.2],[0,2.94,.2]], .045);
    w.lantern(porch, s*1.1, 1.93, .47, .76);
  }
  const chimney = group(cottage, .64, 5.54, -.56);
  box(chimney, biscuit, 0, 0, 0, .92, 3.6, 1.06, .1);
  for (const y of [1.16,1.56]) box(chimney, chocolate, 0, y, 0, 1.08, .23, 1.2, .07);
  box(chimney, snow, 0, 1.74, 0, 1.2, .27, 1.31, .13);
  const steam = Array.from({ length: 11 }, () => {
    const smoke = place(scene, new T.Sprite(new T.SpriteMaterial({ color: 0xfce6d3, map: w.halo, transparent: true, depthWrite: false })));
    return smoke;
  });

  arch(porch, icing, 0, .11, .07, 1.89, 2.73, .12);
  arch(porch, chocolate, 0, .13, .17, 1.69, 2.59, .1);
  arch(porch, lamp, 0, .13, .24, 1.54, 2.52, .07);
  const hinge = group(scene, doorCenter.x-.77, .13, 3.64);
  const door = group(hinge, .77);
  arch(door, red, 0, 0, -.015, 1.54, 2.52, .13);
  arch(door, w.pine, 0, .1, .09, 1.32, 2.27, .07);
  for (const x of [-.47,-.235,0,.235,.47]) box(door, green, x, 1.08, .17, .218, 1.9, .037, .017);
  for (const y of [.35,1.88]) box(door, w.pine, 0, y, .24, 1.34, .12, .09, .04);
  oval(door, brass, .56, .97, .31, .107);
  ring(door, w.pine, 0, 1.44, .31, .42, .113);
  for (let i=0;i<28;i++) {
    const leaf = group(door, 0, 1.44, .32);
    leaf.rotation.z = i*tau/28;
    oval(leaf, i%2===0 ? green : w.pine, 0, .43, .06, .08, .195, .07).rotation.z = .8;
    if(i%3===0) oval(leaf, i%2===0 ? red : brass, 0, .415, .15, .065);
  }
  w.bow(door, 0, 1.04, .49, .76);
  const welcome = glow(scene, doorCenter.x, 1.52, 3.67, 5, 0);
  box(porch, walnut, 0, .05, .52, 2.3, .22, 1.1, .1);

  const terrain = new T.PlaneGeometry(90, 26, 100, 60);
  const pos = terrain.getAttribute("position");
  for(let i=0; i<pos.count; i++) {
    const x=pos.getX(i), y=pos.getY(i);
    pos.setZ(i, -.06 - Math.max(0,y-6)*.24 + Math.min(1, Math.max(0, (Math.abs(x)-2)*.22))*(.26*Math.sin(.86*x-.38*y)+.18*Math.cos(y*1.75)+.2));
  }
  terrain.computeVertexNormals();
  mesh(cottage, terrain, finish(0xc8dbfa,.82)).rotation.x=-Math.PI/2;
  w.shadow(cottage, 0, .016, 1.4, 15, 10);
  const stone=finish(0x8a7469,.92);
  for (let i=0; i<14; i++) {
    const z=4.6+i*.68, x=-1.05+.25*i+.42*Math.sin(i*.61);
    oval(cottage, stone, x, -.035, z, .72+.05*Math.sin(i), .089, .29).rotation.y = Math.sin(i)*.16;
    w.shadow(cottage,x,-.05,z,2.23,.91);
    for (const sign of [-1,1]) oval(cottage, snow, x+sign*1.27, -.08, z, .66, .23+.09*Math.cos(i), .61);
    if(i%3===1) {
      const sign=i%2===0?-1:1;
        const post = group(cottage, x+sign*1.45, 0, z);
        cylinder(post, chocolate, 0, .58, 0, .066, 1.26, .11);
        cylinder(post, chocolate, 0, .11, 0, .177, .34, .232);
        w.shadow(post,0,.082,0,1.45,1.21);
        for(const y of [.25,1.04,1.17]) cylinder(post, brass, 0, y, 0, .125, .064);
        w.lantern(post, 0, 1.47, 0, .84);
        oval(post, snow, 0, 1.84, 0, .25, .105);
        place(scene, new T.PointLight(0xff943e, 4.7, 3.7), post.position.x, 1.2, z+.17);
    }
  }
  for(let i=0;i<40;i++) {
    const x=-5+i*.26;
    if(Math.abs(x-doorCenter.x)<1.26) continue;
    oval(cottage, snow, x, .075, x<.26 ? 2.33 : 2.81, .76, .31+.15*Math.cos(x*3), .54);
  }

  function fir(x: number, z: number, height: number) {
    const tree = group(cottage, x, 0, z);
    tree.scale.setScalar(height);
    cylinder(tree, walnut, 0, .36, 0, .015, .73, .039, 9);
    w.shadow(cottage,x,.188,z,height*.65,height*.45);
    for (let k=0;k<11;k++) {
      const r=.266-.018*k;
      const y=.105+k*.078;
      branchSkirt(tree,w.pine,r,y,k+x);
      branchSkirt(tree,snow,r*.95,y+.029,k+x,true);
      for(let j=0;j<4;j++) {
        const a=j*tau/4+k*.833;
        const u=Math.cos(a)*r, v=Math.sin(a)*r;
        oval(tree,lamp,u,y+.012,v,.005);
        glow(tree,u,y+.012,v,.083,.79);
      }
    }
    cylinder(tree,snow,0,.97,0,.003,.15,.046);
  }
  fir(-5.67, 1, 5.8);
  fir(-4.34, 3.75, 2.65);
  fir(5.6, .05, 4.95);
  fir(5.2, 3.6, 2.32);
  fir(-7.3, 7.6, 7.7);
  fir(7.54, 8.5, 7.2);
  bake(cottage);
  bake(door);

  const flakes = new T.BufferGeometry();
  const coords = new Float32Array(1550*3);
  for (let i=0;i<coords.length;i+=3) {
    coords[i]=(Math.random()-.5)*30;
    coords[i+1]=Math.random()*16;
    coords[i+2]=Math.random()*18-4;
  }
  flakes.setAttribute("position", new T.BufferAttribute(coords,3));
  scene.add(new T.Points(flakes, new T.PointsMaterial({ map:w.halo, size:.145, opacity:.86, transparent:true, depthWrite:false })));
  return {
    scene,
    update(t:number, dt:number, opening:number, hover:boolean) {
      hinge.rotation.y = -1.45*opening - (hover ? .075 : 0);
      welcome.material.opacity = opening;
      steam.forEach((p,i)=>{
        const age=(t*.21+i/steam.length)%1;
        p.position.set(.64+age*age*3,7.4+age*3.25,-.5+.21*Math.sin(age*7));
        p.scale.setScalar(.9+age*2);
        p.material.opacity=.35*(1-age);
      });
      if(!dt) return;
      for(let i=0;i<coords.length;i+=3){
        coords[i]+=Math.cos(i+t)*dt*.24;
        coords[i+1]=(coords[i+1]+16-dt*(.38+(i%17)*.039))%16;
      }
      flakes.attributes.position.needsUpdate=true;
    },
  };
}
