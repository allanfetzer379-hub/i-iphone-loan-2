(()=>{
'use strict';
const $=s=>document.querySelector(s),root=$('.stage'),pad=$('.turntable'),canvas=$('#studio'),poster=$('#poster-pair');
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),small=matchMedia('(max-width:919px)');
const palettes={
  13:['#ffdae2','#db7798','#ff94bc','#ff5852'],
  14:['#bddeff','#4374be','#89cbff','#695bf5'],
  15:['#fff1bc','#cf923a','#ffda77','#ff6f39'],
  16:['#98fae6','#108574','#54ffce','#428afe'],
  17:['#e5d9ff','#845cce','#c5a5ff','#6171ff'],
  18:['#f4f5fc','#788b9c','#e4f6ff','#6b94f6']
};
const PI=Math.PI,TAU=PI*2,clamp=(n,l=0,h=1)=>Math.max(l,Math.min(h,n)),ease=t=>t*t*(3-2*t),step=(lo,hi,x)=>ease(clamp((x-lo)/(hi-lo))),mix=(a,b,v)=>a+(b-a)*v;
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
let model=+$('.models input:checked').value;
let reduced=reduce.matches,dirty=true,busy=false,inView=true,raf=0,t=0,previous=0,start=reduced?-9:0,turnStart=-9,direction=1;
let angle=0,goal=0,drag=null,introZoom=0,zoomAt=-9,x=0,y=0,nx=0,ny=0,scene;
let palette=palettes[model].map(rgb),fromTint=palette;
function setTone(){
 document.body.style.setProperty('--tint',palette[2].map(Math.round).join(' '));
 pad.setAttribute('aria-label','展示 iPhone '+model+'，左右拖曳可旋轉手機');
}
setTone();
const T=window.THREE;
function createScene(){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true});
 const world=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(4/19)*180/PI,1,.1,65);
 camera.position.set(0,0,19);
 const clock={value:0},light={value:0},bodyTint={value:new T.Vector3()},ink={value:new T.Vector3()},skin={value:new T.Vector3()},sky={value:new T.Vector3()},wash={value:0};
 const aspect={value:1},shift={value:new T.Vector2(0,0)},surge={value:0},dive={value:0},burst={value:-1},sway={value:0};

// Studio panels are reflected analytically in view space. Each finish has a different roughness.
const vertex=`
 varying vec3 n; varying vec3 v; varying vec2 st; varying vec3 local;
 void main(){local=position;vec4 mv=modelViewMatrix*vec4(position,1.); v=mv.xyz;
 n=normalize(normalMatrix * normal); st=uv; gl_Position=projectionMatrix * mv;}`;
