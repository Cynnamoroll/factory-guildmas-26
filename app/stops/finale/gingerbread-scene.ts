import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { BrandOrnamentKind } from "../../components/three-ornaments";
import { makeWorkshop, type XYZ } from "./workshop";
import { doorCenter, makeClearing } from "./clearing";
import { makeHearth } from "./hearth";
import { makeKeepsakes } from "./keepsakes";
import { crew, type Role } from "./crew";
import type { HearthImages } from "./textures";

export type Exhibit = Role | BrandOrnamentKind;
export type View = Exhibit | "exterior" | "interior";
interface Projection {
  eye: T.Vector3;
  target: T.Vector3;
  shift: number;
  lift: number;
  fov: number;
}

const vec = (...xyz:XYZ) => new T.Vector3(...xyz);
const lerp = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
const ease = (t:number) => t*t*(3-2*t);

function mix(a:Projection,b:Projection,t:number):Projection {
  return {
    eye:a.eye.clone().lerp(b.eye,t),
    target:a.target.clone().lerp(b.target,t),
    shift:lerp(a.shift,b.shift,t),
    lift:lerp(a.lift,b.lift,t),
    fov:lerp(a.fov,b.fov,t),
  };
}

interface SceneEvents {
  choose: (view: View) => void;
  arrive: (view: "interior" | "exterior") => void;
  ready: () => void;
  fail: () => void;
}

