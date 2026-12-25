// ring.js : the coaster with its 16 real lights, live. Nothing is loaded when the light changes: every colour and every effect is worked out in the picture itself.
//   import { ring } from '../kit/ring.js';  import { effect, arc, light } from '../kit/effects.js';
//   const r = await ring(canvas, { view: 'top' | 'front', night: false });
//   r.draw(leds, { night: 0, dim: 0 })      leds: Float32Array(48), linear r g b of 16 lights clockwise from the button (effects.js). Call it from your clock, once a frame.
//                                           night 0...1: white desk to black room (its picture is loaded with the first night > 0, or at once with night: true or 'both'). dim 0...1: 1 = the light is out.
//                                           fall: 1 = the night does not come everywhere at once but from the edges of the room towards the coaster.
//   r.resize()                              after the canvas has changed its size in CSS (it does so by itself, and draws the last picture again)
//   r.point(turn, mm)                       where something round the coaster lies, in CSS px from the upper left of the canvas: turn 0...1 clockwise from the button, mm from the middle (its edge: 55)
//   r.lost                                  true: there is no WebGL (any more); a still picture stands in its place, draw() does nothing. r.destroy() gives everything back.
// The canvas may have any size and shape: the desk has no edge and the glow thins out before the border, into exactly #fff or #000.
//   size: width of the coaster as a share of the canvas (.52 from above, .46 from the front; and never wider than `tall` times its height: .52, 1.1), at: [x, y] where its middle lies, 0...1. Both can be changed later: r.place({ size, at }).
//   most: pixels of the canvas, at most (1.6 million).
// How: the engine (Stage.shader) gave the picture without light and, for every pixel of metal, the point of the desk that it mirrors. The light on the desk is the engine's own formula.
import { atRest } from './play.js';               // the pictures go to the graphics chip only while the page stands still: that holds everything up for a moment
const HERE = new URL('./ring/', import.meta.url).href;
// half the width of the picture in mm, its pixels, distance and height of the camera, target, outline of the coaster on the picture in mm (left, right, low, high)
const VIEWS = {
  top: { wide: 56.5, w: 1200, h: 1200, far: 900, az: 0, el: Math.PI / 2 - .0002, z: 8, box: [-55.6, 55.5, -55.5, 55.6], size: .52, tall: .52, flat: 1 },
  front: { wide: 62, w: 1240, h: 720, far: 760, az: -.36, el: .48, z: 9, box: [-59.1, 60.2, -34.6, 34.3], size: .46, tall: 1.1, flat: .62 },
};
const LEDS = [-8.91, -42.34, -26.2, -38.56, -38.56, -26.2, -42.34, -8.91, -42.34, 8.91, -40.3, 18, -18, 40.3, -8.91, 42.34, 8.91, 42.34, 26.2, 38.56, 38.56, 26.2, 42.34, 8.91, 42.34, -8.91, 38.56, -26.2, 26.2, -38.56, 8.91, -42.34];

const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
const FULL = HEAD + 'out vec2 at;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);at=p;gl_Position=vec4(p*2.-1.,0,1);}';
// 1 the pictures as they come: tiles under one another become channels, so that they can be made smaller cleanly
const UNPACK_DAY = HEAD + 'uniform sampler2D t;uniform int k;in vec2 at;layout(location=0) out vec4 a;layout(location=1) out vec4 b;vec4 g(int n){ivec2 s=textureSize(t,0);s.y/=k;return texelFetch(t,ivec2(gl_FragCoord.xy)+ivec2(0,s.y*n),0);}' +
  'void main(){vec4 c=g(0);if(k==5){a=vec4(c.rgb,clamp((g(1).g-.012)/.976,0.,1.));b=vec4(g(2).g,0,g(3).g,g(4).g);}else{a=vec4(c.rgb,1);b=vec4(0,g(1).g,0,0);}}';
