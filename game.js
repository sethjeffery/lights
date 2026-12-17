'use strict';
const $=id=>document.getElementById(id);
const W=14,H=8,half=Math.PI/2;
const colors=['#263739','#ff695e','#91f594','#ffdb70','#78b0ff','#ff9bde','#76e8eb','#fff6e8'];
const rotatable=['mirror','splitter','prism'];
const names={slider:'Track mirror',motor:'Motorised mirror',gate:'Powered shutter',ice:'Ice barrier',bomb:'Explosive'};
let customPuzzle=null;
const activePuzzle=()=>customPuzzle||puzzles[level];
let level=0,parts=[],screen='menu',state='play',elapsed=0,hold=0,previous=0,view={},rays=[],powered=false,particles=[],drag=null;
let cleared=[];
try{
 const current=localStorage.beamworks4;
 const previous=localStorage.beamworks3;
 const saved=JSON.parse(current||previous||localStorage.beamworks2||'[]');
 if(Array.isArray(saved)){
   cleared=saved.filter(i=>Number.isInteger(i)&&i>=0&&i<(current||previous?112:14));
   if(!current)cleared=cleared.map(i=>{
     const oldChapter=previous?Math.floor(i/8):i;
     return chapterOrder.indexOf(oldChapter)*8+(previous?i%8:0);
   });
 }
}catch{}