const frag=`
 uniform vec3 tint, shade, ink;uniform float time, sweep, lightPos;uniform vec3 sky;
 varying vec3 n; varying vec3 v; varying vec2 st;varying vec3 local;
 float gaussian(float a,float width){return exp(-a*a/(width*width));}
 float band(float a, float lo, float hi,float feather){return smoothstep(lo,lo+feather,a)*(1.-smoothstep(hi-feather,hi,a));}
 void main(){
  vec3 N=normalize(n);
  vec3 R=reflect(normalize(vec3(v.xy*.012,-1.)),N);
  float hor=R.y+.18*R.x+.072*v.y;
  float a=R.x-.16*R.y+.075*v.y+.09*lightPos;
  float spec=gaussian(a-.68,.085)*.72+gaussian(a+.6,.14)*.4;
  float env=.38+.2*R.y + .41*band(hor,-.12,.67,.12)+.5*band(hor,.62,.98,.18)
     -.34*band(hor,-.56,-.18,.055) +.33*band(a,-.94,-.68,.075)+.28*band(a,.72,.93,.032);
  float soft=.66+.28*dot(N,normalize(vec3(-.55,.76,.76)))+.06*sin(.82*local.y-1.4*local.x);
  float rim=pow(max(0.,1.-abs(N.z)),3.);
  float streak=gaussian(st.x*.8+st.y*.86-sweep,.19);
  vec3 col=vec3(.5);
 #if KIND==0
  vec3 alum=mix(shade,tint,.64);
  col=alum*(env*.93+.03)+vec3(.98,1.,1.)*(spec*.64+.17*rim+.23*pow(abs(N.y),9.));
  col+=vec3(.64,.87,.93)*gaussian(hor-.54,.023)*.41;
  col=mix(col,vec3(dot(col,vec3(.3,.57,.13))),.27);
  col*=.79+.21*band(local.z,-.14,.14,.026);
  col+=vec3(.19)*gaussian(local.z+.097,.016)+vec3(.13)*gaussian(local.z-.09,.014);
  col+=vec3(.25)*band(a,-.22,.08,.024);
 #elif KIND==1
  float lit=clamp(.46+.43*st.y-.22*st.x+.08*lightPos+.19*R.x,0.,1.);
  lit=clamp(.13+.5*st.y-.15*st.x+.12*lightPos+.21*R.x+.28*gaussian(st.x-.18*st.y-.33+.29*R.x,.52),0.,1.);
  col=mix(shade*.32,mix(tint,shade,.35),lit)*soft;
  col+=vec3(.068,.08,.08)*gaussian(st.x*.79+st.y*.5+R.x*.43-.62,.36);
  col+=vec3(.104)*streak+.11*spec+.22*rim;
  col+=tint*.095*gaussian(st.x+.84*st.y+.34*R.x-1.01,.17);
  col-=vec3(.055)*smoothstep(.38,.92,st.x)*(1.-st.y);
  col+=vec3(.28)*gaussian(st.x-.012,.016)+.135*gaussian(st.y-.991,.012);
  col+=tint*(.28*gaussian(st.x-.04,.042)+.23*gaussian(st.y-.93,.074));
  col+=sky*.13*gaussian(st.x+st.y*.7-1.34,.41);
  col*=1.-.42*exp(-length((st-vec2(.18,.808))*vec2(3.,4.)));
 #elif KIND==2
  col=vec3(.021,.025,.031)+vec3(.33,.35,.38)*(spec*.7+rim*.35+pow(abs(R.y),9.)*.3);
 #elif KIND==3
  vec2 q=(st-.5)*2.;
  float r=length(q);
  vec2 dir=vec2(R.x,R.y)*.19;
  col=vec3(.026,.038,.057);
  col+=vec3(.075,.078,.088)*band(r,.75,1.,.045);
  col+=vec3(.14,.15,.165)*gaussian(r-.90,.018);
  col+=vec3(.038,.055,.05)*gaussian(r-.53,.035);
  col+=vec3(.08,.095,.115)*gaussian(r-.365,.028);
  col*=.6+.4*smoothstep(.09,.38,r);
  col+=vec3(.13,.33,.52)*gaussian(length(q-vec2(.10,-.16)-dir),.118);
  col+=vec3(.28,.18,.51)*gaussian(length(q-vec2(-.08,.115)+dir),.092);
  col+=vec3(.49,.66,.78)*gaussian(length(q-vec2(-.24,.16)-dir),.055);
  col+=vec3(.17,.24,.28)*gaussian(length(q-vec2(-.24,-.105)-dir),.071);
  col+=vec3(.55,.61,.58)*gaussian(r-.694,.038)*smoothstep(.37,.86,q.y+.56*q.x);
  col+=vec3(.42,.59,.65)*band(r,.505,.621,.055)*smoothstep(.34,.62,-q.y-.33*q.x);
  col+=vec3(.53,.64,.79)*gaussian(length(q-vec2(.4,.38)-dir),.082);
  col+=vec3(.12)*gaussian(q.x+q.y*.46+R.x-.72,.28);
 #elif KIND==4
  vec2 q=st-.5;
  vec2 u=q*vec2(.92,1.95);
  a=sin(.55*time)*.08-.33;
  u=mat2(cos(a),sin(a),-sin(a),cos(a))*u;
  u.x+=.07*sin(4.8*u.y+time*.59);
  vec3 base=vec3(.009,.016,.024)+.045*ink;
  col=base;
  for(int i=0;i<4;i++){
    float k=float(i);
    float side=mod(k,2.)<.5?1.:-1.;
    vec2 pos=u+vec2(side*(.46+.06*sin(.55*time+k)),(k-1.5)*.57+.04*sin(time*.61+k));
    pos.x+=side*pos.y*.33;
    float r=length(pos*vec2(1.03,1.12));
    float d=r-.535;
    float cosA=pos.y/max(r,.01);
    vec3 fiber=mix(ink,sky,smoothstep(-.9,.82,cosA*side)*.95);
    float luma=.65+.33*sin(cosA*3.5+k-time*.57);
    vec3 sheet=base+fiber*(.63*gaussian(d+.016,.12)+.2*gaussian(d+.16,.17)+.12*gaussian(d+.33,.08))*luma;
    sheet+=mix(fiber,vec3(1.),.76)*(.8*gaussian(d+.023,.015)+.5*gaussian(d+.058,.006)+.15*gaussian(d+.085,.003));
    sheet+=fiber*gaussian(d+.038,.071)*.21*(.55+.45*cos(d*445.));
    col=mix(col,sheet,1.-smoothstep(-.004,.009,d));
    col+=mix(fiber,vec3(1.),.35)*gaussian(d,.006)*.93;
    col+=fiber*gaussian(d,.078)*.27;
  }
  col+=.04*spec+.089*streak+.046*gaussian(st.x+st.y*.4-.88-R.x*.45,.22);
  col=mix(col,vec3(.88,.97,1.),.09*pow(max(0.,1.-abs(N.z)),1.5));
 #elif KIND==5
  col=shade*(.08+.17*env)+vec3(.31)*spec+tint*.55*gaussian(local.y-local.x*.46-.22,.19);
 #elif KIND==6
  float r=length(st-.5)*2.;
  col=mix(vec3(.98,.96,.85),vec3(.77,.76,.67),smoothstep(.52,.94,r))+.07*sin(65.*r);
 #elif KIND==7
  col=mix(tint,shade,.68)*(.52+env*.42)+.28*spec+.36*rim;
 #elif KIND==8
  col=mix(vec3(.017,.025,.036),vec3(.39,.43,.49),.11+.32*env)+.43*spec+.065*rim;
 #endif
  #if KIND==0 || KIND==7 || KIND==8
   col*=.68;
   col+=mix(ink,vec3(1.),.4)*pow(max(dot(R,normalize(vec3(-.63,.28,.63))),.0),12.)*.74;
   col+=mix(sky,vec3(1.),.47)*gaussian(R.x-.62+.14*R.y,.098)*.77;
   col+=ink*gaussian(hor+.58,.135)*.33;
   col+=ink*.27*rim;
  #endif
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
 }`;
