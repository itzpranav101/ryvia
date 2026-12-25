// glass.js : photographed vessels with a live drink. One canvas, one drawing per vessel, nothing else.
//   const g = await glass(canvas);  await g.load('coffee');  g.begin(); g.vessel(what); g.drops(list); 
// Every vessel is a set of photographs (render, made in advance): empty; full, taken apart into what it lets through and what it mirrors; the drink; the light of the coaster in it from three sides; its surface seen alone.
// The camera is that of the coaster (kit/ring.js, view "front"). For every pixel it is known at which height the eye enters the vessel (depth(), worked out once from the outline), so the drink can stand at any height,
// lean and swing, and is still seen through the real glass: below its surface the photograph of the full vessel shows, above it that of the empty one, and on the surface a photograph of the surface that the waves bend.
import { VESSELS } from './vessels.js';
const FAR = 760, EL = .48, CE = Math.cos(EL), SE = Math.sin(EL), EYE = [0, -FAR * CE, FAR * SE - .7];      // mm, from the foot of the vessel
const HERE = new URL('./pics/', import.meta.url).href, BRIM = .4, MAPW = 96, MAPH = 176;
/** A point (mm, from the foot of the vessel, y away from the eye, z up) in the picture (mm, from the middle of the picture of the coaster), and how much larger it is there. */
export function project(x, y, z) { const b = y - EYE[1], c = z - EYE[2], w = (b * CE - c * SE) / FAR; return [x / w, (b * SE + c * CE) / w, 1 / w]; }

