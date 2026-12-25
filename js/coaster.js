// coaster.js : draws the coaster at any angle, and its light. The pictures are 6 degrees apart; between two of them every point is moved
// along the way it really goes (pics/turn.webp), so a slow turn is as smooth as a fast one.
// Two canvases: "far" is small and stretched and carries the light on the paper, "near" is sharp and only as large as the coaster; its edge melts into the first.
import { N, mod, get, want, onPicture } from './pictures.js';
import { atRest } from '../kit/play.js';

const EL = .48, W = 276, H = 144, AY = .3611;                    // the camera and the frame of the pictures, in millimetres
const BOX = { l: -76, t: -50, w: 152, h: 100 };                   // what "near" shows, in millimetres round the middle
const VERT = 'attribute vec2 a;varying vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision highp float;
varying vec2 q;
uniform sampler2D A,B,M;
uniform vec4 view;      // the part of the page that this canvas shows: x, y, width, height in px
uniform vec2 page;      // width and height of the section
uniform vec3 at;        // the middle of the coaster in px, and px for a millimetre
uniform vec4 way;       // tile of the map, how far A and B lie from here (in pictures), how much of B
uniform vec3 L;         // the light
uniform vec2 on;        // glow, flood
uniform vec2 end;       // near: 1; bottom fade px
const vec2 T=vec2(10.,18.),P=vec2(140.,73.);
uniform vec2 own;       // whose outlines: A, B
float map(vec2 u,float row,float n){vec2 t=vec2(mod(n,10.),floor(n/10.+.01)+row*6.);return texture2D(M,(t+clamp(u,.5/P,1.-.5/P))/T).r;}
float soft(float x){float s=1.-smoothstep(0.,1.,x);return pow(s,1.4);}
void main(){
  vec2 p=view.xy+vec2(q.x,1.-q.y)*view.zw, d=p-at.xy, mm=d/at.z, u=vec2(mm.x/${W}.+.5,mm.y/${H}.+${AY});
  float in_=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.), flat_=${Math.sin(EL).toFixed(4)};
  vec2 go=vec2(map(u,0.,way.x)-.50196,map(u,1.,way.x)-.50196)*255./127.*vec2(84./2238.,60./1168.);
  vec2 ua=u+way.y*go, ub=u+way.z*go;
  vec3 pic=mix(texture2D(A,ua).rgb,texture2D(B,ub).rgb,way.w);
  float edge=smoothstep(0.,.05,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));
  pic=mix(vec3(1.),pic,in_*edge);
  float far_=(mix(map(ua,2.,own.x),map(ub,2.,own.y),way.w)-.50196)*255./127.*40./8.1087;    // millimetres inside the outline
  float body=in_*smoothstep(-.12,.12,far_);
  vec2 c=vec2(d.x,d.y-${(9 * Math.cos(EL)).toFixed(3)}*at.z);                     // the light lies on the desk, a little under the middle
  // the paper under it
  vec3 base=vec3(1.);
  float x=length(c)/length(max(at.xy,page-at.xy))/1.02;
  base=mix(base,L,on.y*mix(.40,.18,1.-pow(1.-min(1.,x),1.6)));
  float wide=min(185.*at.z,max(page.x*.62,120.*at.z));
  base=mix(base,L,.26*on.x*soft(length(c/vec2(wide,wide*mix(flat_,1.,.3)))));
  base=mix(base,mix(vec3(1.),L,.057*on.y),body);                               // silver stays silver on a coloured page
  vec3 o=base*pic;
  o=mix(vec3(1.),o,smoothstep(0.,1.,(page.y-p.y)/max(end.y,1.)));
  o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  float f=end.x>.5?smoothstep(0.,.07,min(min(q.x,1.-q.x)*1.52,min(q.y,1.-q.y))):1.;
  gl_FragColor=vec4(o*f,f);
}`;

let mapFile = null;
const theMap = () => mapFile ||= fetch('pics/turn.webp').then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));

export class Coaster {
  /** far, near: canvases; near is placed by this class. */
  constructor(far, near) {
    this.far = far; this.near = near; this.f = far.getContext('2d', { alpha: false }); this.ok = false; this.tex = new Map(); this.key = ''; this.page = [0, 0]; this.at = [0, 0, 1];
    const g = this.g = near.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!g || !this.f) throw new Error('no WebGL');
    near.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
    near.addEventListener('webglcontextrestored', () => this.start());
    this.off = onPicture(() => { this.key = ''; this.wake?.(); }); this.started = this.start();
  }
  async start() {
    const g = this.g, make = (kind, text) => { const s = g.createShader(kind); g.shaderSource(s, text); g.compileShader(s); g.attachShader(p, s); }, p = this.p = g.createProgram();
    make(g.VERTEX_SHADER, VERT); make(g.FRAGMENT_SHADER, FRAG); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) + g.getAttachedShaders(p).map(s => g.getShaderInfoLog(s)).join());
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (o, n) => o[n] ??= g.getUniformLocation(p, n) });
    ['A', 'B', 'M'].forEach((n, i) => g.uniform1i(this.u[n], i)); this.tex.clear();
    const m = await theMap(); await atRest(); this.map = this.texture(); this.load(this.map, m, 2);
    this.ok = true; this.key = ''; this.size(); this.wake?.();
  }
  texture() { const g = this.g, t = g.createTexture(); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  load(t, source, unit = 4) { const g = this.g; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, source); }
  picture(k, may) {                                               // the picture as a texture, or null
    k = mod(k); let t = this.tex.get(k); if (t) { this.tex.delete(k); this.tex.set(k, t); return t; }
    const b = may && get(k); if (!b) { want(k); return null; }
    if (this.tex.size > 9) { const [old, x] = this.tex.entries().next().value; this.tex.delete(old); t = x; } else t = this.texture();
    this.load(t, b); this.tex.set(k, t); this.fresh = false; return t;     // one new picture in a frame is enough
  }
  /** Where the coaster stands in the section, in px, and px for one millimetre. */
  place(x, y, u, w, h) { this.at = [x, y, u]; this.page = [w, h]; this.key = ''; this.size(); }
  size() {
    const [x, y, u] = this.at, [w, h] = this.page; if (!w) return;
    const bw = BOX.w * u, bh = BOX.h * u, d = Math.min(Math.min(devicePixelRatio || 1, 2), 8.8 / u, Math.sqrt(1.6e6 / (bw * bh))), fw = Math.min(480, Math.ceil(w / 2)), fh = Math.max(1, Math.round(fw * h / w));
    this.near.style.cssText = `left:${x + BOX.l * u}px;top:${y + BOX.t * u}px;width:${bw}px;height:${bh}px`;
    const nw = Math.max(fw, Math.round(bw * d)), nh = Math.max(fh, Math.round(bh * d));
    if (this.near.width !== nw || this.near.height !== nh) { this.near.width = nw; this.near.height = nh; }
    if (this.far.width !== fw || this.far.height !== fh) { this.far.width = fw; this.far.height = fh; }
    this.key = '';
  }
  /** i: the angle in pictures (6 degrees each). c: the light [r, g, b]. glow, flood: 0...1. bottom: px over which the light ends. Says whether a picture was there. */
  draw({ i, c, glow = 1, flood = 0, bottom = 0 }) {
    if (!this.ok || !this.page[0]) return false;
    const lo = Math.floor(i + 1e-4), k = Math.max(0, i - lo), dir = i >= (this.i ?? i) ? 1 : -1; this.i = i; this.fresh = true;
    let a = this.picture(lo, true), b = k > .001 ? this.picture(lo + 1, this.fresh) : null, da = -k, db = 1 - k, mixed = k, na = lo;
    if (!a && b) { a = b; da = db; na = lo + 1; mixed = 0; } else if (a && !b) mixed = 0; else if (!a) {      // neither: the nearest one, moved as far as it may be
      for (let n = 1; n < 30 && !a; n++) for (const j of [lo - n * dir, lo + n * dir]) if (!a && this.tex.has(mod(j))) { a = this.tex.get(mod(j)); na = j; da = Math.max(-1, Math.min(1, j - i)); }
      mixed = 0; if (!a) return false;
    }
    for (let n = 1; n < 4; n++) want(lo + (dir > 0 ? n + 1 : -n));
    const [x, y, u] = this.at, key = [i, glow, flood, mixed, da].map(v => v.toFixed(4)).join();
    if (key === this.key) return true; this.key = key;
    const g = this.g, U = this.u, [w, h] = this.page, l = c.map(v => v / 255);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, a); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, b || a); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, this.map);
    g.uniform2f(U.page, w, h); g.uniform3f(U.at, x, y, u); g.uniform4f(U.way, mod(lo), da, db, mixed); g.uniform2f(U.own, mod(na), mod(lo + 1)); g.uniform3f(U.L, ...l); g.uniform2f(U.on, glow, flood);
    const pass = (far, vw, vh, view) => { g.viewport(0, 0, vw, vh); g.uniform4f(U.view, ...view); g.uniform2f(U.end, far ? 0 : 1, bottom); g.drawArrays(g.TRIANGLES, 0, 3); };
    const fw = this.far.width, fh = this.far.height; pass(true, fw, fh, [0, 0, w, h]); this.f.drawImage(this.near, 0, this.near.height - fh, fw, fh, 0, 0, fw, fh);
    pass(false, this.near.width, this.near.height, [x + BOX.l * u, y + BOX.t * u, BOX.w * u, BOX.h * u]);
    return true;
  }
}