const materials=Array.from({length:9},(_,i)=>new T.ShaderMaterial({
  vertexShader:vertex,fragmentShader:frag,defines:{KIND:i},
  uniforms:{time:clock,sweep:wash,lightPos:light,tint:bodyTint,shade:ink,ink:skin,sky}
}));

// Rounded sidewall, continuous bevel and flat caps. Normals are explicit along the polished edge.
const parts=new Map();
function slab(w,h,r,d,b){
 const key=[w,h,r,d,b].join('|'); if(parts.has(key))return parts.get(key);
 const p=[],norm=[],uv=[],index=[],segments=14, size=4*(segments+1);
 const push=(x,y,z,nx,ny,nz)=>{p.push(x,y,z);norm.push(nx,ny,nz);uv.push(.5+x/w,.5+y/h)};
 const rows=[];
 b=Math.min(b,r*.95,d/2);
 for(let side of [-1,1]){
   for(let i=0;i<=5;i++){
     const u=(side===-1?5-i:i)*PI/10;
     rows.push([r-b+b*Math.cos(u),side*(d*.5-b+b*Math.sin(u)),Math.cos(u),side*Math.sin(u)]);
   }
 }
 rows.forEach(([rad,z,horiz,vert],row)=>{
   for(let k=0;k<4;k++){
     const xc=(k===0||k===3?1:-1)*(w*.5-r),yc=(k<2?1:-1)*(h*.5-r);
     for(let i=0;i<=segments;i++){
       const ang=(k+i/segments)*PI/2, c=Math.cos(ang),s=Math.sin(ang);
       push(xc+c*rad,yc+s*rad,z,horiz*c,horiz*s,vert);
     }
   }
   for(let j=0;j<size&&row>0;j++){
     const a=(row-1)*size+j, bb=(row-1)*size+(j+1)%size;
     index.push(a,bb,bb+size,a,bb+size,a+size);
   }
 });
 for(let front of [false,true]){
   const c=p.length/3,base=front?(rows.length-1)*size:0;
   push(0,0,front?d/2:-d/2,0,0,front?1:-1);
   for(let j=0;j<size;j++){
     const a=base+j,bb=base+(j+1)%size;
     if(front)index.push(c,a,bb);else index.push(c,bb,a);
   }
 }
 const geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geom.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geom.setIndex(index);parts.set(key,geom);return geom;
}
function mesh(parent,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,materials[mat]);m.position.set(x,y,z);parent.add(m);return m;
}
function box(parent,mat,w,h,r,d,b,x=0,y=0,z=0){return mesh(parent,slab(w,h,r,d,b),mat,x,y,z)}
function disc(parent,mat,x,y,z,r,d,b=.008){return box(parent,mat,2*r,2*r,r,d,b,x,y,z)}
function group(parent){const g=new T.Group();parent.add(g);return g}