const UNPACK_WAY = HEAD + 'uniform sampler2D t;out vec4 o;void main(){vec3 c=floor(texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb*255.+.5);float h=floor(c.b/16.);o=vec4(vec2(c.r*16.+h,c.g*16.+c.b-h*16.)/4095.,0,1);}';
// 2 the light of the 16 lamps on the desk, 400 mm to each side, finer near the coaster; worked out once a frame, like 3
const MAP = HEAD + 'uniform vec3 led[16];uniform vec2 pos[16];uniform float fine;in vec2 at;out vec4 o;void main(){vec2 q=(at*2.-1.);q=q*(.25+.75*q*q)*400.;vec3 g=vec3(0);' +
  'for(int i=0;i<16;i++){vec2 d=q-pos[i]*1.22;float d2=dot(d,d),n=1./(1.+d2/150.);g+=led[i]*(1.5*n*sqrt(sqrt(n))+.055/((1.+d2/3400.)*(1.+d2/16000.)));}' +
  'vec2 e=abs(q)/400.;g*=smoothstep(1.,.78,max(e.x,e.y));o=vec4(fine>0.?g:sqrt(g/8.),1);}';
// the engine's own arithmetic, for the desk and for what the metal sees of it
const BOTH = HEAD + `uniform sampler2D glow;uniform vec4 frame;uniform float dusk,fall,fine;out vec4 o;
// how far the night is here. fall > 0: it comes from the edges of the room, and the light of the coaster is the last that stays
float nightAt(vec2 frag){if(fall<=0.||dusk<=0.||dusk>=1.)return dusk;float d=min(length(frag-frame.xy)*frame.z*fall,1.),x=clamp(dusk*2.05-1.05*(1.-d),0.,1.);return x*x*(3.-2.*x);}
float step3(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
float outline(vec2 p){vec2 a=abs(p)-13.5;return length(max(a,0.))+min(max(a.x,a.y),0.)-42.;}
vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 unfilm(vec3 y){y=min(y,.985);vec3 a=2.51-2.43*y,b=.59*y-.03;return(b+sqrt(b*b+.56*a*y))/(2.1*a);}
float top3(vec3 l){return max(max(l.r,l.g),l.b);} float low3(vec3 l){return min(min(l.r,l.g),l.b);}
vec3 filmed(vec3 l){float m=max(top3(l),1e-4);vec3 c=film(pow(max(l,0.)/m,vec3(.85))+min(l,3.)*.010);return m*c/max(top3(c),1e-4);}
const mat3 E=mat3(.4122215,.2119035,.0883025,.5363325,.6806995,.2817188,.0514460,.1073970,.6299787),R=mat3(4.0767417,-1.2684380,-.0041961,-3.3077116,2.6097574,-.7034186,.2309699,-.3413194,1.7076147);
vec3 lightOn(vec3 full,float shade,vec3 lit,float hold){
  vec3 ground=full*shade;float much=max(top3(lit),1e-4),room=top3(ground);vec3 pure=lit/much*mix(min(room,.955),.955,1.-exp(-5.*much));
  float share=much/(much+(hold>0.?hold:.50*room+.06));vec3 e=mix(pow(E*mix(ground,full,1.-exp(-7.*much)),vec3(1./3.)),pow(E*pure,vec3(1./3.)),share);return max(R*(e*e*e),0.);}
vec3 spill(vec2 p,float edge){vec2 q=clamp(p/400.,-1.,1.);
  // the map is finer near the coaster: q = s (1/4 + 3/4 s s), turned round
  vec2 h=abs(q)*2./3.,k=sqrt(h*h+1./729.),s=pow(k+h,vec2(1./3.))-pow(max(k-h,0.),vec2(1./3.));s*=sign(q);
  vec3 g=texture(glow,s*.5+.5).rgb;if(fine<=0.)g*=g*8.;return g*step3((edge+9.)/7.)*(.35+.65/(1.+max(edge,0.)*.02));}
float shaded(vec2 p,float edge){float touch=exp(-max(edge+4.,0.)/3.4)*.80+exp(-max(edge,0.)/10.)*.20+exp(-max(edge,0.)/34.)*.09,fall=smoothstep(26.,-14.,outline(p-vec2(13,-9)))*.10;return 1.-clamp(touch+fall*(1.-touch),0.,1.);}
const float W0=.80254;                                              // film(1.05): the paper
vec3 desk(vec2 p,float edge,vec3 g,float hold){                    // a point of the white desk, as it is seen
  float shade=shaded(p,edge),u=max(edge+3.,0.);if(hold<=0.)shade=1.-(1.-shade)*mix(.62,1.,smoothstep(.02,.30,top3(g)));vec3 pure=g*(2.1*exp(-u/4.6)+.20*exp(-u/17.)+.020);float most=1.-exp(-3.2*top3(g)),tint=(1.-most)*(hold>0.?1.:.22+.78*smoothstep(0.,.35,top3(g)));
  return lightOn(W0*pow(vec3(max(shade,.04)),vec3(0,-.10,-.26)*tint),shade,filmed(pure*1.3+g*.26),hold);}
vec3 screen(vec3 y){return pow(y,vec3(1./2.2));}
vec3 white(vec3 c){float x=clamp((low3(c)-.62)/.285,0.,1.);return clamp(c*(1.+(1./.905-1.)*x*x*(3.-2.*x)),0.,1.);}
vec3 clean(vec3 c){float t=top3(c),full=(t-low3(c))/max(t,.001);c*=1.+(1./max(t,.001)-1.)*smoothstep(.02,.22,full)*.92;vec3 d=1.-c;float x=clamp((top3(d)-.010)/.34,0.,1.);return 1.-d*(x*(2.-x));}
vec3 steel(vec3 c){float l=top3(c);return clamp(c*(1.-.55*(1.-l)*smoothstep(.60,.88,l)/max(l,.01))*1.02,0.,1.);}
float unsteel(float v){float x=v/1.02;for(int i=0;i<3;i++)x-=(x*(1.-.55*(1.-x)*smoothstep(.60,.88,x)/max(x,.01))*1.02-v)/1.1;return clamp(x,0.,1.);}
float grain(vec2 p){return(fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))))-.5)*.996;}      // less than half a step: white stays white, black black
`;
// 3 the desk: soft everywhere, so a third of the pixels each way is enough; the coaster is laid over it in full
const DESK = BOTH + `uniform vec3 eye,right,up,ahead;uniform vec4 reach;uniform float far,less;
void main(){float night=nightAt(gl_FragCoord.xy*less);
  vec2 at=gl_FragCoord.xy*less-frame.xy,s=at*frame.z,g=at/vec2(at.x>0.?reach.z:reach.x,at.y>0.?reach.w:reach.y);
  float r=clamp((length(g)-.50)/.48,0.,1.),keep=1.-r*r*r*(r*(r*6.-15.)+10.);vec3 paper=vec3(1),room=vec3(0),way=ahead+(right*s.x+up*s.y)/far;
  if(way.z<-.004&&keep>0.){vec2 p=eye.xy-way.xy*eye.z/way.z;float edge=outline(p);vec3 l=spill(p,edge);
    if(night<1.){vec3 c=unfilm(desk(p,edge,l,0.));float a=smoothstep(120.,330.,length(p));c=mix(c,vec3(1)+min(c-1.,0.),a*a);c=clean(white(screen(film(c*1.05))));paper=1.-(1.-c)*keep;}
    if(night>0.)room=screen(film(.31*l*(.62+.85*exp(-max(edge+3.,0.)/13.))*keep*1.05));}
  o=vec4(night<=0.?paper:night>=1.?room:pow(mix(pow(paper,vec3(2.2)),pow(room,vec3(2.2)),night),vec3(1./2.2)),1);
}`;
// 4 the picture
const LOOK = BOTH + `uniform sampler2D desk_,day,dayMore,dark,darkMore,way;uniform vec2 crop,full;
void main(){float night=nightAt(gl_FragCoord.xy);
  vec3 c=texture(desk_,gl_FragCoord.xy/full).rgb;vec2 s=(gl_FragCoord.xy-frame.xy)*frame.z,uv=vec2(s.x,-s.y)/crop+.5;                   // mm in the picture, y up; place in the pictures
  if(all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1)))){
    vec2 dx=vec2(frame.z/crop.x,0),dy=vec2(0,-frame.z/crop.y);vec4 d0=textureGrad(day,uv,dx,dy);float cover=d0.a;
    if(cover>.001){
      vec4 m0=textureGrad(dayMore,uv,dx,dy);float F=clamp(m0.b/cover,0.,1.),high=m0.a,T=m0.r*m0.r,tn=night>0.?textureGrad(darkMore,uv,dx,dy).g:0.;tn*=tn;
      vec3 body=d0.rgb,room=vec3(0),l=vec3(0);vec2 p=vec2(0);float edge=0.;
      bool lit=T>.002||tn>.002||F>.003;if(lit){p=(textureGrad(way,uv,dx,dy).xy-.5)*320.;edge=outline(p);l=spill(p,edge);}
      if(night<1.){
        if(T>.002){float a=top3(body),b=unsteel(a);vec3 lin=unfilm(pow(body*(b/max(a,.001)),vec3(2.2))),more=T*(unfilm(desk(p,edge,l,.55))-unfilm(desk(p,edge,vec3(0),.55)));
          body=clamp(body+steel(screen(film(max(lin+more,0.)*1.05)))-steel(screen(film(lin*1.05))),0.,1.);}
        if(F>.003){float m=max(top3(l),1e-4),much=1.-exp(-m*2.4);vec3 f=unfilm(mix(filmed(l)/m,vec3(1),.40*high*high)*much*.92)+.006+.04*(1.-much);f=clean(white(screen(film(f*1.05))));body=mix(body,f,F*smoothstep(0.,.06,much));}
      }
      if(night>0.){
        room=textureGrad(dark,uv,dx,dy).rgb;if(tn>.002){vec3 lin=unfilm(pow(room,vec3(2.2))),more=tn*.31*l*(.62+.85*exp(-max(edge+3.,0.)/13.));room=clamp(room+screen(film((lin+more)*1.05))-screen(film(lin*1.05)),0.,1.);}
        if(F>.003)room=mix(room,screen(film((.0065+l*2.*mix(.40,.75,high))*1.05)),F);
      }
      vec3 y=night<=0.?pow(body,vec3(2.2)):night>=1.?pow(room,vec3(2.2)):mix(pow(body,vec3(2.2)),pow(room,vec3(2.2)),night);
      c=pow(mix(pow(c,vec3(2.2)),y,cover),vec3(1./2.2));
    }
  }
  o=vec4(c+grain(gl_FragCoord.xy)/255.,1);
}`;

