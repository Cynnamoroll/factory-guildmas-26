import * as T from "three";
import type { HearthImages } from "./textures";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Node = T.Object3D;
type Mat = T.Material;
export type XYZ = [number, number, number];
export const tau = Math.PI * 2;

export function place<TNode extends Node>(parent: Node, child: TNode, x = 0, y = 0, z = 0) {
  parent.add(child);
  child.position.set(x, y, z);
  return child;
}

export function group(parent: Node, x = 0, y = 0, z = 0) {
  return place(parent, new T.Group(), x, y, z);
}

export function mesh(parent: Node, geometry: T.BufferGeometry, material: Mat, x = 0, y = 0, z = 0) {
  return place(parent, new T.Mesh(geometry, material), x, y, z);
}

export function box(parent: Node, m: Mat, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
  return mesh(parent, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z);
}

export function oval(parent: Node, mat: Mat, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) {
  const o = mesh(parent, new T.SphereGeometry(1, rx > .25 ? 20 : 10, rx > .25 ? 12 : 7), mat, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
}

export function cylinder(parent: Node, mat: Mat, x: number, y: number, z: number, radius: number, height: number, bottom = radius, sides = 24) {
  return mesh(parent, new T.CylinderGeometry(radius, bottom, height, sides), mat, x, y, z);
}

export function ring(parent: Node, mat: Mat, x: number, y: number, z: number, radius: number, tube: number) {
  return mesh(parent, new T.TorusGeometry(radius, tube, 7, 36), mat, x, y, z);
}

export function pipe(parent: Node, mat: Mat, points: XYZ[], radius: number) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  return mesh(parent, new T.TubeGeometry(path, Math.max(8, points.length * 3), radius, 7), mat);
}

export function arch(parent: Node, mat: Mat, x: number, y: number, z: number, w: number, h: number, depth: number) {
  const s = new T.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.absarc(0, h - r, r, 0, Math.PI, false);
  s.closePath();
  const geo = new T.ExtrudeGeometry(s, { depth, bevelSize: .024, bevelThickness: .02, bevelSegments: 3 });
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / w, pos.getY(i) / h);
  return mesh(parent, geo, mat, x, y, z);
}

export function finish(color: number, roughness = .56, metalness = 0, map: T.Texture | null = null) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, map });
}

export function moonlight(scene:T.Scene, color:number, strength:number, position:XYZ) {
  const light=place(scene,new T.DirectionalLight(color,strength),...position);
  light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:38});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1536,1536);
  light.shadow.radius=3;
  light.shadow.normalBias=.025;
  light.shadow.bias=-.0003;
  light.shadow.autoUpdate=false;
  light.shadow.needsUpdate=true;
}

export function branchSkirt(parent:Node,mat:Mat,r:number,level:number,seed:number,flocked=false) {
  const geo=new T.CylinderGeometry(.07*r,r,r*1.22,104,8,true);
  const pos=geo.getAttribute("position");
  for(let i=0;i<pos.count;i++) {
    const a=Math.atan2(pos.getX(i),pos.getZ(i));
    const t=T.MathUtils.clamp(.5-pos.getY(i)/(r*1.22),0,1);
    const scallop=.087*Math.sin(a*9+seed)+.034*Math.cos(a*17-seed);
    const tip=flocked?0:.06*Math.cos(a*48+seed);
    const radius=r*(.07+t**1.56*(.86 + scallop + tip));
    pos.setXYZ(i,radius*Math.sin(a),r*((1-t)**1.48+scallop*.68+tip),radius*Math.cos(a));
  }
  geo.computeVertexNormals();
  mesh(parent,geo,mat,0,level,0);
}

export function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Join only fixed opaque parts. Keep pivots, glass and pick targets independent.
export function bake(root: T.Group) {
  const batches = new Map<Mat, T.BufferGeometry[]>();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const remove: T.Mesh[] = [];
  root.traverse(child => {
    if (!(child instanceof T.Mesh) || child.material.transparent) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
    geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
    if (!batches.has(child.material)) batches.set(child.material, []);
    batches.get(child.material)!.push(geometry);
    remove.push(child);
  });
  remove.forEach(child => {
    child.removeFromParent();
    child.geometry.dispose();
  });
  batches.forEach((geos, mat) => {
    mesh(root, mergeGeometries(geos), mat);
    geos.forEach(g => g.dispose());
  });
}

