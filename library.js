// The chapter plate uses the same instruments as the playable board.
const chapterExhibits = [
 ['mirror','#9ae5dc'], ['block','#e2b579'], ['splitter','#cea3f8'],
 ['receiver','#f7dc7b'], ['prism','#a3c8ff'], ['slider','#e6b58b'],
 ['filter','#d9a9ed'], ['wire','#e6bd82'], ['bomb','#ffa78c'],
 ['ice','#9bdce9'], ['sensor','#e0c781'], ['motor','#accae8'],
 ['shutter','#eac78c'], ['emitter','#cbef94']
];
const exhibits=chapterOrder.map(index=>chapterExhibits[index]);
let browsingChapter=0;
function library(){
 show('library');
 changeChapter(Math.floor(level/8),false);
}
function drawPlate(canvas,board,width,height,paint) {
 const scale=2;
 canvas.width=width*scale;
 canvas.height=height*scale;
 const g=canvas.getContext('2d');
 g.scale(scale,scale);
 g.lineJoin='round';
 paint(g,board);
}
function previewBoard(canvas,tiles){
 drawPlate(canvas,tiles,280,128,(g,board)=>{
   const size=15;
   g.translate(35,4);
   g.scale(size,size);
   for(let x=0;x<14;x++)for(let y=0;y<8;y++)dot(g,x+.5,y+.5,.043,'#52676a');
   const pieces=prepare(board);
   for(const p of pieces){
     if(p.kind==='wire')fibreCable(g,p);
     if(p.kind==='slider'){
       const horizontal=p.axis==='x';
       line(g,horizontal?[[p.min+.5,p.y],[p.max+.5,p.y]]:[[p.x,p.min+.5],[p.x,p.max+.5]],'#9da99b',.12);
     }
     if(p.kind==='emitter'){
       const dx=Math.round(Math.cos(p.dir*half)),dy=Math.round(Math.sin(p.dir*half));
       let length=0;
       while(length<14){
         length++;
         const x=p.x+dx*length,y=p.y+dy*length;
         if(x<0||x>14||y<0||y>8){length-=.5;break}
         if(pieces.some(q=>q.x===x&&q.y===y))break;
       }
       line(g,[[p.x,p.y],[p.x+length*dx,p.y+length*dy]],colors[p.color],.11);
     }
   }
   for(const p of pieces)optical(g,p);
 });
}
function drawExhibit(){
 const [kind,accent]=exhibits[browsingChapter];
 drawPlate($('chapterArt'),null,400,148,g=>{
   g.translate(198,78);g.scale(76,76);
   const beam=(points,c)=>{line(g,points,c+'38',.13);line(g,points,c,.036)};
   if(kind==='wire'){
     const cable={kind,x:-1.7,y:-.2,endX:.55,endY:-.12,light:2};
     fibreCable(g,cable);optical(g,cable);
   }else{
     beam([[-2.7,0],[0,0]],kind==='prism'||kind==='filter'?'#fff4df':accent);
     if(['mirror','motor','slider','splitter'].includes(kind))beam([[0,0],[0,-1.3]],accent);
     if(['splitter','filter','emitter'].includes(kind))beam([[0,0],[2.7,0]],kind==='filter'?colors[3]:accent);
     if(kind==='prism')[-1,0,1].forEach((n,i)=>beam([[0,0],[2.7,n*.85]],colors[1<<i]));
     if(kind==='receiver')beam([[-1.8,1],[0,0]],colors[2]);
     if(kind==='slider')line(g,[[-1.3,.16],[1.3,.16]],'#85968a',.11);
     optical(g,{kind,x:0,y:0,angle:1,dir:0,heat:0,light:0,color:kind==='receiver'||kind==='filter'?3:2,open:.35});
   }
 });
}
let chapterMotion=[];
function snapshotPanel(panel){
 const snapshot=panel.cloneNode(true);
 snapshot.removeAttribute('id');
 for(const element of snapshot.querySelectorAll('[id]'))element.removeAttribute('id');
 const originals=panel.querySelectorAll('canvas');
 snapshot.querySelectorAll('canvas').forEach((canvas,i)=>canvas.getContext('2d').drawImage(originals[i],0,0));
 snapshot.classList.add('outgoingChapter');
 snapshot.style.setProperty('--chapter-ink',exhibits[browsingChapter][1]);
 snapshot.inert=true;
 snapshot.setAttribute('aria-hidden','true');
 panel.before(snapshot);
 return snapshot;
}
function changeChapter(number,animate=true){
 for(const {old,enter,exit} of chapterMotion){enter.cancel();exit.cancel();old.remove();}
 chapterMotion=[];
 const direction=Math.sign(number-browsingChapter);
 const slide=animate&&direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const panels=[$('chapterArt').parentElement,$('cards')];
 const outgoing=slide?panels.map(snapshotPanel):[];

 browsingChapter=(number+chapters.length)%chapters.length;
 const first=browsingChapter*8, group=puzzles.slice(first,first+8);
 const completed=group.filter((_,index)=>cleared.includes(first+index)).length;
 $('library').style.setProperty('--chapter-ink',exhibits[browsingChapter][1]);
 $('chapterName').textContent=chapters[browsingChapter];
 $('chapterNumber').textContent='Chapter '+String(browsingChapter+1).padStart(2,'0')+' / '+chapters.length;
 $('chapterProgress').textContent=completed+' of 8 complete';
 drawExhibit();
 for(const [i,button] of [...$('dots').children].entries())button.setAttribute('aria-current',i===browsingChapter?'true':'false');
 $('cards').replaceChildren();
 group.forEach(([name,,,layout],index)=>{
   const id=first+index,done=cleared.includes(id);
   const btn=document.createElement('button');
   btn.className='card'+(done?' solved':'');
   btn.setAttribute('aria-label','Level '+(id+1)+', '+name+', '+(done?'complete':'incomplete'));
   btn.innerHTML='<div class="map"><canvas aria-hidden="true"></canvas></div><div class="cardTitle"><small></small><b></b></div><span class="cardStatus"></span>';
   btn.querySelector('small').textContent=String(id+1).padStart(2,'0');
   btn.querySelector('b').textContent=name;
   btn.querySelector('.cardStatus').textContent=done?'✓  Complete':'○  Incomplete';
   previewBoard(btn.querySelector('canvas'),layout);
   btn.onclick=()=>start(id);$('cards').append(btn);
 });
 if(slide)chapterMotion=panels.map((panel,i)=>{
   const old=outgoing[i];
   const timing={duration:390,easing:'cubic-bezier(.24,.78,.28,1)'};
   const enter=panel.animate([{transform:'translateX('+direction*104+'%)'},{transform:'translateX(0)'}],timing);
   const exit=old.animate([{transform:'translateX(0)'},{transform:'translateX('+direction*-104+'%)'}],timing);
   exit.onfinish=()=>old.remove();
   return {old,enter,exit};
 });
}
chapters.forEach((name,i)=>{
 const btn=document.createElement('button');btn.setAttribute('aria-label','Chapter '+(i+1)+', '+name);btn.title=name;btn.onclick=()=>changeChapter(i);$('dots').append(btn);
});
$('priorChapter').onclick=()=>changeChapter(browsingChapter-1);
$('nextChapter').onclick=()=>changeChapter(browsingChapter+1);
$('carousel').onkeydown=e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();changeChapter(browsingChapter+(e.key==='ArrowRight'?1:-1))}
};
let swipeX;
$('carousel').ontouchstart=e=>swipeX=e.touches[0].clientX;
$('carousel').ontouchend=e=>{const distance=e.changedTouches[0].clientX-swipeX;if(Math.abs(distance)>45)changeChapter(browsingChapter+(distance<0?1:-1))};