const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
const FULL = HEAD + 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
// the pictures lie side by side in one file; here they become channels
const PART = HEAD + `uniform sampler2D t;uniform int kind,w,h;out vec4 o;
vec3 at(ivec2 p){return texelFetch(t,p,0).rgb;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);if(kind==0)o=vec4(at(p).g,at(p+ivec2(w,0)).g,at(p+ivec2(2*w,0)).g,at(p+ivec2(3*w,0)).g);else if(kind==1)o=vec4(at(p+ivec2(4*w,0)),1);
else{int q=h/4;ivec2 c=ivec2(5*w,0)+p;o=kind==2?vec4(at(c).g,at(c+ivec2(0,q)).g,at(c+ivec2(0,2*q)).g,1):vec4(at(c+ivec2(0,3*q)),1);}}`;
const CORNERS = HEAD + `uniform vec4 reach,view;out vec2 P;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);P=mix(reach.xy,reach.zw,c);gl_Position=vec4((view.xy+P*view.z)*vec2(2./view.w,2.)*vec2(1,1)-1.,0,1);}`;
const LOOK = HEAD + `
uniform sampler2D pics,drink,lamp,face;uniform highp sampler2D depth;      // depth goes from -100 to 100: that is no work for the low precision a picture has by itself
uniform vec4 frame,vessel,wave,whirl,jet,pool,strawA,strawB;   // vessel: bottom of the drink, height, level, radius of the foot
uniform vec3 eye,ground,left,right,back,foamC,jetC,poolC,rad,near,froth;
uniform float time,soft,fade,fizz,clear,full,wet,veil;
in vec2 P;out vec4 o;
const float CE=${CE.toFixed(7)},SE=${SE.toFixed(7)};
float sq(float x){return x*x;}      // pow() of a negative number is not defined: some graphics chips make a hole of it
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.4+3.)*.15;}
// how the surface stands at p, and how it leans there
float rise(vec2 p,out vec2 g){float r=length(p)+1e-3,e=exp(-r*.030),a=wave.z*e,c=r*.34-wave.w;vec2 d=p/r;
  float q=whirl.x*exp(-r*r/(whirl.y*whirl.y));vec2 s=vec2(cos(p.x*.16+p.y*.07+whirl.z),sin(p.y*.19-p.x*.05-whirl.z*1.2));
  g=wave.xy+d*(-a*.34*sin(c)-a*.030*cos(c))+d*(2.*r/(whirl.y*whirl.y)*q)+s*whirl.w*.16;return dot(wave.xy,p)+a*cos(c)-q+whirl.w*(sin(p.x*.16+p.y*.07+whirl.z)+cos(p.y*.19-p.x*.05-whirl.z*1.2))*.5;}
vec3 lin(vec3 c){return c*c;}
// a neighbour is out of focus: four looks at a coarser picture, not one, or its edges would crumble
vec4 blur(sampler2D t,vec2 p,float s){if(s<.25)return texture(t,p,s);vec2 q=vec2(abs(dFdx(p.x)),abs(dFdy(p.y)))*exp2(s)*.62;return .25*(texture(t,p+q*vec2(1,.4),s)+texture(t,p+q*vec2(-.4,1),s)+texture(t,p+q*vec2(-1,-.4),s)+texture(t,p+q*vec2(.4,-1),s));}
void main(){
  vec2 uv=vec2((P.x-frame.x)/(frame.z-frame.x),(frame.w-P.y)/(frame.w-frame.y));bool on=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.;
  vec3 dir=vec3(P.x/${FAR.toFixed(1)},CE+P.y*SE/${FAR.toFixed(1)},-SE+P.y*CE/${FAR.toFixed(1)});float px=fwidth(P.x)*(1.+soft*1.6);
  vec4 a=on?blur(pics,uv,soft):vec4(1,0,1,0);a*=a;a.xz=min(a.xz*1.03,1.);a.yw=max(a.yw-.0006,0.);{vec2 e=min(uv,1.-uv)*(frame.zw-frame.xy);float k=clamp((min(e.x,e.y)-1.)/1.6,0.,1.);a=mix(vec4(1,0,1,0),a,k);}float Te=a.x,Be=a.y*1.25,Tf=a.z,Bf=a.w*1.25;
  vec2 m=on?texture(depth,uv).rg:vec2(0,-9);float zE=m.x+100.,cover=smoothstep(-.35-px,.15,m.y);
  float base=vessel.x,level=vessel.z,some=clamp((level-base)/4.,0.,1.);
  vec3 add=vec3(Be);vec3 thru=vec3(Te);                                               // the empty vessel
  vec2 g;vec3 q;float zs=level,t=(zs-eye.z)/dir.z;q=eye+dir*t;
  float body=0.,surf=0.;vec3 pass=vec3(1);
  if(some>0.&&cover>0.){
    vec3 E=eye+dir*((zE-eye.z)/dir.z);vec2 ge;float up=level+rise(E.xy,ge),under=up-zE;
    body=cover*smoothstep(-px*.75,px*.75,under);
    for(int i=0;i<2;i++){zs=level+rise(q.xy,g);q=eye+dir*((zs-eye.z)/dir.z);}
    float edge=mix(rad.x,rad.y+.7,smoothstep(.0,-.4,q.y/rad.x))-length(q.xy);surf=cover*(1.-body)*smoothstep(-px*.5,px*.7,edge)*step(base,zs);
    // below the surface: the photograph of the full vessel
    vec2 bend=ge*vec2(.010,.006)*exp(-under*.09)*step(0.,under);vec3 F=lin(blur(drink,uv+bend,soft).rgb);
    pass=mix(vec3(1),clear>.5?pow(max(F/max(max(F.r,max(F.g,F.b)),.05),.02),vec3(.8))*pow(jetC,vec3(.6)):jetC,body);if(clear>.5&&jetC.b>.9)F*=mix(vec3(1),jetC,.8);
    float men=exp(-sq((under-.5)/.75)),lowr=exp(-sq((under-2.4)/1.3));
    vec3 bAdd,bThru;
    if(clear>.5){bThru=F;bAdd=vec3(Bf)+men*vec3(.20)*ground;bThru*=1.-lowr*.22;}
    else{bThru=vec3(Tf);bAdd=vec3(Bf)+F*(1.+.10*men-.10*lowr);}
    bAdd+=bThru*ground*(1.-veil);bThru*=veil;
    if(froth.x>0.){float ang=atan(E.x,-E.y),rag=(sin(ang*2.3+whirl.z*.13)*.6+sin(ang*4.1-whirl.z*.09+1.7)*.4)*froth.x*.13+(noise(vec2(ang*15.,8.))-.5)*froth.x*.07,q1=under/(froth.x+rag),f=smoothstep(1.22,.80,q1)*step(0.,under+px);
      float cell=noise(vec2(ang*64.,zE*2.9))*.6+noise(vec2(ang*27.,zE*1.3))*.4,rnd=sqrt(max(0.,1.-sq(E.x/rad.x)));vec3 c=foamC*(.86+.26*cell)*(.42+.58*rnd)*mix(1.12,.62,smoothstep(.0,1.05,q1));bThru=mix(bThru,vec3(0),f);bAdd=mix(bAdd,c*ground+Bf,f);}
    if(fizz>0.&&under>1.){                                                            // bubbles: they rise along the glass, larger towards the top
      float un=asin(clamp(E.x/rad.x,-.98,.98)),b=0.,s=0.;for(int k=0;k<3;k++){float n=k==0?17.:k==1?27.:39.,sz=k==0?.95:k==1?.66:.48;vec2 c=vec2(un*n/3.1416+float(k)*7.3,0);float id=floor(c.x),r=h1(vec2(id,float(k)*5.+1.)),v=mix(9.,21.,r)*(1.3-sz*.4),gap=mix(15.,40.,h1(vec2(id,9.)));
        float y=zE-time*v-r*90.,row=floor(y/gap),on1=step(h1(vec2(id+row*3.,row)),fizz);vec2 at=vec2((fract(c.x)-.5-(h1(vec2(id,row))-.5)*.5)*3.1416*rad.x/n*cos(un),(fract(y/gap)-.5)*gap);float R=sz*mix(.55,1.15,h1(vec2(row,id)))*(.6+.7*(zE-base)/vessel.y),d=length(at);
        b+=on1*smoothstep(R+px*.6,R-px*.3,d);s+=on1*smoothstep(R*.55,0.,length(at-vec2(-.3,.35)*R));}
      b=min(b,1.)*smoothstep(1.,4.,under);bAdd+=(b*.10+min(s,1.)*.42*smoothstep(1.,4.,under))*mix(vec3(1),jetC,.35);bThru*=1.-b*.18;}
    float low=smoothstep(rad.x*2.2,rad.x*2.2+16.,under);
    if(clear>.5&&wet>0.){float c=noise(vec2(E.x*.10+time*.55,zE*.075-time*.28))*noise(vec2(E.x*.13-time*.42,zE*.05+time*.33));bAdd+=(left*smoothstep(8.,-30.,E.x)+right*smoothstep(-8.,30.,E.x)+back*.5)*c*c*exp(-(zE-base)/26.)*.9*wet*step(base-2.,zE);}
    // on the surface: its photograph, bent by the waves
    vec2 s=q.xy/rad.x;s=s*.985+g*vec2(.42,.55);float sl=length(s);if(sl>.985)s*=.985/sl;vec3 C=lin(textureLod(face,vec2(.5+.5*s.x,.5-.5*s.y),soft).rgb)*1.4;
    if(clear<.5){vec3 L=vec3(.3,.6,.1);C=mix(C,jetC*dot(C,L)/dot(jetC,L),.6);}          // a thick drink is as warm on top as it is at the side
    if(clear>.5){C=pow(max(C,1e-4),vec3(mix(mix(1.,.35,smoothstep(.1,.7,max(jetC.r,jetC.b))),1.,full)));C=mix(C*(.35+.65*Te),C,smoothstep(4.,58.,level-base))*mix(pow(jetC,vec3(.42)),vec3(1),smoothstep(.1,.75,full));}
    if(clear>.5){float dark=1.-smoothstep(.1,.28,max(jetC.r,jetC.b));C=mix(C,jetC*(.55+.75*smoothstep(-.9,.9,s.y))+C*.16,dark);}float jr=length(q.xy),hit=jet.x>0.?smoothstep(6.,1.,jet.z-level):0.;C*=1.-hit*.38*exp(-sq((jr-jet.x*.9)/2.2));float glint=smoothstep(.02,.34,dot(g,vec2(-.72,.70)))-.55*smoothstep(.03,.4,dot(g,vec2(.72,-.70)));C+=glint*(clear>.5?.42:.16)*mix(vec3(1),C,.3);
    if(clear>.5)C=max(C,jetC*.62);float eL=smoothstep(1.5+px,0.,edge),bk=smoothstep(-.2,.6,q.y/rad.x);C=mix(C,C*(bk>.5?.72:1.)+vec3(.24)*(1.-bk),eL*(clear>.5?.85:.4));
    if(froth.x>0.){float r=length(q.xy)/rad.x,an=whirl.z*.07+1.9*(1.-r)*sin(whirl.z*.045);vec2 w=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xy;float n=fbm(w*.060+vec2(fbm(w*.040),fbm(w*.040+9.))*3.),n2=noise(w*.9)*.6+noise(w*2.3)*.4,vein=smoothstep(.30,.72,fbm(w*.05+vec2(n*2.4,n*1.3)));
      float cells=0.;{vec2 cw=w*.62+n*2.,ci=floor(cw),cf=cw-ci-.5;float hr=h1(ci);cells=smoothstep(.34*hr+.06,.34*hr-.04,length(cf-(vec2(hr,h1(ci+5.))-.5)*.5))*step(.62,hr)*smoothstep(.55,.95,r);}
      float k=smoothstep(.0,.16,n-(1.-froth.y)*.95+smoothstep(.62,1.,r)*froth.z);k*=1.-hit*.86*smoothstep(jet.x*2.5+1.,jet.x*1.1,jr+(noise(vec2(atan(q.y,q.x)*2.6,time*5.))-.5)*4.);vec3 c=foamC*(.72+.44*vein+.12*n2)*(.90+.16*smoothstep(26.,-26.,q.x-q.y*.4))*(1.+glint*.30);c=mix(c,c*1.28+.03,cells*.6);c*=1.-.30*smoothstep(.93,1.,r);C=mix(C,c+vec3(.02),k*.97);}
    float front=mix(1.,Te,smoothstep(base+14.,base+44.,zE));
    C*=ground*front*.985;C+=Be*(clear>.5?1.:.9);
    if(strawB.w>0.){vec2 A=strawA.xy,D=strawB.xy-A;float u=dot(P-A,D)/dot(D,D),z=mix(strawA.z,strawB.z,u),w=length(P-A-D*u);float s1=smoothstep(strawB.w+.4,strawB.w-.5,w)*smoothstep(-px,px,z-level-.6)*step(u,1.02);body*=1.-s1*step(0.,z-level);surf*=1.-s1;}
    add=mix(mix(vec3(Be),C,surf),bAdd,body);thru=mix(mix(vec3(Te),vec3(0),surf),bThru,body);
  }
  // the light of the coaster in the glass
  vec3 l=lin(on?texture(lamp,uv,soft).rgb:vec3(0))*3.;float w=max(body,smoothstep(58.,26.,zE))*mix(.20,1.,some);if(on){vec3 up_=clear>.5?pow(jetC,vec3(clamp((level-base)/24.,.5,2.4))):jetC*.4;add+=(left*l.x+right*l.y+back*l.z)*mix(pass,up_,surf)*w*mix(1.,.65,surf);}
  float in_=max(cover,0.);
  // the drink as it is poured: a rope that gets thinner while it falls
  if(jet.x>0.){float ty=-eye.y/dir.y;vec3 c=eye+dir*ty;float fall=clamp((jet.y-c.z)/230.,0.,1.),n0=noise(vec2(c.z*.055+time*9.,2.))-.5,n1=noise(vec2(c.z*.16+time*24.,5.))-.5,wob=(noise(vec2(c.z*.022+time*3.4,8.))-.5)*3.2*fall*fall,R=jet.x*(1.16-.50*sqrt(fall))*(1.+n0*.26*(.3+fall)+n1*.16*fall),x=(c.x-wob)/R;
    float n=sqrt(max(0.,1.-x*x)),lowest=jet.z-n*R*.52,in1=smoothstep(1.+px/R*.7,1.-px/R*.7,abs(x))*smoothstep(lowest-px*.7,lowest+px*.7,c.z)*smoothstep(jet.y,jet.y-7.,c.z)*smoothstep(jet.w,jet.w-46.,P.y)*(1.-body*step(R*.52,abs(c.z-jet.z)));
    if(in1>0.){float tw=n0*.5,sheen=smoothstep(.15,.0,abs(x+.44+tw))*.95+smoothstep(.09,.0,abs(x-.60+tw))*.5,run=.90+.10*noise(vec2(x*3.,c.z*.10+time*20.)),foot=smoothstep(9.,0.,c.z-jet.z);
      vec3 T=clear>.5?pow(jetC,vec3(.25+n*1.1))*mix(.30,1.,smoothstep(.05,.62,n))*mix(1.,.80,smoothstep(.30,.0,abs(x-.12+tw)))*run:vec3(0),D=clear>.5?vec3(0):jetC*(.50+.50*smoothstep(-1.,.45,-x))*run;float gl=mix(1.,.93,cover);
      vec3 A=(D+sheen*(clear>.5?.62:.30)+foot*.10*mix(vec3(1),jetC,.5))*gl;add=mix(add,A+Be*.7,in1);thru=mix(thru,T*gl,in1);}}
  // on the black disc: the drink runs out from under the vessel
  float shade=1.;{float t0=-eye.z/dir.z;vec2 p=(eye+dir*t0).xy;float r=length(p),out1=1.-in_;
    if(pool.z>0.){                                                                   // a wet sheet that runs outwards: thin behind, a thick round lip in front
      float an=atan(p.y,p.x);vec2 pq=vec2(cos(an),sin(an));float n0=noise(pq*1.7+vec2(time*.9,3.)),n1=noise(pq*2.4+vec2(time*1.3,r*.12-time*2.6)),n2=noise(pq*5.+vec2(r*.22-time*4.,4.)),lead=pool.x+(n0-.5)*5.,d=lead-r,pr=.12+px*.8;
      float k=smoothstep(-pr,pr,d)*mix(.50,1.,smoothstep(pool.y*2.2,0.,d))*smoothstep(1.,.3,(d-pool.y*1.6)/22.)*min(pool.z,1.)*smoothstep(43.2,42.4,r)*smoothstep(vessel.w-5.,vessel.w+1.,r)*mix(1.,.45*Te,in_)*(1.-body);
      float h=clamp(d/3.4,0.,1.),lip=sqrt(max(0.,1.-(h-1.)*(h-1.))),slope=(1.-h)*step(d,3.4),side=dot(pq,vec2(-.62,.78)),dull=1.-.45*smoothstep(.55,.95,max(poolC.r,max(poolC.g,poolC.b)));
      vec3 pc=poolC*(.40+.34*n1+.22*n2+.34*lip*smoothstep(9.,2.,d))*(1.-.45*slope)+vec3(.95)*dull*(smoothstep(.30,.0,abs(slope-.42))*pow(max(0.,side),3.)+smoothstep(.22,.0,abs(slope-.62))*.7*pow(max(0.,-side),6.))+vec3(.16)*dull*smoothstep(.62,.86,n2)*smoothstep(3.,8.,d);
      add=mix(add,pc,k);thru*=1.-k;}
    if(near.x>0.){float e=max(r-vessel.w+3.,0.);shade=1.-near.x*(exp(-e/4.5)*.42+exp(-e/14.)*.18)*smoothstep(46.,29.,r)*(1.-in_*.8);
      vec2 s=(p-vec2(5.,-2.5))*vec2(1.,1.12);float e2=max(length(s)-vessel.w+2.,0.);shade*=1.-near.x*(exp(-e2/3.2)*.34+exp(-e2/9.)*.24)*smoothstep(46.,34.,r)*(1.-in_*.55);}}
  thru*=shade;
  // laid over the page: exact on its ground, and what else stands behind shows through as much as the darkest of the three colours lets it
  float T=pow(clamp(min(thru.r,min(thru.g,thru.b)),0.,1.),1./2.2);vec3 gs=pow(ground,vec3(1./2.2)),c=pow(max(add+thru*ground,0.),vec3(1./2.2));c=min(c,1.);
  o=vec4(max(c-T*gs,0.),1.-T)*fade;
}`;
const DROP = HEAD + `uniform vec4 drop[48];uniform vec4 tone[48];uniform vec2 size;out vec2 q;out vec4 c;flat out float px;void main(){vec4 d=drop[gl_InstanceID];c=tone[gl_InstanceID];vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;k*=1.15;q=k;px=1.4/min(d.z,d.w);gl_Position=vec4((d.xy+k*d.zw)/size*2.-1.,0,1);}`;
const BEAD = HEAD + `in vec2 q;in vec4 c;flat in float px;out vec4 o;void main(){float r=length(q),a=smoothstep(1.+px*.5,1.-px*.5,r);if(a<=0.)discard;float n=sqrt(max(0.,1.-r*r));vec3 k=c.rgb*(.42+.75*smoothstep(-.9,.9,-q.y))*(.55+.45*smoothstep(0.,.7,n));k+=smoothstep(.34,.12,length(q-vec2(-.34,.42)))*.9+smoothstep(.5,.95,r)*smoothstep(.2,-.9,q.y)*.25;a*=c.a;o=vec4(pow(min(k,1.),vec3(1./2.2))*a,a);}`;

