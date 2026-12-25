// turn-stage.js : the coaster, drawn live. The same formulas as the engine that made the film (shape, studio, paper), written for WebGL2,
// so there is a picture for EVERY angle and not one for every third of a degree. Loaded by turn.js when the scene comes near.
import { atRest } from '../kit/play.js';
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 view; uniform vec4 eye, right, up, ahead; uniform vec2 turn; uniform vec4 light; uniform float sweep; uniform vec2 jit; uniform vec3 ground; uniform sampler2D map;
float sat(float x){return clamp(x,0.,1.);} vec3 sat(vec3 x){return clamp(x,0.,1.);}
float step3(float t){t=sat(t);return t*t*(3.-2.*t);}
float smoothMax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float outline(vec2 p){vec2 a=abs(p)-13.5;return length(max(a,0.))+min(max(a.x,a.y),0.)-42.;}
float rimHeight(vec2 p,float r){float c=2.*abs(p.x*p.y)/max(r*r,1.);c=c*c*(1.6-.6*c);return 10.7+(4.5+8.*c)*step3((r-42.)/(14.+5.*c));}
float bowl(vec3 p){return smoothMax((p.z-rimHeight(p.xy,length(p.xy)))*.72,outline(p.xy),7.);}
vec2 own2(vec2 v){return vec2(v.x*turn.x+v.y*turn.y,-v.x*turn.y+v.y*turn.x);}
vec2 room2(vec2 v){return vec2(v.x*turn.x-v.y*turn.y,v.x*turn.y+v.y*turn.x);}`;
const LOOK = `
vec3 film(vec3 x){return sat(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));}
vec3 unfilm(vec3 y){y=min(y,.985);vec3 a=2.51-2.43*y,b=.59*y-.03;return (b+sqrt(b*b+.56*a*y))/(2.1*a);}
vec3 filmed(vec3 l){float m=max(max(l.r,l.g),max(l.b,1e-4));vec3 c=film(pow(max(l,0.)/m,vec3(.85))+min(l,vec3(3))*.010);return m*c/max(max(c.r,c.g),max(c.b,1e-4));}
const mat3 TO_EYE=mat3(.4122215,.2119035,.0883025,.5363325,.6806995,.2817188,.0514460,.1073970,.6299787);
const mat3 FROM_EYE=mat3(4.0767417,-1.2684380,-.0041961,-3.3077116,2.6097574,-.7034186,.2309699,-.3413194,1.7076147);
vec3 lightOn(vec3 full,float shade,vec3 lit,float most,float hold){
  vec3 ground=full*shade;float much=max(max(lit.r,lit.g),max(lit.b,1e-4)),room=max(ground.r,max(ground.g,ground.b));
  vec3 pure=lit/much*mix(min(room,most),most,1.-exp(-5.*much));float share=much/(much+(hold>0.?hold:.50*room+.06));
  vec3 e=mix(pow(TO_EYE*mix(ground,full,1.-exp(-7.*much)),vec3(1./3.)),pow(TO_EYE*pure,vec3(1./3.)),share);return max(FROM_EYE*(e*e*e),0.);}
// the studio: soft boxes and black cards that only the metal sees
float box(vec3 d,vec3 c,vec3 t,vec2 h,float soft){vec3 b=cross(c,t);float k=dot(d,c);if(k<=.02)return 0.;vec2 q=abs(vec2(dot(d,t),dot(d,b))/k)-h;return (1.-smoothstep(-soft,soft,q.x))*(1.-smoothstep(-soft,soft,q.y));}
float cards(vec3 d,float soft){
  vec2 a=d.xy/max(length(d.xy),.05);float hill=.5+.5*(a.x*a.x-a.y*a.y)*.6+a.x*a.y*.8;hill*=hill*hill;
  float top=.20+.42*hill,low=d.z>0.?1.-smoothstep(top-.10-soft,top+soft,d.z):.16*smoothstep(-.95,-.10,d.z)+.84*smoothstep(-.20-soft,-.02,d.z);
  return max(.97*low,.92*smoothstep(.30,.82,dot(d,ahead.xyz)));}