export function mountGingerbreadScene(
  canvas: HTMLCanvasElement,
  marker: HTMLElement,
  images: HearthImages,
  events: SceneEvents,
) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const camera = new T.PerspectiveCamera(38,1,.045,90);
  const environment = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(environment,.037);
  environment.dispose();
  pmrem.dispose();
  const w=makeWorkshop(images);
  const outside=makeClearing(w);
  const inside=makeHearth(w);
  const keepsakes=makeKeepsakes(inside.scene,w);
  for (const scene of [outside.scene,inside.scene]) {
    scene.environment=reflection.texture;
    scene.environmentIntensity=.234;
    scene.traverse(node=>{
      if(node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial) {
        node.receiveShadow=true;
        node.castShadow=scene===outside.scene;
      }
    });
  }
  for(const set of Object.values(keepsakes.sets)) set.traverse(node=>{
    if(node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial && !node.material.transparent) node.castShadow=true;
  });
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let aspect=1, portrait=false;
  let view:View="exterior";
  let transition:{from:Projection;start:number}|null=null;
  let door:{outside:Projection;inside:Projection;progress:number;last:number}|null=null;
  let hover:View|null=null, focus:View|null=null;
  let orbit=0, elevation=0;
  let current:Projection;
  const ray=new T.Raycaster();
  const hits:{view:View;bounds:T.Box3}[]=[];
  const addHit=(view:View,origin:T.Vector3,w:number,h:number,d:number)=>{
    const bounds=new T.Box3().setFromCenterAndSize(origin,vec(w,h,d));
    hits.push({view,bounds});
    return bounds;
  };
  addHit("interior",doorCenter,2.21,3.07,.67);
  addHit("exterior",vec(6.4,1.8,1.66),.51,3.7,1.91);
  addHit("dispatch",vec(-4.59,2.18,-.866),3,2.12,1.7);
  addHit("radio",vec(-1.974,1.64,-1.592),2.967,1.94,1.46);
  const globeHit=addHit("village",vec(-1.448,1.78,3.506),2.89,2.14,1.58);
  addHit("parcel",vec(3.69,.97,-.097),2.89,1.92,1.99);
  for(const {id,ornament} of inside.ornaments) addHit(id,ornament.position,.975,1.08,.94);

  function pose(key:View):Projection {
    const offset=portrait?0:.162;
    function frame(eye:XYZ,target:XYZ,height:number,width:number,shift=offset,lift=0) {
      const distance=vec(...eye).distanceTo(vec(...target));
      const fov=2*Math.atan(Math.max(height,width/aspect)/(2*distance))*180/Math.PI;
      return {eye:vec(...eye),target:vec(...target),fov,shift,lift};
    }
    switch(key) {
      case "exterior":return frame([5.5,5.07,17.4],[.18,3.05,1.3],10.44,portrait?12.26:19.567,offset,portrait?.017:.02);
      case "interior":return portrait
        ? frame([.28,7.18,10.389],[0,1.72,.593],8.28,10.844,0,.016)
        : frame([1.02,5.324,10.824],[-.13,2.145,.287],7.934,12.312,0,.019);
      case "dispatch":return frame([-2.662,3.58,1.943],[-4.6,2.2,-.944],3.42,portrait?3.672:5.927,offset,portrait?-.023:0);
      case "radio":return frame([-.479,2.761,1.947],[-1.977,1.672,-1.652],3.277,portrait?3.717:5.58,offset,portrait?-.023:0);
      case "village":{
        const p=keepsakes.sets.village.position;
        return frame([p.x+.825,2.594,p.z+4.254],[p.x,1.76,p.z],3.21,portrait?3.31:4.934,offset,portrait?-.013:0);
      }
      case "parcel":return frame([2.234,2.047,3.913],[3.59,1.087,-.057],3.196,portrait?3.274:5.39,offset,portrait?-.019:0);
      default:{
        const obj=inside.ornaments.find(o=>o.id===key)!.ornament.position;
        return frame([obj.x,obj.y+.145,obj.z+2.316],[obj.x,obj.y,obj.z],1.715,portrait?1.478:2.694,offset,portrait?-.065:0);
      }
    }
  }

  let resizePending=true;
  function resize() {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
    renderer.setSize(width,height,false);
    aspect=width/height;
    portrait=aspect<1.05;
    const close=aspect<.735;
    const coffee=keepsakes.sets.village;
    coffee.position.set(close?-.594:-1.448,0,close?5.014:3.506);
    globeHit.setFromCenterAndSize(coffee.position.clone().add(vec(0,1.78,0)),vec(2.89,2.14,1.58));
    inside.scene.traverse(node=>{
      if(node instanceof T.DirectionalLight) node.shadow.needsUpdate=true;
    });
    w.forest.repeat.set(Math.min(1,aspect/2),Math.min(1,2/aspect));
    w.forest.offset.set((1-w.forest.repeat.x)/2,(1-w.forest.repeat.y)/2);
    resizePending=false;
    if(door) {
      door.outside=pose("exterior");
      door.inside=pose("interior");
    }
  }
  // setSize clears WebGL's drawing buffer, so resize only immediately before a draw.
  const observer=new ResizeObserver(()=>{
    resizePending=true;
    invalidate();
  });
  observer.observe(canvas);

  function select(next:View) {
    invalidate();
    if(next!==view) {
      const crossing=next==="exterior" || view==="exterior";
      const now=performance.now();
      if(crossing) {
        door ??= {
          outside:view==="exterior" ? current : pose("exterior"),
          inside:view==="exterior" ? pose("interior") : current,
          progress:view==="exterior"?0:1,
          last:now,
        };
      }
      transition=crossing || motion.matches ? null : {start:now,from:current};
      view=next;
      hover=focus=null;
      canvas.style.cursor="grab";
      orbit=elevation=0;
    }
    if(crew.some(id=>id===next)) keepsakes.trigger(next as Role);
  }

  function canPick() {
    return ready && (!door || (view==="interior" && door.progress>.818) || (view==="exterior" && door.progress<.169));
  }
  function pick(e:{clientX:number;clientY:number}) {
    if(!canPick()) return;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height),camera);
    let nearest=Infinity;
    let result:View|undefined;
    for(const hit of hits) {
      if((view==="exterior")!==(hit.view==="interior")) continue;
      const point=ray.ray.intersectBox(hit.bounds,new T.Vector3());
      if(!point) continue;
      const distance=point.distanceTo(camera.position);
      if(distance<nearest) {
        nearest=distance;
        result=hit.view;
      }
    }
    return result;
  }
  const projected=new T.Vector3();
  function drawMarker() {
    const hit=hits.find(item=>item.view===(focus??hover));
    if(!hit || !canPick()) {
      marker.hidden=true;
      return;
    }
    hit.bounds.getCenter(projected).project(camera);
    marker.hidden=projected.z>1 || projected.z < -1;
    marker.style.left=`${50+projected.x*50}%`;
    marker.style.top=`${50-projected.y*50}%`;
  }
  let drag:{x:number;y:number;id:number;yaw:number;pitch:number;moved:boolean}|null=null;
  const pointerDown=(e:PointerEvent)=>{
    if(e.button!==0 || drag || !canPick()) return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:orbit,pitch:elevation,moved:false};
  };
  const pointerMove=(e:PointerEvent)=>{
    invalidate();
    if(drag && drag.id===e.pointerId) {
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>5) drag.moved=true;
      if(!drag.moved || door) return;
      hover=focus=null;
      orbit=clamp(drag.yaw-dx*.002,-.377,.377);
      elevation=clamp(drag.pitch+dy*.002,-.14,.21);
      canvas.style.cursor="grabbing";
    } else {
      const next=pick(e);
      hover=next??null;
      canvas.style.cursor=next?"pointer":"grab";
    }
  };
  const pointerUp=(e:PointerEvent)=>{
    if(e.pointerId!==drag?.id) return;
    if(!drag.moved && e.type==="pointerup") {
      const next=pick(e);
      if(next) {
        // A tap during the last part of the approach takes over from the visible pose.
        if(door) {
          door=null;
          events.arrive(view==="exterior"?"exterior":"interior");
        }
        events.choose(next);
      }
    }
    drag=null;
    hover=null;
    canvas.style.cursor="grab";
  };
  const leave=()=>{hover=null;invalidate();};
  canvas.addEventListener("pointerdown",pointerDown);
  canvas.addEventListener("pointermove",pointerMove);
  canvas.addEventListener("pointerup",pointerUp);
  canvas.addEventListener("pointercancel",pointerUp);
  canvas.addEventListener("pointerleave",leave);

  let now=performance.now(), elapsed=0, raf=0, ready=false, disposed=false;
  function invalidate() {
    if(!disposed && !raf) raf=requestAnimationFrame(animate);
  }
  function positionCamera(frame:Projection) {
    const {eye,target,fov,lift,shift}=frame;
    const sphere=new T.Spherical().setFromVector3(eye.clone().sub(target));
    sphere.theta+=orbit;
    sphere.phi-=elevation;
    camera.position.setFromSpherical(sphere).add(target);
    camera.lookAt(target);
    camera.fov=fov;
    camera.setViewOffset(canvas.width,canvas.height,-shift*canvas.width,-lift*canvas.height,canvas.width,canvas.height);
    camera.updateMatrixWorld();
    // Retain the rendered pose, including drag offsets, as the next flight's origin.
    current={...frame,eye:camera.position.clone()};
  }

  function render(stamp:number) {
    if(resizePending) resize();
    if(resizePending) return;
    if(!ready) {
      // Prime the room's shaders, shadow map and textures behind the preview.
      positionCamera(pose("interior"));
      inside.update(0);
      keepsakes.update(0,0,motion.matches);
      renderer.toneMappingExposure=.927;
      renderer.render(inside.scene,camera);
    }
    const dt=motion.matches?0:clamp((stamp-now)/1000,0,.11);
    now=stamp;
    elapsed+=dt;
    let outdoor=view==="exterior";
    let opening=0, flash=0;
    current=pose(view);
    if(motion.matches) transition=null;
    if(door) {
      const step=clamp((stamp-door.last)/1760,0,.075);
      door.last=stamp;
      const goal=outdoor?0:1;
      const progress=motion.matches?goal:clamp(door.progress+(outdoor?-step:step),0,1);
      door.progress=progress;
      outdoor=progress<.67;
      if(outdoor) {
        const threshold={eye:vec(-1.05,1.67,4.28),target:doorCenter,shift:0,lift:0,fov:49};
        current=mix(door.outside,threshold,ease(progress/.67));
        opening=ease(clamp((progress-.091)/.44,0,1));
      } else {
        const end=door.inside;
        current=mix({...end,eye:end.eye.clone().add(vec(0,-.91,1.84))},end,ease((progress-.67)/.33));
      }
      flash=ease(clamp(1-Math.abs(progress-.67)/.144,0,1));
    } else if(transition) {
      const t=clamp((stamp-transition.start)/830,0,1);
      current=mix(transition.from,current,ease(t));
      if(t===1) transition=null;
    }
    canvas.style.setProperty("--veil",String(flash));
    positionCamera(current);
    drawMarker();
    renderer.toneMappingExposure=outdoor?.876:.927;
    if(outdoor) outside.update(elapsed,dt,opening,hover==="interior" && !motion.matches);
    else {
      inside.update(elapsed);
      keepsakes.update(elapsed,dt,motion.matches);
    }
    renderer.render(outdoor?outside.scene:inside.scene,camera);
    if(!ready) {
      ready=true;
      events.ready();
    }
    if(door && door.progress===(view==="exterior"?0:1)) {
      door=null;
      events.arrive(outdoor?"exterior":"interior");
    }
  }
  function animate(stamp:number) {
    if(disposed) return;
    raf=0;
    try {
      render(stamp);
      if(!motion.matches) invalidate();
    } catch {
      events.fail();
    }
  }
  motion.addEventListener("change",invalidate);
  invalidate();
  return {
    select,
    pick,
    highlight(target:View|null){focus=target;invalidate();},
    dispose(){
      disposed=true;
      cancelAnimationFrame(raf);
      motion.removeEventListener("change",invalidate);
      observer.disconnect();
      canvas.removeEventListener("pointerdown",pointerDown);
      canvas.removeEventListener("pointermove",pointerMove);
      canvas.removeEventListener("pointerup",pointerUp);
      canvas.removeEventListener("pointercancel",pointerUp);
      canvas.removeEventListener("pointerleave",leave);
      keepsakes.dispose();
      const materials=new Set<T.Material>();
      const textures=new Set<T.Texture>([w.forest]);
      for(const root of [inside.scene,outside.scene]) root.traverse(node=>{
        if(node instanceof T.DirectionalLight) node.shadow.dispose();
        if(node instanceof T.Mesh || node instanceof T.Points) node.geometry.dispose();
        if(node instanceof T.Mesh || node instanceof T.Points || node instanceof T.Sprite) {
          for(const m of Array.isArray(node.material)?node.material:[node.material]) materials.add(m);
        }
      });
      materials.forEach(m=>{
        Object.values(m).forEach(v=>{if(v instanceof T.Texture) textures.add(v);});
        m.dispose();
      });
      textures.forEach(t=>t.dispose());
      reflection.dispose();
      renderer.dispose();
    },
  };
}

export type GingerbreadSceneHandle = ReturnType<typeof mountGingerbreadScene>;