export function makeWorkshop(images: HearthImages) {
  function texture(name: keyof HearthImages, repeat = 1) {
    const map = new T.Texture(images[name]);
    map.needsUpdate = true;
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
    map.repeat.setScalar(repeat);
    map.anisotropy = 4;
    return map;
  }
  const halo = paint(128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, a] of [[0, 1], [.1, .77], [.25, .4], [.5, .13], [1, 0]]) gradient.addColorStop(r, `rgba(255,255,255,${a})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  const lamp = new T.MeshBasicMaterial({ color: 0xfff0a6, toneMapped: false });
  const brass = finish(0xf6b859, .27, .74);
  const red = finish(0xb21622, .29, .17);
  const ebony = finish(0x231117, .4, .28);
  const shade = new T.MeshBasicMaterial({ color: 0x0a0303, transparent: true, depthWrite: false, map: paint(128,128,ctx=>{
    const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,"#ffffffef");
    gradient.addColorStop(.46,"#ffffff9e");
    gradient.addColorStop(1,"#ffffff00");
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,128,128);
  }) });
  const wood = texture("walnut");
  function glow(parent: Node, x: number, y: number, z: number, size: number, opacity = .55, color = 0xff8120) {
    const sprite = place(parent, new T.Sprite(new T.SpriteMaterial({
      map: halo, color, blending: T.AdditiveBlending, opacity, depthWrite: false, transparent: true, toneMapped: false,
    })), x, y, z);
    sprite.scale.set(size, size, 1);
    return sprite;
  }
  function shadow(parent: Node, x: number, y: number, z: number, size: number, depth: number) {
    const s = mesh(parent, new T.PlaneGeometry(size, depth), shade, x, y + .004, z);
    s.rotation.x = -Math.PI / 2;
    return s;
  }
  function lantern(parent: Node, x: number, y: number, z: number, scale: number) {
    const g = group(parent, x, y, z);
    g.scale.setScalar(scale);
    cylinder(g, brass, 0, -.31, 0, .26, .09, .2, 6);
    cylinder(g, lamp, 0, 0, 0, .26, .56, .19, 6);
    for (let i = 0; i < 6; i++) {
      const axis = group(g);
      axis.rotation.y = i * tau / 6;
      cylinder(axis, ebony, 0, 0, .23, .024, .63, .024, 6).rotation.x = .12;
    }
    cylinder(g, brass, 0, .31, 0, .31, .065, .33, 6);
    cylinder(g, ebony, 0, .43, 0, .058, .2, .32, 6);
    oval(g, brass, 0, .55, 0, .08);
    ring(g, brass, 0, .67, 0, .105, .024);
    glow(g, 0, 0, .27, 2.6, .84);
    return g;
  }
  function bow(parent: Node, x: number, y: number, z: number, scale: number) {
    const g = group(parent, x, y, z);
    g.scale.setScalar(scale);
    for (const sign of [-1, 1]) {
      pipe(g, red, [[0,0,0],[sign*.35,.24,-.04],[sign*.53,.16,0],[sign*.47,-.05,.03],[0,0,.04]], .075);
      box(g, red, sign*.17, -.23, -.04, .2, .6, .07, .03).rotation.z = sign * .53;
    }
    oval(g, red, 0, 0, .07, .17, .14, .13);
    oval(g, brass, 0, 0, .18, .067);
    return g;
  }
  return {
    bow, lantern, shadow, glow, brass, red, ebony, lamp, halo,
    pine: finish(0x124539,.91), green: finish(0x14805b, .48, .15),
    icing: finish(0xfff3d9), snow: finish(0xe4f0ff, .86),
    forest: texture("pines"), wallpaper: texture("damask"), wrap: texture("wrap"),
    walnut: finish(0xe9d2bf, .56, .05, wood), chocolate: finish(0x8b5342, .61, 0, wood),
    biscuit: finish(0xe6dfd7, .95, 0, texture("biscuit", 1.45)),
    glass: new T.MeshBasicMaterial({ map: texture("light"), toneMapped: false }),
  };
}

export type Workshop = ReturnType<typeof makeWorkshop>;
