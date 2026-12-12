"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ORNAMENT_GIFT_TAGS, type BrandOrnamentKind } from "../../components/three-ornaments";
import { crew, type Role } from "./crew";
import { FinaleAudio } from "./finale-audio";
import type { GingerbreadSceneHandle, View } from "./gingerbread-scene";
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
  const scene = useRef<GingerbreadSceneHandle | null>(null);
  const sound = useRef<FinaleAudio | null>(null);
  const current = useRef<View>("exterior");
  const [view,setView] = useState<View>("exterior");
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const [enabled,setEnabled] = useState(false);
  const [feedback,setFeedback] = useState(false);
  const timeout = useRef<number | undefined>(undefined);
  const choose = useCallback((next:View)=>{
    const audio=sound.current;
    if(!scene.current || !audio) return;
    const prior=current.current;
    current.current=next;
    setView(next);
    scene.current.select(next);
    clearTimeout(timeout.current);
    setFeedback(next===prior && next in stops);
    if(next===prior) timeout.current=window.setTimeout(()=>setFeedback(false),2100);
    if(next==="exterior" || prior==="exterior"){
      audio.setIndoors(next!=="exterior");
      audio.playDoorTransition(next!=="exterior");
    } else if(next==="dispatch") audio.playTelegraphTap();
    else if(next==="radio") audio.playRadioCarolChord();
    else if(next==="village") audio.playSnowGlobeShake();
    else if(next==="parcel") audio.playParcelSparkle();
    else if(next!=="interior") audio.playOrnamentChime(brands.indexOf(next));
  },[]);

  useEffect(()=>{
    let active=true;
    const element=canvas.current!;
    sound.current=new FinaleAudio();
    const fail=()=>{
      if(!active) return;
      scene.current?.dispose();
      scene.current=null;
      sound.current?.dispose();
      setFailed(true);
    };
    void import("./gingerbread-scene").then(({mountGingerbreadScene})=>{
      if(!active) return;
      if(!element.getContext("webgl2",{antialias:true})) return fail();
      scene.current=mountGingerbreadScene(element,choose);
      setReady(true);
    }).catch(fail);
    const keys=(event:KeyboardEvent)=>{
      const key=current.current;
      if(key==="exterior" || event.altKey || event.ctrlKey || event.metaKey) return;
      if(event.key==="Escape") choose(key==="interior"?"exterior":"interior");
      if(event.key==="ArrowRight" || event.key==="ArrowLeft") {
        const list:readonly View[]=brands.includes(key as BrandOrnamentKind)?brands:crew;
        const i=list.indexOf(key);
        choose(list[(i+(event.key==="ArrowLeft"?-1:1)+list.length)%list.length]);
      }
    };
    window.addEventListener("keydown",keys);
    element.addEventListener("webglcontextlost",fail);
    return ()=>{
      active=false;
      clearTimeout(timeout.current);
      window.removeEventListener("keydown",keys);
      element.removeEventListener("webglcontextlost",fail);
      scene.current?.dispose();
      scene.current=null;
      sound.current?.dispose();
      sound.current=null;
    };
  },[choose]);

  const exterior=view==="exterior";
  const overview=view==="interior";
  const stop=stops[view as Role];
  const gift=ORNAMENT_GIFT_TAGS[view as BrandOrnamentKind];
  const next=stop?crew[(crew.indexOf(view as Role)+1)%crew.length]:brands[(brands.indexOf(view as BrandOrnamentKind)+1)%brands.length];
  const title=exterior?"Gingerbread Hearth":overview?"The cookie crew":stop?.name??`Thank you, ${gift?.title}`;
  return (
    <section className={styles.world} data-mode={exterior?"exterior":"interior"} data-view={view} aria-label="Gingerbread Hearth">
      <canvas ref={canvas} className={styles.canvas} aria-label="Drag to look around. Select the door, a keepsake or an ornament." />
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
          <div className={styles.copy}>
            <div className={styles.heading} aria-live="polite">
              {stop && <p className={styles.role}>{stop.role}</p>}
              <h1 className="rail-title">{title}</h1>
              {stop && <p>{feedback?stop.response:stop.line}</p>}
              {stop && <p className={styles.note}>A playful tribute, not your official crew or stamps. {official}</p>}
              {gift && <p>{gift.note}</p>}
            </div>
            <div className={styles.actions}>
              {exterior ? (
                <button className="rail-action" disabled={!ready} onClick={()=>choose("interior")}>{ready?"Enter house":"Lighting lanterns…"}</button>
              ):overview ? (
                <button className="rail-action" onClick={()=>choose("dispatch")}>Meet the crew</button>
              ):stop ? (
                <>
                  <button className="rail-action" onClick={()=>choose(view)}>{stop.action}</button>
                  <Link href={stop.href} className="rail-secondary">Visit stop ↗</Link>
                </>
              ):(
                <button className="rail-action" onClick={()=>choose(next)}>Next ornament</button>
              )}
            </div>
          </div>
          <div className={styles.tools}>
            {!exterior && (
              <>
                <button className="rail-secondary" onClick={()=>choose(overview?"exterior":"interior")}>{overview?"Step outside":"All crew"}</button>
                {overview && <button className="rail-secondary" onClick={()=>choose(brands[0])}>Ornaments</button>}
                {stop && <button className="rail-secondary" onClick={()=>choose(next)}>Next cookie →</button>}
              </>
            )}
            <button className="rail-secondary" aria-pressed={enabled} onClick={()=>setEnabled(sound.current?.setEnabled(!enabled)??false)}>
              Sound {enabled?"on":"off"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