/** For every pixel the height at which the eye enters the vessel, and how deep inside its outline it is (mm). In slices of 4 ms: at once it would hold up a slow phone for 60. */
async function depth({ frame: [x0, y0, x1, y1], H, out, skin }) {
  const o = new Float32Array(MAPW * MAPH * 2), n = 88, R = z => { const t = Math.min(39.999, Math.max(0, z / H * 40)), i = t | 0; const o = skin || out; return o[i] + (o[i + 1] - o[i]) * (t - i); }, r = Array.from({ length: n + 1 }, (_, i) => R(H * (1 - i / n))); let since = performance.now();
  for (let j = 0; j < MAPH; j++) { if (performance.now() - since > 4) { await breath(); since = performance.now(); } for (let i = 0; i < MAPW; i++) {
    const X = x0 + (i + .5) / MAPW * (x1 - x0), Y = y1 - (j + .5) / MAPH * (y1 - y0), dx = X / FAR, dy = CE + Y * SE / FAR, dz = -SE + Y * CE / FAR; let was = -99, best = -99, z = 0, hit = false;
    for (let k = 0; k <= n; k++) { const zz = H * (1 - k / n), t = (zz - EYE[2]) / dz, a = dx * t, b = EYE[1] + dy * t, in_ = r[k] - Math.sqrt(a * a + b * b); if (!hit && in_ >= 0) { z = k ? zz + H / n * in_ / (in_ - was) : H; hit = true; } if (in_ > best) { best = in_; if (!hit) z = zz; } was = in_; }
    o[(j * MAPW + i) * 2] = z - 100; o[(j * MAPW + i) * 2 + 1] = Math.max(-9, Math.min(best, 9));
  } } return o;
}