vec3 studio(vec3 d,float rough){
  float soft=.04+rough*1.3,u=d.z;
  vec3 c=mix(mix(vec3(.55,.565,.60),vec3(1.02,1.03,1.05),smoothstep(.10,.48,u)),mix(vec3(.17,.18,.205),vec3(1.25,1.26,1.28),smoothstep(-.34,.40,dot(d.xy,right.xy*.80+vec2(.14,-.21)))),smoothstep(.52,.93,u));
  c+=vec3(2.9,2.88,2.82)*box(d,vec3(-.6372,.2896,.7144),vec3(.41079,.91174,0),vec2(.62,.30),soft);
  c+=vec3(1.5,1.52,1.56)*box(d,vec3(.8639,.2009,.4621),vec3(-.2308,.9730,0),vec2(.80,.17),soft);
  c+=vec3(1.2,1.22,1.25)*box(d,vec3(.0996,-.8366,.5378),vec3(1,0,0),vec2(.85,.20),soft);
  c=c*(1.-cards(d,soft))+vec3(.012,.013,.016);
  if(sweep>-2.){float a=dot(d,normalize(vec3(cos(sweep*1.9+1.2),sin(sweep*1.9+1.2),.62)));
    c+=vec3(2.6,2.7,2.9)*smoothstep(.955-rough*.3,1.,a)*smoothstep(-1.6,-.9,sweep)*(1.-smoothstep(1.,1.9,sweep));}
  return c;}
float spill(vec2 p,out float edge){vec2 q=own2(p);edge=outline(q);return texture(map,q/800.+.5).r*step3((edge+9.)/7.)*(.35+.65/(1.+max(edge,0.)*.02));}
vec3 desk(vec2 p,float metal){
  float edge,s=spill(p,edge),o=max(edge+3.,0.);vec3 glow=light.rgb*s,pure=glow*(2.1*exp(-o/4.6)+.20*exp(-o/17.)+.020);
  float touch=exp(-max(edge+4.,0.)/3.4)*.80+exp(-max(edge,0.)/10.)*.20+exp(-max(edge,0.)/34.)*.09,thrown=(1.-smoothstep(-14.,26.,outline(own2(p-vec2(13,-9)))))*.10;
  float shade=1.-sat(touch+thrown*(1.-touch));
  float most=1.-exp(-3.2*max(max(glow.r,glow.g),glow.b));vec3 white=film(vec3(1.05));
  return unfilm(lightOn(white*pow(vec3(max(shade,.04)),vec3(0,-.10,-.26)*COOL*(1.-most)),shade,filmed(pure*1.3+glow*.26),.955,metal>0.?.55:0.));}
