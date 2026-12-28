(()=>{
  if(document.documentElement.classList.contains("open-sea"))return;
  const canvas=document.getElementById('garland'), ctx=canvas.getContext('2d');
  const snow=document.getElementById('snow');
  function draw(){
    const w=canvas.clientWidth, scale=Math.min(devicePixelRatio,2);
    canvas.width=w*scale;
    canvas.height=200*scale;
    ctx.scale(scale,scale);
    const mobile=w<=640, size=mobile ? .67 : 1;
    let seed=2027;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    const y=x=>(mobile?69:79)+size*(8*Math.cos(x*2*Math.PI/w* (mobile?1:3))+3*Math.sin(x/59));
    function disc(x,y,r,color){
      ctx.fillStyle=color;
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    // A sprig with paired needles, drawn at the angle of the branch.
    function sprig(x,h,angle,length,color){
      ctx.save();ctx.translate(x,h);ctx.rotate(angle);
      ctx.strokeStyle=color;ctx.lineWidth=.85;ctx.beginPath();
      ctx.moveTo(0,0);ctx.lineTo(length,0);
      for(let j=0;j<length;j+=1.2){
        for(const side of [-1,1]){
          const l=(5+random()*9)*(1-j/length*.65);
          ctx.moveTo(j,0);ctx.lineTo(j+l,side*l*random());
        }
      }
      ctx.stroke();ctx.restore();
    }
    ctx.scale(size,size);
    const greens=['#081813','#112e24','#174133','#2b5945','#508068'];
    for(let layer=0;layer<3;layer++){
      for(let x=-45;x<w/size+45;x+=3){
        const angle=(random()-.43)*(1.55-layer*.3);
        sprig(x,y(x*size)/size+random()*9-4,x*size<w/2?angle:Math.PI-angle,
          (18+random()*20)*(1-layer*.16),greens[layer+Math.floor(random()*2.2)]);
      }
    }
    function ornament(x,drop,r,gold){
      const top=y(x*size)/size,h=top+drop;
      ctx.fillStyle='#d5ad69';ctx.fillRect(x,top,1,drop);
      ctx.fillRect(x-r*.28,h-r-4,r*.56,6);
      const g=ctx.createRadialGradient(x-r*.36,h-r*.45,0,x,h,r);
      const colors=gold?['#fff9c1','#ffcb63','#a25916','#693507','#ffc967']:['#ffb180','#ff5730','#b8190d','#5e0804','#ff6832'];
      colors.forEach((c,i)=>g.addColorStop([0,.27,.68,.91,1][i],c));
      disc(x,h,r,g);
      disc(x-r*.38,h-r*.5,r*.14,'#fffadaec');
      for(let i=0;i<80;i++){
        const a=random()*6.28,d=random()*r;
        disc(x+d*Math.cos(a),h+d*Math.sin(a),.55,'#fff6b965');
      }
    }
    const width=w/size;
    ornament(38,63,16,false);ornament(83,37,10,true);
    ornament(width-35,40,12,true);ornament(width-85,67,17,false);
    if(!mobile){ornament(width-137,33,9,true);ornament(width*.46,42,12,true)}
    const bulbs=document.createDocumentFragment();
    for(let x=3;x<width;x+=23+random()*18){
      const h=y(x*size)/size+random()*14-3;
      bulbs.append(bulb(x*size,canvas.offsetTop+h*size, w, size*(4+random()*3)));
    }
    canvas.parentElement.querySelectorAll(".bulb").forEach(el=>el.remove());
    canvas.after(bulbs);
  }

  // Shift the phase along the wire so nearby lights brighten together.
  function bulb(x,y,width,d){
    const light=document.createElement('i');
    light.className='bulb';
    light.style.left=x+'px';
    light.style.top=y+'px';
    light.style.width=d+'px';
    light.style.animationDelay=(x/width*4.8-4.8)+'s';
    return light;
  }

  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries) entry.target.classList.toggle('lit',entry.isIntersecting);
  });
  visibility.observe(canvas.parentElement);
  new ResizeObserver(draw).observe(canvas);

  // Keep the snow profile in button coordinates, even after scrolling or resizing.
  const powder=[];
  // Snow no longer settles on buttons: content stays clean.
  const banks=Array.from([],button=>{
    const layer=document.createElement('canvas');
    layer.className='snow-bank';
    layer.setAttribute('aria-hidden','true');
    layer.width=720;
    layer.height=22;
    button.append(layer);
    const bank={layer,profile:new Float32Array(360)};
    function brush(event){
      if(reduced.matches || bank.sweep || !bank.profile.some(h=>h>0))return;
      const rect=layer.getBoundingClientRect();
      const origin=event.type==='focus' ? .5 : Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
      bank.sweep={origin,age:0};
    }
    button.addEventListener('pointerenter',brush);
    button.addEventListener('pointerdown',brush);
    button.addEventListener('focus',event=>{if(button.matches(':focus-visible'))brush(event)});
    return bank;
  });

  function land(bank,index,radius){
    const {profile}=bank;
    const spread=Math.ceil((5+radius*3)*profile.length/bank.width);
    for(let i=Math.max(0,index-spread);i<=Math.min(profile.length-1,index+spread);i++){
      const weight=(1+Math.cos(Math.PI*(i-index)/spread))/2;
      profile[i]+=weight*(.8+radius*.85)*(1-profile[i]/8);
    }
    paintBank(bank);
  }
  function paintBank({layer,profile}){
    const c=layer.getContext('2d');
    c.clearRect(0,0,layer.width,layer.height);
    for(let i=0;i<profile.length;i++){
      const h=profile[i];
      if(h<=0)continue;
      c.fillStyle='#cee7fa';
      c.fillRect(i*2,18-2*h,2,2*h+Math.min(3,h));
      c.fillStyle='#fff';
      c.fillRect(i*2,18-2*h,2,h*1.5);
    }
  }

  // A ripple starts at the pointer. Only dislodge snow from occupied columns.
  function release(bank,dt){
    const {profile,sweep}=bank;
    sweep.age+=dt;
    const stride=Math.max(2,Math.round(3*profile.length/bank.width));
    for(let i=0;i<profile.length;i+=stride){
      const offset=i/profile.length-sweep.origin;
      if(Math.abs(offset)>sweep.age*4.5)continue;
      let h=0;
      for(let j=i;j<Math.min(profile.length,i+stride);j++){
        h=Math.max(h,profile[j]);
        profile[j]=0;
      }
      if(h<.08)continue;
      const x=bank.left+i*bank.width/profile.length;
      for(let n=0;n<Math.ceil(h/3);n++){
        powder.push({x,y:bank.edge-Math.random()*h,
          vx:offset*95+Math.random()*65-32,vy:-15-Math.random()*70,
          r:Math.min(2.4,.6+h*.25)*(.6+Math.random()*.6),
          age:0,duration:.36+Math.random()*.32});
      }
    }
    paintBank(bank);
    if(sweep.age>=.23)bank.sweep=null;
  }

  function drawPowder(dt){
    for(let i=powder.length-1;i>=0;i--){
      const p=powder[i];
      p.age+=dt;
      if(p.age>=p.duration){powder.splice(i,1);continue}
      p.vy+=610*dt;
      p.x+=p.vx*dt;
      p.y+=p.vy*dt;
      const t=p.age/p.duration;
      air.globalAlpha=1-t*t;
      air.beginPath();
      air.arc(p.x,p.y,p.r*(1-.5*t),0,Math.PI*2);
      air.fill();
    }
  }

  const air=snow.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let width,height,flakes=[],frame,last;
  let pointer=null,wind=0,previousScroll=scrollY;
  window.addEventListener('scroll',()=>{
    wind=Math.max(-120,Math.min(120,wind+(scrollY-previousScroll)*.4));
    previousScroll=scrollY;
  },{passive:true});
  canvas.parentElement.addEventListener('pointermove',e=>{
    if(reduced.matches)return;
    const rect=canvas.parentElement.getBoundingClientRect();
    for(const light of canvas.parentElement.querySelectorAll('.bulb')){
      const dx=parseFloat(light.style.left)+rect.left-e.clientX;
      if(Math.abs(dx)>48 || light.swing?.playState==='running')continue;
      const direction=dx>0?1:-1;
      light.swing=light.animate([0,10,-7,4,-2,0].map(x=>({
        translate:direction*x+'px '+Math.abs(x)*.25+'px',
        filter:'brightness('+(1+Math.abs(x)/9)+')'
      })),{duration:940,easing:'ease-out'});
    }
  });
  function spawn(){
    return {vx:0,vy:0,x:Math.random()*(width+60)-60,y:-3,r:.6+Math.random()*1.45,phase:Math.random()*6.28};
  }
  // Same as the sea: only a new width or a taller window resizes the snow, not the phone toolbars.
  function resize(){
    const nw=snow.clientWidth,nh=Math.max(innerHeight,document.documentElement.clientHeight);
    if(nw===width&&nh<=height)return;
    width=nw;height=nh;snow.style.height=height+'px';
    const scale=Math.min(devicePixelRatio,2);
    snow.width=width*scale;
    snow.height=height*scale;
    air.scale(scale,scale);
    flakes=Array.from({length:Math.min(140,Math.ceil(width*height/9200))},()=>({...spawn(),y:Math.random()*height}));
  }
  function fall(now){
    frame=requestAnimationFrame(fall);
    if(document.querySelector('dialog[open]') || scrollY>innerHeight+900 || document.body.classList.contains('inner'))return;
    if(!powder.length && now-last<25)return;
    const dt=Math.min(.06,(now-last)/1000);
    last=now;
    const targets=[];
    for(const bank of banks){
      const rect=bank.layer.getBoundingClientRect();
      if(rect.bottom<0 || rect.top>height || !rect.width)continue;
      bank.width=rect.width;
      bank.left=rect.left;
      bank.edge=rect.top+9;
      if(bank.sweep)release(bank,dt);
      else targets.push(bank);
    }
    air.clearRect(0,0,width,height);
    air.fillStyle='#fff';
    drawPowder(dt);
    wind*=Math.exp(-dt*3);
    const repel=pointer&&now-pointer.time<180;
    for(let i=0;i<flakes.length;i++){
      const f=flakes[i],previous=f.y+f.r;
      if(repel){
        const dx=f.x-pointer.x,dy=f.y-pointer.y,d=Math.hypot(dx,dy);
        if(d>0&&d<105){
          const push=dt*1200*(1-d/105)/d;
          f.vx+=dx*push;
          f.vy+=dy*push;
        }
      }
      f.vx*=Math.exp(-dt*4);
      f.vy*=Math.exp(-dt*4);
      f.y+=dt*(28+f.r*20+f.vy-wind*.32);
      f.x+=dt*(wind+f.vx+5+9*Math.sin(f.phase+now*.001));
      let caught=false;
      for(const bank of targets){
        const index=Math.floor((f.x-bank.left)*bank.profile.length/bank.width);
        if(index<0 || index>=bank.profile.length)continue;
        const surface=bank.edge-bank.profile[index];
        if(previous<=surface && f.y+f.r>=surface){
          land(bank,index,f.r);
          caught=true;
          break;
        }
      }
      if(caught || f.y>height+3 || f.x>width+5 || f.x< -100){
        flakes[i]=spawn();
        continue;
      }
      air.globalAlpha=f.r*.32;
      air.beginPath();
      air.arc(f.x,f.y,f.r,0,Math.PI*2);
      air.fill();
    }
  }
  function start(){
    cancelAnimationFrame(frame);
    powder.length=0;
    for(const bank of banks){
      if(bank.sweep || reduced.matches){
        bank.sweep=null;
        bank.profile.fill(0);
        paintBank(bank);
      }
    }
    air.clearRect(0,0,width,height);
    if(reduced.matches || document.hidden)return;
    last=performance.now();
    frame=requestAnimationFrame(fall);
  }
  resize();
  new ResizeObserver(resize).observe(snow);
  window.addEventListener("resize",resize);
  reduced.addEventListener('change',start);
  document.addEventListener('visibilitychange',start);
  start();
})();