function prepare(list){return list.map((p,id)=>({...p,id,x:p.x+.5,y:p.y+.5,angle:p.turn||0,goal:p.turn||0,destX:p.x+.5,destY:p.y+.5,step:1,light:0,heat:0,open:0}))}
const demo=[source(1,6,7),mirror(3,6,1),mirror(3,3,1),tile('prism',6,3),mirror(6,1,1),target(11,1,1),target(12,3,2),mirror(6,7),target(11,7,4),block(7,5),block(8,5)];
// Ray directions remain continuous during a turn. A settled grid ray hits the centre of each optic.
function trace(){
 rays=[];let sensor=false;const queue=[];for(const p of parts){p.light=0;p.energy=0;if(p.kind==='emitter'&&!p.gone)queue.push([p.x,p.y,(p.dir||0)*half,p.color,1,p.id,0])}
 for(let n=0;n<queue.length&&n<600;n++){const [x,y,a,c,power,skip,depth]=queue[n];if(depth>32||power<.015)continue;
 const dx=Math.cos(a),dy=Math.sin(a);let dist=Math.min(dx>1e-7?(W-x)/dx:dx< -1e-7?-x/dx:Infinity,dy>1e-7?(H-y)/dy:dy< -1e-7?-y/dy:Infinity),hit;
 for(const p of parts){if(p.id===skip||p.gone)continue;
 const shutter=p.kind==='gate'||p.kind==='shutter';
 const across=shutter?Math.abs(Math.sin(a-(p.dir||0)*half)):0;
 const hits=p.kind==='wire'?[[p.x,p.y,false],[p.endX+.5,p.endY+.5,true]]:[[p.x,p.y,false]];
 for(const [px,py,exit] of hits){
 const vx=px-x,vy=py-y,t=vx*dx+vy*dy,side=Math.abs(vx*dy-vy*dx);
 if(shutter&&p.open>.78&&across<.15&&side+across*.36<.25)continue;
 if(t>.02&&t<dist&&side<(shutter?.39:.30)){dist=t;hit={part:p,exit,side}}
 }}
 const ex=x+dx*dist,ey=y+dy*dist;rays.push({x,y,ex,ey,c,power});if(!hit)continue;const p=hit.part;
 const send=(ang,col=c,strength=power,sx=ex,sy=ey)=>queue.push([sx,sy,ang,col,strength,p.id,depth+1]);
 const refl=(.5+p.angle)*2*half-a;
 switch(p.kind){
 case 'receiver':p.light|=c;break;
 case 'sensor':sensor=true;p.light|=c;break;
 case 'bomb':p.light|=c;break;
 case 'ice':p.light|=c;if(c&(p.color||7))p.energy+=power;break;
 case 'mirror':case 'slider':case 'motor':send(refl);break;
 case 'splitter':send(a,c,power/2);send(refl,c,power/2);break;
 case 'filter':{const filtered=c&glassTint(p);if(filtered)send(a,filtered);break}
 case 'prism':for(let j=0;j<3;j++)if(c&(1<<j))send((p.angle+j-1)*half,1<<j,power/3);break;
 case 'wire':if(!hit.exit&&hit.side<.18&&Math.cos(a-(p.input||0)*half)>.98){p.light|=c;send(p.dir*half,c,power,p.endX+.5,p.endY+.5)}break;
 }}
 const paths=new Map();
 for(const ray of rays){
 const key=[ray.x,ray.y,ray.ex,ray.ey].map(n=>n.toFixed(4)).join();
 const same=paths.get(key);
 if(same)same.c|=ray.c;else paths.set(key,ray);
 }
 rays=[...paths.values()];
 return {sensor};
}
function burst(x,y,c){for(let i=0;i<34;i++){const a=Math.random()*Math.PI*2,s=.5+Math.random()*2;particles.push({x,y,dx:Math.cos(a)*s,dy:Math.sin(a)*s,life:.45+Math.random()*.5,c})}}
function approach(a,b,step){return Math.abs(b-a)<=step?b:a+Math.sign(b-a)*step}
let blasts=[], fuseSparks=[], failedAt=0;
const woodKinds=['block','receiver','emitter'];
function linkedCharge(charge){
 return parts.find(p=>p.kind==='bomb'&&Math.floor(p.x)===charge.fuseX&&Math.floor(p.y)===charge.fuseY);
}
function detonate(charge) {
 if(charge.gone)return;
 charge.gone=true;
 const blast={x:charge.x,y:charge.y,start:performance.now(),sparks:[]};
 blasts.push(blast);
 const target=linkedCharge(charge);
 if(target&&!target.gone){
   const duration=.35+Math.hypot(target.x-charge.x,target.y-charge.y)*.085;
   fuseSparks.push({from:charge,target,time:0,duration});
   labAudio.play('fuse',duration);
 }
 for(const p of parts){
   if(p.gone||Math.max(Math.abs(charge.x-p.x),Math.abs(charge.y-p.y))>1.01)continue;
   if(p.kind==='bomb')p.chain=Math.min(p.chain??Infinity,.13);
   if(woodKinds.includes(p.kind)){
     p.gone=true;
     burst(p.x,p.y,3);
     if(p.kind!=='block'&&!failedAt){
       failedAt=performance.now()+1000;
       labAudio.quiet();
       $('inputs').inert=true;
     }
   }
 }
 for (let i=0; i<72; i++) {
   const angle = Math.random()*Math.PI*2;
   const speed = 1.1+Math.random()*3.8;
   blast.sparks.push({
     vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
     ink:['#ff7659','#ffbe60','#fff4ae','#a2edf4'][i%4],
     size:.022+Math.random()*.052, life:.45+Math.random()*.55
   });
 }
 labAudio.play('charge');
}
function updateCharges(dt){
 for(const spark of fuseSparks){spark.time+=dt;if(spark.time>=spark.duration)detonate(spark.target)}
 fuseSparks=fuseSparks.filter(s=>s.time<s.duration&&!s.target.gone);
 for(const p of parts){
   if(p.kind!=='bomb'||p.gone)continue;
   if(p.chain!==undefined)p.chain-=dt;
   p.heat=p.light?p.heat+dt:0;
   if(p.heat>=.5-1e-8||p.chain<=0)detonate(p);
 }
 if(failedAt&&performance.now()>=failedAt){finish(false);return true}
  return !!failedAt;
}
function drawBlast(g, blast, age) {
 g.save();
 g.translate(blast.x,blast.y);
 // The centre flares first, followed by an expanding double ring and falling sparks.
 const fade = Math.max(0,1-age);
 const radius = .24+1.9*Math.sqrt(age);
 const glow = g.createRadialGradient(0,0,0,0,0,radius);
 glow.addColorStop(0,'#fff4be');
 glow.addColorStop(.35,'#ff9f4b');
 glow.addColorStop(1,'#ff694200');
 g.globalAlpha = fade*fade;
 dot(g,0,0,radius,glow);
 for(const scale of [.78,1]){
   g.beginPath();
   g.arc(0,0,radius*scale,0,Math.PI*2);
   g.strokeStyle=scale===1?'#ffcf86':'#fff2c4';
   g.lineWidth=.018+.075*fade;
   g.stroke();
 }
 for(const spark of blast.sparks){
   if(age>=spark.life)continue;
   const travel=1.4*Math.log1p(age);
   const x=spark.vx*travel, y=spark.vy*travel+age*age*1.5;
   g.globalAlpha=Math.min(1,(spark.life-age)*5);
   line(g,[[x-spark.vx*.06,y-(spark.vy+age*3)*.06],[x,y]],spark.ink,spark.size);
   dot(g,x,y,spark.size*.7,'#fff9db');
 }
 g.restore();
}
function soundReceivers(receivers,dt) {
 receivers.forEach((p,i)=>{
   const match=!p.gone&&p.light===p.color;
   if(match){
     p.humContact=(p.humContact||0)+dt;
     p.humGap=0;
     if(p.humContact>=.14)p.humActive=true;
   }else{
     p.humContact=0;
     p.humGap=(p.humGap||0)+dt;
     if(p.humGap>=.09)p.humActive=false;
   }
   labAudio.receiver(i,!!p.humActive);
 });
}
function step(dt){elapsed+=dt;let moving=!!drag;for(const p of parts){
 if(p.kind==='motor')p.goal=powered?1:0;
 p.angle=approach(p.angle,p.goal,dt*2.7);p.x=approach(p.x,p.destX,dt*7);p.y=approach(p.y,p.destY,dt*7);
 if(p.angle!==p.goal||p.x!==p.destX||p.y!==p.destY)moving=true;
 if(p.kind==='gate'||p.kind==='shutter'){const open=p.kind==='gate'?powered:elapsed%3.8>1.7;p.open=approach(p.open,open?1:0,dt*2.6)}
 }
 const result=trace();powered=result.sensor;
 if(screen==='game'&&state==='play'){
 for(const p of parts)if(p.kind==='ice'&&!p.gone){p.heat=Math.max(0,p.heat+dt*((p.light&(p.color||7))===(p.color||7)?Math.min(1,p.energy):-.8));if(p.heat>=1){p.gone=true;burst(p.x,p.y,6);labAudio.play('melt')}}
 const ts=parts.filter(p=>p.kind==='receiver'),lit=ts.filter(p=>p.light===p.color).length;if(!failedAt)soundReceivers(ts,dt);$('score').textContent='◎ '+lit+' / '+ts.length;
 if(!updateCharges(dt)){hold=ts.length&&lit===ts.length&&!moving&&!fuseSparks.length&&!parts.some(p=>p.kind==='bomb'&&!p.gone&&(p.heat>0||p.chain!==undefined))?hold+dt:0;if(hold>.45)finish(true)}
 }
 for(const p of particles){p.x+=dt*p.dx;p.y+=dt*p.dy;p.life-=dt}particles=particles.filter(p=>p.life>0)
}
function line(g,points,color,width=.04){g.beginPath();g.moveTo(...points[0]);for(const point of points.slice(1))g.lineTo(...point);g.strokeStyle=color;g.lineWidth=width;g.stroke()}
function rect(g,x,y,w,h,c,r=.04){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function dot(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function poly(g,points,c){g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();g.fillStyle=c;g.fill()}
function fibreCable(g, p) {
 const endX=p.endX+.5,endY=p.endY+.5;
 const backIn=(p.input||0)*half,backOut=((p.dir||0)+2)*half;
 const a=[Math.cos(backIn),Math.sin(backIn)],b=[Math.cos(backOut),Math.sin(backOut)];
 const from=[p.x+a[0]*.42,p.y+a[1]*.42],to=[endX+b[0]*.42,endY+b[1]*.42];
 const left=from.map((v,i)=>v+.48*a[i]),right=to.map((v,i)=>v+.48*b[i]);
 const mid=left.map((v,i)=>(v+right[i])*.5);
 const dx=right[0]-left[0],dy=right[1]-left[1],length=Math.hypot(dx,dy)||1;
 const normal=[-dy/length*.4,dx/length*.4];
 const joint=mid.map((v,i)=>v+normal[i]);
 g.save();
 g.lineCap='round';
 g.beginPath();
 g.moveTo(...from);
 g.bezierCurveTo(...left,...mid,...joint);
 g.bezierCurveTo(...joint.map((v,i)=>v+normal[i]),...right,...to);
 if(p.light){g.strokeStyle=colors[p.light]+'65';g.lineWidth=.33;g.stroke();}
 // A woven ochre jacket stays visible even when the fibre carries light.
 for (const [width, ink] of [[.19,'#101d20'], [.145,'#886437'], [.10,'#c29b61']]) {
   g.lineWidth = width;
   g.strokeStyle = ink;
   g.stroke();
 }
 g.lineCap = 'butt';
 g.setLineDash([.026,.095]);
 g.strokeStyle = '#86683f';
 g.lineWidth = .11;
 g.stroke();
 g.restore();
}

function fibrePort(g,x,y,face,light,input){
 g.save();g.translate(x,y);g.rotate(face*half);
 rect(g,-.48,-.107,.27,.214,'#625740');
 for(const rib of [-.45,-.39,-.33])rect(g,rib,-.116,.03,.232,'#ad9774',.01);
 rect(g,-.31,-.29,.62,.58,'#506e71',.08);
 rect(g,-.24,-.21,.48,.42,'#192e32',.06);
 const ink=light?colors[light]:input?'#a4e8dc':'#f1c586';
 rect(g,.24,-.155,.16,.31,'#31494a');
 rect(g,.36,-.12,.043,.24,ink);
 if(input)rect(g,.29,-.10,.035,.20,ink);
 const sign=input?-1:1;
 line(g,[[-sign*.075,-.10],[sign*.05,0],[-sign*.075,.10]],ink,.045);
 g.restore();
}
const reducedReceiverMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function drawReceiverLight(g, receiver, now, still) {
 if(receiver.light !== receiver.color){
   receiver.litSince = undefined;
   return;
 }
 receiver.litSince ??= now;
 const age = (now - receiver.litSince) / 1000;
 const ink = colors[receiver.color];
 const pulse = still ? .5 : .5 + .5 * Math.sin(age * 5);
 g.save();
 g.translate(receiver.x, receiver.y - .025);
 const radius = .63 + pulse * .09;
 const halo = g.createRadialGradient(0,0,.09,0,0,radius);
 halo.addColorStop(0,ink+'bf');
 halo.addColorStop(.46,ink+'77');
 halo.addColorStop(1,ink+'00');
 dot(g,0,0,radius,halo);
 dot(g,0,0,.104+ .02*pulse,'#fffbe8');
 if(!still){
   // One expanding ring marks acquisition. Small stars keep drifting
   // outward while all the required colours are present.
   if(age < .6){
     g.globalAlpha = 1-age/.6;
     g.beginPath();
     g.arc(0,0,.24+age*.94,0,Math.PI*2);
     g.lineWidth=.035;
     g.strokeStyle=ink;
     g.stroke();
   }
   for(let i=0;i<7;i++){
     const phase=(age*.8+i/7)%1;
     const angle=receiver.id+i*2.4+phase*.28;
     const distance=.3+.48*phase;
     const x=Math.cos(angle)*distance,y=Math.sin(angle)*distance;
     const size=.033+.046*Math.sin(Math.PI*phase);
     g.globalAlpha=Math.sin(Math.PI*phase);
     poly(g,[[x,y-size],[x+size*.24,y-size*.24],[x+size,y],[x+size*.24,y+size*.24],
       [x,y+size],[x-size*.24,y+size*.24],[x-size,y],[x-size*.24,y-size*.24]],i%2?ink:'#fffbe8');
   }
 }
 g.restore();
}
function optical(g,p){if(p.gone)return;g.save();g.translate(p.x,p.y);
 const c=colors[p.color||p.light||7],k=p.kind;
 g.shadowColor='#071212';g.shadowBlur=3;g.shadowOffsetY=3;
 if(k==='receiver'||k==='sensor'){
 rect(g,-.38,-.32,.76,.68,'#101e22',.14);rect(g,-.38,-.36,.76,.65,k==='receiver'?'#aa7e58':'#647778',.14);rect(g,-.33,-.31,.66,.55,'#344647',.1);
 dot(g,0,-.025,.265,'#112026');dot(g,0,-.025,.222,k==='sensor'?'#e6b261':c);dot(g,0,-.025,.17,'#1d3032');dot(g,0,-.025,.11,colors[p.light]);if(k==='sensor')line(g,[[-.08,.06],[0,-.1],[.08,.06]],'#f8c67a');}
 if(k==='emitter'){g.rotate((p.dir||0)*half);rect(g,-.42,-.27,.67,.54,'#aa7e58');rect(g,-.36,-.21,.51,.42,'#263739');rect(g,.14,-.17,.22,.34,'#637575');rect(g,.31,-.14,.075,.28,c);for(const x of [-.26,-.10])line(g,[[x,-.10],[x+.10,0],[x,.10]],c,.05)}
 if(['mirror','slider','motor','splitter','prism'].includes(k)){
 rect(g,-.39,-.36,.78,.76,'#111e20',.13);rect(g,-.39,-.4,.78,.75,'#3c5051',.12);rect(g,-.35,-.36,.7,.67,'#273a3d',.1);dot(g,0,-.02,.26,'#18282b');dot(g,0,-.02,.19,'#495e62');
 g.save();g.rotate((p.angle+(k==='prism'?0:.5))*half);
 if(k==='prism'){poly(g,[[-.29,-.33],[.37,0],[-.29,.33]],'#83acbe');poly(g,[[-.24,-.27],[.26,0],[-.1,.045]],'#dafaff');poly(g,[[-.24,.27],[.26,0],[-.1,.045]],'#b89ed4')}

 else{rect(g,-.43,-.055,.86,.15,'#304950');rect(g,-.43,-.10,.86,.12,k==='splitter'?'#c4a6ec':'#80d6db');line(g,[[-.37,-.08],[.37,-.08]],'#e3ffff',.028);if(k==='splitter')for(let x=-.34;x<.4;x+=.13)line(g,[[x,0],[x+.05,-.08]],'#685285',.035)}
 g.restore();if(k==='motor')dot(g,.28,.23,.056,powered?'#bdfd87':'#deae65');}
 if(k==='bomb'&&p.heat){g.scale(1+p.heat*.34,1+p.heat*.34);g.shadowColor='#ff382a';g.shadowBlur=8+p.heat*35;}
 if(k==='block'||k==='bomb'){rect(g,-.41,-.35,.82,.76,'#101e20');rect(g,-.41,-.4,.82,.75,k==='bomb'?'#995342':'#a47b58');rect(g,-.33,-.32,.66,.57,k==='bomb'?(p.heat?'#ad4034':'#53312e'):'#654838');if(k==='bomb'){poly(g,[[0,-.23],[.25,.18],[-.25,.18]],'#ffbc78');line(g,[[0,-.12],[0,.06]],'#5a322a',.055);dot(g,0,.12,.03,'#5a322a')}else for(const x of [-.23,.23])for(const y of [-.22,.16])dot(g,x,y,.028,'#859595')}
 if(k==='filter'){
 const tint=colors[glassTint(p)], corners=[[-.39,-.29],[.28,-.36],[.39,-.24],[.36,.30],[-.30,.36],[-.40,.23]];
 g.shadowBlur=0;
 poly(g,corners,tint+'42');
 line(g,[...corners,corners[0]],tint+'de',.035);
 poly(g,[corners[0],corners[1],[.15,.29],[-.04,.31]],tint+'35');
 line(g,[[-.29,.11],[-.08,-.21],[.04,-.22]],'#ffffff99',.027);
 line(g,[[.14,.24],[.30,.02]],tint+'ac',.023);
 for(const x of [-.32,.31])rect(g,x-.055,.27,.11,.07,'#425050',.018);
 }
 if(k==='ice'){g.globalAlpha=1-.5*p.heat;poly(g,[[-.4,-.2],[-.24,-.39],[.29,-.35],[.41,-.12],[.33,.34],[-.32,.37]],colors[p.color||7]+'ab');line(g,[[-.24,-.36],[-.1,-.06],[.13,.02],[.02,.33]],'#e7ffff',.048);line(g,[[-.10,-.06],[.28,-.32]],'#bff8fc')}
 if(k==='gate'||k==='shutter'){g.rotate((p.dir||0)*half);rect(g,-.36,-.38,.72,.12,'#a9b9ad');rect(g,-.36,.26,.72,.12,'#a9b9ad');g.save();g.beginPath();g.rect(-.35,-.29,.7,.55);g.clip();g.translate(0,-p.open*.6);rect(g,-.34,-.29,.68,.55,'#ac9664');for(let y=-.24;y<.24;y+=.15)line(g,[[-.3,y],[.3,y]],'#5c5443',.07);g.restore()}
 if(k==='wire'){
   fibrePort(g,0,0,(p.input||0)+2,p.light,true);
   fibrePort(g,p.endX+.5-p.x,p.endY+.5-p.y,p.dir||0,p.light,false);
 }
 g.restore();
}
let tutorialTarget;
function positionSpotlight(w,h){
 const {unit,left,top,portrait}=view;
 const x=left+unit*(portrait?H-tutorialTarget.y:tutorialTarget.x);
 const y=top+unit*(portrait?tutorialTarget.x:tutorialTarget.y);
 const layer=$('overlay');
 layer.style.setProperty('--spot-x',x+'px');
 layer.style.setProperty('--spot-y',y+'px');
 layer.style.setProperty('--spot-size',unit*1.28+'px');
 const card=$('notice');
 // Place the card in the larger free area on a short, wide board.
 const beside=w-card.offsetWidth>2*(unit*.65+12)&&h<card.offsetHeight*2+unit*1.3+24;
 card.style.left=(beside?(x>w/2?8:w-card.offsetWidth-8):Math.max(8,Math.min(w-card.offsetWidth-8,x-card.offsetWidth/2)))+'px';
 card.style.top=(beside?(h-card.offsetHeight)/2:y>h/2?8:h-card.offsetHeight-8)+'px';
}
function teach(steps,index=0){
 const [kind,title,text]=steps[index];
 tutorialTarget=parts.find(p=>p.kind===kind);
 state='tutorial';
 overlay(title,text,index+1<steps.length?'Next →':'Got it',()=>{
   if(index+1<steps.length){teach(steps,index+1);return}
   state='play';
   $('overlay').hidden=true;
   $('inputs').inert=false;
   const control=$('inputs').querySelector('[data-id="'+tutorialTarget.id+'"]')||$('inputs').firstElementChild;
   control?.focus({preventScroll:true});
 });
}
function render(canvas){const {width:w,height:h}=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return;
 const px=Math.round(w*dpr),py=Math.round(h*dpr);if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
 const g=canvas.getContext('2d'),portrait=screen==='game'&&h>w*1.1;
 const unit=Math.min(w/(portrait?H:W),h/(portrait?W:H))*(screen==='game'?.98:1);
 const left=(w-unit*(portrait?H:W))/2,top=(h-unit*(portrait?W:H))/2;
 view={unit,left,top,portrait};g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.translate(left,top);g.scale(unit,unit);if(portrait){g.translate(H,0);g.rotate(half)}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){rect(g,x+.021,y+.021,.958,.958,(x+y)%2?'#273b3d':'#253739',.07);line(g,[[x+.10,y+.17],[x+.10,y+.10],[x+.17,y+.10]],'#3c5152',.015)}
 for(const p of parts){
 if(p.kind==='slider'){const horiz=p.axis==='x',a=horiz?[p.min+.5,p.y]:[p.x,p.min+.5],b=horiz?[p.max+.5,p.y]:[p.x,p.max+.5];line(g,[a,b],'#0d1e20',.21);line(g,[a,b],'#7c9690',.105);line(g,[a,b],'#344948',.045);for(const pt of [a,b])dot(g,...pt,.11,'#8fa99e')}
 if(p.kind==='wire')fibreCable(g,p);
 if(p.kind==='bomb'&&!p.gone){const to=linkedCharge(p);if(to&&!to.gone)line(g,[[p.x,p.y],[to.x,to.y]],'#ae9971',.045);}
 if(['gate','motor'].includes(p.kind)){const sensor=parts.find(o=>o.kind==='sensor');if(sensor){g.setLineDash([.09,.08]);line(g,[[sensor.x,sensor.y],[p.x,sensor.y],[p.x,p.y]],powered?'#eac97d':'#6e6853',.035);g.setLineDash([])}}
 }
 for(const r of rays){const path=[[r.x,r.y],[r.ex,r.ey]],c=colors[r.c];g.globalAlpha=.12;line(g,path,c,.22);g.globalAlpha=.3;line(g,path,c,.11);g.globalAlpha=1;line(g,path,c,.054);line(g,path,'#fff9e8',.014);
 const len=Math.hypot(r.ex-r.x,r.ey-r.y);for(let dist=(elapsed*2)%1.8;dist<len;dist+=1.8){const t=dist/len;dot(g,r.x+(r.ex-r.x)*t,r.y+(r.ey-r.y)*t,.033,'#fffbe6')}}
 const lightTime=performance.now();
 for(const p of parts){
   optical(g,p);
   if(p.kind==='receiver'&&!p.gone)drawReceiverLight(g,p,lightTime,reducedReceiverMotion.matches);
 }
 for(const p of particles){g.globalAlpha=Math.min(1,p.life*2);dot(g,p.x,p.y,.045,colors[p.c])}g.globalAlpha=1;
 blasts=blasts.filter(b=>lightTime-b.start<1000);
 for(const b of blasts)drawBlast(g,b,Math.max(0,(lightTime-b.start)/1000));
 for(const f of fuseSparks){const t=Math.min(1,f.time/f.duration);const x=f.from.x+(f.target.x-f.from.x)*t,y=f.from.y+(f.target.y-f.from.y)*t;line(g,[[x,y],[f.target.x,f.target.y]],'#ae9971',.045);dot(g,x,y,.16,'#ff8d54');dot(g,x,y,.075,'#fff5b1');}
 if(state==='tutorial')positionSpotlight(w,h);
 if(screen==='game')for(const btn of $('inputs').children){const p=parts[+btn.dataset.id];btn.style.left=left+unit*((portrait?H-p.y:p.x)-.48)+'px';btn.style.top=top+unit*((portrait?p.x:p.y)-.48)+'px';btn.style.width=btn.style.height=unit*.96+'px'}
}
let simulationTime=0;
const simulationStep=1/120;
function frame(now){
 const delta=previous?Math.min((now-previous)/1000,.25):0;
 previous=now;
 if(screen==='menu'||screen==='game'){
   if(state==='play'){
     simulationTime+=delta;
     while(simulationTime>=simulationStep&&state==='play'){
       simulationTime-=simulationStep;
       step(simulationStep);
     }
   }else if(state==='won'||state==='lost'){
     if(state==='won')victoryFireworks(now);
     const dt=Math.min(delta,.05);
     for(const p of particles){p.x+=dt*p.dx;p.y+=dt*p.dy;p.life-=dt}
     particles=particles.filter(p=>p.life>0);
   }
   render($(screen==='menu'?'preview':'board'));
 }
 requestAnimationFrame(frame);
}
function show(which){labAudio.quiet();simulationTime=0;blasts=[];fuseSparks=[];failedAt=0;drag=null;screen=which;$('home').hidden=which==='menu';for(const id of ['menu','library','game','customLevels','designer'])$(id).hidden=id!==which;$('inputs').inert=false;$('overlay').hidden=true}
function mainMenu(){show('menu');state='play';parts=prepare(demo);particles=[];powered=false}
function start(i,introduce=true,custom=null){customPuzzle=custom;$('exitTest').hidden=!custom;level=i;show('game');state='play';parts=prepare(activePuzzle()[3]);particles=[];powered=false;elapsed=hold=0;$('num').textContent=custom?'Test':String(i+1).padStart(2,'0')+' / '+puzzles.length;$('title').textContent=activePuzzle()[0];$('instruction').textContent=activePuzzle()[1];$('mechanic').textContent='';$('inputs').replaceChildren();
 for(const p of parts)if(rotatable.includes(p.kind)||p.kind==='slider'){const btn=document.createElement('button');btn.className='hit';btn.dataset.id=p.id;btn.title=btn.ariaLabel=(names[p.kind]||p.kind)+' · '+(p.kind==='slider'?'slide':'rotate');btn.onfocus=btn.onpointerenter=()=>$('mechanic').textContent=btn.title;btn.onblur=btn.onpointerleave=()=>$('mechanic').textContent='';
 if(p.kind==='slider')bindRail(btn,p);else btn.onclick=()=>{if(state==='play'){p.goal++;labAudio.play('turn')}};$('inputs').append(btn)}
 trace();$('score').textContent='◎ 0 / '+parts.filter(p=>p.kind==='receiver').length;
 const steps=introductions[activePuzzle()[0]];if(introduce&&steps)teach(steps);render($('board'));
}
function moveRail(p,cell){const v=Math.max(p.min,Math.min(p.max,cell))+.5;const key=p.axis==='x'?'destX':'destY';if(p[key]!==v){p[key]=v;labAudio.play('slide')}}
function bindRail(btn,p){const position=()=>Math.floor(p.axis==='x'?p.destX:p.destY);
 function bump(){if(position()===p.max)p.step=-1;if(position()===p.min)p.step=1;moveRail(p,position()+p.step)}
 btn.onclick=e=>{if(state==='play'&&!e.detail)bump()};
 btn.onkeydown=e=>{const sign={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(sign&&state==='play'){e.preventDefault();moveRail(p,position()+sign)}};
 btn.onpointerdown=e=>{if(state!=='play')return;btn.setPointerCapture(e.pointerId);drag={id:p.id,x:e.clientX,y:e.clientY,moved:false}};
 btn.onpointermove=e=>{if(drag?.id!==p.id)return;const box=$('inputs').getBoundingClientRect(),u=(e.clientX-box.left-view.left)/view.unit,v=(e.clientY-box.top-view.top)/view.unit;
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;if(drag.moved)moveRail(p,Math.floor(p.axis==='x'?(view.portrait?v:u):(view.portrait?H-u:v)))};
 btn.onpointerup=()=>{if(drag?.id===p.id&&!drag.moved)bump();drag=null};btn.onpointercancel=()=>drag=null;
}
function overlay(title,text,label,action){$('message').removeAttribute('aria-label');$('backMenu').hidden=state!=='won'||!!customPuzzle||level===puzzles.length-1;$('overlay').dataset.mode=state;$('message').textContent=title;$('detail').textContent=text;$('action').textContent=label;$('action').onclick=action;$('overlay').hidden=false;$('inputs').inert=true;$('action').focus()}
function finish(win){labAudio.quiet();state=win?'won':'lost';if(win){for(const p of parts)if(p.kind==='receiver')burst(p.x,p.y,p.color);if(!customPuzzle){if(!cleared.includes(level))cleared.push(level);try{localStorage.beamworks4=JSON.stringify(cleared)}catch{}}}
 if(win)labAudio.play('win');
 if(customPuzzle){overlay(win?'Brilliant!':'Charge triggered',win?'':'A wooden emitter or receiver was destroyed.','Back to designer',()=>editDraft());if(win)celebrateTitle();return}
 overlay(win?['Brilliant!','Nicely done!','Spot on!'][level%3]:'Charge triggered',win?'':'A wooden emitter or receiver was destroyed.',win?(level===puzzles.length-1?'Main menu':'Next level →'):'Try again',()=>win&&level===puzzles.length-1?mainMenu():start(win?level+1:level,win));if(win)celebrateTitle()}
let victoryStarted=0,fireworkIndex=0;
const fireworks=[[.22,.31,3],[.79,.37,6],[.31,.68,5],[.7,.23,2],[.16,.54,4],[.81,.62,3]];
function celebrateTitle(){
 victoryStarted=performance.now();fireworkIndex=0;
 const heading=$('message'),word=heading.textContent;
 heading.setAttribute('aria-label',word);heading.replaceChildren();
 Array.from(word).forEach((letter,i)=>{
   const span=document.createElement('span');
   const position=2*i/(word.length-1)-1;
   span.textContent=letter===' '?' ':letter;
   span.style.setProperty('--lift',(position*position*.18)+'em');
   span.style.setProperty('--tilt',(position*9)+'deg');
   span.style.setProperty('--delay',(i*.045)+'s');
   span.setAttribute('aria-hidden','true');heading.append(span);
 });
}
function victoryFireworks(now){
 if(fireworkIndex>=fireworks.length||now-victoryStarted<200+fireworkIndex*320)return;
 const [x,y,color]=fireworks[fireworkIndex++];
 burst(W*x,H*y,color);
}
$('backMenu').onclick=mainMenu;
$('help').onclick=()=>{if(state!=='play')return;state='paused';labAudio.quiet();overlay('Field note',activePuzzle()[2],'Resume',()=>{state='play';$('overlay').hidden=true;$('inputs').inert=false})};
$('reset').onclick=()=>start(level,false,customPuzzle);$('home').onclick=mainMenu;$('select').onclick=()=>library();$('play').onclick=()=>{const next=puzzles.findIndex((_,i)=>!cleared.includes(i));start(Math.max(0,next))};
function updateSoundButton(){
 const button=$('sound');
 button.setAttribute('aria-pressed',String(labAudio.enabled));
 button.title=labAudio.enabled?'Mute sound':'Enable sound';
 button.style.color=labAudio.enabled?'#c7fa85':'';
}
$('sound').onclick=()=>{labAudio.toggle();updateSoundButton()};
updateSoundButton();
mainMenu();requestAnimationFrame(frame);