// from light to the page: the paper is pure white, the silver keeps a breath of grey, the disc is black
vec3 white_(vec3 c){float m=min(c.r,min(c.g,c.b)),x=sat((m-.62)/.285);return sat(c*(1.+(1./.905-1.)*x*x*(3.-2.*x)));}
vec3 clean(vec3 c){float top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b)),full=(top-low)/max(top,.001);c*=1.+(1./max(top,.001)-1.)*smoothstep(.02,.22,full)*.92*light.a;vec3 d=1.-c;float m=max(d.r,max(d.g,d.b)),x=sat((m-.010)/.34);return 1.-d*(x*(2.-x));}
float grain(){return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+jit*37.,vec2(.06711056,.00583715))))-.5;}
vec3 code(vec3 c){return pow(film(c*1.05),vec3(1./2.2));}
vec4 paper(vec3 c){c=clean(white_(code(c)));float m=min(c.r,min(c.g,c.b));return vec4(c*ground+grain()/255.*(1.-smoothstep(.985,.999,m)),1);}
vec4 steel(vec3 c){c=code(c);float l=max(c.r,max(c.g,c.b));return vec4(sat(c*(1.-.55*(1.-l)*smoothstep(.60,.88,l)/max(l,.01))*1.02)+grain()/255.,1);}
vec4 black(vec3 c){return vec4(pow(code(c),vec3(1.28))*.95+grain()/255.,1);}
out vec4 colour;`.replace('COOL', '.30');
const FULL = `out vec2 at; void main(){at=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(at,1,1);}`;
const PLACE = `gl_Position=view*vec4(world,1);gl_Position.xy+=jit*gl_Position.w;`;
const PARTS = {
  desk: [COMMON + FULL, COMMON + LOOK + `in vec2 at; void main(){
    vec3 d=normalize(ahead.xyz+right.xyz*(at.x-jit.x)*right.w+up.xyz*(at.y-jit.y-ahead.w)*up.w),c=vec3(1);
    if(d.z<-.004){vec2 p=eye.xy-d.xy*eye.z/d.z;if(outline(own2(p))<105.){vec3 near=desk(p,0.);c=mix(near,1.+max(near-1.,0.),smoothstep(120.,330.,length(p)));}}
    colour=paper(c); vec2 e=smoothstep(vec2(1),vec2(.86),abs(at)); colour=mix(vec4(ground,1),colour,e.x*e.y);}`],
  shell: [COMMON + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; centroid out vec3 world,normal,own;
    void main(){own=p;world=vec3(room2(p.xy),p.z);normal=vec3(room2(n.xy),n.z);${PLACE}}`, COMMON + LOOK + `centroid in vec3 world,normal,own;
  void main(){
    vec3 n=normalize(normal),d=normalize(world-eye.xyz);if(dot(n,d)>0.)n=normalize(n-d*dot(n,d)*1.02);
    float facing=sat(-dot(d,n)),dirt=1.;const vec3 tint=vec3(.925,.930,.935);
    float bg=length(vec2(max(abs(own.x)-3.3,0.),own.z-6.))-1.55,ug=length(vec2(max(abs(own.x)-3.2,0.),own.z-5.4))-1.6,ba=min(fwidth(bg),.4)+.03,ua=min(fwidth(ug),.4)+.03;
    if(own.y<-48.){dirt=1.-.88*(1.-smoothstep(.15,.17+ba,abs(bg)));if(bg<0.)n=normalize(n+vec3(0,-.05,.09));}
    else if(own.y>48.)dirt=1.-.96*(1.-smoothstep(-ua,ua,ug));
    vec3 r=reflect(d,n);float rough=.020+min(length(fwidth(r))*.40,.45);
    vec3 v=normalize(r+(world-vec3(0,0,10))*.0032);
    vec3 o=world+n*.5,q=vec3(own2(r.xy),r.z);o=vec3(own2(o.xy),o.z);
    float t=.7,before=0.,was=1.,least=1.;vec3 meets=o;bool inside=dot(o.xy,q.xy)<0.||length(o.xy)<50.;
    if(inside)for(int i=0;i<16;i++){vec3 p=o+q*t;if(p.z>24.||p.z<9.5||max(abs(p.x),abs(p.y))>58.)break;float h=bowl(p),k=h/t;
      if(h<0.){t=mix(before,t,sat(was/(was-h)));meets=o+q*t;least=0.;break;}if(k<least){least=k;meets=p;}before=t;was=h;t+=max(h,.8);}
    float open=smoothstep(0.,.10,least);vec3 sky=studio(v,rough);
    if(r.z<.02){
      float down=(10.75-world.z)/min(r.z,-.001),g=-world.z/min(r.z,-.001);vec2 dp=world.xy+r.xy*max(down,0.),p=world.xy+r.xy*g;p*=min(1.,420./max(length(p),1.));
      vec3 ground=desk(p,mix(.20,.72,smoothstep(0.,.85,-r.z)))*(1.-cards(r,.05)),seen=mix(sky,ground,1.-smoothstep(-.03-rough,.02,r.z));
      if(world.z>10.7&&r.z<0.){float len=length(dp),on=1.-smoothstep(41.5-rough*20.,43.+rough*20.,len),fr=.03+.97*pow(1.-abs(r.z),5.);seen=mix(seen,vec3(.004)+studio(normalize(vec3(r.xy,-r.z)),.16)*fr*.22,on);}
      sky=seen;}
    if(inside&&open<1.){const float e=.7;float b=bowl(meets);
      vec3 m=normalize(vec3(bowl(meets+vec3(e,0,0))-b,bowl(meets+vec3(0,e,0))-b,bowl(meets+vec3(0,0,e))-b)),q2=reflect(q,m),w=vec3(room2(q2.xy),q2.z);
      vec3 second=mix(vec3(.10),studio(normalize(vec3(w.xy,abs(w.z))),.12),smoothstep(-.10,.20,w.z))*tint*mix(.30,.90,smoothstep(10.7,16.5,meets.z));sky=mix(sky,second,1.-open);}
    vec3 c=sky*mix(tint,vec3(1),pow(1.-facing,5.))*dirt;
    c=mix(c,vec3(.40,.41,.43),.7*(1.-smoothstep(0.,.20,facing))*smoothstep(-.55,-.15,n.z));
    c=mix(c,vec3(.30,.31,.335),.75*(1.-smoothstep(.02,.26,facing))*smoothstep(-.30,-.02,n.z));
    colour=steel(c);}`],
  disc: [COMMON + `out vec2 flat_;out vec3 world;void main(){int tri=gl_VertexID/3,c=gl_VertexID%3;vec2 p=vec2(0);if(c>0){float a=6.2831853*float((tri+(c==2?1:0))%96)/96.;p=42.6*vec2(cos(a),sin(a));}
    flat_=p;world=vec3(p,10.75-(c>0?.06:0.));${PLACE}}`, COMMON + LOOK + `in vec2 flat_;in vec3 world;
    float shellDistance(vec3 p){float r=length(p.xy),s=smoothMax((p.z-rimHeight(p.xy,r))*.72,outline(p.xy),7.);s=smoothMax(s,2.6-p.z,2.5);return smoothMax(s,42.35-r,.8);}
    void main(){float r=length(flat_);vec3 d=normalize(world-eye.xyz),n=normalize(vec3(flat_/max(r,1.)*smoothstep(41.2,41.95,r)*.8,1)),w=reflect(d,n);float fr=.028+.97*pow(1.-sat(-dot(d,n)),5.);
    vec3 c=studio(w,.30)*fr*.55,q=vec3(own2(w.xy),w.z),p0=vec3(own2(world.xy),10.8);float hidden=1.,t=1.;
    for(int i=0;i<16;i++){vec3 p=p0+q*t;if(p.z>23.)break;float h=shellDistance(p);hidden=min(hidden,4.*h/t);t+=max(h*.9,.9);}
    c=c*sat(hidden)+vec3(.0042,.0043,.0047)*.8;c*=1.-smoothstep(41.75,42.1,r);colour=black(c);}`],
  foot: [COMMON + `out vec3 world;void main(){int quad=gl_VertexID/6,c=gl_VertexID%6;int a=(quad+((c==1||c==2||c==4)?1:0))%96;bool high=c==2||c==4||c==5;float g=6.2831853*float(a)/96.;vec2 dir=vec2(cos(g),sin(g));float r=48.;
    for(int j=0;j<6;j++)r-=outline(dir*r)+6.;world=vec3(room2(dir*r),high?3.4:0.);${PLACE}}`, COMMON + LOOK + `in vec3 world;
    void main(){float edge,high=sat(world.z/3.4);vec3 l=light.rgb*spill(world.xy+normalize(world.xy)*5.,edge);float m=max(max(l.r,l.g),max(l.b,1e-4)),much=1.-exp(-m*2.4);
    colour=paper(unfilm(mix(filmed(l)/m,vec3(1),.40*high*high)*much*.92)+.004+.008*(1.-much));}`]
};
// pictures of a thing that stands still, added up: edges as smooth as in a print
const SUM = [`#version 300 es
precision highp float;out vec2 uv;void main(){uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(uv*2.-1.,0,1);}`, `#version 300 es
precision highp float;uniform sampler2D now;uniform float share;in vec2 uv;out vec4 colour;void main(){colour=vec4(texture(now,uv).rgb,share);}`];

