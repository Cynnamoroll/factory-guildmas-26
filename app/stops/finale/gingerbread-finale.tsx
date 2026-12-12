"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ORNAMENT_GIFT_TAGS, type BrandOrnamentKind } from "../../components/three-ornaments";
import { crew, type Role } from "./crew";
import { FinaleAudio } from "./finale-audio";
import type { GingerbreadSceneHandle, View } from "./gingerbread-scene";
import ScenePreview from "../../components/ScenePreview";
import { loadHearthImages } from "./textures";
import styles from "./finale.module.css";

const stops = {
  dispatch: { name:"Midnight Dispatch", role:"Lantern conductor", line:"Pip counts the night’s work: 214 merged PRs and 1,699 stale issues.", action:"Tap telegraph", response:"Dash, dot, dot. D for Dispatch.", href:"/stops/d" },
  radio: { name:"Radio Car", role:"Livestream operator", line:"Clove listens for the broadcast between carols on the walnut radio.", action:"Sweep dial", response:"The needle sweeps the carol band.", href:"/stops/r" },
  village: { name:"Gingerbread Junction", role:"Village baker", line:"Nutmeg baked a whole railway village to fit beneath the glass.", action:"Shake globe", response:"A flurry over the village.", href:"/stops/o" },
  parcel: { name:"Last Parcel", role:"Backlog courier", line:"Ginger wraps a local patch for Omarchy #16481. It hasn’t landed upstream.", action:"Sparkle seal", response:"A glint of gold on the wax seal.", href:"/stops/i" },
};
const brands = Object.keys(ORNAMENT_GIFT_TAGS) as BrandOrnamentKind[];
const official = <a className={styles.official} href="https://factory.com/guildmas/stops/d2" target="_blank" rel="noreferrer">Crew reveal ↗</a>;

