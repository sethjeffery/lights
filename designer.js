const componentLabels={
 emitter:'Emitter', receiver:'Receiver', mirror:'Mirror', splitter:'Splitter', prism:'Prism',
 slider:'Track mirror', filter:'Stained glass', wire:'Optical fibre', block:'Wooden block', ice:'Ice',
 bomb:'Charge', sensor:'Light sensor', gate:'Powered shutter', shutter:'Moving shutter', motor:'Motorised mirror'
};
const colorLabels=['','Red','Green','Yellow','Blue','Magenta','Cyan','White'];
let savedLevels=[];
try {const stored=JSON.parse(localStorage.getItem('beamworks.custom')||'[]');if(Array.isArray(stored))savedLevels=stored;}catch{}
let draft, selected=null, tool='emitter', grab=null;
const cells=$('editCells');
const copy=value=>structuredClone(value);
let toastTimer;
function editorMessage(text){
 const toast=$('editorToast');
 clearTimeout(toastTimer);
 toast.textContent=text;
 toast.hidden=false;
 toastTimer=setTimeout(()=>toast.hidden=true,3400);
}
const slotColors={emitter:'#c4fa86',receiver:'#c4fa86',mirror:'#75e3ef',splitter:'#cbafff',prism:'#bcaaff',slider:'#79ccd1',filter:'#f1b2e1',wire:'#f5c883',block:'#dfb98f',ice:'#94cfff',bomb:'#ff997d',sensor:'#f7ce80',gate:'#98c7cb',shutter:'#9cc1ca',motor:'#a9cde2'};
function componentIcon(canvas,kind){
 const g=canvas.getContext('2d');
 g.clearRect(0,0,canvas.width,canvas.height);
 g.save();g.translate(canvas.width/2,canvas.height/2);g.scale(canvas.width*.82,canvas.height*.82);
 const part={kind,x:0,y:0,angle:1,dir:0,color:kind==='ice'?4:2,light:0,heat:0,open:.55};
 if(kind==='wire')fibrePort(g,0,0,0,0,false);
 else optical(g,part);
 g.restore();
}
function customList(){
 show('customLevels');
 $('levelTotal').textContent=savedLevels.length+' saved';
 $('savedLevels').replaceChildren();
 for(const item of savedLevels){
   const card=document.createElement('article');card.className='card customCard';
   const map=document.createElement('div');map.className='map';
   const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
   map.append(canvas);
   const label=document.createElement('h3');label.textContent=item.name;
   const actions=document.createElement('div');actions.className='customActions';
   const edit=document.createElement('button');edit.textContent='✎ Edit';edit.setAttribute('aria-label','Edit '+item.name);edit.onclick=()=>openDraft(copy(item));
   const play=document.createElement('button');play.textContent='▶ Play';play.setAttribute('aria-label','Play '+item.name);play.onclick=()=>{draft=copy(item);playDraft()};
   const share=document.createElement('button');share.textContent='Share';share.setAttribute('aria-label','Share '+item.name);share.onclick=()=>openLevelCode(item);
   actions.append(play,edit,share);card.append(map,label,actions);$('savedLevels').append(card);
   previewBoard(canvas,item.layout);
   const count=document.createElement('span');count.className='previewCount';count.textContent=item.layout.length+' pieces';map.append(count);
 }
}
const levelCodeDialog=$('levelCodeDialog');
const levelCode=$('levelCode');
const levelCodeStatus=$('levelCodeStatus');
function openLevelCode(item){
 levelCode.readOnly=!!item;
 levelCode.value=item?encodeLevel(item):'';
 levelCode.removeAttribute('aria-invalid');
 levelCodeStatus.textContent='';
 $('levelCodeTitle').textContent=item?'Share level':'Import level';
 $('closeLevelCode').textContent=item?'Close':'Cancel';
 $('submitLevelCode').textContent=item?'Copy code':'Import';
 levelCodeDialog.showModal();
 if(item)levelCode.select();
}
function encodeLevel({name,layout}){
 const bytes=new TextEncoder().encode(JSON.stringify({name,layout}));
 return btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join(''));
}
function decodeLevel(input){
 const code=input.replace(/\s/g,'');
 const invalid=()=>new Error('Paste a valid Beamworks level code.');
 if(!code||code.length>32768)throw invalid();
 const bytes=Uint8Array.from(atob(code),char=>char.charCodeAt(0));
 const {name,layout}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(typeof name!=='string'||!name.trim()||name.length>48||!Array.isArray(layout)||layout.length>W*H)throw invalid();

 const inRange=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
 const used=new Set();
 function reserve(x,y){
   const cell=y*W+x;
   if(!inRange(x,0,W-1)||!inRange(y,0,H-1)||used.has(cell))throw invalid();
   used.add(cell);
 }
 const pieces=layout.map(piece=>{
   const {kind,x,y,turn,dir,color,input,endX,endY,axis,min,max,fuseX,fuseY}=piece;
   if(typeof kind!=='string'||!Object.hasOwn(componentLabels,kind))throw invalid();
   const part={kind,x,y};
   if(kind==='slider'){
     if(axis!=='x'&&axis!=='y')throw invalid();
     const position=part[axis],limit=axis==='x'?W:H;
     if(!inRange(position,0,limit-1)||!inRange(min,0,position)||!inRange(max,position,limit-1))throw invalid();
     for(let n=min;n<=max;n++)reserve(axis==='x'?n:x,axis==='y'?n:y);
     Object.assign(part,{axis,min,max});
   }else reserve(x,y);
   if(rotatable.includes(kind)||kind==='slider'){
     if(turn!==undefined){
       if(!inRange(turn,0,3))throw invalid();
       part.turn=turn;
     }
   }
   if(['emitter','wire','gate','shutter'].includes(kind)){
     if(!inRange(dir,0,3))throw invalid();
     part.dir=dir;
   }
   if(['emitter','receiver','ice','filter'].includes(kind)){
     const tint=kind==='filter'&&color===undefined?glassTint(piece):color;
     if(!inRange(tint,1,kind==='filter'?6:7))throw invalid();
     part.color=tint;
   }
   if(kind==='wire'){
     reserve(endX,endY);
     if(!inRange(input,0,3))throw invalid();
     Object.assign(part,{endX,endY,input});
   }
   if(kind==='bomb'&&(fuseX!==undefined||fuseY!==undefined)){
     if(!inRange(fuseX,0,W-1)||!inRange(fuseY,0,H-1))throw invalid();
     Object.assign(part,{fuseX,fuseY});
   }
   return part;
 });
 for(const part of pieces){
   if(part.fuseX!==undefined&&!pieces.some(other=>other!==part&&other.kind==='bomb'&&other.x===part.fuseX&&other.y===part.fuseY))throw invalid();
 }
 return {name,layout:pieces};
}
$('importLevel').onclick=()=>openLevelCode();
$('closeLevelCode').onclick=()=>levelCodeDialog.close();
levelCode.oninput=()=>{
 levelCode.removeAttribute('aria-invalid');
 levelCodeStatus.textContent='';
};
$('levelCodeForm').onsubmit=async event=>{
 event.preventDefault();
 if(levelCode.readOnly){
   const code=levelCode.value;
   try{
     await navigator.clipboard.writeText(code);
     if(levelCodeDialog.open&&levelCode.readOnly&&levelCode.value===code)levelCodeStatus.textContent='Code copied.';
   }catch{
     if(levelCodeDialog.open&&levelCode.readOnly&&levelCode.value===code){
       levelCode.focus();
       levelCode.select();
       levelCodeStatus.textContent='Copy the selected code with your device’s copy command.';
     }
   }
   return;
 }
 let item;
 try{
   item=decodeLevel(levelCode.value);
 }catch{
   levelCode.setAttribute('aria-invalid','true');
   levelCode.focus();
   levelCodeStatus.textContent='Paste a valid Beamworks level code.';
   return;
 }
 item.id=crypto.getRandomValues(new Uint32Array(4)).join('-');
 try{
   storeLevels([...savedLevels,item]);
 }catch{
   levelCodeStatus.textContent='Storage is unavailable. Try importing again.';
   return;
 }
 levelCodeDialog.close();
 customList();
};
function openDraft(value){
 draft=value;selected=null;tool='emitter';editDraft();
}
function editDraft(){
 show('designer');state='editing';rays=[];particles=[];powered=false;
 $('levelName').value=draft.name;paintDraft();
}
function validPlay(){
 return draft.layout.some(p=>p.kind==='emitter')&&draft.layout.some(p=>p.kind==='receiver');
}
function playDraft(){
 if(!validPlay()){
   if(screen==='customLevels')editDraft();
   editorMessage('Add an emitter and a receiver before playing.');
   return;
 }
 start(level,false,[draft.name,'Light every receiver.','Return to the designer to adjust your puzzle.',draft.layout]);
}
function saveDraft(){
 const snapshot=copy(draft);
 const next=savedLevels.some(p=>p.id===draft.id)
   ? savedLevels.map(p=>p.id===draft.id?snapshot:p)
   : [...savedLevels,snapshot];
 try{storeLevels(next);}
 catch{editorMessage('Storage is unavailable. Your level is still open for editing.');}
}
function storeLevels(next){
 localStorage.setItem('beamworks.custom',JSON.stringify(next));
 savedLevels=next;
}
const onBoard=(x,y)=>x>=0&&x<W&&y>=0&&y<H;
function atCell(x,y,skip){
 return draft.layout.find(p=>p!==skip&&((p.x===x&&p.y===y)||(p.kind==='wire'&&p.endX===x&&p.endY===y)));
}
function railFree(p,min,max,axis,x=p.x,y=p.y){
 for(let n=min;n<=max;n++)if(occupied(axis==='x'?n:x,axis==='y'?n:y,p))return false;
 return true;
}
function occupied(x,y,skip){
 return atCell(x,y,skip)||draft.layout.find(p=>p!==skip&&p.kind==='slider'&&
 (p.axis==='x'?p.y===y&&x>=p.min&&x<=p.max:p.x===x&&y>=p.min&&y<=p.max));
}
function place(kind,x,y){
 if(occupied(x,y)){editorMessage('That cell is occupied.');return}
 const p={kind,x,y};
 if(['emitter','receiver','ice'].includes(kind))p.color=1;
 if(['emitter','wire','gate','shutter'].includes(kind))p.dir=0;
 if(kind==='wire'){
   const end=[[x+2,y],[x-2,y],[x,y+2],[x,y-2],[x+1,y],[x-1,y],[x,y+1],[x,y-1]].find(([a,b])=>onBoard(a,b)&&!occupied(a,b));
   if(!end){editorMessage('Leave a free cell for the fibre output.');return;}
   [p.endX,p.endY]=end;p.input=0;
 }
 if(kind==='slider'){p.axis='x';p.min=x;p.max=x;}
 draft.layout.push(p);selected=p;tool=null;commitDraft();
}
function handleAt(x,y){
 const p=selected;
 if(!p)return null;
 if(p.kind==='wire'&&x===p.endX&&y===p.endY)return 'exit';
 if(p.kind==='slider'){
   const n=p.axis==='x'?x:y;
   if((p.axis==='x'?y===p.y:x===p.x)&&(x!==p.x||y!==p.y)){
     if(n===p.min)return 'min';if(n===p.max)return 'max';
   }
 }
 return null;
}
function movePart(p,handle,x,y){
 if(handle==='exit'){
   if(occupied(x,y,p)||(p.x===x&&p.y===y))return false;
   p.endX=x;p.endY=y;return true;
 }
 if(p.kind==='slider'){
   const n=p.axis==='x'?x:y,now=p[p.axis];
   if(handle==='min'||handle==='max'){
     const min=handle==='min'?Math.min(n,now):p.min,max=handle==='max'?Math.max(n,now):p.max;
     if(!railFree(p,min,max,p.axis))return false;
     p.min=min;p.max=max;return true;
   }
   const min=p.min+n-now,max=p.max+n-now;
   if(min<0||max>=(p.axis==='x'?W:H)||!railFree(p,min,max,p.axis,x,y))return false;
   p.min=min;p.max=max;
 }else if(occupied(x,y,p)||(p.kind==='wire'&&p.endX===x&&p.endY===y))return false;
 if(p.kind==='bomb')for(const other of draft.layout){
   if(other.fuseX===p.x&&other.fuseY===p.y){other.fuseX=x;other.fuseY=y}
 }
 p.x=x;p.y=y;return true;
}
function previewLayout(layout){
 parts=prepare(layout);
 for(const p of parts)if(p.kind==='shutter')p.open=1;
 // Preview optics without advancing timers, melting ice or igniting charges.
 powered=false;
 for(let pass=0;pass<5;pass++){
   const next=trace().sensor;
   if(next===powered)break;
   powered=next;
   for(const p of parts){
     if(p.kind==='gate')p.open=powered?1:0;
     if(p.kind==='motor')p.angle=powered?1:0;
   }
 }
 trace();
 render($('editBoard'));
}
function commitDraft(){saveDraft();paintDraft();}
function paintDraft(){
 previewLayout(draft.layout);
 for(const button of cells.children){
   const x=Number(button.dataset.x),y=Number(button.dataset.y),part=atCell(x,y),handle=handleAt(x,y);
   button.className=handle?'handle':part===selected&&part?'selected':'';
   button.textContent=handle==='exit'?'↗':handle?'●':'';
   button.setAttribute('aria-label',`Column ${x+1}, row ${y+1}`+(part?', '+componentLabels[part.kind]:''));
 }
 for(const button of $('palette').children)button.setAttribute('aria-pressed',String(button.dataset.kind===tool));
 paintProperties();
}
function paintProperties(){
 const panel=$('properties');panel.replaceChildren();
 const p=selected;
 if(!p){panel.textContent='Select a piece to edit its properties.';return;}
 function button(text,action){
   const control=document.createElement('button');control.textContent=text;control.onclick=()=>{action();commitDraft()};panel.append(control);
 }
 function choice(title,values,active,action){
   const select=document.createElement('select');select.setAttribute('aria-label',title);
   for(const [value,text] of values)select.add(new Option(text,value));
   select.value=active;select.onchange=()=>{action(select.value);commitDraft()};panel.append(select);
 }
 const label=document.createElement('strong');label.textContent=componentLabels[p.kind];panel.append(label);
 if(canRotate(p))button('↻ Rotate',()=>rotatePiece(p));
 if(p.kind==='wire'){
   button('↻ Input',()=>p.input=(p.input+1)%4);button('↻ Output',()=>p.dir=(p.dir+1)%4);
 }
 if(p.kind==='filter'){
   choice('Glass tint',colorLabels.slice(1,7).map((name,i)=>[i+1,name]),glassTint(p),value=>p.color=Number(value));
 }else if(p.color)choice('Light colour',colorLabels.slice(1).map((name,i)=>[i+1,name]),p.color,value=>p.color=Number(value));
 if(p.kind==='slider'){
   button('↔ Track axis',()=>{p.axis=p.axis==='x'?'y':'x';p.min=p.max=p[p.axis]});
   for(const [key,label] of [['min','Track start'],['max','Track end']]){
     const now=p[p.axis], options=[];
     for(let i=0;i<(p.axis==='x'?W:H);i++){
       if((key==='min'?i<=now:i>=now)&&railFree(p,key==='min'?i:p.min,key==='max'?i:p.max,p.axis))options.push([i,label+' '+(i+1)]);
     }
     choice(label,options,p[key],value=>p[key]=Number(value));
   }
 }
 if(p.kind==='bomb'){
   const targets=draft.layout.filter(other=>other.kind==='bomb'&&other!==p);
   choice('Fuse destination',[['','No fuse'],...targets.map(other=>[[other.x,other.y].join(','),`Fuse to ${other.x+1}, ${other.y+1}`])],
     p.fuseX===undefined?'':[p.fuseX,p.fuseY].join(','),value=>{
       if(value)[p.fuseX,p.fuseY]=value.split(',').map(Number);else{delete p.fuseX;delete p.fuseY;}
     });
 }
 button('Remove',removeSelection);
}
function canRotate(p){return rotatable.includes(p.kind)||['slider','emitter','gate','shutter'].includes(p.kind)}
function rotatePiece(p){
 if(['emitter','gate','shutter'].includes(p.kind))p.dir=(p.dir+1)%4;
 else if(p.kind==='wire')p.input=(p.input+1)%4;
 else if(canRotate(p))p.turn=((p.turn||0)+1)%4;
}
function rotateSelection(part,handle){
 if(handle==='exit')part.dir=(part.dir+1)%4;
 else if(!handle&&(canRotate(part)||part.kind==='wire'))rotatePiece(part);
 else return;
 commitDraft();
}
function removeSelection(){
 const p=selected;
 draft.layout=draft.layout.filter(other=>other!==p);
 if(p.kind==='bomb')for(const other of draft.layout)if(other.fuseX===p.x&&other.fuseY===p.y){delete other.fuseX;delete other.fuseY;}
 selected=null;
}
function cellFrom(node){
 const button=node?.closest('#editCells button');
 return button?[Number(button.dataset.x),Number(button.dataset.y)]:null;
}
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const cell=document.createElement('button');cell.dataset.x=x;cell.dataset.y=y;
 cell.onclick=e=>{if(!e.detail){const part=atCell(x,y);if(part){if(selected===part)rotateSelection(part,handleAt(x,y));else{selected=part;tool=null;paintDraft();}}else if(tool)place(tool,x,y);}};
 cells.append(cell);
}
for(const [kind,name] of Object.entries(componentLabels)){
 const button=document.createElement('button');button.dataset.kind=kind;button.style.setProperty('--slot',slotColors[kind]);
 const icon=document.createElement('canvas');icon.width=icon.height=90;icon.setAttribute('aria-hidden','true');
 const caption=document.createElement('span');caption.textContent=name;button.append(icon,caption);componentIcon(icon,kind);
 button.onclick=()=>{selected=null;tool=kind;paintDraft()};button.onpointerdown=e=>{grab={kind,x:e.clientX,y:e.clientY,pointer:e.pointerId}};
 $('palette').append(button);
}
cells.onpointerdown=e=>{
 const xy=cellFrom(e.target);if(!xy)return;
 const [x,y]=xy,handle=handleAt(x,y),part=handle?selected:atCell(x,y);
 if(part){const alreadySelected=selected===part;selected=part;tool=null;grab={part,handle,alreadySelected,x:e.clientX,y:e.clientY,pointer:e.pointerId};paintDraft();}
 else if(tool)grab={kind:tool,x:e.clientX,y:e.clientY,pointer:e.pointerId};
};
const ghost=$('dragGhost');
document.addEventListener('pointermove',e=>{
 if(!grab||grab.pointer!==e.pointerId||Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<5&&!grab.moving)return;
 if(!grab.moving){componentIcon(ghost,grab.kind||grab.part.kind);grab.moving=true;}
 ghost.hidden=false;
 ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
 const xy=cellFrom(document.elementFromPoint(e.clientX,e.clientY));
 const cell=xy?.join(',');
 if(cell===grab.previewCell)return;
 grab.previewCell=cell;
 if(grab.part&&xy){
   const original=draft.layout;
   draft.layout=copy(original);
   try{
     if(movePart(draft.layout[original.indexOf(grab.part)],grab.handle,...xy)){
       previewLayout(draft.layout);
       return;
     }
   }finally{draft.layout=original}
 }
 previewLayout(draft.layout);
});
document.addEventListener('pointerup',e=>{
 if(!grab||grab.pointer!==e.pointerId)return;
 const current=grab;grab=null;ghost.hidden=true;
 const xy=cellFrom(document.elementFromPoint(e.clientX,e.clientY));
 if(xy&&current.kind){place(current.kind,...xy);return}
 if(xy&&current.part&&current.moving){
   if(movePart(current.part,current.handle,...xy)){commitDraft();return;}
   editorMessage('That move would overlap another part.');
 }else if(xy&&current.part&&current.alreadySelected){
   rotateSelection(current.part,current.handle);return;
 }
 if(current.part)paintDraft();
});
document.addEventListener('pointercancel',()=>{
 if(grab?.part)paintDraft();
 grab=null;ghost.hidden=true;
});
document.addEventListener('keydown',e=>{
 if(screen!=='designer'||!selected||e.target.closest('input,select,textarea,[contenteditable]'))return;
 if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();removeSelection();commitDraft();}
});
for(const [id,dir] of [['drawerPrev',-1],['drawerNext',1]]){
 $(id).onclick=()=>$('palette').scrollBy({left:dir*330,behavior:'smooth'});
}
$('openDesigner').onclick=customList;
$('newLevel').onclick=()=>{openDraft({id:Date.now().toString(36),name:'Untitled level',layout:[]});saveDraft();};
$('editorList').onclick=customList;
$('levelName').oninput=e=>{draft.name=e.target.value.trim()||'Untitled level';saveDraft();};
$('testLevel').onclick=playDraft;
$('exitTest').onclick=editDraft;
window.addEventListener('resize',()=>{if(screen==='designer')paintDraft()});