const LED = [[-8.91,-42.34],[-26.20,-38.56],[-38.56,-26.20],[-42.34,-8.91],[-42.34,8.91],[-40.30,18],[-18,40.30],[-8.91,42.34],[8.91,42.34],[26.20,38.56],[38.56,26.20],[42.34,8.91],[42.34,-8.91],[38.56,-26.20],[26.20,-38.56],[8.91,-42.34]];
async function glowMap() {                 // how the sixteen lights under the edge fall on the desk, once, a few rows at a time so that no picture of the page is late
  const N = 256, a = new Float32Array(N * N), q = v => (v + .5) / N * 800 - 400, soft = v => { v = Math.min(1, Math.max(0, (1 - v) / .22)); return v * v * (3 - 2 * v); };
  let since = performance.now();
  for (let j = 0; j < N; j++) { if (performance.now() - since > 4) { await new Promise(r => setTimeout(r, 12)); since = performance.now(); } for (let i = 0; i < N; i++) { let g = 0; const x = q(i), y = q(j); for (const [u, w] of LED) { const e = (x - u * 1.22) ** 2 + (y - w * 1.22) ** 2, near = 1 / (1 + e / 150); g += 1.5 * near ** 1.25 + .055 / ((1 + e / 3400) * (1 + e / 16000)); } a[j * N + i] = g * soft(Math.max(Math.abs(x), Math.abs(y)) / 400); } }
  return { N, a };
}
function unpack(buffer) {                  // an eighth of the ring lies in the file, the rest is its mirror picture
  const s = new Int16Array(buffer), C = 46, R = 84, n = C * R, v = new Float32Array(360 * R * 6), at = new Uint16Array(360 * 83 * 6);
  for (let k = 0; k < 360; k++) { let m = k % 90, f = 1; if (m > 45) { m = 90 - m; f = -1; } const a = k * Math.PI / 180, c = Math.cos(a), z = Math.sin(a);
    for (let j = 0; j < R; j++) { const i = m * R + j, o = (k * R + j) * 6, r = s[i] / 1000 + 40, nr = s[2 * n + i] / 32000, nt = f * s[3 * n + i] / 32000; v.set([r * c, r * z, s[n + i] / 1000, nr * c - nt * z, nr * z + nt * c, s[4 * n + i] / 32000], o); } }
  let w = 0; for (let k = 0; k < 360; k++) for (let j = 0; j < 83; j++) { const a = k * R + j, b = (k + 1) % 360 * R + j; at[w++] = a; at[w++] = b; at[w++] = a + 1; at[w++] = a + 1; at[w++] = b; at[w++] = b + 1; }
  return { v, at };
}
const TARGET = [0, 0, 9.5], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The camera: `el` how high it stands (radians), `wide` half the picture in mm, `far` its distance in mm, `lift` moves the picture (halves of its height). */
export function camera({ el, wide, far = 560, lift = 0 }, aspect) {
  const ce = Math.cos(el), se = Math.sin(el), ahead = [0, ce, -se], right = [1, 0, 0], up = cross(right, ahead), eye = TARGET.map((t, i) => t - ahead[i] * far), tx = wide / far, ty = tx * aspect;
  const row = (v, s) => [v[0] * s, v[1] * s, v[2] * s, -dot(v, eye) * s], w = row(ahead, 1), x = row(right, 1 / tx), y = row(up, 1 / ty).map((v, i) => v + w[i] * lift), n = 60, f = 4000, z = w.map(v => v * (f + n) / (f - n)); z[3] -= 2 * f * n / (f - n);
  return { eye, ahead, right, up, tx, ty, lift, view: new Float32Array([0, 1, 2, 3].flatMap(i => [x[i], y[i], z[i], w[i]])),
    /** where a point of the room lands, 0...1 from the left and the top */ see(p) { const q = [x, y, w].map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3]); return [.5 + q[0] / q[2] / 2, .5 - q[1] / q[2] / 2]; } };
}

