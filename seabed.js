'use strict';
// The seabed at the end of each page, drawn for the depth the visitor has reached:
// dark rock and sand lit only by living light.
(()=>{
const bed=document.querySelector('.seabed');
if(!bed)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const [month,day]=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Moscow',month:'numeric',day:'numeric'}).format(new Date()).split('/').map(Number);
const winter=month===12||(month===1&&day<=14);
const tau=Math.PI*2;
const cv=document.createElement('canvas');
cv.className='bed-art';cv.setAttribute('aria-hidden','true');bed.prepend(cv);
const ctx=cv.getContext('2d');
const still=document.createElement('canvas'),sctx=still.getContext('2d');
let W=0,H=0,dpr=1,time=0,last=0,frame=0,visible=false;
let floor,scene;

// Same random numbers on every visit, so the rocks and corals never jump around.
function seeded(n){return()=>{n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const tints={};
function spot(r,g,b){
  const key=r+','+g+','+b;if(tints[key])return tints[key];
  const c=document.createElement('canvas');c.width=c.height=64;
  const x=c.getContext('2d'),grad=x.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,`rgba(${r},${g},${b},1)`);grad.addColorStop(.18,`rgba(${r},${g},${b},.5)`);grad.addColorStop(1,`rgba(${r},${g},${b},0)`);
  x.fillStyle=grad;x.fillRect(0,0,64,64);return tints[key]=c;
}
const CYAN=[120,236,228],AMBER=[255,198,122],VIOLET=[176,146,255],WARM=[255,226,170];
function light(color,x,y,r,a){if(a<=0)return;ctx.globalAlpha=a;ctx.drawImage(spot(...color),x-r,y-r,r*2,r*2)}

function ridge(base,amp,f,seed,edge){
  const p=[];
  for(let x=-20;x<=W+20;x+=Math.max(6,W/220)){
    const k=x/W,side=Math.pow(Math.max(0,1-k/.3),2)+Math.pow(Math.max(0,(k-.7)/.3),2);
    p.push([x,base-amp*(.5*Math.sin(x*f+seed)+.3*Math.sin(x*f*2.3+seed*2)+.2*Math.sin(x*f*5.7+seed*3))-amp*edge*side]);
  }
  return p;
}
function fillRidge(g,p,fill){g.beginPath();g.moveTo(-20,H);for(const [x,y] of p)g.lineTo(x,y);g.lineTo(W+20,H);g.closePath();g.fillStyle=fill;g.fill()}
function strokeTop(g,p,style,width){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=style;g.lineWidth=width;g.stroke()}
function boulder(g,cx,cy,r,rand){
  const s1=rand()*tau,s2=rand()*tau,pts=[];
  for(let i=0;i<=48;i++){const a=i/48*tau,k=1+.13*Math.sin(3*a+s1)+.07*Math.sin(7*a+s2);pts.push([cx+Math.cos(a)*r*k,cy+Math.sin(a)*r*k*.68])}
  g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  const fill=g.createLinearGradient(0,cy-r*.7,0,cy+r*.4);fill.addColorStop(0,'#0a2432');fill.addColorStop(1,'#020a12');
  g.fillStyle=fill;g.fill();
  // living light catches only the upper edge
  g.beginPath();pts.slice(26,46).forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.strokeStyle='rgba(110,220,220,.13)';g.lineWidth=1.4;g.stroke();
  return pts;
}
// A sea fan (gorgonian): fine strands fanning out from a short stem, joined by a faint mesh,
// with tiny glowing polyps along the outer half.
function seaFan(g,x,y,size,lean,rand,polyps,line){
  const n=11,strands=[];
  for(let i=0;i<n;i++){
    const k=i/(n-1)-.5,a=-Math.PI/2+lean+k*1.9+(rand()-.5)*.08;
    const len=size*(.62+.38*Math.cos(k*2.2))*(.9+rand()*.15),bend=(rand()-.5)*size*.12;
    const sx=x+k*size*.06,sy=y-size*.08;
    const ex=sx+Math.cos(a)*len,ey=sy+Math.sin(a)*len,cx=(sx+ex)/2+bend+Math.cos(a+Math.PI/2)*size*.05,cy=(sy+ey)/2;
    strands.push(f=>{const q=1-f;return [q*q*sx+2*q*f*cx+f*f*ex,q*q*sy+2*q*f*cy+f*f*ey]});
    g.beginPath();g.moveTo(x,y);g.lineTo(sx,sy);g.quadraticCurveTo(cx,cy,ex,ey);
    g.strokeStyle=line;g.lineWidth=Math.max(.8,size*.012);g.stroke();
  }
  g.lineWidth=Math.max(.5,size*.005);g.globalAlpha=.45;
  for(const f of [.35,.5,.65,.8,.92]){
    g.beginPath();strands.forEach((s,i)=>{const [px,py]=s(f);i?g.lineTo(px,py):g.moveTo(px,py)});g.stroke();
  }
  g.globalAlpha=1;
  for(const s of strands)for(const f of [.55,.72,.88,1]){const [px,py]=s(f);polyps.push([px,py,rand()*tau])}
}
// Tube sponges: a few upright tubes with dark openings.
function sponges(g,x,y,size,rand){
  for(let i=0;i<4;i++){
    const w=size*(.16+rand()*.08),h=size*(.45+rand()*.55),tx=x+(i-1.5)*size*.2+(rand()-.5)*size*.06,tilt=(i-1.5)*.08;
    g.save();g.translate(tx,y);g.rotate(tilt);
    const body=g.createLinearGradient(-w,0,w,0);body.addColorStop(0,'#071c28');body.addColorStop(.45,'#123a44');body.addColorStop(1,'#04121c');
    g.fillStyle=body;g.beginPath();g.moveTo(-w*.8,0);g.quadraticCurveTo(-w*1.05,-h*.5,-w,-h);g.lineTo(w,-h);g.quadraticCurveTo(w*1.05,-h*.5,w*.8,0);g.closePath();g.fill();
    g.fillStyle='#020a10';g.beginPath();g.ellipse(0,-h,w,w*.32,0,0,tau);g.fill();
    g.strokeStyle='rgba(120,225,220,.22)';g.lineWidth=1;g.beginPath();g.ellipse(0,-h,w,w*.32,0,0,tau);g.stroke();
    g.restore();
  }
}

function layout(){
  const rand=seeded(1287358);
  const u=H;
  floor=x=>H*.8+H*.018*Math.sin(x*.0035+1.3)+H*.01*Math.sin(x*.011);
  const narrow=W<700;
  scene={corals:[],grass:[],anemones:[],pens:[],snow:[],plankton:[]};
  still.width=Math.round(W*dpr);still.height=Math.round(H*dpr);
  const g=sctx;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);

  // far and middle ridges, open in the centre and rising at the sides
  const far=ridge(H*.6,H*.06,.004,2,1.6),mid=ridge(H*.71,H*.05,.006,5,3.2);
  fillRidge(g,far,'#0a2433');strokeTop(g,far,'rgba(120,210,225,.05)',1);
  // distant sea fans on the far ridge, barely visible
  g.strokeStyle='rgba(40,92,104,.45)';g.lineCap='round';
  for(const k of [.24,.37,.66,.79]){
    const x=W*k,y=far[Math.round((x+20)/((W+40)/(far.length-1)))]?.[1]??H*.6;
    const tips=[];seaFan(g,x,y+4,u*.07,(rand()-.5)*.2,rand,tips,'rgba(40,92,104,.5)');
    tips.forEach((t,j)=>{if(j%3===0)scene.corals.push({x:t[0],y:t[1],p:t[2],c:CYAN,r:u*.009,a:.18})});
  }
  fillRidge(g,mid,'#061a29');strokeTop(g,mid,'rgba(120,215,225,.07)',1);

  // sand: same colour as the footer at the very bottom, so the page ends in one piece
  g.beginPath();g.moveTo(-20,H);for(let x=-20;x<=W+20;x+=8)g.lineTo(x,floor(x));g.lineTo(W+20,H);g.closePath();
  const sand=g.createLinearGradient(0,H*.76,0,H);
  sand.addColorStop(0,'#0b2c3a');sand.addColorStop(.45,'#06202d');sand.addColorStop(1,'#031322');
  g.fillStyle=sand;g.fill();
  g.strokeStyle='rgba(130,210,220,.045)';g.lineWidth=1;
  for(let i=0;i<9;i++){
    const y0=H*(.83+i*.019),wave=H*.006;
    g.beginPath();
    for(let x=-20;x<=W+20;x+=10){const y=y0+wave*Math.sin(x*.02+i*1.7)+H*.004*Math.sin(x*.004+i);x<0?g.moveTo(x,y):g.lineTo(x,y)}
    g.stroke();
  }

  // foreground boulders framing both sides, with sea fans growing on them
  const rocks=narrow?[[.02,.88,.2],[.13,.95,.13],[.97,.87,.2],[.87,.96,.12]]:[[.03,.86,.2],[.12,.94,.12],[.2,.99,.07],[.97,.85,.21],[.88,.93,.13],[.8,.99,.06]];
  const tops=[];
  for(const [kx,ky,kr] of rocks){
    const pts=boulder(g,W*kx,H*ky,u*kr*(narrow?1.15:1)*1.6,rand);
    tops.push(pts.reduce((a,b)=>b[1]<a[1]?b:a));
  }
  const fanColors=[CYAN,AMBER,CYAN,VIOLET,CYAN,AMBER];
  tops.forEach(([x,y],i)=>{
    if(i%2&&narrow)return;
    const tips=[],colour=fanColors[i%fanColors.length];
    if(i%3===2){sponges(g,x,y+u*.02,u*.16,rand);return}
    seaFan(g,x,y+u*.015,u*(.15+rand()*.06),(x<W/2?.18:-.18)+(rand()-.5)*.15,rand,tips,'rgba(30,78,90,.95)');
    tips.forEach((t,j)=>{if(j%2===0)scene.corals.push({x:t[0],y:t[1],p:t[2],c:colour,r:u*.011,a:.42})});
  });
  for(const [x,y] of tops){
    for(let i=0;i<5;i++)scene.grass.push({x:x+(rand()-.5)*u*.25,y:y+u*(.03+rand()*.04),h:u*(.08+rand()*.12),w:u*(.008+rand()*.006),p:rand()*tau,dark:rand()<.5,lean:(rand()-.5)*.5});
  }

  // an open patch of sand in the middle, with grass and anemones around it
  const padW=Math.min(H*.36,W*.3),padX=W*(winter?(narrow?.34:.42):.5);
  for(let i=0;i<14;i++){
    const side=i%2?1:-1,x=padX+side*padW*(.55+rand()*.55);
    scene.grass.push({x,y:floor(x)+u*(.01+rand()*.05),h:u*(.04+rand()*.07),w:u*(.005+rand()*.004),p:rand()*tau,dark:rand()<.4,lean:(rand()-.5)*.5});
  }
  for(const side of [-1,1]){
    const x=padX+side*padW*(.62+rand()*.12);
    scene.anemones.push({x,y:floor(x)+u*.045,r:u*.05,p:rand()*tau,c:side<0?VIOLET:CYAN});
  }
  if(!narrow)for(const k of [.27,.73]){const x=W*k+(winter&&k>.5?W*.06:0);scene.pens.push({x,y:floor(x)+u*.04,h:u*.17,p:rand()*tau})}

  if(winter){
    const x=W*(narrow?.73:.64);
    scene.tree={x,y:floor(x)+H*.035,h:Math.min(H*.56,W*.7),r:Math.min(H*.17,W*.2)};
    g.save();g.translate(x,scene.tree.y);g.scale(1,.2);
    const pool=g.createRadialGradient(0,0,0,0,0,scene.tree.r*2.4);pool.addColorStop(0,'rgba(255,190,110,.16)');pool.addColorStop(1,'rgba(255,190,110,0)');
    g.fillStyle=pool;g.beginPath();g.arc(0,0,scene.tree.r*2.4,0,tau);g.fill();g.restore();
  }
  for(let i=0;i<Math.round(W/16);i++)scene.snow.push([rand(),rand(),rand()]);
  for(let i=0;i<Math.round(W/60);i++)scene.plankton.push([rand(),rand(),rand()*tau,rand()<.3?AMBER:CYAN]);
}

function blade(b,t){
  const segs=8;let x=b.x,y=b.y;const pts=[[x,y]];
  for(let i=1;i<=segs;i++){
    const s=i/segs,sway=Math.sin(t*.8+b.p-s*2.4)*b.h*.16*s*s;
    pts.push([b.x+sway+b.h*b.lean*s*s,b.y-b.h*s*(1-.12*s*s)]);
  }
  ctx.beginPath();ctx.moveTo(pts[0][0]-b.w,pts[0][1]);
  for(let i=1;i<pts.length;i++){const k=Math.sin((1-i/segs)*Math.PI/2)*(1+.25*Math.sin(i*1.3));ctx.lineTo(pts[i][0]-b.w*k,pts[i][1])}
  for(let i=pts.length-1;i>=0;i--){const k=Math.sin((1-i/segs)*Math.PI/2)*(1+.25*Math.sin(i*1.3));ctx.lineTo(pts[i][0]+b.w*k,pts[i][1])}
  ctx.closePath();ctx.fill();
}

function draw(){
  if(!scene)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  ctx.globalAlpha=1;ctx.drawImage(still,0,0,W,H);
  const t=time,u=H;
  // marine snow
  ctx.fillStyle='rgba(200,235,245,.5)';
  for(const [x,y,z] of scene.snow){
    const px=x*W+Math.sin(t*.3+y*9)*8,py=((y+t*(.004+z*.006))%1)*H*.95;
    ctx.globalAlpha=.08+z*.2;ctx.fillRect(px,py,.7+z*1.2,.7+z*1.2);
  }
  ctx.globalCompositeOperation='lighter';
  // grass behind everything else that moves
  ctx.globalAlpha=1;
  for(const b of scene.grass){ctx.fillStyle=b.dark?'rgba(4,20,28,.95)':'rgba(14,48,54,.9)';blade(b,t)}
  // anemones
  for(const a of scene.anemones){
    ctx.globalAlpha=1;ctx.fillStyle='rgba(8,26,36,.95)';
    ctx.beginPath();ctx.ellipse(a.x,a.y,a.r*.5,a.r*.22,0,0,tau);ctx.fill();
    ctx.lineCap='round';ctx.lineWidth=Math.max(1,a.r*.06);
    for(let i=0;i<16;i++){
      const ang=-Math.PI/2+(i/15-.5)*2.3,len=a.r*(.8+.25*Math.sin(i*3.1));
      const wave=Math.sin(t*1.3+a.p+i*.7)*.25;
      const ex=a.x+Math.cos(ang+wave)*len,ey=a.y-a.r*.1+Math.sin(ang+wave)*len;
      ctx.strokeStyle=`rgba(${a.c},.28)`;
      ctx.beginPath();ctx.moveTo(a.x+(i/15-.5)*a.r*.7,a.y-a.r*.15);
      ctx.quadraticCurveTo(a.x+Math.cos(ang)*len*.55,a.y+Math.sin(ang)*len*.55,ex,ey);ctx.stroke();
      ctx.globalCompositeOperation='lighter';light(a.c,ex,ey,a.r*.12,.35+.2*Math.sin(t*2+i));ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    }
  }
  // sea pens: a slow wave of light climbs each feather
  for(const s of scene.pens){
    const sway=Math.sin(t*.7+s.p)*.05;
    ctx.save();ctx.translate(s.x,s.y);ctx.rotate(sway);
    ctx.strokeStyle='rgba(60,46,34,.9)';ctx.lineWidth=Math.max(1,s.h*.025);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-s.h);ctx.stroke();
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<14;i++){
      const k=i/13,y=-s.h*(.3+k*.68),span=s.h*.13*(1-Math.abs(k-.55)*1.2);
      const pulse=Math.max(0,Math.sin(t*1.4-k*4+s.p));
      ctx.strokeStyle=`rgba(${AMBER},${(.1+.3*pulse).toFixed(3)})`;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(-span,y+span*.4);ctx.quadraticCurveTo(0,y-span*.1,span,y+span*.4);ctx.stroke();
      light(AMBER,0,y,span*.9,.12*pulse);
    }
    ctx.restore();ctx.globalCompositeOperation='source-over';
  }
  ctx.globalCompositeOperation='lighter';
  // glowing coral tips
  for(const c of scene.corals)light(c.c,c.x,c.y,c.r,c.a*(.55+.45*Math.sin(t*1.2+c.p)));
  // drifting plankton
  for(const [x,y,ph,c] of scene.plankton){
    const px=x*W+Math.sin(t*.25+ph)*20,py=H*(.3+.6*(((y-t*.006)%1+1)%1));
    light(c,px,py,u*.012,.25+.2*Math.sin(t*1.6+ph));
  }
  if(scene.tree)tree(scene.tree,t);
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
}

