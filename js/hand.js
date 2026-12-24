// hand.js : what the visitor has set. Interactive parts write it, scenes.js reads it in every frame. Fixed (DESIGN.md, chapter 5).
export const hand={
  turn:0,            // radians, any size; picture = round(turn/2pi*120) mod 120, also between two while it moves
  turning:false,
  minutes:25,        // 0...60, not rounded while it moves
  timer:'set',       // 'set' | 'drag' | 'run' | 'call'
  page:0,            // 0...3, page of the app that is shown (scenes.js sets it from the scroll)
  clip:0,            // running second of its clip (app.js)
  pick:{living:null, hue:.062, touched:false},   // living: null | 'sunset' | 'aurora' | 'fire' | 'ocean' | 'breathing'
  dim:1,             // lamp at night
  joined:false };
const bus=new EventTarget();
export const say=(name,detail)=>bus.dispatchEvent(new CustomEvent(name,{detail})), on=(name,f)=>bus.addEventListener(name,e=>f(e.detail));
export const wake=()=>say('wake');     // "draw again": after every change of hand
