// Browser and server run identical fixed-step physics. Only the browser draws.
const GoFigureArcade = (()=>{
 const TAU=Math.PI*2, paper='#fff6dc',gold='#ffcf42',ink='#201a39',red='#f7432c';
 const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
 function pen(c){
  c.lineJoin='round'; c.lineCap='round';
  function paint(f,s,w){if(f){c.fillStyle=f;c.fill()}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}}
  function box(x,y,b,h,f,s,w=2,r=0){c.beginPath();c.roundRect(x,y,b,h,r);paint(f,s,w)}
  function oval(x,y,a,b,f,s,w=2){c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);paint(f,s,w)}
  function line(points,s,w=2){poly(points,null,s,w)}
  function poly(points,f,s,w=2){c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);if(f)c.closePath();paint(f,s,w)}
  function at(x,y,scale,angle,fn){c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(angle);fn();c.restore()}
  function text(label,x,y,size,f,style='900',font='"Avenir Next",Arial',s,w=3){
   c.font=style+' '+size+'px '+font;c.textBaseline='middle';c.textAlign='center';
   if(s){c.lineWidth=w;c.strokeStyle=s;c.strokeText(label,x,y)}
   c.fillStyle=f;c.fillText(label,x,y)
  }
  function star(x,y,r,f){poly([x,y-r,x+r*.22,y-r*.22,x+r*.78,y,x+r*.22,y+r*.22,x,y+r,x-r*.22,y+r*.22,x-r*.78,y,x-r*.22,y-r*.22],f)}
  function smile(x,y,k=ink){
   for(const dx of [-5,5])oval(x+dx,y,1.3,2.3,k);
   c.beginPath();c.arc(x,y+2,3,0.35,Math.PI-.35);paint(null,k,1.6)
  }
  function cloud(x,y,z,color){at(x,y,z,0,()=>{
   oval(-17,0,12,9,color);oval(0,-6,15,15,color);oval(16,-1,10,10,color);box(-31,0,64,9,color,null,0,6)
  })}
  return {box,oval,line,poly,at,text,star,smile,cloud}
 }
 function retryPanel({box,text},title,bg,fg,accent,y){
  box(45,y,270,90,bg,fg,3,12);
  text(title,180,y+27,27,fg);
  text('Tap to try again',180,y+64,18,accent,'800')
 }
 const guestsPerXP=10;
 function plus(g){
  const {box,oval,line,poly,at,text,star,smile,cloud}=g.p;
  const navy='#162653', track='#fff3ce',sea='#279eda',green='#43dd95',chili='#ff664e';
  let n=5,side=0,gate=0,phase=0,flash=-1,delta=0,recruits=0,hitX=180,lastPick=0;
  const lanes=Array(6).fill(180);
  const opening=()=>[['+8','×2'],['−4','+6']];
  let queue=opening(),priorGuests=0,elapsed=0;
  const pace=t=>1+.9*(1-Math.exp(-t/25));
  let seed=g.seed;
  if(g.saved)({seed,queue,n,side,gate,phase,recruits,lastPick,priorGuests=0,elapsed=0}=g.saved);
  const snapshot=()=>({seed,queue,n,side,gate,phase,recruits,lastPick,priorGuests,elapsed});
  function random(min,max){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return min+Math.floor(seed/4294967296*(max-min+1))
  }
  // Let players stay in a lane for successive gates, but pause unattended runs.
  const paused=()=>n>0&&gate-lastPick>=5;
  const runXP=()=>Math.floor(recruits/guestsPerXP);
  function input(u){
   if(!n){
    priorGuests+=recruits;
    n=5;gate=phase=recruits=elapsed=delta=0;flash=-1;
    lanes.fill(180);queue=opening()
   }
   side=u<180?-1:1;lastPick=gate
  }
  function apply(op){
   const v=Number(op.slice(1));
   return Math.max(0,Math.round(op[0]==='×'?n*v:op[0]==='÷'?n/v:n+v*(op[0]==='+'?1:-1)));
  }
  // Always show the next pair before the current one passes. Vary the
  // arithmetic with crowd size so a long run never doubles indefinitely.
  function nextPair(){
   const add='+'+random(5,12),drop='−'+random(4,11);
   let pair;
   if(n>=55)pair=['÷2','−'+random(16,32)];
   else if(n<=12)pair=[add,random(0,1)?'×2':'×3'];
   else if(gate%4===2)pair=[drop,'÷2'];
   else if(n<25&&gate%2)pair=['×2',add];
   else if(gate%3===0)pair=[add,'+'+random(1,4)];
   else pair=[add,drop];
   return random(0,1)?pair.reverse():pair;
  }
  function tick(dt,t){
   if(!n||paused())return;
   elapsed+=dt;
   for(let i=0;i<lanes.length;i++){
    const target=i?lanes[i-1]:180+side*76;
    lanes[i]+=(target-lanes[i])*(1-Math.exp(-dt*42));
   }
   phase+=dt*Math.round(1e8*pace(elapsed))/135000000;
   if(phase<1)return;
   phase--;gate++;
   const op=queue.shift()[side>0?1:0];
   const next=apply(op);
   delta=next-n;n=next;
   recruits+=Math.max(0,delta);
   if(n)queue.push(nextPair());
   flash=t;hitX=180+(side||-1)*76;
   g.burst(hitX,285,delta>0?[green,paper,gold]:[chili,paper],16)
  }
  function runner(u,v,k,a,i){
   at(u,v,k,0,()=>{
    oval(0,0,11,3,'#7545ac35');
    for(const d of [-1,1]){
     const h=Math.sin(a)*d;
     line([d*3,-10,d*(4+h),-5,d*5,-2-h*3],navy,4);
     oval(d*5,-2-h*3,3.5,2,paper,navy,1.5)
    }
    const bob=Math.abs(Math.sin(a))*2;
    at(0,-bob,1,Math.sin(a)*.1,()=>{
     for(const d of [-1,1])line([d*5,-16,d*10,-13+3*d*Math.sin(a),d*11,-16+5*d*Math.sin(a)],navy,3);
     box(-7,-21,14,13,i%3===2?'#fe5942':'#4058ec',navy,1.8,4);
     box(-3,-16,6,2,paper);
     oval(0,-24,9,8,paper,navy,1.8);
     oval(0,-28,10,6,gold,navy,1.8);
     box(-3,-28,6,2,navy);
     oval(0,-35,2,2,navy)
    })
   })
  }
  function draw(t){
   box(0,0,360,432,'#80d8ff');
   oval(306,110,38,38,gold);cloud(26,120,1.5,paper);cloud(342,133,1.1,paper);cloud(220,113,.7,paper);
   box(0,142,360,300,sea);
   for(let i=0;i<42;i++){const y=148+((i*59+t*60)%300),u=(i*79)%360;box(u,y,7+(i%3)*6,2,'#80d8ff')}
   at(180,45,1,-.055,()=>{
    for(const [y,col,str] of [[5,navy,navy],[0,paper,navy]])text('Plus Ones',0,y,53,col,'italic 900','"Avenir Next",Arial',str,5)
    star(-144,-12,13,gold);star(142,5,12,gold)
   });
   if(!side)text('Never show up alone.',180,89,16,navy,'800');
   else text('GATE '+(n?gate+1:gate)+'    ·    '+pace(elapsed).toFixed(1)+'× SPEED',180,89,15,navy);
   const road=y=>36+(y-132)*.66;
   poly([144,132,216,132,414,432,-54,432],track,navy,3);
   if(side)poly([180,292,180+side*140,292,180+side*240,432,180,432],'#ffcf423f');
   for(let j=0;j<12;j++){
    const p=((j+phase*3)%12)/12,y=132+310*p*p,k=(y-120)/310;
    box(178,y,4,18*k,'#dbb486');
    for(const d of [-1,1]){
     const a=180+d*road(y),b=180+d*road(y+24*k);
     poly([a,y,a-d*12*k,y,b-d*12*k,y+24*k,b,y+24*k],red)
    }
   }
   for(let j=1;n&&j>=0;j--){
    const p=(1+phase-j)/2,y=147+145*(.58*p+.42*p*p),k=.43+.75*p;
    for(const [i,op] of queue[j].entries()){
     const d=i?1:-1,good=op[0]==='+'||op[0]==='×',color=good?green:chili;
     at(180+d*65*k,y,k,0,()=>{
      box(-60,-50,120,50,good?'#4bd89854':'#ff675554');
      for(const h of [-1,1]){
       box(h*57-3,-57,6,57,paper,navy,2);
       box(h*57-6,-5,12,6,navy)
      }
      box(-60,-66,120,48,color,navy,3,4);
      box(-56,-62,112,3,'#ffffff77');
      text(op,0,-40,35,navy);
      if(!j&&side===d)poly([-10,-12,10,-12,0,-1],gold,navy,2)
     })
    }
   }
   const age=t-flash;
   const count=Math.min(36,n),rows=Math.ceil(count/6),per=rows?Math.ceil(count/rows):0;
   for(let j=0;j<rows;j++){
    const size=Math.min(per,count-j*per);
    for(let i=0;i<size;i++){
     const u=lanes[j]+(i-(size-1)/2)*24+(j%2?4:0);
     const pop=delta>0&&j*per+i>=n-delta?Math.min(1,age*7):1;
     runner(u,345+(j-(rows-1)/2)*15,(1.04+j*.025)*pop,t*14+i*3+j*4,i+j)
    }
   }
   at(lanes[5],409,1+(age<.3?.15*Math.sin(age/.3*Math.PI):0),0,()=>{
    box(-57,-14,114,28,navy,null,0,16);
    text(n+(n===1?' guest':' guests'),0,1,16,paper)
   });
   if(!n)retryPanel(g.p,'No guests left',navy,paper,gold,154);
   else if(age<.46)text((delta>0?'+':'')+delta,hitX,285-age*55,30,delta>0?'#067751':'#bf2616','900','"Avenir Next",Arial',paper,4);
   if(paused()){
    box(60,178,240,52,navy,paper,2,10);
    text('Tap a lane to resume',180,204,19,paper)
   }
   if(!side){for(const d of [-1,1])at(180+d*74,373,1,d<0?Math.PI:0,()=>line([-8,-10,4,0,-8,10],navy,5))}
  }
  return {tick,draw,input,snapshot,xp:()=>Math.floor((priorGuests+recruits)/guestsPerXP),score:()=>(priorGuests+recruits)+' guests added',
   // Only a repeat within this gate is redundant. New gate picks reset
   // the unattended timer, and a pick after game over starts another run.
   repeatsPick:u=>n>0&&lastPick===gate&&side===(u<180?-1:1),
   get runXP(){return runXP()},get over(){return !n},get paused(){return paused()}}
 }
 function breakfast(g){
  const {box,oval,line,poly,at,text,star,smile}=g.p;
  const bg='#251e42',jam='#ff6b6d',mint='#75d9b0',blue='#8fb6fc';
  let x=180,target=180,bx=179,by=292,vx=123,vy=-245,points=0,waiting=false,hit=-1,level=0;
  const bricks=[];
  const formations=[
   ['.#####.','#######','#######','#######','.#####.'],
   ['.##.##.','#######','#######','.#####.','..###..','...#...'],
   ['..#.#..','.#####.','##.#.##','#######','.#.#.#.','#.....#'],
   ['...#...','..###..','.##.##.','##...##','.##.##.','..###..'],
   ['#..#..#','##.#.##','#######','.#####.','.#####.'],
   ['#######','.#####.','..###..','..###..','.#####.','#######']
  ];
  const balls=3;
  let remaining,clearedAt,boardsCleared=0,misses=0,priorPoints=0,priorBoards=0;
  const over=()=>misses>=balls;
  function rack(){
   bricks.length=0;
   const rows=formations[level%formations.length];
   rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
     if(row[i]!== '#')continue;
     bricks.push({x:14+i*48,y:105+j*25,w:44,h:21,color:[jam,'#ffa45c',gold,mint,blue][(j+level)%5],butter:(i+j*3)%8===2})
    }
   });
   remaining=bricks.length;
  }
  if(g.saved)({x,target,bx,by,vx,vy,points,waiting,level,clearedAt,boardsCleared,misses=0,priorPoints=0,priorBoards=0}=g.saved);
  rack();
  if(g.saved)for(const i of g.saved.dead){bricks[i].dead=true;remaining--}
  const snapshot=()=>({x,target,bx,by,vx,vy,points,waiting,level,clearedAt,boardsCleared,misses,priorPoints,priorBoards,
   dead:bricks.flatMap((b,i)=>b.dead?[i]:[])});
  function input(u){
   if(over()){
    priorPoints+=points;priorBoards+=boardsCleared;
    misses=points=boardsCleared=level=0;
    x=180;bx=179;by=292;vx=123;vy=-245;hit=-1;clearedAt=undefined;rack()
   }
   target=clamp(u,49,311);waiting=false
  }
  function tick(dt,t){
   if(over())return;
   const prev=x;
   x+=clamp(target-x,-1100*dt,1100*dt);
   // Only refill a fully cleared rack, with the ball safely below it.
   if(!remaining&&t-clearedAt>=.85&&by>270){level++;rack()}
   if(waiting){bx=x;by=352;return}
   const y0=by,x0=bx;
   bx+=vx*dt;by+=vy*dt;
   if(bx<15||bx>345){vx=-vx;bx=clamp(bx,15,345)}
   if(by<101){vy=Math.abs(vy);by=101}
   if(vy>0&&by>=356&&y0<=356&&bx>=Math.min(prev,x)-49&&bx<=Math.max(prev,x)+49){
    let angle=clamp((bx-x)/46,-1,1)*1.14;
    // Help finish the last few bricks when a return is nearly on target.
    if(remaining>0&&remaining<=4){
     let nearest=.32;
     const aim=angle;
     for(const b of bricks){
      if(b.dead)continue;
      const a=Math.atan2(b.x+22-bx,355-b.y-10);
      if(Math.abs(a-aim)<nearest){nearest=Math.abs(a-aim);angle=a}
     }
    }
    const speed=Math.min(370,Math.hypot(vx,vy)+20);
    vx=Math.round(Math.sin(angle)*speed*1e6)/1e6;vy=-Math.round(Math.cos(angle)*speed*1e6)/1e6;by=355;hit=t;g.burst(bx,363,[paper,gold],6)
   }
   for(const b of bricks){
    if(b.dead||bx<b.x-7||bx>b.x+b.w+7||by<b.y-7||by>b.y+b.h+7)continue;
    if(x0<=b.x-7||x0>=b.x+b.w+7){vx=-vx;bx=x0}else{vy=-vy;by=y0}
    b.dead=true;points++;remaining--;
    g.burst(b.x+22,b.y+10,[b.color,paper,gold],13);
    if(!remaining){
     boardsCleared++;clearedAt=t;
     vy=Math.abs(vy);
     g.burst(180,196,[mint,gold,jam],24)
    }
    break
   }
   if(by>437){
    misses++;
    if(over())return;
    waiting=true;vy=-260;vx=x>180?-110:110;bx=x;by=352
   }
  }
  function draw(t){
   box(0,0,360,432,bg);
   for(let j=0;j<2;j++)for(let i=0;i<30;i++)box(i*12,j*10,12,10,(i+j)%2?jam:paper);
   for(let i=0;i<28;i++){
    const u=15+(i*139)%332,v=33+(i*97)%390;
    if(i%4)oval(u,v,1.6,1.6,'#ffffff45');else star(u,v,6,'#ffffff60')
   }
   at(180,59,1,-.04,()=>{
    text('Brickfast',0,5,51,jam,'italic 900','Georgia,serif',jam,3);
    text('Brickfast',0,0,51,gold,'italic 900','Georgia,serif',gold,1.2)
   });
   for(const d of [-1,1]){star(180+d*133,56,12,paper);star(180+d*148,73,6,gold)}
   for(const b of bricks){
    if(b.dead)continue;
    const {x,y,w,h,color}=b;
    box(x,y,w,h,color,null,0,5);box(x,y+16,w,5,'#170d3240',null,0,4);box(x+4,y+3,w-8,2,'#ffffff80');
    if(b.butter)smile(x+22,y+9);else for(let i=0;i<4;i++)box(x+6+i*9,y+9,5,5,'#170d322e',null,0,1)
   }
   if(!remaining){
    text('Board '+boardsCleared+' clear!',180,148,26,paper);
    text('+10 XP',180,190,38,gold)
   }
   if(over())retryPanel(g.p,'Out of balls',bg,paper,gold,244);
   else if(waiting)text('Tap to serve',180,282,23,paper);
   else for(let j=4;j>0;j--){oval(bx-vx*j*.017,by-vy*j*.017,7-j,7-j,'#ffd35655')}
   if(!over()){oval(bx,by,8,8,paper,bg,1.5);oval(bx,by,4,4,gold)}
   at(x,375,1,(t-hit)<.13?(t-hit)*.2:0,()=>{
    box(-44,-10,88,22,'#e68228',null,0,6);
    box(-44,-13,88,21,gold,paper,2,6);
    for(let i=-3;i<=3;i++)if(Math.abs(i)>1)line([i*11,-12,i*11,-7],bg,1.5);
    smile(0,-6)
   });
   text('BOARD '+(level+1)+'   BRICKS '+points,113,410,15,paper,'bold','"Courier New",monospace');
   for(let i=0;i<balls;i++){
    const live=i<balls-misses;
    oval(265+i*23,410,7,7,live?gold:bg,live?paper:'#887f9e',2)
   }
   if(t===0)for(let d of [-1,1])at(180+d*70,372,1,d===1?0:Math.PI,()=>line([-4,-6,3,0,-4,6],paper,3))
  }
  function score(){
   const count=priorPoints+points,boards=priorBoards+boardsCleared;
   return count+' brick'+(count===1?'':'s')+' broken'+(boards?' · +'+(10*boards)+' XP for '+boards+' board'+(boards===1?'':'s'):'')
  }
  return {draw,tick,input,snapshot,score,xp:()=>priorPoints+points+10*(priorBoards+boardsCleared),
   get runXP(){return points+10*boardsCleared},get over(){return over()},
   // A miss can still leave the paddle moving or the next rack due.
   get serveIdle(){return waiting&&x===target&&remaining>0},
   get ballsLeft(){return balls-misses},get waiting(){return waiting},get paddle(){return target}}
 }
 function fossil(g){
  const {box,oval,line,poly,at,text,star,cloud}=g.p;
  const sky='#ffb561',cream='#fff4c7',canyon='#e76541',dark='#4e253a',jade='#42cc94';
  let height=0,v=0,jumps=0,runJumps=0,landed=-1,buffer=0,over=false,runTime=0;
  let rocks=[],boosts=[];
  function spawn(u,i){
   rocks.push({x:u,h:[36,44,31,51][i%4]});boosts.push({x:u,y:i%2?232:244});
  }
  let next=0;
  spawn(310,next++);
  if(g.saved)({height,v,jumps,runJumps,buffer,over,runTime,rocks,boosts,next}=g.saved);
  const snapshot=()=>({height,v,jumps,runJumps,buffer,over,runTime,rocks,boosts,next});
  function extend(){
   if(rocks[0]?.x< -70){rocks.shift();boosts.shift()}
   const back=rocks.at(-1);
   if(back.x<500){spawn(back.x+[318,404,290,360,308][(next-1)%5],next);next++}
  }
  function input(){
   if(over){
    over=false;runJumps=runTime=height=v=next=0;landed=-1;
    rocks.length=boosts.length=0;spawn(310,next++);
    return
   }
   buffer=.14
  }
  function tick(dt){
   if(over)return;
   runTime+=dt;
   const t=runTime;
   if(buffer>0&&!height){v=525;buffer=0;jumps++;runJumps++;g.burst(62,343,[cream,sky],5)}
   buffer-=dt;
   v-=1220*dt;height+=v*dt;
   if(height<=0){if(v< -80){landed=t;g.burst(74,343,[cream],6)}height=0;v=0}
   extend();
   const step=Math.min(275,186+5*t)*dt;
   for(const r of rocks){
    r.x-=step;
    if(Math.abs(r.x-77)<27&&height<r.h-3){
     over=true;g.burst(r.x,325,[canyon,cream,gold],10);return
    }
   }
   for(const b of boosts){
    b.x-=step;
    if(!b.used&&Math.abs(b.x-77)<26&&Math.abs(b.y-(310-height))<46){
     b.used=true;g.burst(b.x,b.y,[gold,cream],12)
    }
   }
  }
  function dinosaur(t){
   const hurt=over,air=height>0,a=air?1:Math.sin(t*18);
   at(74,344-height,1,hurt?-.2:air?-.1:0,()=>{
    if(t-landed<.12)g.c.scale(1.04,.9);
    for(const d of [-1,1]){
     const dx=(d===1?10:-8)+d*a*7,y=Math.min(0,d*a*8);
     line([d*6,-22,dx,y-6],dark,8);
     box(dx-5,y-10,17,9,red,dark,2,4);line([dx-4,y-3,dx+11,y-3],paper,2)
    }
    at(0,air?0:-Math.abs(a)*2,1,0,()=>{
     poly([-29,-26,-30,-35,-20,-31,-19,-44,-11,-38,-9,-52,2,-45,5,-36,-7,-19],red,dark,2);
     const c=g.c; c.beginPath();c.moveTo(-40,-31);c.quadraticCurveTo(-17,-20,-11,-38);c.lineTo(-7,-52);
     c.quadraticCurveTo(-2,-75,27,-65);c.lineTo(34,-57);c.quadraticCurveTo(46,-56,44,-43);
     c.quadraticCurveTo(43,-32,17,-35);c.quadraticCurveTo(20,-6,-9,-13);
     c.quadraticCurveTo(-33,-16,-40,-31);c.fillStyle=jade;c.fill();c.lineWidth=2.7;c.strokeStyle=dark;c.stroke();
     oval(5,-23,9,8,cream);oval(-14,-25,3,3,'#1a9272');
     line([5,-32,11,-27,18,-29],dark,2.5);
     oval(34,-50,1.7,1.5,dark);line([44,-42,28,-42,25,-45],dark,2);
     poly([31,-41,36,-41,33,-37],cream);
     oval(15,-53,6,7,cream,dark,1.8);
     if(hurt)line([12,-55,18,-51,12,-49],dark,2);else oval(17,-52,2.6,3.6,dark);
     poly([-6,-61,-27,-65,-20,-59,-29,-55,-5,-56,0,-62],red,dark);
     box(-7,-65,35,6,red,dark,2,3);
    })
   })
  }
  function draw(){
   const t=runTime;
   box(0,0,360,432,sky);
   oval(255,195,64,64,cream);
   for(let i=0;i<3;i++)cloud(405-((t*11+i*152+54)%495),[144,183,128][i],.8+i*.16,cream);
   for(let i=0;i<6;i++){
    const x=i*113-120-t*21%113;
    poly([x,284,x+28,223,x+37,223,x+42,198,x+70,198,x+74,251,x+91,255,x+123,284], '#f38a50')
   }
   for(let i=0;i<4;i++){
    const x=i*195-192-t*41%195;
    poly([x,313,x+24,289,x+35,235,x+40,222,x+80,222,x+90,270,x+100,270,x+115,296,x+206,319,x+206,346,x,346],canyon);
    box(x+34,223,53,10,'#c34b3f');box(x+39,245,10,24,'#c34b3f')
   }
   box(0,305,360,40,'#e7763d');
   for(let i=0;i<7;i++){
    const a=420-((t*76+i*76)%530);poly([a,344,a-11,317,a+2,326,a+5,309,a+12,327,a+25,320,a+16,344],'#b9473d')
   }
   at(180,47,1,-.04,()=>{
    for(const [y,f] of [[4,red],[0,cream]])text('FOSSIL FUEL',0,y,46,f,'italic 950','"Avenir Next Condensed",Impact,sans-serif',dark,5)
   });
   text('Energy drinks for extinct species.',180,93,16,dark,'800');
   box(0,344,360,88,dark);box(0,347,360,12,'#f48c49');
   const distance=186*t+2.5*t*t-2.5*Math.max(0,t-17.8)**2;
   for(let i=0;i<12;i++){const x=390-((distance+i*37)%444);box(x,351,15,3,'#c94c3a');box(x+7,367,5,4,'#a5493b')}
   for(const r of rocks){
    if(r.x>400||r.x< -30)continue;
    at(r.x,344,1,0,()=>{
     const h=r.h;
     poly([-20,0,-16,-h*.6,-4,-h,11,-h+4,19,0],'#aa4b42',dark,3);
     poly([-16,-h*.6,-4,-h,11,-h+4,3,-h*.55],sky,dark,2);
     line([3,-h*.55,0,-8],dark,2)
    })
   }
   for(const b of boosts)if(!b.used&&b.x<380&&b.x> -20){
    at(b.x,b.y+Math.sin(t*5)*3,1,.18,()=>{
     box(-10,-17,20,34,red,dark,2.5,4);box(-10,-17,20,4,paper,dark,1.6,2);box(-10,13,20,4,paper,dark,1.6,2);
     poly([0,-11,-6,2,0,2,-2,11,7,-3,2,-3,5,-11],gold);star(14,-12,6,cream)
    })
   }
   oval(72,344,27-height*.1,4,'#58203988');dinosaur(t);
   text('JUMPS  '+runJumps,180,401,18,cream);
   if(over)retryPanel(g.p,'Run over',dark,cream,gold,134);
  }
  return {tick,draw,input,snapshot,xp:()=>jumps,score:()=>jumps+(jumps===1?' jump':' jumps'),get over(){return over},get runXP(){return runJumps}}
 }
 const games=[
  {id:'plus-ones',name:'Plus Ones',action:'Tap left or right to pick a gate',rate:'1 XP per '+guestsPerXP+' guests added',make:plus},
  {id:'brickfast',name:'Brickfast',action:'Drag to move the butter · 3 balls',rate:'1 XP per brick · +10 XP per board cleared',make:breakfast},
  {id:'fossil-fuel',name:'Fossil Fuel',action:'Tap to jump',rate:'1 XP per jump',make:fossil}
 ];
 function mount(host,index,opts={}){
  const ad=games[index];
  host.innerHTML=`<div class="playable"><div class="bar"><b id="spot-name">${ad.name}</b><span class="game-best"></span><button type="button" class="exit" aria-label="Leave ${ad.name}">×</button></div>
   <div class="scene"><canvas role="button" tabindex="0" aria-label="${ad.name}. ${ad.action}. ${index===2?'Press Space to jump.':'Use arrow keys.'}"></canvas><span class="tip">${ad.action}</span></div>
   <button type="button" class="claim" disabled></button>
   <div class="pay">${ad.rate}</div></div>`;
  const root=host.firstElementChild,canvas=root.querySelector('canvas'),exit=root.querySelector('.exit');
  const controls=canvas.getAttribute('aria-label');
  const claim=root.querySelector('.claim'),tip=root.querySelector('.tip');
  const scale=Math.max(2,Math.min(3,devicePixelRatio||1));
  canvas.width=360*scale;canvas.height=432*scale;
  const c=canvas.getContext('2d',{alpha:false}),p=pen(c);
  c.scale(scale,scale);
  const event=new AbortController(),listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:event.signal});
  const particles=[],keys=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function burst(x,y,palette,count){
   if(reduced.matches)return;
   for(let i=0;i<count;i++)particles.push({x,y,vx:(Math.random()-.5)*308,vy:-Math.random()*240,ttl:.4+Math.random()*.25,color:palette[i%palette.length]})
  }
  const game=ad.make({c,p,burst,seed:opts.seed});
  const inputs=[];
  let pending;
  function steer(u=0){pending=clamp(Math.round(u),0,360)}
  let started=false,frame,last,gameTime=0,steps=0,done=false;
  function off(){done=true;cancelAnimationFrame(frame);event.abort()}
  function draw(){
   game.draw(steps/120);
   for(const q of particles)p.at(q.x,q.y,Math.min(1,q.ttl*6),q.ttl*12,()=>p.box(-2,-4,4,8,q.color));
  }
  const bestLabel=root.querySelector('.game-best');
  let best=opts.best||0,lastXP=-1;
  const showBest=()=>{bestLabel.textContent=best?'Best '+best+' XP':'Best —'};
  showBest();
  function status(){
   const xp=game.xp();
   const run=game.runXP??xp;
   if(run>best){
    best=run;
    showBest()
   }
   if(lastXP===xp)return;
   lastXP=xp;
   claim.disabled=xp===0;
   claim.textContent=xp?'Claim '+xp+' XP':'0 XP';
   if(xp)exit.setAttribute('aria-label','Claim XP and leave');
   if(xp&&!reduced.matches&&claim.animate)claim.animate([{transform:'scale(.97)'},{transform:'none'}],{duration:170});
  }
  function finish(){
   if(done)return;
   off();
   if(game.xp()>0)opts.complete({steps,inputs});
   else opts.exit()
  }
  const resting=()=>game.over||game.paused||game.serveIdle;
  function tick(now){
   if(done||document.hidden)return;
   const span=clamp((now-last)/1000,0,.25);last=now;gameTime+=span;
   while(steps<Math.floor(gameTime*120)){
    if(index!==2&&keys.size)steer(index===0?(keys.has('ArrowLeft')?50:310):game.paddle+(keys.has('ArrowLeft')?-3:3));
    if(pending!==undefined){
     const repeat=index===0&&game.repeatsPick(pending);
     game.input(pending);
     if(!repeat)inputs.push(steps*512+pending);
     pending=undefined
    }
    game.tick(1/120,++steps/120);
    // A held key or an ongoing drag must never serve another ball or retry.
    if(game.waiting||game.over)keys.clear();
    for(let i=particles.length-1;i>=0;i--){
     const q=particles[i];q.y+=q.vy/120;q.x+=q.vx/120;q.vy+=6;q.ttl-=1/120;
     if(q.ttl<=0)particles.splice(i,1)
    }
   }
   draw();
   const paused=Boolean(game.paused),over=Boolean(game.over),waiting=Boolean(game.waiting);
   canvas.classList.toggle('paused',paused);
   canvas.classList.toggle('over',over);
   canvas.classList.toggle('waiting',waiting);
   const label=over?'Run over. Tap or press Space to retry.':
    paused?'Tap a lane or press an arrow key to resume.':
    waiting?game.ballsLeft+' ball'+(game.ballsLeft===1?'':'s')+' left. Tap or press Space to serve.':controls;
   if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label);
   status();
   if(!resting()||particles.length||pending!==undefined)frame=requestAnimationFrame(tick)
  }
  function resume(){
   cancelAnimationFrame(frame);
   if(!done&&started&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  function start(){
   if(done)return;
   if(started){if(resting())resume();return}
   tip.hidden=true;
   started=true;
   opts.started?.();
   if(index===1)steer(game.paddle);
   resume();
  }
  function move(e){
   const r=canvas.getBoundingClientRect();
   steer((e.clientX-r.left)*360/r.width)
  }
  listen(exit,'click',finish);listen(claim,'click',finish);
  listen(root,'keydown',e=>{if(e.key==='Escape'){e.stopPropagation();finish()}});
  listen(canvas,'pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});start();move(e)
  });
  listen(canvas,'pointermove',e=>{if(index!==2&&!game.over&&!game.waiting&&canvas.hasPointerCapture(e.pointerId)){if(game.paused)resume();move(e)}});
  listen(canvas,'click',e=>{if(e.detail===0&&!e.pointerType){start();steer(90)}});
  listen(canvas,'keydown',e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp',' ','Enter'].includes(e.key))return;
   e.preventDefault();if(e.repeat)return;start();
   if(index===2)steer();
   else if(index===1&&!['ArrowLeft','ArrowRight'].includes(e.key))steer(game.over?180:game.paddle);
   else if(index===0&&!['ArrowLeft','ArrowRight'].includes(e.key))steer(90);
   else if(['ArrowLeft','ArrowRight'].includes(e.key)){
    keys.add(e.key);steer(index===0?(e.key==='ArrowLeft'?50:310):game.paddle+(e.key==='ArrowLeft'?-25:25))
   }
  });
  listen(canvas,'keyup',e=>keys.delete(e.key));listen(canvas,'blur',()=>keys.clear());
  listen(document,'visibilitychange',()=>{keys.clear();resume()});
  draw();status();
  canvas.focus({preventScroll:true});
  root.scrollIntoView({block:'center',behavior:'instant'});
  return off;
 }
 // Pack one steering value per simulation tick. Limit the work per request,
 // not the length of a game. Checkpoints are stored only by the server.
 const maxTicks=36000,maxInputs=1200;
 function* chunks({steps,inputs}){
  let from=0,i=0;
  while(from<steps){
   let end=Math.min(steps,from+maxTicks);
   if(i+maxInputs<inputs.length)end=Math.min(end,Math.floor(inputs[i+maxInputs]/512));
   const moves=[];
   while(i<inputs.length&&inputs[i]<end*512)moves.push(inputs[i++]-from*512);
   yield {from,ticks:end-from,moves,final:end===steps};
   from=end
  }
 }
 function replay(session,part){
  const ad=games.find(a=>a.id===session.game);
  const game=ad.make({p:{},burst(){},seed:session.seed,saved:session.state});
  // The server keeps these totals inside its checkpoint, never in a client claim.
  let runs=session.state?.runs??1,activeTicks=session.state?.activeTicks??0;
  let i=0,best=session.best||0;
  for(let j=0;j<part.ticks;j++){
   if(part.moves[i]<(j+1)*512){
    if(game.over)runs++;
    game.input(part.moves[i++]%512)
   }
   if(!game.over&&!game.paused&&!game.waiting)activeTicks++;
   game.tick(1/120,(part.from+j+1)/120);
   best=Math.max(best,game.runXP??game.xp());
  }
  return {state:{...game.snapshot(),activeTicks,runs},xp:game.xp(),score:game.score(),best}
 }
 function thumbnail(canvas,index){
  const source=document.createElement('canvas');
  source.width=720;source.height=864;
  const c=source.getContext('2d');
  c.scale(2,2);
  games[index].make({p:pen(c),c,seed:1}).draw(0);
  const [x,y,size]=[[67,132,226],[93,92,174],[16,239,120]][index];
  canvas.width=canvas.height=144;
  canvas.getContext('2d').drawImage(source,x*2,y*2,size*2,size*2,0,0,144,144);
 }
 return {games,mount,chunks,replay,thumbnail,maxTicks,maxInputs}
})();
if(typeof module!=='undefined')module.exports=GoFigureArcade;
else window.GoFigureArcade=GoFigureArcade;