export async function stage(canvas, shape) {
  await atRest(); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw Error('no WebGL2');
  const quick = gl.getExtension('KHR_parallel_shader_compile'), half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const compile = ([v, f]) => { const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); return { p, s }; };
  const made = Object.fromEntries(Object.entries({ ...PARTS, sum: SUM }).map(([k, v]) => [k, compile(v)]));
  // the browser translates them beside the page; asking too early would make the page wait
  const data = await (await fetch(shape)).arrayBuffer();
  if (quick) while (!Object.values(made).every(m => gl.getProgramParameter(m.p, quick.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30));
  await atRest(); const prog = {}; for (const [k, { p, s }] of Object.entries(made)) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(k + ': ' + s.map(x => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p)); prog[k] = { p, u: {} }; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; prog[k].u[n] = gl.getUniformLocation(p, n); } }

  const { v, at } = unpack(data), ring = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(ring);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, at, gl.STATIC_DRAW); gl.bindVertexArray(none);
  const texture = (filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); return t; };
  const glow = texture(); gl.bindTexture(gl.TEXTURE_2D, null); const g = await glowMap(); await atRest(); gl.bindTexture(gl.TEXTURE_2D, glow); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, g.N, g.N, 0, gl.RED, gl.FLOAT, g.a);

  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), buffers = [], drop = () => { for (const [k, b] of buffers.splice(0)) gl['delete' + k](b); };
  const keep = (k, b) => (buffers.push([k, b]), b); let w = 0, h = 0, ms, flat, now, sum, all, n = 0;
  function size(W, H) {
    if (W === w && H === h) return; w = canvas.width = W; h = canvas.height = H; drop(); n = 0;
    ms = keep('Framebuffer', gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    for (const [f, a] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const r = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); }
    const into = (f, type) => { const t = keep('Texture', texture(gl.NEAREST)), b = keep('Framebuffer', gl.createFramebuffer()); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, gl.RGBA, type, null); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return [b, t]; };
    [flat, now] = into(gl.RGBA8, gl.UNSIGNED_BYTE); if (half) [sum, all] = into(gl.RGBA16F, gl.HALF_FLOAT);
  }
  const radical = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  /** One picture. `still` how many pictures of exactly this moment there have been: they are added up. */
  function draw({ turn, light, sweep = -9, cam, still = 0 }) {
    const add = still > 0 && half; n = add ? n + 1 : 0; if (add && n > 32) return false;
    const c = camera(cam, h / w), jit = add ? [(radical(n, 2) - .5) * 2 / w, (radical(n, 3) - .5) * 2 / h] : [0, 0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, glow);
    const use = k => { const { p, u } = prog[k]; gl.useProgram(p); gl.uniformMatrix4fv(u.view, false, c.view); gl.uniform4f(u.eye, ...c.eye, 1); gl.uniform4f(u.right, ...c.right, c.tx); gl.uniform4f(u.up, ...c.up, c.ty); gl.uniform4f(u.ahead, ...c.ahead, c.lift); gl.uniform2f(u.turn, Math.cos(-turn), Math.sin(-turn)); gl.uniform4f(u.light, ...light, 1 - Math.exp(-60 * Math.max(...light))); gl.uniform1f(u.sweep, k === 'shell' ? sweep : -9); gl.uniform2f(u.jit, ...jit); gl.uniform3f(u.ground, ...me.ground); gl.uniform1i(u.map, 0); };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); const part = (k, f) => { if (!me.only || me.only === k) { use(k); f(); } };
    gl.bindVertexArray(ring); part('shell', () => {      // what is near us first, so that what it hides is never worked out
      gl.enable(gl.CULL_FACE); const k = (Math.round(turn * 180 / Math.PI - 180) % 360 + 360) % 360, row = 83 * 6, some = (a, b) => b > a && gl.drawElements(gl.TRIANGLES, (b - a) * row, gl.UNSIGNED_SHORT, a * row * 2);
      if (k < 180) { some(k, k + 180); some(0, k); some(k + 180, 360); } else { some(k, 360); some(0, k - 180); some(k - 180, k); } gl.disable(gl.CULL_FACE); });
    gl.bindVertexArray(none); part('foot', () => gl.drawArrays(gl.TRIANGLES, 0, 576)); part('disc', () => gl.drawArrays(gl.TRIANGLES, 0, 288)); gl.depthFunc(gl.LEQUAL); part('desk', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST); const s = prog.sum; gl.useProgram(s.p); gl.uniform1i(s.u.now, 0);
    if (add) { gl.bindFramebuffer(gl.FRAMEBUFFER, sum); gl.bindTexture(gl.TEXTURE_2D, now); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(s.u.share, 1 / n); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, add ? all : now); gl.uniform1f(s.u.share, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
  const me = { gl, size, draw, only: null, /** the colour the scene stands on, 0...1 */ ground: [1, 1, 1], get w() { return w; }, get h() { return h; } }; return me;
}