// a picture is unpacked by a helper beside the page, the same way the coaster does it: Safari would do it in the middle of the scrolling. Without a helper the page does it itself
let helper = null, asks = 0; const waits = new Map(), DECODE = new URL('../js/decode.js', import.meta.url);
const beside = blob => new Promise(ok => { if (helper === false) return ok(null); try { helper ??= new Worker(DECODE); } catch { return ok(null); } helper.onmessage = ({ data }) => { const f = waits.get(data.id); waits.delete(data.id); f?.(data.bitmap || null); }; helper.onerror = () => { helper = false; for (const f of waits.values()) f(null); waits.clear(); }; waits.set(++asks, ok); helper.postMessage({ id: asks, blob }); });
const breath = () => new Promise(r => setTimeout(r, 12));      // lets the page have a picture in between
export async function glass(canvas, { most = 2.6e6, rest } = {}) {      // rest: resolves when nobody scrolls. A picture goes to the graphics chip only then: that holds everything up for a moment
  const full = most; let gl, look, bead, part, tex = new Map(), W = 0, H = 0, gone = false; const api = { lost: false, begin, vessel, drops, load, has: n => !!tex.get(n)?.ready, size, less() { most = Math.min(most, W * H) * .55; size(); }, fully() { most = full; size(); }, destroy, get width() { return W; }, get height() { return H; } }, asked = new Map();
  const program = (v, f) => { const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, c]) => { const x = gl.createShader(k); gl.shaderSource(x, c); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p); return { p, s }; };
  const ready = ({ p, s }) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('glass: ' + s.map(x => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function texture(w, h, inside, levels) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, inside, w, h); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  async function start() {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2');
    const c = [program(CORNERS, LOOK), program(DROP, BEAD), program(FULL, PART)], q = gl.getExtension('KHR_parallel_shader_compile'); gl.flush(); if (q) for (let i = 0; i < 300 && !c.every(x => gl.getProgramParameter(x.p, q.COMPLETION_STATUS_KHR)); i++) await wait(12); else { await wait(300); await rest?.(); }      // whoever asks for a program before it is translated makes the page stand still
    [look, bead, part] = c.map(ready); gl.useProgram(look.p); ['pics', 'drink', 'lamp', 'face', 'depth'].forEach((n, i) => gl.uniform1i(look.u[n], i)); gl.uniform3fv(look.u.eye, EYE); gl.disable(gl.DEPTH_TEST); gl.disable(gl.DITHER); size();
  }
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (w * h))), a = Math.round(w * d), b = Math.round(h * d); if (a !== canvas.width || b !== canvas.height) { canvas.width = a; canvas.height = b; } W = a; H = b; api.ratio = a / w; }
  /** The pictures of a vessel. l or s: decided by how large it will stand. */
  function load(name, big) {
    if (asked.has(name)) return asked.get(name);
    const p = (async () => {
      const b = await (await fetch(HERE + name + (big && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192 ? '-l' : '-s') + '.webp')).blob(); let im = await beside(b); if (!im) try { im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); URL.revokeObjectURL(im.src); }
      const away = () => gone || api.lost, h = im.naturalHeight || im.height, w = (im.naturalWidth || im.width) / 5.5, q = h / 4, V = VESSELS[name], lv = Math.floor(Math.log2(Math.max(w, h))) + 1, map = await depth(V); await rest?.(); if (away()) return;
      const from = texture(im.width, im.height, gl.RGBA8, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close?.();
      // each of the four parts in a step of its own: between them the loop may draw, so every step sets all it needs and leaves the canvas bound
      const f = gl.createFramebuffer(), to = []; for (const [kind, [a, c, l]] of [[w, h, lv], [w, h, lv], [w / 2, q, 4], [w / 2, q, 4]].entries()) {
        await breath(); if (away()) return; const t = texture(a, c, gl.RGBA8, l); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.useProgram(part.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform1i(part.u.t, 0); gl.uniform1i(part.u.kind, kind); gl.uniform1i(part.u.w, w); gl.uniform1i(part.u.h, h);
        gl.disable(gl.BLEND); gl.viewport(0, 0, a, c); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); to.push(t);
      }
      gl.deleteFramebuffer(f); gl.deleteTexture(from); const d = texture(MAPW, MAPH, gl.RG16F, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAPW, MAPH, gl.RG, gl.FLOAT, map); to.push(d);
      tex.set(name, { ready: true, to, V });
    })(); asked.set(name, p); p.catch(() => asked.delete(name)); return p;
  }
  function begin() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  /** One vessel. x, y: where the middle of the coaster's picture lies (px of the canvas, y from below), k: px per mm. The rest: see drinks.js, which works it out. */
  function vessel(v) {
    const T = tex.get(v.name); if (!T) return; const { V, to } = T, u = look.u, F = V.frame, jetTop = v.jet ? project(0, 0, v.jet.top)[1] : 0; gl.useProgram(look.p); to.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform4f(u.reach, Math.min(F[0], -47), -25, Math.max(F[2], 47), Math.max(F[3], jetTop)); gl.uniform4f(u.view, v.x / H, v.y / H, v.k / H, W / H); gl.uniform4fv(u.frame, F); gl.uniform4f(u.vessel, V.base, V.H, v.level, V.foot);
    gl.uniform4f(u.wave, v.lean[0], v.lean[1], v.ripple, v.phase); gl.uniform4f(u.whirl, v.dip, v.dipWide || 14, v.spin, v.rough); gl.uniform3fv(u.rad, [wide(V, v.level), Math.max(wide(V, v.level), outside(V, v.level)), 0]); gl.uniform1f(u.full, Math.min(1, (v.level - V.base) / (V.top - V.base)));
    gl.uniform3fv(u.ground, v.ground); gl.uniform3fv(u.left, v.light[0]); gl.uniform3fv(u.right, v.light[1]); gl.uniform3fv(u.back, v.light[2]); gl.uniform1f(u.time, v.time); gl.uniform1f(u.soft, v.soft); gl.uniform1f(u.fade, v.fade); gl.uniform1f(u.clear, V.clear); gl.uniform1f(u.fizz, v.fizz || 0); gl.uniform1f(u.wet, v.wet ?? 1); gl.uniform1f(u.veil, v.veil ?? 1);
    gl.uniform3fv(u.froth, v.froth || [0, 0, 0]); gl.uniform3fv(u.foamC, v.foam || [1, 1, 1]); gl.uniform4f(u.jet, v.jet ? v.jet.wide : 0, v.jet ? v.jet.top : 0, v.jet ? v.jet.end : 0, v.jet?.fade || 9e3); gl.uniform3fv(u.jetC, v.tint); gl.uniform4f(u.pool, v.pool?.at || 0, v.pool?.wide || 1, v.pool?.much || 0, 0); gl.uniform3fv(u.poolC, v.pool?.tone || v.tint); gl.uniform3f(u.near, v.shade || 0, 0, 0);
    if (V.straw) { const [a, b] = V.straw, A = project(...a), B = project(...b); gl.uniform4f(u.strawA, A[0], A[1], a[2], 0); gl.uniform4f(u.strawB, B[0], B[1], b[2], 3.1); } else gl.uniform4f(u.strawB, 0, 0, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** Loose drops: [x, y, half width, half height, r, g, b, a] each, px of the canvas, y from below. */
  const D = new Float32Array(192), C = new Float32Array(192);
  function drops(list) { const n = Math.min(48, list.length); if (!n) return; for (let i = 0; i < n; i++) { D.set(list[i].slice(0, 4), i * 4); C.set(list[i].slice(4, 8), i * 4); } gl.useProgram(bead.p); gl.uniform4fv(bead.u.drop, D); gl.uniform4fv(bead.u.tone, C); gl.uniform2f(bead.u.size, W, H); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  function destroy() { gone = true; if (helper && !waits.size) { helper.terminate(); helper = null; } gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); api.lost = true; api.onlost?.(); }); canvas.addEventListener('webglcontextrestored', async () => { if (gone) return; const names = [...tex].map(([n]) => n); tex = new Map(); asked.clear(); try { await start(); api.lost = false; api.onback?.(names); } catch { } });
  await start(); return api;
}
/** Radius of the drink at a height. */
export function radius(V, z) { const t = Math.min(39.999, Math.max(0, (z - V.base) / (V.H - V.base) * 40)), i = t | 0; return V.inn[i] + (V.inn[i + 1] - V.inn[i]) * (t - i); }
/** The same, as it looks: glass that is filled seems thinner. */
const outside = (V, z) => { const t = Math.min(39.999, Math.max(0, z / V.H * 40)), i = t | 0, o = V.skin || V.out; return o[i] + (o[i + 1] - o[i]) * (t - i); };
const wide = (V, z) => { const t = Math.min(39.999, Math.max(0, z / V.H * 40)), i = t | 0, o = V.skin || V.out, r = radius(V, z); return r + .55 * Math.max(0, o[i] + (o[i + 1] - o[i]) * (t - i) - r); };
/** How high the drink stands when a share 0...1 of the vessel is full: by volume, so a narrow place fills faster. */
export function heights(V) { const n = 120, v = [0]; for (let i = 1; i <= n; i++) v.push(v[i - 1] + radius(V, V.base + (V.top - V.base) * (i - .5) / n) ** 2); return q => { const x = Math.max(0, Math.min(1, q)) * v[n]; let i = 1; while (i < n && v[i] < x) i++; return V.base + (V.top - V.base) * (i - 1 + (x - v[i - 1]) / (v[i] - v[i - 1])) / n; }; }
export { VESSELS };