const files = new Map();
/** Fetched once, however many rings stand on the page, and unpacked beside the page: so nobody feels it. */
const file = url => { if (!files.has(url)) files.set(url, fetch(url).then(r => { if (!r.ok) throw 0; return r.blob(); }).catch(() => { files.delete(url); throw new Error('not there: ' + url); })); return files.get(url); };
// the unpacking is work for a helper beside the page; without one the page does it itself
let helper = null, asks = 0; const asked = new Map();
const beside = blob => new Promise(ok => { try { helper ??= new Worker(new URL('../js/decode.js', import.meta.url)); } catch { return ok(null); } helper.onmessage = ({ data }) => { const f = asked.get(data.id); asked.delete(data.id); f?.(data.bitmap || null); }; helper.onerror = () => { for (const f of asked.values()) f(null); asked.clear(); }; asked.set(++asks, ok); helper.postMessage({ id: asks, blob }); });
const picture = async url => {
  const b = await file(url), m = await beside(b); if (m) return m; try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* an older browser */ }
  const i = new Image(); i.src = URL.createObjectURL(b); try { await i.decode(); } finally { URL.revokeObjectURL(i.src); } return i;
};
const across = i => i.naturalWidth || i.width, down = i => i.naturalHeight || i.height;

export async function ring(canvas, { view = 'top', night = false, size, tall, at = [.5, .5], most = 1.6e6 } = {}) {
  const V = VIEWS[view], small = () => (canvas.clientWidth || innerWidth) * (size ?? V.size) * Math.min(devicePixelRatio || 1, 2) < 640, base = HERE + view + (small() ? '-s-' : '-l-');
  const last = { leds: new Float32Array(48), night: night === true ? 1 : 0, dim: 0, fall: 0 }, lin = new Float32Array(48);
  let gl, look, map, under, tex = {}, glowTo, deskTo, fine, frame, less = 3, mw = 0, mh = 0, still = null, darkIn = false, asking = false, gone = false, drawn = false;
  const api = { view, lost: false, draw, resize, place, point, destroy, get width() { return canvas.width; }, get height() { return canvas.height; } };

  const watch = new ResizeObserver(() => { if (still) { still.style.left = canvas.offsetLeft + 'px'; still.style.top = canvas.offsetTop + 'px'; still.style.width = canvas.offsetWidth + 'px'; still.style.height = canvas.offsetHeight + 'px'; } else if (gl) resize(); });
  function stand() {                                 // no WebGL: a still picture in the same place
    api.lost = true; if (still || gone) return; const n = last.night > .5; still = document.createElement('div'); still.setAttribute('aria-hidden', 'true');
    // a canvas that has lost its context shows the sign of a broken picture: it is hidden, and the picture lies exactly over it
    still.style.cssText = `position:absolute;pointer-events:none;left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;width:${canvas.offsetWidth}px;height:${canvas.offsetHeight}px;background:url(${HERE}${view}${n ? '-night' : '-day'}.webp) ${at[0] * 100}% ${at[1] * 100}%/contain no-repeat ${n ? '#000' : '#fff'}`;
    canvas.after(still); canvas.style.visibility = 'hidden'; watch.observe(canvas);
  }
  function back() { if (still) { still.remove(); still = null; canvas.style.visibility = ''; } api.lost = false; }

  function program(v, f) {
    const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); p['s' + k] = x; }
    gl.linkProgram(p); return p;
  }
  function ready(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('ring: ' + (gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p)));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u };
  }
  function texture(w, h, inside, levels, near) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, inside, w, h); const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
    P(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); P(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); P(gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); P(gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t;
  }
  const levels = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1;
  /** A picture from the net, taken apart on the graphics chip into textures of its own. */
  function apart(img, w, h, p, k, kinds) {
    const f = gl.createFramebuffer(), out = kinds.map(x => texture(w, h, x, levels(w, h))); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    out.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(out.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('ring: no such texture');
    const from = texture(across(img), down(img), gl.RGBA8, 1, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); img.close?.();
    gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform1i(p.u.t, 0); if (p.u.k) gl.uniform1i(p.u.k, k); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.deleteFramebuffer(f); gl.deleteTexture(from); for (const t of out) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return out;
  }
  const rest = (ms = 34) => new Promise(r => setTimeout(r, ms)), here = () => { if (gone || !gl || gl.isContextLost()) throw new Error('lost'); };
  /** One big thing at a time, and the page goes on drawing until the graphics chip has done it. Whoever asks it earlier makes the page stand still. */
  async function done() { here(); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 250; i++) { await rest(12); here(); if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(s); }
  async function translated(list) { const q = gl.getExtension('KHR_parallel_shader_compile'); for (let i = 0; i < 400; i++) { await rest(12); here(); if (!q || list.every(p => gl.getProgramParameter(p, q.COMPLETION_STATUS_KHR))) break; } }
  async function build(codes, dayPic, wayPic) {
    fine = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? 1 : 0;
    await translated(codes); [map, look, under, unpackDay, unpackWay] = codes.map(ready); await rest(12); await atRest(); here();
    [tex.day, tex.dayMore] = apart(dayPic, across(dayPic), down(dayPic) / 5, unpackDay, 5, [gl.RGBA8, gl.RGBA8]); await done(); await atRest(); here();
    [tex.way] = apart(wayPic, across(wayPic), down(wayPic), unpackWay, 1, [fine ? gl.RGBA16F : gl.RGBA8]); await done();
    tex.glow = texture(256, 256, fine ? gl.RGBA16F : gl.RGBA8, 1); glowTo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, glowTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.glow, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    tex.dark = tex.day; tex.darkMore = tex.dayMore; darkIn = false; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    // what never changes
    const ce = Math.cos(V.el), se = Math.sin(V.el), ca = Math.cos(V.az), sa = Math.sin(V.az), ahead = [-sa * ce, ca * ce, -se], right = [ca, sa, 0], up = [sa * -se, ca * se, ce];
    cam = { ahead, right, up, eye: [-ahead[0] * V.far, -ahead[1] * V.far, V.z - ahead[2] * V.far] };
    gl.useProgram(map.p); gl.uniform2fv(map.u.pos, LEDS); gl.uniform1f(map.u.fine, fine);
    gl.useProgram(look.p); ['glow', 'day', 'dayMore', 'dark', 'darkMore', 'way', 'desk_'].forEach((n, i) => gl.uniform1i(look.u[n], i)); gl.uniform1f(look.u.fine, fine); gl.uniform2f(look.u.crop, V.wide * 2, V.wide * 2 * V.h / V.w);
    gl.useProgram(under.p); const u = under.u; gl.uniform1i(u.glow, 0); gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.right, right); gl.uniform3fv(u.up, up); gl.uniform3fv(u.ahead, ahead); gl.uniform1f(u.far, V.far); gl.uniform1f(u.fine, fine); mw = mh = 0;
  }
  let cam, unpackDay, unpackWay;
  async function begin() {
    await atRest(); if (gone) throw new Error('gone'); gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false }); if (!gl) throw new Error('no WebGL 2');
    const codes = [MAP, LOOK, DESK, UNPACK_DAY, UNPACK_WAY].map(c => program(FULL, c)); gl.flush();          // they are translated while the pictures are on their way
    const [d, w, n] = await Promise.all([picture(base + 'day.webp'), picture(base + 'way.webp'), night ? picture(base + 'night.webp') : null]); here();
    tex = {}; deskTo = undefined; await build(codes, d, w); if (n) { await atRest(); here(); dark(n); await done(); } if (gl.getError()) console.warn('ring: something is wrong with the pictures'); fit0();
  }
  const fit0 = () => { api.lost = false; resize(); };
  function dark(n) { const w = across(n), h = down(n) / 2, [a, b] = apart(n, w, h, unpackDay, 2, [gl.RGBA8, gl.RGBA8]); tex.dark = a; tex.darkMore = b; darkIn = true; }

  function resize() {
    if (api.lost || gone) return; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (w * h))), W = Math.round(w * d), H = Math.round(h * d); if (mw && canvas.width === W && canvas.height === H) return;      // the bars of a phone fold away: that is no new size
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    fit(); if (drawn) paint();
  }
  function fit() {
    const W = canvas.width, H = canvas.height, [l, r, lo, hi] = V.box, s = size ?? V.size, mm = Math.max((r - l) / (W * s), (r - l) / (H * (tall ?? V.tall))), x = at[0] * W - (l + r) / 2 / mm, y = (1 - at[1]) * H - (lo + hi) / 2 / mm;
    frame = { x, y, mm }; less = fine ? 3 : 1; const w = Math.ceil(W / less), h = Math.ceil(H / less);
    if (w !== mw || h !== mh) { if (tex.desk) gl.deleteTexture(tex.desk); deskTo ??= gl.createFramebuffer(); tex.desk = texture(mw = w, mh = h, fine ? gl.RGBA16F : gl.RGBA8, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, deskTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.desk, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  }
  function place(p = {}) { if (p.size !== undefined) size = p.size; if (p.tall !== undefined) tall = p.tall; if (p.at) at = p.at; if (gl && !api.lost) { fit(); if (drawn) paint(); } }
  function point(turn, mm = 55, z = 0) {
    if (!frame) return { x: canvas.clientWidth * at[0], y: canvas.clientHeight * at[1] }; const c = cam, a = turn * Math.PI * 2, p = [-Math.sin(a) * mm, -Math.cos(a) * mm, z], q = p.map((v, i) => v - c.eye[i]), dot = (m, n) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2], w = dot(q, c.ahead) / V.far, k = canvas.clientWidth / canvas.width;
    return { x: (frame.x + dot(q, c.right) / w / frame.mm) * k, y: (canvas.height - frame.y - dot(q, c.up) / w / frame.mm) * k };
  }
  function draw(leds, { night: n = 0, dim = 0, fall = 0 } = {}) {
    if (leds) last.leds.set(leds); last.night = n; last.dim = dim; last.fall = fall; if (api.lost || gone) return; drawn = true;
    if (n > 0 && !darkIn && !asking) { asking = true; picture(base + 'night.webp').then(async p => { await atRest(); asking = false; if (!api.lost && !gone && gl && !gl.isContextLost()) { if (!darkIn) dark(p); paint(); } }, () => { asking = false; }); }
    paint();
  }
  function paint() {
    if (!frame || api.lost || gone) return; const n = darkIn ? last.night : 0, k = 1 - last.dim, W = canvas.width, H = canvas.height; for (let i = 0; i < 48; i++) lin[i] = last.leds[i] * k;
    gl.bindFramebuffer(gl.FRAMEBUFFER, glowTo); gl.viewport(0, 0, 256, 256); gl.useProgram(map.p); gl.uniform3fv(map.u.led, lin); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // how far it is from the middle of the coaster to the four borders of the canvas: there the light has thinned out
    const mx = at[0] * W, my = (1 - at[1]) * H; gl.bindTexture(gl.TEXTURE_2D, tex.glow); gl.bindFramebuffer(gl.FRAMEBUFFER, deskTo); gl.viewport(0, 0, mw, mh); gl.useProgram(under.p); let u = under.u;
    gl.uniform4f(u.frame, frame.x, frame.y, frame.mm, 0); // and in a very tall or wide canvas it keeps the shape it has on a desk
    const X = Math.max(mx, W - mx), Y = Math.max(my, H - my), rx = v => Math.max(1, Math.min(v, 1.35 * Y / V.flat)), ry = v => Math.max(1, Math.min(v, 1.35 * X * V.flat)); gl.uniform4f(u.reach, rx(mx), ry(my), rx(W - mx), ry(H - my)); gl.uniform1f(u.dusk, n); gl.uniform1f(u.fall, last.fall / (Math.hypot(W, H) / 2 * frame.mm)); gl.uniform1f(u.less, less); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(look.p); u = look.u;
    [tex.glow, tex.day, tex.dayMore, tex.dark, tex.darkMore, tex.way, tex.desk].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform4f(u.frame, frame.x, frame.y, frame.mm, 0); gl.uniform2f(u.full, mw * less, mh * less); gl.uniform1f(u.dusk, n); gl.uniform1f(u.fall, last.fall / (Math.hypot(W, H) / 2 * frame.mm)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const lost = e => { e.preventDefault(); stand(); }, found = () => { begin().then(() => { back(); resize(); paint(); }, () => {}); };
  const turned = () => resize();
  function destroy() { gone = true; canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', found); removeEventListener('resize', turned); watch.disconnect(); back(); if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; }

  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', found); addEventListener('resize', turned);
  try { await begin(); draw(last.leds, { night: last.night }); watch.observe(canvas); } catch (e) { console.warn(e.message); stand(); }
  return api;
}
