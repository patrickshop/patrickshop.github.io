'use strict';
(()=>{
const $=s=>document.querySelector(s);
const seasonDate=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Moscow',month:'numeric',day:'numeric'}).format(new Date());
const [month,day]=seasonDate.split('/').map(Number);
const winter=month===12||(month===1&&day<=14);
document.documentElement.classList.toggle('open-sea',!winter);
if(!winter)document.querySelectorAll('.brand img').forEach(img=>img.src='assets/brand-ocean.svg');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const surface=$('.ice-line'), sea=$('#ocean'), ctx=sea.getContext('2d');
const meter=$('.depth span'),bed=$('.seabed');
const tau=Math.PI*2,rand=Math.random;
const clamp=x=>Math.min(1,Math.max(0,x));
let w,h,d=0,wet=0,level=0,velocity=0,lastY=scrollY,last=0,time=0,frame;
let pointer={x:-500,y:-500};
const dust=Array.from({length:145},()=>[rand(),rand(),rand()]);
const bubbles=[],pops=[];
const lights=Array.from({length:12},(_,i)=>[i/10-.12,rand()*3,rand()+.4]);
const fish=Array.from({length:19},(_,i)=>({x:rand()*220,y:rand()*120,s:.45+rand()*.65,dx:0,dy:0,seed:i}));
const pod=Array.from({length:5},(_,i)=>({x:[.08,.94,.18,.79,.51][i],y:rand(),r:16+rand()*19}));
// Phones show and hide their toolbars while scrolling, which changes the window height.
// The canvas keeps the tallest height seen, so it is not cleared and redrawn mid-scroll.
function resize(){
  const nw=innerWidth,nh=Math.max(innerHeight,document.documentElement.clientHeight);
  if(nw===w&&nh<=h){measure();return}
  w=nw;h=nh;
  const scale=Math.min(1.5,devicePixelRatio);
  sea.style.height=h+'px';
  sea.width=w*scale;sea.height=h*scale;ctx.setTransform(scale,0,0,scale,0,0);
  sizeLight();measure();paint(0);
}
function measure(){
  const vh=innerHeight,span=Math.max(1,document.documentElement.scrollHeight-vh);
  d=clamp(scrollY/span);
  const box=surface.getBoundingClientRect();
  level=box.top+box.height*.29;
  wet=clamp(1-level/vh);
  if(document.body.classList.contains('inner')){wet=.72+.28*d;level=-1}
  meter.textContent=Math.round(d*320)+' м';
  const style=document.documentElement.style;
  style.setProperty('--submerged',wet.toFixed(3));
  style.setProperty('--depth',d.toFixed(3));
  style.setProperty('--snow-alpha',clamp((1-wet)*1.5).toFixed(2));
  bed.classList.toggle('near',bed.getBoundingClientRect().top<vh);
  if(reduced.matches)paint(0);
}
window.addEventListener('scroll',()=>{
  velocity=Math.min(95,Math.max(-95,velocity+(scrollY-lastY)*.45));
  lastY=scrollY;measure();
},{passive:true});
new ResizeObserver(measure).observe(document.body);
window.addEventListener('resize',resize);
// The background ignores the pointer on purpose: it should never compete with the content.
function dot(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
}
function glow(x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00cbff00');dot(x,y,r,g);
}
// Pre-rendered sprites: drawing images is far cheaper than a new gradient per particle.
function sprite(size,draw){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size/2);return c}
const glowSprite=sprite(64,(g,r)=>{const a=g.createRadialGradient(r,r,0,r,r,r);a.addColorStop(0,'rgba(170,255,250,1)');a.addColorStop(.25,'rgba(80,230,240,.55)');a.addColorStop(1,'rgba(40,200,255,0)');g.fillStyle=a;g.fillRect(0,0,64,64)});
const bubbleSprite=sprite(64,(g,r)=>{const a=g.createRadialGradient(r,r,0,r,r,r-1);a.addColorStop(0,'rgba(131,222,255,.02)');a.addColorStop(.78,'rgba(72,206,255,.09)');a.addColorStop(.93,'rgba(190,240,255,.65)');a.addColorStop(1,'rgba(190,240,255,0)');g.fillStyle=a;g.fillRect(0,0,64,64);g.fillStyle='rgba(235,252,255,.85)';g.beginPath();g.ellipse(r*.62,r*.48,r*.17,r*.11,-.6,0,tau);g.fill()});
// Water colour at the top, middle and bottom of the screen for three depths.
const ZONES=[[[16,98,124],[9,66,92],[6,42,66]],[[8,52,78],[5,34,58],[3,22,40]],[[3,18,34],[2,12,26],[2,7,16]]];
const mixc=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const zone=k=>k<.5?ZONES[0].map((c,i)=>mixc(c,ZONES[1][i],k*2)):ZONES[1].map((c,i)=>mixc(c,ZONES[2][i],(k-.5)*2));
const rgb=(c,a=1)=>'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';
// Light layer at half resolution: caustics and sun rays, faded with distance from the surface.
const light=document.createElement('canvas'),lctx=light.getContext('2d');
const caustic=document.createElement('canvas'),cctx=caustic.getContext('2d');
let cImg=null;
function sizeLight(){
  light.width=Math.ceil(w/2);light.height=Math.ceil(h/2);
  const cols=Math.round(Math.min(128,Math.max(64,w/11)));
  caustic.width=cols;caustic.height=Math.max(24,Math.round(cols*h/w*.62));
  cImg=cctx.createImageData(caustic.width,caustic.height);
}
// Water caustics: a few warped sine iterations give the moving net of light under waves.
function caustics(t){
  const cw=caustic.width,ch=caustic.height,data=cImg.data,iter=4,inten=.005,shift=scrollY*.0009;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
    const px=(x/ch*.62)*tau%tau-250,py=((y/ch*.62)+shift)*tau%tau-250;
    let ix=px,iy=py,c=1;
    for(let n=0;n<iter;n++){
      const tt=t*(1-3.5/(n+1));
      const nx=px+Math.cos(tt-ix)+Math.sin(tt+iy),ny=py+Math.sin(tt-iy)+Math.cos(tt+ix);
      ix=nx;iy=ny;
      c+=1/Math.hypot(px/(Math.sin(ix+tt)/inten),py/(Math.cos(iy+tt)/inten));
    }
    c=1.17-Math.pow(c/iter,1.4);
    const v=Math.min(1,Math.pow(Math.abs(c),8));
    const k=(y*cw+x)*4;data[k]=170;data[k+1]=245;data[k+2]=255;data[k+3]=v*235;
  }
  cctx.putImageData(cImg,0,0);
}
// Faint plankton glow in deep water.
const plankton=Array.from({length:70},()=>({x:rand(),y:rand(),z:rand(),p:rand()*tau,lit:0}));
function makeBubble(x,y,big=false){
  return {x,y,r:big?4+rand()*8:1+rand()**3*8,seed:rand()*tau,vx:0,vy:0};
}
function air(dt){
  while(bubbles.length<Math.min(24,Math.ceil(w/50)))bubbles.push(makeBubble(rand()*w,rand()*h));
  for(let i=bubbles.length-1;i>=0;i--){
    const b=bubbles[i],dx=b.x-pointer.x,dy=b.y-pointer.y,l=Math.hypot(dx,dy);
    if(l<85&&l>1){b.vx+=dx/l*dt*(85-l)*2;b.vy+=dy/l*dt*(85-l)*2}
    b.vx*=Math.exp(-dt*3);b.vy*=Math.exp(-dt*3);
    b.y+=dt*(b.vy-16-b.r*4-velocity*(.4+b.r*.15));
    b.x+=dt*(b.vx+Math.sin(time*1.6+b.seed)*10);
    if(b.y<Math.max(-20,level-8)||b.x< -20||b.x>w+20||b.y>h+40){
      if(bubbles.length>w/50)bubbles.splice(i,1);
      else bubbles[i]=makeBubble(rand()*w,h+8);
      continue;
    }
    ctx.drawImage(bubbleSprite,b.x-b.r,b.y-b.r,b.r*2,b.r*2);
  }
  for(let i=pops.length-1;i>=0;i--){
    const p=pops[i];p.t+=dt*3.1;
    if(p.t>=1){pops.splice(i,1);continue}
    for(let n=0;n<9;n++)dot(p.x+Math.cos(n*2.4)*p.t*26,p.y+Math.sin(n*2.4)*p.t*26,1.7*(1-p.t),'#b2f7ff');
  }
}
// Shapes are built around a bending spine: nose at t=0, tail at t=1, half-heights from a profile.
function spinePoints(len,seg,prof,bend){
  const up=[],down=[];
  for(let i=0;i<=seg;i++){const t=i/seg,x=len*(.5-t),y=bend(t),[a,b]=prof(t);up.push(x,y-a);down.unshift(x,y+b)}
  return {up,all:up.concat(down)};
}
function smooth(g,p,closed=true){
  const n=p.length/2;g.beginPath();
  if(closed){g.moveTo((p[0]+p[2*n-2])/2,(p[1]+p[2*n-1])/2);for(let i=0;i<n;i++){const j=(i+1)%n;g.quadraticCurveTo(p[2*i],p[2*i+1],(p[2*i]+p[2*j])/2,(p[2*i+1]+p[2*j+1])/2)}g.closePath()}
  else{g.moveTo(p[0],p[1]);for(let i=1;i<n-1;i++)g.quadraticCurveTo(p[2*i],p[2*i+1],(p[2*i]+p[2*i+2])/2,(p[2*i+1]+p[2*i+3])/2);g.lineTo(p[2*n-2],p[2*n-1])}
}
const nosed=(t,at)=>t<at?Math.sqrt(1-((at-t)/at)**2):1;
// One fish, drawn properly once per tail phase; the schools then stamp these frames.
function drawFish(g,len,phase,c){
  const prof=t=>{const e=Math.pow(nosed(t,.34),.8)*(t<.34?1:1-.9*Math.pow((t-.34)/.66,.9));return [len*c.h*e,len*c.h*1.08*e]};
  const bend=t=>len*.07*t*t*Math.sin(phase-t*2.6);
  const {up,all}=spinePoints(len,16,prof,bend);
  const tx=-len/2,ty=bend(1),ang=Math.atan2(-(ty-bend(.9)),len*.1);
  g.fillStyle=c.fin;
  // tail
  g.save();g.translate(tx,ty);g.rotate(ang+.35*Math.sin(phase-3.2));
  g.beginPath();g.moveTo(len*.03,-len*.04);g.quadraticCurveTo(-len*.12,-len*.09,-len*.26,-len*.2);g.quadraticCurveTo(-len*.19,-len*.06,-len*.16,0);
  g.quadraticCurveTo(-len*.19,len*.06,-len*.26,len*.2);g.quadraticCurveTo(-len*.12,len*.09,len*.03,len*.04);g.fill();g.restore();
  // dorsal and pelvic fins
  const at=t=>[len*(.5-t),bend(t),...prof(t)];
  {const [x0,y0,a0]=at(.3),[x1,y1,a1]=at(.48),[x2,y2,a2]=at(.62);
   g.beginPath();g.moveTo(x0,y0-a0*.8);g.quadraticCurveTo(x1+len*.02,y1-a1-len*c.fh,x2,y2-a2*.7);g.closePath();g.fill();}
  {const [x0,y0,,b0]=at(.34),[x1,y1,,b1]=at(.46);
   g.beginPath();g.moveTo(x0,y0+b0*.8);g.quadraticCurveTo(x1-len*.02,y1+b1+len*c.fh*.6,x1+len*.04,y1+b1*.6);g.closePath();g.fill();}
  // body: dark back, pale belly
  const body=g.createLinearGradient(0,-len*c.h,0,len*c.h);
  body.addColorStop(0,c.top);body.addColorStop(.55,c.mid);body.addColorStop(1,c.belly);
  smooth(g,all);g.fillStyle=body;g.fill();
  // lateral line, gill and eye
  g.lineWidth=Math.max(.5,len*.018);g.strokeStyle=c.line;
  const line=[];for(let t=.14;t<=.86;t+=.06){const [x,y,a]=at(t);line.push(x,y-a*.12)}
  smooth(g,line,false);g.stroke();
  {const [x,y,a,b]=at(.22);g.beginPath();g.moveTo(x+len*.01,y-a*.7);g.quadraticCurveTo(x-len*.035,y,x+len*.01,y+b*.7);g.strokeStyle=c.gill;g.stroke();}
  {const [x,y,a]=at(.1);g.fillStyle=c.eye;g.beginPath();g.arc(x,y-a*.25,len*.028,0,tau);g.fill();
   g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.arc(x+len*.008,y-a*.32,len*.009,0,tau);g.fill();}
  g.lineWidth=Math.max(.5,len*.012);g.strokeStyle=c.rim;smooth(g,up.slice(4,up.length-6),false);g.stroke();
}
function fishFrames(len,c,n=12){
  const W=Math.ceil(len*1.35),H=Math.ceil(len*.72),k=2,frames=[];
  for(let f=0;f<n;f++){
    const cv=document.createElement('canvas');cv.width=W*k;cv.height=H*k;
    const g=cv.getContext('2d');g.scale(k,k);g.translate(W*.42,H/2);drawFish(g,len,f/n*tau,c);frames.push(cv);
  }
  return {frames,W,H,n};
}
const darkFish=fishFrames(46,{h:.15,fh:.12,top:'#0a2232',mid:'#1b4556',belly:'#3f7280',fin:'rgba(28,70,88,.7)',line:'rgba(150,215,225,.12)',gill:'rgba(150,215,225,.1)',eye:'#02090f',rim:'rgba(170,235,245,.28)'});
const silverFish=fishFrames(16,{h:.14,fh:.08,top:'#2f5162',mid:'#a3c7d2',belly:'#e4f2f5',fin:'rgba(150,195,210,.55)',line:'rgba(255,255,255,.4)',gill:'rgba(40,70,85,.35)',eye:'#05121a',rim:'rgba(230,250,255,.4)'});
function stamp(set,x,y,angle,scale,flip,phase){
  const f=set.frames[((Math.floor(phase/tau*set.n)%set.n)+set.n)%set.n];
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale*flip,scale);
  ctx.drawImage(f,-set.W*.42,-set.H/2,set.W,set.H);ctx.restore();
}
function shoal(){
  ctx.globalAlpha=wet*.62;
  for(const f of fish){
    const x=(time*(20+f.s*4)+f.x+f.seed%2*w*.52+w*.2)%(w+320)-160;
    const y=h*(.25+.49*(f.seed%2))+f.y+Math.sin(time*.7+f.x)*9-110*d;
    stamp(darkFish,x,y,.07*Math.sin(time+f.seed)+.08*Math.cos(time*.7+f.x),f.s,1,time*(5.5+f.s)+f.seed);
  }
  ctx.globalAlpha=wet;
}
function jelly(x,y,r,s){
  ctx.save();ctx.translate(x,y);
  const beat=Math.sin(time*1.8+s);
  ctx.scale(r*(1+.1*beat)/30,r*(1-.12*beat)/30);
  glow(0,-6,82,'#32cefb33');
  const g=ctx.createLinearGradient(0,-32,0,98);
  g.addColorStop(0,'#96fcffb0');g.addColorStop(.22,'#1dbfc33a');g.addColorStop(.29,'#57d6ff80');g.addColorStop(.65,'#538dff40');g.addColorStop(1,'#c89aff00');
  ctx.beginPath();ctx.moveTo(-30,4);ctx.bezierCurveTo(-31,-39,31,-39,30,4);
  for(let i=30;i>-30;i-=6)ctx.quadraticCurveTo(i-3,10,i-6,4);
  ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=g;ctx.stroke();
  for(let i=-4;i<=4;i++){
    ctx.beginPath();ctx.lineWidth=i%2?1:2.3;ctx.moveTo(i*5,4);
    for(let k=1;k<98-Math.abs(i)*7;k+=3)ctx.lineTo(i*5+Math.sin(k*.11-time*1.8+i)*k*.13,k+4);
    ctx.stroke();
  }
  ctx.restore();
}
// Humpback far away: bending body, long pectoral fins, throat pleats and flukes.
const whaleProf=t=>{const e=nosed(t,.18)*(t<.18?1:1-.93*Math.pow((t-.18)/.82,1.6));return [27*e,33*e]};
function fin(shape,x,y,angle,fill){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle=fill;ctx.fill(shape);ctx.restore()}
const whaleFin=new Path2D('M0 -5C30 -10 70 -7 100 3C86 6 80 4 74 7C60 9 30 10 0 6Z');
const fluke=new Path2D('M0 -4C10 -6 26 -14 46 -21C40 -11 35 -5 30 0C35 5 40 11 46 19C26 13 10 6 0 4Z');
function whale(){
  const cycle=(time+10)%72;if(cycle>=31)return;
  const s=Math.min(2.2,w/420),len=300,ph=time*1.05;
  const bend=t=>9*t*t*Math.sin(ph-t*2.4);
  ctx.save();ctx.translate((w+720)*(1-cycle/31)-650+150*s,h*.57-d*105);ctx.scale(-s,s);ctx.rotate(-.04*Math.sin(time*.4));
  const at=t=>[len*(.5-t),bend(t),...whaleProf(t)];
  const [fx,fy,,fb]=at(.27),sway=.12*Math.sin(time*.6);
  fin(whaleFin,fx-4,fy+fb*.42,Math.PI-.3+sway,'rgba(3,14,26,.2)');
  const {up,all}=spinePoints(len,30,whaleProf,bend);
  const [ex,ey]=at(1),ang=Math.atan2(ey-bend(.95),-len*.05);
  ctx.save();ctx.translate(ex,ey);ctx.rotate(ang+.3*Math.sin(ph-3));
  const fg=ctx.createLinearGradient(0,-20,0,20);fg.addColorStop(0,'rgba(40,90,114,.32)');fg.addColorStop(1,'rgba(4,16,30,.34)');
  ctx.fillStyle=fg;ctx.fill(fluke);ctx.restore();
  const g=ctx.createLinearGradient(0,-30,0,36);
  g.addColorStop(0,'rgba(48,100,124,.34)');g.addColorStop(.45,'rgba(12,40,60,.36)');g.addColorStop(1,'rgba(3,14,28,.34)');
  smooth(ctx,all);ctx.fillStyle=g;ctx.fill();
  ctx.lineWidth=1.2;ctx.strokeStyle='rgba(160,225,240,.07)';
  for(let k=0;k<5;k++){const p=[];for(let t=.03;t<=.42;t+=.05){const [x,y,,b]=at(t);p.push(x,y+b*(.38+k*.12))}smooth(ctx,p,false);ctx.stroke()}
  {const rim=ctx.createLinearGradient(150,0,-130,0);rim.addColorStop(0,'rgba(170,232,245,.2)');rim.addColorStop(.6,'rgba(170,232,245,.1)');rim.addColorStop(1,'rgba(170,232,245,0)');
  ctx.lineWidth=1.6;ctx.strokeStyle=rim;smooth(ctx,up.slice(2,up.length-4),false);ctx.stroke();}
  // small knobs on the head and the dorsal hump
  ctx.fillStyle='rgba(150,215,230,.08)';
  for(let t=.03;t<.15;t+=.025){const [x,y,a]=at(t);ctx.beginPath();ctx.arc(x,y-a*.92,1.6,0,tau);ctx.fill()}
  {const [x,y,a]=at(.64);ctx.beginPath();ctx.moveTo(x+14,y-a*.95);ctx.quadraticCurveTo(x,y-a-8,x-10,y-a*.9);ctx.fillStyle='rgba(20,56,76,.34)';ctx.fill()}
  {const [x,y,,b]=at(.13);ctx.fillStyle='rgba(190,235,245,.22)';ctx.beginPath();ctx.arc(x,y+b*.22,2,0,tau);ctx.fill()}
  fin(whaleFin,fx,fy+fb*.55,Math.PI-.62+sway,'rgba(18,52,72,.36)');
  ctx.restore();
}
function distant(){whale();manta();turtle();school();angler()}
// Manta ray from above: swept wings that curl as they beat, cephalic fins, pale shoulder marks.
function manta(){
  const c=(time+30)%64;if(c>36)return;
  const k=c/36,x=-200+(w+400)*k,y=h*(.42+.08*Math.sin(time*.23))-d*90,beat=Math.sin(time*1.3);
  const s=Math.min(1.5,w/900),S=84*(.84+.16*beat),tip=-16+beat*7;
  ctx.save();ctx.translate(x,y);ctx.rotate(.05*Math.sin(time*.5));ctx.scale(s,s);
  // whip tail
  ctx.beginPath();ctx.moveTo(-40,0);
  for(let i=1;i<=10;i++)ctx.lineTo(-40-i*8,Math.sin(time*1.6-i*.5)*i*.5);
  ctx.strokeStyle='rgba(4,20,36,.3)';ctx.lineWidth=2;ctx.stroke();
  const p=new Path2D();
  p.moveTo(43,0);p.lineTo(45,-5);p.quadraticCurveTo(54,-6,55,-10);p.quadraticCurveTo(50,-13,41,-12);
  p.bezierCurveTo(30,-S*.5,6,-S*.92,tip,-S);p.bezierCurveTo(-14,-S*.7,-22,-S*.3,-36,-10);p.quadraticCurveTo(-41,-6,-44,-3);
  p.lineTo(-44,3);p.quadraticCurveTo(-41,6,-36,10);p.bezierCurveTo(-22,S*.3,-14,S*.7,tip,S);p.bezierCurveTo(6,S*.92,30,S*.5,41,12);
  p.quadraticCurveTo(50,13,55,10);p.quadraticCurveTo(54,6,45,5);p.closePath();
  const g=ctx.createRadialGradient(10,0,4,0,0,S*1.05);
  g.addColorStop(0,'rgba(34,78,104,.42)');g.addColorStop(.6,'rgba(8,32,52,.38)');g.addColorStop(1,'rgba(2,14,28,.34)');
  ctx.fillStyle=g;ctx.fill(p);
  ctx.save();ctx.clip(p);
  // light catches the wing that is rising
  const lit=ctx.createLinearGradient(0,-S,0,S);
  lit.addColorStop(0,'rgba(140,220,240,'+(.05+.05*beat).toFixed(3)+')');lit.addColorStop(.5,'rgba(140,220,240,0)');lit.addColorStop(1,'rgba(140,220,240,'+(.05-.03*beat).toFixed(3)+')');
  ctx.fillStyle=lit;ctx.fillRect(-60,-S-10,130,2*S+20);
  ctx.strokeStyle='rgba(210,240,245,.035)';ctx.lineWidth=7;ctx.lineCap='round';
  for(const sg of [-1,1]){ctx.beginPath();ctx.moveTo(28,sg*10);ctx.quadraticCurveTo(12,sg*24,-4,sg*30);ctx.stroke()}
  ctx.restore();ctx.lineCap='butt';
  ctx.strokeStyle='rgba(170,230,245,.13)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(41,-12);ctx.bezierCurveTo(30,-S*.5,6,-S*.92,tip,-S);ctx.moveTo(41,12);ctx.bezierCurveTo(30,S*.5,6,S*.92,tip,S);ctx.stroke();
  ctx.strokeStyle='rgba(150,215,230,.08)';ctx.beginPath();ctx.moveTo(38,0);ctx.lineTo(-38,0);ctx.stroke();
  ctx.restore();
}
// Sea turtle paddling the other way: domed shell with scutes, beaked head, sweeping flippers.
const shell=new Path2D('M-36 5C-33 -17 -4 -24 18 -18C30 -14 37 -6 38 2C20 9 -14 11 -36 5Z');
const flipper=new Path2D('M0 -6C12 -11 28 -10 42 -3C44 -1 43 1 40 1C28 4 14 8 0 6Z');
const rearFlipper=new Path2D('M0 -4C8 -6 16 -4 22 0C15 4 8 5 0 4Z');
const turtleHead=new Path2D('M30 -3C36 -9 46 -9 52 -6C57 -4 59 -1 58 1C55 4 49 5 44 4C38 4 33 4 29 4Z');
function turtle(){
  const c=(time+4)%58;if(c>30)return;
  const x=w+120-(w+240)*c/30,y=h*(.3+.05*Math.sin(time*.4))-d*60,f=Math.sin(time*1.4),z=Math.min(1.25,w/1000);
  ctx.save();ctx.translate(x,y);ctx.scale(-z,z);ctx.rotate(.04*Math.sin(time*.7));
  fin(flipper,14,3,2.85+f*.3,'rgba(3,18,24,.3)');
  fin(rearFlipper,-30,4,2.95-f*.15,'rgba(3,18,24,.3)');
  const sk=ctx.createLinearGradient(0,-9,0,5);sk.addColorStop(0,'rgba(58,98,92,.4)');sk.addColorStop(1,'rgba(8,30,36,.4)');
  ctx.fillStyle=sk;ctx.fill(turtleHead);
  ctx.fillStyle='rgba(190,230,220,.25)';ctx.beginPath();ctx.arc(48,-3,1.4,0,tau);ctx.fill();
  const g=ctx.createLinearGradient(0,-22,0,9);
  g.addColorStop(0,'rgba(74,116,100,.44)');g.addColorStop(.6,'rgba(22,56,58,.42)');g.addColorStop(1,'rgba(6,24,30,.42)');
  ctx.fillStyle=g;ctx.fill(shell);
  ctx.save();ctx.clip(shell);ctx.strokeStyle='rgba(170,225,205,.12)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(-30,-2);ctx.bezierCurveTo(-18,-13,12,-15,32,-3);
  for(const sx of [-18,-4,10,23]){ctx.moveTo(sx,-20);ctx.quadraticCurveTo(sx-3,-10,sx+1,-1)}
  ctx.moveTo(-34,3);ctx.bezierCurveTo(-10,7,16,6,37,1);
  for(let sx=-30;sx<36;sx+=7){ctx.moveTo(sx,4.5-Math.abs(sx)*.04);ctx.lineTo(sx+1,8)}
  ctx.stroke();ctx.restore();
  ctx.strokeStyle='rgba(180,235,215,.16)';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(-34,2);ctx.bezierCurveTo(-31,-17,-4,-24,18,-18);ctx.quadraticCurveTo(31,-14,37,-4);ctx.stroke();
  fin(flipper,18,5,2.6-f*.35,'rgba(16,46,48,.42)');
  fin(rearFlipper,-27,6,2.8+f*.18,'rgba(16,46,48,.42)');
  ctx.restore();
}
// A tight school of small silver fish; they flash softly as they turn.
const silver=Array.from({length:42},(_,i)=>({ox:(i%9)*15+rand()*8,oy:Math.floor(i/9)*11+rand()*6,p:rand()*tau}));
function school(){
  const c=(time+18)%46;if(c>28)return;
  const lx=-260+(w+520)*c/28,ly=h*(.6+.06*Math.sin(time*.35))-d*120,turn=.35*Math.sin(time*.45);
  const cs=Math.cos(turn),sn=Math.sin(turn);
  for(const f of silver){
    const ox=f.ox-70+Math.sin(time*1.1+f.p)*5,oy=f.oy-25+Math.sin(time*1.7+f.p)*3;
    const x=lx+ox*cs-oy*sn,y=ly+ox*sn+oy*cs;
    ctx.globalAlpha=wet*(.2+.1*Math.max(0,Math.sin(time*.9+f.p*2)));
    stamp(silverFish,x,y,turn+.1*Math.sin(time*1.3+f.p),.85,1,time*9+f.p*3);
  }
  ctx.globalAlpha=wet;
}
// Deep water: an anglerfish, lit only by its own lure.
const anglerBody=new Path2D('M27 -3C25 -26 -4 -32 -22 -20C-32 -13 -40 -6 -48 -3L-68 -16C-64 -6 -64 6 -68 17L-48 3C-38 12 -20 26 4 23C18 21 30 14 35 4L24 2Z');
function angler(){
  const deep=clamp((d-.5)/.3);if(!deep)return;
  const x=w*(.18+.64*(.5+.5*Math.sin(time*.05))),y=h*(.58+.06*Math.sin(time*.31));
  const dir=Math.cos(time*.05)>0?1:-1,pulse=.3+.12*Math.sin(time*1.4),bob=Math.sin(time*.9)*3;
  const lx=48+bob*.4,ly=-34+bob;
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha=deep;
  // fins
  ctx.fillStyle='rgba(2,10,18,.85)';
  ctx.beginPath();ctx.moveTo(-14,-24);ctx.lineTo(-20,-34);ctx.lineTo(-24,-23);ctx.lineTo(-30,-30);ctx.lineTo(-32,-17);ctx.fill();
  ctx.beginPath();ctx.moveTo(-8,8);ctx.quadraticCurveTo(-24,14+Math.sin(time*2)*3,-20,24);ctx.quadraticCurveTo(-12,18,-4,14);ctx.fill();
  const g=ctx.createLinearGradient(0,-30,0,24);g.addColorStop(0,'rgba(10,26,36,.95)');g.addColorStop(1,'rgba(1,6,12,.95)');
  ctx.fillStyle=g;ctx.fill(anglerBody);
  // the lure's light on the face
  ctx.save();ctx.clip(anglerBody);ctx.globalCompositeOperation='lighter';
  const l=ctx.createRadialGradient(lx,ly,2,lx,ly,70);l.addColorStop(0,'rgba(110,230,210,'+(.6*pulse).toFixed(3)+')');l.addColorStop(1,'rgba(110,230,210,0)');
  ctx.fillStyle=l;ctx.fillRect(-70,-40,110,70);ctx.restore();
  // teeth, eye
  ctx.fillStyle='rgba(200,235,230,.28)';
  ctx.fillStyle='rgba(200,235,230,.22)';
  for(const [tx,ty,l] of [[25,-2,6],[28.5,-1,4],[32,0,5.5],[27,3,-5],[30.5,3.5,-3.5],[33.5,3,-4.5]]){ctx.beginPath();ctx.moveTo(tx-1,ty);ctx.lineTo(tx+.3,ty+l);ctx.lineTo(tx+1.1,ty);ctx.fill()}
  ctx.fillStyle='rgba(160,230,220,.18)';ctx.beginPath();ctx.arc(11,-13,3.4,0,tau);ctx.fill();ctx.fillStyle='rgba(1,6,10,.95)';ctx.beginPath();ctx.arc(11.6,-13,1.7,0,tau);ctx.fill();
  ctx.strokeStyle='rgba(120,220,210,'+(.25*pulse).toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-20,-20);ctx.bezierCurveTo(-4,-31,20,-28,27,-4);ctx.stroke();
  ctx.strokeStyle='rgba(120,220,210,.28)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(8,-26);ctx.quadraticCurveTo(24,-58,lx,ly);ctx.stroke();
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=deep*pulse;
  ctx.drawImage(glowSprite,lx-26,ly-26,52,52);ctx.drawImage(glowSprite,lx-6,ly-6,12,12);
  ctx.restore();
}
function paint(dt){
  ctx.clearRect(0,0,w,h);
  if(!wet)return;
  const top=Math.max(0,level),sun=Math.pow(clamp(1-d*1.9),1.3);
  ctx.save();ctx.beginPath();ctx.rect(0,top,w,h);ctx.clip();
  ctx.globalAlpha=wet;
  // Water column: lighter near the surface, near-black in the deep.
  const [c0,c1,c2]=zone(d),g=ctx.createLinearGradient(0,top,0,h);
  g.addColorStop(0,rgb(c0));g.addColorStop(.5,rgb(c1));g.addColorStop(1,rgb(c2));
  ctx.fillStyle=g;ctx.fillRect(0,top,w,h);

  // Light from above: caustics plus slanted sun rays, fading downwards.
  if(sun>.01){
    const lw=light.width,lh=light.height;
    lctx.globalCompositeOperation='source-over';lctx.clearRect(0,0,lw,lh);
    caustics(time*.45+23);
    lctx.imageSmoothingEnabled=true;lctx.globalAlpha=.45;
    lctx.drawImage(caustic,0,top/2,lw,lh*.75);
    lctx.globalAlpha=1;
    for(const [x,seed,sz] of lights){
      const from=x*lw+Math.sin(time*.22+seed)*26,to=from+lw*.2;
      const span=sz*46+22,flick=.55+.45*Math.sin(time*.6+seed*3);
      const ray=lctx.createLinearGradient(from-span,0,from+span,0);
      ray.addColorStop(0,'rgba(140,230,255,0)');ray.addColorStop(.5,'rgba(190,255,250,'+(.16*(.7+.3*flick)).toFixed(3)+')');ray.addColorStop(1,'rgba(140,230,255,0)');
      lctx.fillStyle=ray;lctx.beginPath();lctx.moveTo(from-span*.5,top/2);lctx.lineTo(from+span*.5,top/2);lctx.lineTo(to+span*1.6,lh);lctx.lineTo(to-span*1.6,lh);lctx.fill();
    }
    const fade=lctx.createLinearGradient(0,top/2,0,lh);
    fade.addColorStop(0,'#000');fade.addColorStop(.45,'rgba(0,0,0,.6)');fade.addColorStop(1,'rgba(0,0,0,.08)');
    lctx.globalCompositeOperation='destination-in';lctx.fillStyle=fade;lctx.fillRect(0,0,lw,lh);
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=wet*sun*.7;
    ctx.drawImage(light,0,0,w,h);
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=wet;
  }

  // The surface itself while it is on screen: a bright rippling line and a glow under it.
  if(level>-40&&level<h){
    const band=ctx.createLinearGradient(0,level,0,level+260);
    band.addColorStop(0,'rgba(150,240,255,.1)');band.addColorStop(1,'rgba(150,240,255,0)');
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=band;ctx.fillRect(0,level,w,260);
    ctx.beginPath();
    for(let x=0;x<=w;x+=8){
      const y=level+3*Math.sin(x*.011+time*1.2)+1.6*Math.sin(x*.033-time*2.1);
      x?ctx.lineTo(x,y):ctx.moveTo(x,y);
    }
    ctx.strokeStyle='rgba(205,250,255,.3)';ctx.lineWidth=1;ctx.stroke();
    ctx.globalCompositeOperation='source-over';
  }

  distant();shoal();
  ctx.globalAlpha=wet*.45;
  for(const f of pod)jelly(w*f.x,h+120-((time*9+f.y*(h+260)+d*300)%(h+260)),f.r,f.y*20);

  // Marine snow drifting down, with parallax while scrolling.
  ctx.fillStyle='rgba(214,238,255,.2)';
  for(const [x,y,z] of dust){
    const px=x*w+Math.sin(time*.4+7*y)*10;
    const py=((y+1-(time*(3+z*4)+d*380*z)/h)%1+1)%1*h;
    ctx.globalAlpha=wet*(.35+z*.65);ctx.fillRect(px,py,.6+z*1.4,.6+z*1.4);
  }
  ctx.globalAlpha=wet;

  // Deep water: faint, slowly pulsing plankton.
  const deep=clamp((d-.28)/.32);
  if(deep>0){
    ctx.globalCompositeOperation='lighter';
    for(const q of plankton){
      q.y-=dt*(.004+q.z*.006);if(q.y<-.05)q.y=1.05;
      const px=q.x*w+Math.sin(time*.3+q.p)*18,py=((q.y-d*.5*q.z)%1+1)%1*h;
      const a=deep*(.07+.05*Math.sin(time*.8+q.p)),r=4+q.z*7;
      ctx.globalAlpha=Math.max(0,a);ctx.drawImage(glowSprite,px-r,py-r,r*2,r*2);
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=wet;
  }

  air(dt);

  // Vignette: edges sink into darkness more the deeper we are.
  const v=ctx.createRadialGradient(w/2,h*.38,Math.min(w,h)*.25,w/2,h*.5,Math.max(w,h)*.78);
  v.addColorStop(0,'rgba(1,6,14,0)');v.addColorStop(1,'rgba(1,6,14,'+(.4+d*.35).toFixed(2)+')');
  ctx.fillStyle=v;ctx.fillRect(0,top,w,h);
  ctx.restore();
}
function run(now){
  frame=requestAnimationFrame(run);
  if(now-last<32)return;
  const dt=Math.min(.06,(now-last)/1000);last=now;
  velocity*=Math.exp(-dt*3);
  time+=dt*(1+Math.abs(velocity)*.016);
  paint(dt);
}
function resume(){
  cancelAnimationFrame(frame);
  if(!document.hidden&&!reduced.matches&&!document.querySelector('dialog[open]'))frame=requestAnimationFrame(run);
  else paint(0);
}
const mediaDialog=document.querySelector('dialog');
if(mediaDialog)new MutationObserver(resume).observe(mediaDialog,{attributes:true,attributeFilter:['open']});
resize();resume();
document.addEventListener('visibilitychange',resume);
reduced.addEventListener('change',resume);

})();
