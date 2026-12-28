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
function resize(){
  w=innerWidth;h=innerHeight;
  const scale=Math.min(1.5,devicePixelRatio);
  sea.width=w*scale;sea.height=h*scale;ctx.setTransform(scale,0,0,scale,0,0);
  sizeLight();measure();if(reduced.matches)paint(0);
}
function measure(){
  const span=Math.max(1,document.documentElement.scrollHeight-h);
  d=clamp(scrollY/span);
  const box=surface.getBoundingClientRect();
  level=box.top+box.height*.29;
  wet=clamp(1-level/h);
  if(document.body.classList.contains('inner')){wet=.72+.28*d;level=-1}
  meter.textContent=Math.round(d*320)+' м';
  const style=document.documentElement.style;
  style.setProperty('--submerged',wet.toFixed(3));
  style.setProperty('--depth',d.toFixed(3));
  style.setProperty('--snow-alpha',clamp((1-wet)*1.5).toFixed(2));
  bed.classList.toggle('near',bed.getBoundingClientRect().top<h);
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
function shoal(dt){
  for(const f of fish){
    const base=(time*(20+f.s*4)+f.x+f.seed%2*w*.52+w*.2)%(w+320)-160;
    const y=h*(.25+.49*(f.seed%2))+f.y+Math.sin(time*.7+f.x)*9-110*d;
    const dx=base+f.dx-pointer.x,dy=y+f.dy-pointer.y,l=Math.hypot(dx,dy);
    if(l<115&&l>1){f.dx+=dt*dx/l*170;f.dy+=dt*dy/l*170}
    f.dx*=Math.exp(-dt*1.2);f.dy*=Math.exp(-dt*1.2);
    ctx.save();ctx.translate(base+f.dx,y+f.dy);ctx.scale(f.s,f.s);
    ctx.rotate(.07*Math.sin(time+f.seed)+f.dy*.004);
    const tail=Math.sin(time*6+f.x)*3;
    ctx.fillStyle='#061522bd';ctx.beginPath();ctx.moveTo(20,0);ctx.quadraticCurveTo(6,-11,-12,-1);
    ctx.lineTo(-22+tail,-7);ctx.lineTo(-20+tail,0);ctx.lineTo(-22+tail,7);ctx.lineTo(-12,1);
    ctx.quadraticCurveTo(4,11,20,0);ctx.fill();
    ctx.strokeStyle='#7ed6d840';ctx.beginPath();ctx.moveTo(15,-2);ctx.quadraticCurveTo(3,-7,-9,-1);ctx.stroke();ctx.restore();
  }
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
const whale=new Path2D('M0 10Q-9 -24 42 -27Q95 -34 147 -9Q181 2 219 -9Q211 -21 191 -32Q210 -33 229 -16Q246 -33 270 -30Q242 -17 235 -7Q179 23 105 27Q100 43 65 54L78 28Q10 30 0 10');
function distant(){
  const cycle=(time+10)%72;
  if(cycle<31){
    ctx.save();ctx.translate((w+720)*(1-cycle/31)-650,h*.57-d*105);
    const scale=Math.min(2.4,w/370);ctx.scale(scale,scale);ctx.rotate(.06*Math.sin(time*.4));
    ctx.fillStyle='#0010264d';ctx.fill(whale);ctx.restore();
  }
  manta();turtle();school();angler();
}
// Manta ray gliding across mid water, wings slowly beating.
function manta(){
  const c=(time+30)%64;if(c>36)return;
  const k=c/36,x=-200+(w+400)*k,y=h*(.42+.08*Math.sin(time*.23))-d*90,beat=Math.sin(time*1.3);
  const s=Math.min(1.5,w/900)*(.9+.1*Math.cos(time*1.3)),span=62*(.82+.18*beat);
  ctx.save();ctx.translate(x,y);ctx.rotate(.05*Math.sin(time*.5));ctx.scale(s,s);
  ctx.fillStyle='rgba(2,18,36,.32)';ctx.beginPath();
  ctx.moveTo(52,-6);ctx.lineTo(60,-12);ctx.lineTo(56,-2);ctx.lineTo(56,2);ctx.lineTo(60,12);ctx.lineTo(52,6);
  ctx.quadraticCurveTo(20,span*.35,-24,span+beat*6);ctx.quadraticCurveTo(-14,span*.4,-34,8);
  ctx.lineTo(-120,1);ctx.lineTo(-34,-8);
  ctx.quadraticCurveTo(-14,-span*.4,-24,-span-beat*6);ctx.quadraticCurveTo(20,-span*.35,52,-6);ctx.fill();
  ctx.restore();
}
// Sea turtle paddling the other way, closer to the surface.
function turtle(){
  const c=(time+4)%58;if(c>30)return;
  const x=w+120-(w+240)*c/30,y=h*(.3+.05*Math.sin(time*.4))-d*60,f=Math.sin(time*1.7);
  ctx.save();ctx.translate(x,y);ctx.scale(-Math.min(1.25,w/1000),Math.min(1.25,w/1000));
  ctx.fillStyle='rgba(6,32,40,.36)';
  ctx.save();ctx.translate(14,6);ctx.rotate(.5+f*.55);ctx.beginPath();ctx.ellipse(0,15,6,20,0,0,tau);ctx.fill();ctx.restore();
  ctx.save();ctx.translate(-22,8);ctx.rotate(.9-f*.3);ctx.beginPath();ctx.ellipse(0,7,4,10,0,0,tau);ctx.fill();ctx.restore();
  ctx.beginPath();ctx.ellipse(0,0,34,17,0,0,tau);ctx.fill();
  ctx.beginPath();ctx.ellipse(40,2,10,7,.2,0,tau);ctx.fill();
  ctx.strokeStyle='rgba(120,200,190,.1)';ctx.lineWidth=1;ctx.beginPath();
  ctx.moveTo(-26,-4);ctx.quadraticCurveTo(0,-20,26,-4);ctx.moveTo(-10,-14);ctx.lineTo(-6,2);ctx.moveTo(10,-14);ctx.lineTo(6,2);ctx.stroke();
  ctx.restore();
}
// A tight school of small silver fish; single fish catch the light.
const silver=Array.from({length:42},(_,i)=>({ox:(i%9)*15+rand()*8,oy:Math.floor(i/9)*11+rand()*6,p:rand()*tau}));
function school(){
  const c=(time+18)%46;if(c>28)return;
  const lx=-260+(w+520)*c/28,ly=h*(.6+.06*Math.sin(time*.35))-d*120,turn=.35*Math.sin(time*.45);
  const cs=Math.cos(turn),sn=Math.sin(turn);
  for(const f of silver){
    const ox=f.ox-70+Math.sin(time*1.1+f.p)*5,oy=f.oy-25+Math.sin(time*1.7+f.p)*3;
    const x=lx+ox*cs-oy*sn,y=ly+ox*sn+oy*cs,wig=Math.sin(time*9+f.p)*1.2;
    ctx.fillStyle='rgba(160,214,228,.18)';ctx.beginPath();ctx.ellipse(x,y,5.5,1.9,turn,0,tau);ctx.fill();
    ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x-9,y-2.5+wig);ctx.lineTo(x-9,y+2.5+wig);ctx.fill();
  }
}
// Deep water: an anglerfish, almost invisible except for its lure.
function angler(){
  const deep=clamp((d-.5)/.3);if(!deep)return;
  const x=w*(.18+.64*(.5+.5*Math.sin(time*.05))),y=h*(.58+.06*Math.sin(time*.31));
  const dir=Math.cos(time*.05)>0?1:-1,pulse=.3+.12*Math.sin(time*1.4);
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha=deep;
  ctx.fillStyle='rgba(1,8,16,.9)';ctx.beginPath();
  ctx.moveTo(30,4);ctx.quadraticCurveTo(26,-26,-10,-20);ctx.quadraticCurveTo(-34,-14,-44,0);ctx.lineTo(-64,-14);ctx.lineTo(-60,6);ctx.lineTo(-64,22);ctx.lineTo(-44,8);ctx.quadraticCurveTo(-20,26,14,18);ctx.lineTo(30,4);ctx.fill();
  ctx.strokeStyle='rgba(120,220,210,.25)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(6,-20);ctx.quadraticCurveTo(26,-52,46,-30);ctx.stroke();
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=deep*pulse;
  ctx.drawImage(glowSprite,46-26,-30-26,52,52);ctx.drawImage(glowSprite,46-6,-30-6,12,12);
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

  distant();shoal(dt);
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

document.addEventListener('pointerover',e=>{
  const btn=e.target.closest('.btn,.round,[data-term]');
  if(!btn||reduced.matches||btn.contains(e.relatedTarget))return;
  const r=btn.getBoundingClientRect();
  const ripple=document.createElement('i');
  ripple.className='water-ring';ripple.style.left=e.clientX-r.left+'px';ripple.style.top=e.clientY-r.top+'px';
  btn.append(ripple);ripple.animate([{opacity:.85,transform:'scale(.1)'},{opacity:0,transform:'scale(1.5)'}],{duration:580,easing:'ease-out'}).onfinish=()=>ripple.remove();
});
for(const side of ['left','right']){
  const reef=document.createElement('div');reef.className='reef '+side;bed.append(reef);
  for(let n=0;n<16;n++){
    const blade=document.createElement('i');reef.append(blade);
    blade.style.cssText='left:'+rand()*100+'%;height:'+(20+rand()*80)+'%;animation-delay:-'+rand()*6+'s;rotate:'+(rand()*54-27)+'deg';
  }
}
if(!winter)return;
const tree=$('.sea-tree');
const treeCtx=tree.getContext('2d');
const bulbs=[];
for(let n=0;n<4700;n++){
  const p=rand(),r=(rand()-.5)*208*p;
  const x=120+r,y=25+p*265+Math.abs(r)*.33;
  treeCtx.beginPath();treeCtx.moveTo(x,y);treeCtx.lineTo(x+r*.16,y+rand()*12+4);
  treeCtx.strokeStyle=['#07312f','#0a433c','#145052','#082a36','#266662'][n%5];treeCtx.lineWidth=1+rand()*2;treeCtx.stroke();
}
for(let n=0;n<100;n++){
  const p=.1+n/115;
  bulbs.push([120+Math.cos(n*.48)*p*105,23+p*286+Math.sin(n*.48)*11]);
}
for(const [x,y] of bulbs){
  treeCtx.shadowBlur=14;treeCtx.shadowColor='#ffad44';
  treeCtx.fillStyle=rand()<.8?'#fff0ae':'#ff7765';
  treeCtx.beginPath();treeCtx.arc(x,y,1+rand()*1.7,0,tau);treeCtx.fill();
}
treeCtx.fillStyle='#ffdb81';treeCtx.font='38px serif';treeCtx.fillText('★',103,38);
})();