// Winter: a tree made only of light, three strands spiralling up to a star.
function tree(tr,t){
  const turns=4.6,n=46;
  for(let k=0;k<3;k++){
    const pts=[];
    for(let i=0;i<=n;i++){
      const s=i/n,a=s*turns*tau+k*tau/3+t*.15,r=(1-s)*tr.r+tr.r*.03;
      pts.push([tr.x+Math.cos(a)*r,tr.y-s*tr.h+Math.sin(a)*r*.22,Math.sin(a),s]);
    }
    ctx.globalAlpha=1;ctx.lineWidth=1;ctx.strokeStyle='rgba(255,214,150,.13)';
    ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
    pts.forEach(([x,y,z,s],i)=>{
      if(i%2)return;
      const front=(z+1)/2,tw=.6+.4*Math.sin(t*2.2+i*1.7+k*2);
      const colour=(i+k)%7===0?CYAN:(i+k)%5===0?[255,140,110]:WARM;
      light(colour,x,y,tr.h*(.012+.02*front),(.25+.6*front)*tw);
    });
  }
  const sx=tr.x,sy=tr.y-tr.h-tr.h*.03,R=tr.h*.045,pulse=.85+.15*Math.sin(t*1.3);
  light(AMBER,sx,sy,R*5,.35*pulse);
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=pulse;
  ctx.beginPath();
  for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?R*.42:R;i?ctx.lineTo(sx+Math.cos(a)*r,sy+Math.sin(a)*r):ctx.moveTo(sx+Math.cos(a)*r,sy+Math.sin(a)*r)}
  ctx.closePath();ctx.fillStyle='#ffe3a6';ctx.fill();
  ctx.globalCompositeOperation='lighter';
}

function resize(){
  const r=bed.getBoundingClientRect();
  if(!r.width||!r.height)return;
  W=r.width;H=r.height;dpr=Math.min(1.5,devicePixelRatio||1);
  cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  layout();draw();
}
function loop(now){
  frame=0;
  if(!visible||document.hidden||reduced.matches)return;
  const dt=Math.min(.1,(now-last)/1000||0);
  if(now-last>=32){last=now;time+=dt;draw()}
  frame=requestAnimationFrame(loop);
}
function wake(){if(!frame&&visible&&!document.hidden&&!reduced.matches){last=performance.now();frame=requestAnimationFrame(loop)}}
new ResizeObserver(resize).observe(bed);
new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()},{rootMargin:'120px'}).observe(bed);
document.addEventListener('visibilitychange',wake);
reduced.addEventListener('change',()=>{draw();wake()});
})();