// A small reflective inlay and separate leaf on the rear glass.
function inlay(parent) {
 const mark = new T.Shape();
 mark.moveTo(.015,.245);
 mark.bezierCurveTo(-.10,.24,-.19,.34,-.32,.20);
 mark.bezierCurveTo(-.49,.035,-.33,-.265,-.235,-.37);
 mark.bezierCurveTo(-.149,-.475,-.075,-.38,.006,-.38);
 mark.bezierCurveTo(.119,-.38,.178,-.463,.269,-.347);
 mark.bezierCurveTo(.333,-.263,.368,-.193,.385,-.138);
 mark.bezierCurveTo(.22,-.079,.183,.129,.334,.21);
 mark.bezierCurveTo(.246,.326,.134,.294,.015,.245);
 const leaf=new T.Shape();
 leaf.moveTo(-.003,.307);leaf.bezierCurveTo(-.006,.431,.082,.53,.208,.545);
 leaf.bezierCurveTo(.216,.437,.115,.315,-.003,.307);
 const m=mesh(parent,new T.ShapeGeometry([mark,leaf],28),5,0,-.06,.174);
 m.scale.setScalar(.86);
}
function cameraUnit(parent,x,y,split=false) {
 const g=group(parent);g.position.set(x,y,.061);
 const housing=disc(g,0,0,0,.009,.354,.12,.024);
 const rim=disc(g,8,0,0,.07,.329,.023,.009);
 disc(g,2,0,0,.083,.312,.011,.004);
 disc(g,3,0,0,.090,.292,.004,.001);
 mesh(g,new T.TorusGeometry(.342,.012,9,64),0,0,0,.063);
 if(split){
   const layers=[];
   for(let i=0;i<6;i++){
     const layer=group(g), r=[.217,.254,.273,.279,.296,.33][i];
     const glass=i%2===0;
     if(glass){
       const optic=new T.Mesh(new T.SphereGeometry(r,56,24),lensMaterial);
       optic.scale.z=.24;
       layer.add(optic);
       mesh(layer,new T.TorusGeometry(r,.009,10,88),0);
     }else{
       const ring=mesh(layer,new T.TorusGeometry(r-.025,.026,14,96),i===5?0:8);
       ring.scale.z=1.7;
       mesh(layer,new T.TorusGeometry(r-.048,.007,8,80),0,0,0,.015);
       if(i===5){
         mesh(layer,new T.TorusGeometry(.342,.011,10,80),0,0,0,.022);
         const cover=new T.Mesh(new T.SphereGeometry(.301,48,18),lensMaterial);
         cover.scale.z=.06;
         layer.add(cover);
       }
     }
     layer.visible=false;layers.push(layer);
   }
   g.userData.layers=layers;
 }
 return g;
}
const lensMaterial=new T.ShaderMaterial({
 vertexShader:vertex,transparent:true,side:T.DoubleSide,depthWrite:false,
 uniforms:{glow:skin,blue:sky,time:clock},
 fragmentShader:`
  varying vec3 n;varying vec3 v;uniform vec3 glow,blue;uniform float time;
  void main(){
   vec3 N=normalize(n);float f=pow(1.-abs(dot(normalize(-v),N)),2.);
   vec3 R=reflect(normalize(v),N);
   float glare=pow(max(0.,dot(R,normalize(vec3(.64,1.,-.32)))),5.);
   float strip=exp(-pow(abs(R.x+.32*R.y-.42),2.)*60.);
   vec3 color=mix(blue,glow,.38+.38*sin(R.x*2.+time))+vec3(.12,.075,.1);
   color*=.33+.94*f+glare;
   gl_FragColor=vec4(color*.64+.75*glare+.59*strip,.27+.35*f+.34*glare+.31*strip);
  }`
});
function makePhone(){
 const g=group(world),back=group(g),face=group(g);
 face.rotation.y=PI;
 box(g,0,2.70,5.54,.51,.302,.052);
 box(back,8,2.633,5.476,.485,.024,.008,0,0,.148);
 box(back,1,2.614,5.459,.473,.025,.012,0,0,.16);
 inlay(back);
 // Lens housings, polished alloy, multilayer optical glass and flash.
 const next=group(back),early=group(back);
 box(next,7,.872,1.62,.434,.12,.051,-.776,1.82,.21);
 const prime=cameraUnit(next,-.776,2.188,true);cameraUnit(next,-.776,1.452);
 disc(next,0,-.092,1.816,.182,.161,.041);
 disc(next,6,-.092,1.816,.209,.128,.014);
 disc(next,2,-.091,1.514,.181,.033,.012);
 box(early,7,1.574,1.574,.425,.12,.052,-.424,1.845,.21);
 const oldPrime=cameraUnit(early,-.767,2.18,true);cameraUnit(early,-.094,1.506);
 disc(early,0,-.098,2.224,.274,.156,.034);
 disc(early,6,-.098,2.224,.296,.124,.015);
 disc(early,2,-.77,1.502,.274,.044,.018);
 for(const base of [early,next]) for(const ring of base.children) if(ring.isGroup)ring.position.z+=.197;
 // Black ceramic bezel with just a sliver of the metal frame exposed.
 box(face,8,2.658,5.50,.5,.026,.009,0,0,.146);
 box(face,2,2.641,5.485,.488,.024,.01,0,0,.157);
 box(face,4,2.485,5.325,.419,.01,.003,0,0,.171);
 const island=group(face),notch=group(face);
 box(island,2,.81,.224,.111,.012,.004,0,2.435,.179);
 disc(island,3,.29,2.435,.187,.055,.005);
 box(notch,2,1.005,.266,.111,.014,.004,0,2.575,.179);
 disc(notch,3,.33,2.534,.189,.056,.005);
 box(face,2,.545,.029,.014,.01,.004,0,2.714,.169);
 for(const [side,y,len] of [[1,1.70,.278],[1,1.02,.552],[1,.31,.552],[-1,.91,.92]]){
   const outer=box(g,8,.137,len+.038,.064,.019,.008,side*1.348,y,0);
   const key=box(g,0,.11,len,.054,.051,.016,side*1.363,y,0);
   key.rotation.y=outer.rotation.y=side*PI/2;
 }
 for(const side of [-1,1])for(const y of [-2.04,2.05]){
   box(g,7,.222,.041,.008,.006,.002,side*1.35,y,0).rotation.y=side*PI/2;
 }
 const port=box(g,2,.456,.104,.05,.01,.004,0,-2.771,0);
 port.rotation.x=PI/2;
 for(let side of [-1,1])for(let i=0;i<5;i++){
   const hole=disc(g,8,side*(.39+.116*i),-2.77,0,.032,.012);
   hole.rotation.x=PI/2;
 }
 return {g,split(u){
   const lens=early.visible?oldPrime:prime;
   lens.userData.layers.forEach((glass,i)=>{
     glass.visible=u>.01;
     glass.position.z=.097+u*(.21+i*.253);
   });
 },configure(id){
   early.visible=id<=15;next.visible=id>15;island.visible=id>=15;notch.visible=id<15;
 }};
}