export default function GingerbreadFinale() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const scene = useRef<GingerbreadSceneHandle | null>(null);
  const sound = useRef<FinaleAudio | null>(null);
  const current = useRef<View>("exterior");
  const crossing = useRef<"interior" | "exterior" | null>(null);
  const queued = useRef<"enter" | {clientX:number; clientY:number} | null>(null);
  const [view,setView] = useState<View>("exterior");
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const [enabled,setEnabled] = useState(false);
  const [message,setMessage] = useState("");
  const [travel,setTravel] = useState<"interior" | "exterior" | null>(null);
  const timeout = useRef<number | undefined>(undefined);

  const choose = useCallback((next:View)=>{
    const audio=sound.current;
    const handle=scene.current;
    if(!handle || !audio) return;
    const prior=current.current;
    const moving=crossing.current;
    if(menu.current) menu.current.open=false;
    window.clearTimeout(timeout.current);
    setMessage("");
    if(moving || next==="exterior" || prior==="exterior") {
      if(next!=="exterior" && next!=="interior") return;
      if(moving===next || (!moving && next===prior)) return;
      crossing.current=next;
      setTravel(next);
      handle.select(next);
      audio.playDoorTransition(next==="interior");
      return;
    }
    handle.select(next);
    current.current=next;
    setView(next);
    if(next==="interior") return;
    if(next==="dispatch") audio.playTelegraphTap();
    else if(next==="radio") audio.playRadioCarolChord();
    else if(next==="village") audio.playSnowGlobeShake();
    else if(next==="parcel") audio.playParcelSparkle();
    else {
      audio.playOrnamentChime(brands.indexOf(next));
      return;
    }
    setMessage(stops[next].response);
    timeout.current=window.setTimeout(()=>setMessage(""),2400);
  },[]);

  useEffect(()=>{
    let active=true;
    const element=canvas.current!;
    const audio=new FinaleAudio();
    sound.current=audio;
    const fail=()=>{
      if(!active) return;
      active=false;
      scene.current?.dispose();
      scene.current=null;
      audio.dispose();
      setReady(false);
      setFailed(true);
    };
    const arrive=(next:"interior"|"exterior")=>{
      if(!active) return;
      crossing.current=null;
      current.current=next;
      audio.setIndoors(next==="interior");
      setView(next);
      setTravel(null);
    };
    const showScene=()=>{
      if(!active) return;
      setReady(true);
      const request=queued.current;
      queued.current=null;
      if(!request) return;
      if(request==="enter" || scene.current?.pick(request)==="interior") choose("interior");
      else setMessage("");
    };
    const keys=(event:KeyboardEvent)=>{
      if(!active || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if(crossing.current) {
        if(event.key==="Escape" && !event.repeat) choose(crossing.current==="interior"?"exterior":"interior");
        return;
      }
      if(menu.current?.open) {
        if(event.key==="Escape") {
          menu.current.open=false;
          menu.current.querySelector("summary")?.focus();
        }
        return;
      }
      const key=current.current;
      if(key==="exterior" || (event.target instanceof HTMLElement && event.target.closest("header,nav"))) return;
      if(event.key==="Escape") choose(key==="interior"?"exterior":"interior");
      if(event.key==="ArrowRight" || event.key==="ArrowLeft") {
        const list:readonly View[]=brands.includes(key as BrandOrnamentKind)?brands:crew;
        const i=list.indexOf(key);
        const delta=event.key==="ArrowLeft"?-1:1;
        choose(list[i<0?(delta===1?0:list.length-1):(i+delta+list.length)%list.length]);
      }
    };
    window.addEventListener("keydown",keys);
    element.addEventListener("webglcontextlost",fail);
    if(!element.getContext("webgl2",{antialias:true})) fail();
    else void Promise.all([import("./gingerbread-scene"),loadHearthImages()]).then(([module,images])=>{
      if(!active) return;
      scene.current=module.mountGingerbreadScene(element,marker.current!,images,{choose,arrive,ready:showScene,fail});
    }).catch(fail);
    return ()=>{
      active=false;
      clearTimeout(timeout.current);
      window.removeEventListener("keydown",keys);
      element.removeEventListener("webglcontextlost",fail);
      scene.current?.dispose();
      scene.current=null;
      audio.dispose();
      sound.current=null;
    };
  },[choose]);

  const exterior=view==="exterior";
  const overview=view==="interior";
  const stop=stops[view as Role];
  const gift=ORNAMENT_GIFT_TAGS[view as BrandOrnamentKind];
  const title=exterior?"Gingerbread Hearth":overview?"The cookie crew":stop?.name??`Thank you, ${gift?.title}`;
  const highlight=(id:View|null)=>scene.current?.highlight(id);
  function openDoor() {
    if(ready) choose("interior");
    else {
      queued.current="enter";
      setMessage("Opening as soon as the house is ready…");
    }
  }

  return (
    <section className={styles.world} data-scene-ready={ready} data-mode={exterior?"exterior":"interior"}
      data-view={view} data-travel={travel??undefined} aria-label="Gingerbread Hearth">
      <ScenePreview scene="finale" ready={ready} failed={failed} />
      <canvas ref={canvas} data-scene-tap className={styles.canvas} aria-label="Drag to look around. Select the door, a keepsake or an ornament."
        onClick={event=>{
          if(!ready && !failed && queued.current!=="enter") {
            queued.current={clientX:event.clientX,clientY:event.clientY};
            setMessage("Lighting the lanterns…");
          }
        }} />
      <span className={styles.marker} ref={marker} aria-hidden="true" hidden />
      {failed ? (
        <div className={styles.fallback}>
          <h1 className="rail-title">Gingerbread Hearth</h1>
          <p>3D is unavailable. Explore the cookie crew’s keepsakes instead.</p>
          {crew.map(id=><Link key={id} href={stops[id].href}>{stops[id].role} · {stops[id].name}</Link>)}
          <p>A playful tribute, not your official crew or stamps.</p>
          {official}
        </div>
      ):(
        <>
          <div className={styles.shade} />
          {!travel && (
            <div className={styles.copy}>
              <div className={styles.heading} aria-live="polite">
                {stop && <p className={styles.role}>{stop.role}</p>}
                <h1 className="rail-title">{title}</h1>
                {stop && <p>{stop.line}</p>}
                {stop && <p className={styles.note}>A playful tribute, not your official crew or stamps. {official}</p>}
                {gift && <p>{gift.note}</p>}
              </div>
              {stop && <div className={styles.actions}>
                <Link href={stop.href} className="rail-secondary">Visit stop ↗</Link>
              </div>}
              {exterior && <div className={styles.actions}>
                <button className="rail-secondary" onClick={openDoor}
                  onFocus={()=>highlight("interior")} onBlur={()=>highlight(null)}
                  onPointerEnter={()=>highlight("interior")} onPointerLeave={()=>highlight(null)}>
                  Open door
                </button>
              </div>}
            </div>
          )}
          <div className={styles.tools}>
            {!travel && !exterior && (
              <>
                <button className="rail-secondary" onClick={()=>choose(overview?"exterior":"interior")}>{overview?"Step outside":"All crew"}</button>
                <details ref={menu} className={styles.menu}
                  onToggle={event=>{if(!event.currentTarget.open) highlight(null);}}
                  onBlur={event=>{
                    if(!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open=false;
                  }}>
                  <summary className="rail-secondary">Explore</summary>
                  <div className={styles.options}>
                    {([...crew,...brands] as const).map(id=>(
                      <button key={id} onFocus={()=>highlight(id)} onBlur={()=>highlight(null)}
                        onPointerEnter={()=>highlight(id)} onPointerLeave={()=>highlight(null)}
                        onClick={()=>{
                          menu.current?.querySelector("summary")?.focus();
                          choose(id);
                        }}>
                        {id in stops ? stops[id as Role].action : `${ORNAMENT_GIFT_TAGS[id as BrandOrnamentKind].title} ornament`}
                      </button>
                    ))}
                  </div>
                </details>
              </>
            )}
            <button className="rail-secondary" aria-pressed={enabled} onClick={()=>setEnabled(sound.current?.setEnabled(!enabled)??false)}>
              Sound {enabled?"on":"off"}
            </button>
          </div>
          <div className={styles.response} role="status" aria-live="polite">
            {travel==="interior"?"Entering the house…":travel==="exterior"?"Stepping outside…":message}
          </div>
        </>
      )}
    </section>
  );
}
