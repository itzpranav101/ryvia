// motion.js : the few curves everything on the page moves by. Fixed (DESIGN.md, chapter 5).
export const clamp=(x,a=0,b=1)=>Math.min(Math.max(x,a),b), mix=(a,b,k)=>a+(b-a)*k, part=(x,a,b)=>clamp((x-a)/(b-a));
export const ease=k=>{k=clamp(k);return k*k*k*(k*(k*6-15)+10)}, land=k=>k>=1?1:1-2**(-10*clamp(k))*(1-clamp(k));
export const follow=(x,to,dt,speed=14)=>Math.abs(to-x)<1e-4?to:x+(to-x)*(1-Math.exp(-dt*speed));      // dt in seconds
export const calm=matchMedia('(prefers-reduced-motion: reduce)');