const pair=[makePhone(),makePhone()];
const screenVertex=`
 varying vec2 uv0;
 void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}
`;
// Sweep a folded light ribbon around the devices. Each semicircle has a separate depth pass.
const ringShader=`
 varying vec2 uv0;
 uniform float time,ratio,pulse,zoom,blast,steer;
 uniform vec2 pointer;
 uniform vec3 hue,secondary;
 float g(float v,float w){return exp(-v*v/(w*w));}
 float peak(float v){return v*v*v*v;}
 void main(){
   vec2 p=(uv0-.5)*vec2(ratio,1.)*8.;
   float edge=(1.-smoothstep(.8,1.,abs(uv0.y*2.-1.)))*(1.-smoothstep(.76,1.,abs(uv0.x*2.-1.)));
   float t=time*.62;
   p-=vec2(.055*pointer.x,-.075*pointer.y)+vec2(0.,.23);
   float rot=.455+.091*sin(t*.55)+.074*pointer.y+.24*steer+.154*pulse-.48*zoom;
   vec2 q=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*p;
   float radius=min(ratio*3.46,4.28)*(1.-.115*zoom+.072*pulse);
   float height=1.46+.13*sin(.81*t)+.28*pulse+.42*zoom;
   q.y+=.086*sin(t+q.x*1.41)+.09*sin(1.06*q.x-.9*t)*pulse;
   vec2 o=q/vec2(radius,height);
   float r=length(o);
   vec2 d=o/max(r,.001);
   float a=atan(d.y,d.x);
   float h=(r-1.)*height;
   float w=sin(a*3.+t*1.3)*.55+.26*sin(a*5.-t*.9)+.28*cos(a-t);
   float sun=.5+.5*cos(2.*a+t*.52+.56);
   float beam=peak(.5+.5*cos(a*2.-t*1.37+steer+3.1*pulse));
   vec3 cool=mix(secondary,hue,.5+.5*sin(a*2.+t*.43+.4));
   vec3 tint=mix(hue,cool,.67);
   vec3 pearl=mix(tint,vec3(.99,1.,1.),.59);
   float luminous=.40+.29*sun+.48*beam;
   float twist=.026+.106*(.5+.5*w)+.063*pulse;
   float u=(h+.074*w)/twist;
   float glass=.29*g(u,.89)+.45*g(u+.6,.4)+.12*g(u-2.2,1.17);
   vec3 glow=tint*(glass+.11*g(h,.36)+.065*g(h,.77));
   glow+=pearl*(.68*g(u-.02,.129)+.96*g(u+.82,.098)+.34*g(u+.38,.055));
   glow+=cool*(.42*g(u-1.22,.14)+.23*g(u-2.18,.13));
   glow+=tint*(.55*g(u-2.67,.052)+.13*g(u-2.,1.54)*(.5+.5*sin(44.*u)));
   glow+=mix(cool,pearl,.35)*(.54*g(h+twist*2.7+.04*sin(a*7.-t*2.),.0095)+.26*g(h+twist*2.99,.006));
   glow*=luminous;
   float tick=.5+.5*cos(a+t*1.4+2.3*steer+2.9*pulse);
   float head=pow(max(tick,.0),140.);
   glow+=pearl*(head*g(h,.07)*.91+peak(tick)*g(h,.34)*.19);
   float side=smoothstep(-.11,.11,-d.y);
   #ifdef FRONT
     // Let the light catch the glass without hiding the display.
     glow*=side*(.83+.21*abs(d.x))*(1.-.86*zoom);
     gl_FragColor=vec4(glow*edge,1.);
   #else
     vec3 bg=vec3(.019608,.023529,.035294);
     vec3 sky=mix(secondary,hue,.5+.5*d.x);
     bg+=sky*.105*g(length(p*vec2(.72,1.)),2.9);
     bg+=tint*.155*g(length(p*vec2(.85,1.)),2.22);
     bg+=cool*.11*g(h,1.1);
     bg+=glow*(1.-side)*(1.09-.74*zoom);
     bg+=mix(secondary,hue,.89)*.055*g(h-.36,.58);
     float f=length(p);
     bg+=hue*(.12+.88*sin(blast*3.14159))*blast*(g(f-.455-blast*4.33,.055)*.24+g(f-.65-blast*4.,.41)*.21);
     bg+=hue*(.26*pulse+.05)*g(f,1.84);
     bg+=tint*.066*g(h+.21*sin(a*2.-t),.078);
     bg+=.012*(fract(sin(dot(gl_FragCoord.xy,vec2(23.1,83.7)))*4725.9)-.5);
     gl_FragColor=vec4(bg*edge,edge);
   #endif
 }`;
function ring(front){
 const mat=new T.ShaderMaterial({
   uniforms:{hue:skin,secondary:sky,time:clock,pointer:shift,ratio:aspect,pulse:surge,zoom:dive,blast:burst,steer:sway},
   defines:front?{FRONT:1}:{},depthWrite:false,depthTest:false,transparent:front,blending:front?T.CustomBlending:T.NoBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:screenVertex,fragmentShader:ringShader
 });
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),mat);
 plane.frustumCulled=false;plane.renderOrder=front?40:-50;world.add(plane);return plane;
}
const back=ring(false),over=ring(true);
// Suspended motes move in depth and scatter outwards on each model change.
const moteBuffer=new T.BufferGeometry(),coords=[];
let seed=7951;
const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
for(let i=0;i<690;i++)coords.push(rand(),rand(),rand());
moteBuffer.setAttribute('position',new T.Float32BufferAttribute(coords,3));
const pointScale={value:1};
const dust=new T.Points(moteBuffer,new T.ShaderMaterial({
 uniforms:{time:clock,hue:skin,pointer:shift,ratio:aspect,pulse:surge,zoom:dive,blast:burst,pixels:pointScale},
 transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 uniform vec2 pointer;uniform float time,pulse,zoom,ratio,blast,pixels;
 varying float alpha;
 void main(){
   float z=position.z;
   float theta=position.x*6.283185+time*(.062+z*.095);
   float rad=.61+position.y*4.51;
   float fly=0.;
   if(position.z<.38){
    fly=sin(3.14159*blast);
    rad=.62+blast*(1.9+position.y*4.);
    theta+=blast*.25;
   }
   vec3 p=vec3(cos(theta)*rad*1.32,sin(theta)*rad*.8,(z-.5)*4.);
   p.y+=.12*sin(1.16*time+theta);
   p.xy+=vec2(-pointer.x,pointer.y)*.41*(z-.52);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   vec2 uv=abs(gl_Position.xy/gl_Position.w);
   alpha=(1.-smoothstep(.68,.94,max(uv.x,uv.y)))*(.32+.29*sin(time*1.92+249.*z))*(z<.38?fly*1.91:.88);
   gl_PointSize=pixels*(.85+2.7*position.x*position.y+1.84*fly+pow(z,25.)*4.1);
 }`,
 fragmentShader:`
 uniform vec3 hue;varying float alpha;
 void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(mix(hue,vec3(1.),.42),alpha*(.35*exp(-d*d*13.)+.92*exp(-d*d*62.)));
 }`
}));
dust.frustumCulled=false;world.add(dust);

let mobile=small.matches,scale=1;
const anchor=new T.Vector3();
function resize(){
  const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;
  mobile=small.matches;aspect.value=camera.aspect=w/h;camera.updateProjectionMatrix();
  pointScale.value=Math.min(2.35,Math.max(1.73,devicePixelRatio),Math.sqrt(2180000/(w*h)));
  renderer.setPixelRatio(pointScale.value);
  renderer.setSize(w,h,false);
  scale=Math.min(mobile?.905:.936,(mobile?1.01:1.17)*camera.aspect);
}
function draw(state){
 const {show,macro,split,turn,arc,bump,flash,drift}=state;
 clock.value=t;shift.value.set(x,y);
 light.value=x+.3*Math.sin(.7*t)+.83*arc;
 wash.value=flash;surge.value=bump;burst.value=drift;dive.value=macro; sway.value=Math.sin(angle)*.9;
 [bodyTint,ink,skin,sky].forEach((c,i)=>c.value.fromArray(palette[i]).multiplyScalar(1/255));
 const close=step(.0,.9,macro);
 for(let j=0;j<2;j++){
   const phone=pair[j],g=phone.g;
   phone.configure(model);
   phone.split(j===0?split:0);
   const offset=(j?1:-1);
   const restY=(j?-.155:.396)+Math.sin(t*1.12+j*1.65)*.071;
   const phase=turn*(j?1:-1);
   const left=1.033+.18*arc+.095*Math.sin(t*.714+j);
   const z=(j?.86:-.85)+.12*Math.cos(t*.75+j);
   const lift=arc*(j?.47:-.5);
   const sx=offset*left+.05*x;
   const sy=restY+lift+.058*y+(mobile?.034:.18);
   const base=scale*(1-.054*arc);
   const roll=(j?-.288:.273)+.025*Math.sin(t*.78+.36*j)+.047*x+offset*.27*arc;
   const pitch=(j?.19:.155)-.16*y+Math.cos(t*.85+j)*.072+arc*.18*offset;
   const yaw=(j?PI-.44:.47)+.26*x+.116*Math.sin(t*.65+j)+angle+phase;
   g.rotation.order='ZXY';
   g.rotation.set(pitch,yaw,roll,'ZXY');
   g.position.set(sx*scale,sy*scale,z);
   g.scale.setScalar(base);
   if(j===0&&macro>.0001){
     // Follow the upper lens as it expands into the close-up.
     const closeAngle=.135+.99*show+.24*x+.28*Math.sin(angle);
     g.rotation.set(mix(pitch,-.18-.142*y,macro),mix(yaw-TAU*Math.round(yaw/TAU),closeAngle,macro),mix(roll,.31+.067*y,macro),'ZXY');
     const factor=mix(8.23,2.94,show)*Math.min(1,camera.aspect*.81);
     g.scale.setScalar(mix(base,factor,macro));
     anchor.set(-.776,2.188,.263).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion);
     const ax=mix(0,-1.89,show)+.06*Math.sin(t);
     const ay=mix(.24,-.33,show)+.1*Math.cos(t*.79);
     g.position.lerp(anchor.set(ax-anchor.x,ay-anchor.y,.56-anchor.z),macro);
   }else if(j===1){
     g.position.x+=close*5.8;g.position.y-=close*2.7;
     g.position.z-=close*5;g.rotation.y+=close*1.38;g.rotation.z-=close*.93;
     g.visible=close<.98;
   }
 }
 renderer.render(world,camera);
 root.classList.add('ready');
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();switchToFlat()});
return {resize,draw};
}

// Scene clock is shared by the intro, touch interaction, lighting, model changes and cutaway.
function motion(){
 const a=t-start;
 const intro=1-step(1.17,2.63,a);
 const unfold=step(.045,1.07,a);
 const lens=step(.21,.97,a)*(1-step(1.17,1.86,a));
 const u=clamp((t-turnStart)/1.38),s=ease(u);
 const arc=Math.sin(PI*s);
 const spin=(s-1)*direction*TAU;
 const wave=clamp((t-turnStart)/1.65);
 const zoom=introZoom*(1-step(0,.62,t-zoomAt));
 const show=mix(1,unfold,intro);
 const macro=Math.max(zoom,intro);
 const split=Math.max(step(.27,1,zoom),lens);
 const bump=.88*arc+.34*Math.sin(PI*step(.9,2.76,a));
 const flash=u<1?u*3-.43:(a<3.4?(a-1.8)*1.86-.36:(t%6.3)*.86-1.4);
 return {show,macro,split,turn:spin,arc,bump,flash,drift:wave};
}
function schedule(force=true){
 if(force)dirty=true;
 if(!raf&&inView&&!document.hidden)raf=requestAnimationFrame(frame);
}
function present(ts){
 const dt=previous?clamp((ts-previous)/1000,0,.085):0;previous=ts;
 if(!reduced)t+=dt;
 const lag=reduced?1:1-Math.exp(-dt*(drag?29:7.8));
 angle+=lag*(goal-angle);x+=lag*(nx-x);y+=lag*(ny-y);
 if(t-turnStart<1.55||busy){
   const amount=reduced?1:step(.025,.87,t-turnStart);
   palette=palettes[model].map((hex,i)=>rgb(hex).map((v,k)=>mix(fromTint[i][k],v,amount)));
   setTone();busy=amount<1;
 }
 scene.draw(motion());
}
function frame(ts){
 raf=0;
 if(document.hidden||!inView)return;
 const active=drag||t-turnStart<1.7||t-start<3||t-zoomAt<1.1||Math.abs(angle-goal)>.005;
 if(dirty||ts-previous>(active?13:30)){
   dirty=false;present(ts);
 }
 if(!reduced)schedule(false);
}
function resize(){scene.resize();schedule()}
function finishIntro(){
 if(t-start>=2.75)return;
 introZoom=motion().macro;
 zoomAt=t;start=-10;
}
function rotate(dir=1){
 if(reduced){goal=angle=Math.abs(Math.cos(angle/2))>.75?PI:0;schedule();return}
 turnStart=t;direction=dir;angle=goal=0;fromTint=palette;schedule();
}
function choose(){
 const value=+$('.models input:checked').value;
 if(model===value)return;
 const dir=Math.sign(value-model);
 finishIntro();
 fromTint=palette;model=value;busy=true;
 if( !root.classList.contains('ready') )poster.src='assets/device-'+model+'.png';
 if(!reduced)rotate(dir);
 else{turnStart=t-2;setTone();schedule()}
}
$('.models').addEventListener('change',choose);
window.addEventListener('pageshow',choose);
reduce.addEventListener('change',()=>{
 reduced=reduce.matches;start=turnStart=zoomAt=-10;busy=true;introZoom=x=y=nx=ny=angle=goal=0;
 schedule()
});
pad.addEventListener('pointerdown',e=>{
 if(drag||e.button!==0)return;
 pad.setPointerCapture(e.pointerId);
 pad.classList.add('held');
 finishIntro();
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,rot:angle,moved:false};
 turnStart=-8;busy=true;schedule();
});
pad.addEventListener('pointermove',e=>{
 if(drag&&e.pointerId===drag.id){
   const dx=e.clientX-drag.x;drag.moved=drag.moved||Math.abs(dx)>4;
   goal=drag.rot+dx/pad.clientWidth*TAU*1.05;
   ny=clamp((e.clientY-drag.y)/pad.clientHeight*3,-1,1);nx=0;
 }else if(e.pointerType==='mouse'&&!reduced){
   const r=pad.getBoundingClientRect();nx=clamp((e.clientX-r.left)*2/r.width-1,-1,1);
   ny=clamp((e.clientY-r.top)*2/r.height-1,-1,1);
 }
 schedule();
});
function release(e){
 if(drag?.id!==e.pointerId)return;
 const tap=!drag.moved&&e.type==='pointerup';drag=null;
 pad.classList.remove('held');nx=ny=0;
 if(tap)rotate();
 else if(!reduced){goal=Math.round(angle/TAU)*TAU;}
 schedule();
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(ev,release);
pad.addEventListener('pointerleave',()=>{if(!drag){nx=ny=0;schedule()}});
// The same scene baked at fixed angles for devices without hardware acceleration.
function switchToFlat(){
 root.classList.remove('ready');root.classList.add('flat');
 let current,seq,lastImage,firstRun=true;
 function load(m){
   const attach=()=>{
     if(m!==current)return;
     seq=window.phoneRings[m];lastImage=null;pad.hidden=false;
     if(seq.intro&&firstRun&&!reduced&&start===0){start=t;previous=0}
     firstRun=false;
     schedule();
   };
   seq=null;current=m;poster.src='assets/device-'+m+'.png';
   if(window.phoneRings?.[m])attach();
   else{
     const script=document.createElement('script');script.src='assets/ring-'+m+'.js';
     script.onload=attach;
     script.onerror=()=>{if(m===model)pad.hidden=true};
     document.head.appendChild(script);
   }
 }
 scene={resize(){},draw(state){
   if(current!==model)load(model);
   if(!seq)return;
   const elapsed=t-start;
   const spin=(Math.round((state.turn+angle)*36/TAU)%36+36)%36;
   const frame=seq.intro&&elapsed<2.75?seq.intro[Math.round(clamp(elapsed/2.75)*39)]:
     spin?seq.spin[spin]:'assets/device-'+model+'.png';
   if(frame!==lastImage){poster.src=frame;lastImage=frame}
 }};
 schedule();
}
if(T){try{scene=createScene()}catch(e){console.warn('Using prerendered frames',e.message)}}
if(!scene)switchToFlat();
resize();
new ResizeObserver(resize).observe(root);
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;previous=0;schedule()},{rootMargin:'40px'}).observe(root);
document.addEventListener('visibilitychange',()=>{previous=0;schedule()});
})();
