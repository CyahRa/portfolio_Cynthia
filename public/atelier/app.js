import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CanvasSceneRenderer } from './CanvasSceneRenderer.js';
import { RoomTour } from './RoomTour.js';
import { createAtelierWorld } from './AtelierWorld.js';
import {loadPortfolio,createArtwork,palette,assetURL,drawImageFit} from './PortfolioContent.js';
import {PortfolioUI,sections} from './PortfolioUI.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const portfolio = await loadPortfolio();
const projects=portfolio.projects.map((p,i)=>({...p,name:p.title,color:palette[i%palette.length]}));
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function rounded(ctx,x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function text(ctx,str,x,y,size=20,color='#26362e',font='Arial'){ctx.fillStyle=color;ctx.font=`${size}px ${font}`;ctx.fillText(str,x,y);}
const artworks=projects.map(createArtwork),mockups=artworks.map(a=>a.canvas);
let renderer;
try {const surface=document.createElement('canvas'),context=surface.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!context)throw new Error('WebGL unavailable');renderer=new THREE.WebGLRenderer({canvas:surface,context,antialias:true,alpha:false});} catch(e){renderer=new CanvasSceneRenderer();document.body.dataset.renderMode='compatible';}
function fallback(e){console.error('Visite indisponible',e);$('error-banner').textContent='La visite n’a pas pu être chargée. Tu peux réessayer en actualisant la page.';$('error-banner').hidden=false;}
if(renderer) start();
function start(){
  const scene=new THREE.Scene();scene.background=new THREE.Color('#c7dce5');
  const camera=new THREE.PerspectiveCamera(33,innerWidth/innerHeight,.1,80);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;$('world').appendChild(renderer.domElement);
  const ambient=new THREE.HemisphereLight('#f4f4df','#a4a296',2.8);scene.add(ambient);
  const sun=new THREE.DirectionalLight('#fff3db',4.6);sun.position.set(-4.5,7,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-7;sun.shadow.camera.right=7;sun.shadow.camera.top=7;sun.shadow.camera.bottom=-7;sun.shadow.normalBias=.025;sun.shadow.bias=-.0002;sun.shadow.radius=4;scene.add(sun);
  const fill=new THREE.DirectionalLight('#e5efff',1.4);fill.position.set(4,4,2);scene.add(fill);
  const monitorGlow=new THREE.PointLight('#cfe5df',.25,3,2);monitorGlow.position.set(0,2.3,-.8);scene.add(monitorGlow);
  const lampLight=new THREE.PointLight('#ffb468',.6,4,2);lampLight.position.set(1.65,2.05,-1.55);scene.add(lampLight);
  const room=new THREE.Group();scene.add(room);const tracks=[];let clockStart=performance.now(),ready=false,requestedGallery=false,failedAssets=0,loaded=0,lastProgress=-1,state='room',galleryAmount=0,focusAmount=0,focusIndex=0,ribbonTime=0,night=false,themeAmount=0,hovered=null,screenHover=-1,keyboardSelection=false,pointerMoved=true;
  const mouse=new THREE.Vector2(),mouseSmooth=new THREE.Vector2(),pointer=new THREE.Vector2(9,9),raycaster=new THREE.Raycaster();let lastMouseMove=0;
  const hitTargets=[],galleryCards=[],materialActions=new Map(),tour=new RoomTour(reduced);let lastTime=performance.now(),screenMesh,tvPlaying=true,tvTime=0,lastTVFrame=-1,touchDrag=null,ignoreClickUntil=0,lastPick=0;
  let pendingOpen=0,activeIndices=projects.map((_,i)=>i),lastHotspots=0;
  let entryState='door',entryStart=0,knockStart=0,knockTimer=0,doorPivot=null,seated=false,seatAmount=0;
  const ui=new PortfolioUI(portfolio,{
    navigate:navigateSection,preview:previewSection,home:goHome,back:backRoom,
    light:toggleLight,release:()=>tour.release(),project:chooseProject,cycle:cycleProject,knock:knockAndEnter,standUp:()=>standUp(true),chapter:(i,c,state)=>drawTVChapter(i,c,state),
    filter:indices=>{activeIndices=indices;focusIndex=indices.includes(focusIndex)?focusIndex:indices[0];keyboardSelection=true;},
    dismiss:kind=>{if(kind==='project'){state='gallery';document.body.dataset.view=state;ui.setView(state);}}
  });
  function cancelPending(){clearTimeout(pendingOpen);pendingOpen=0;}
  function playKnock(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=playKnock.ctx||(playKnock.ctx=new AC());ctx.resume();[0,.30].forEach(delay=>{const t=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='triangle';osc.frequency.setValueAtTime(150,t);osc.frequency.exponentialRampToValueAtTime(68,t+.09);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.22,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.13);osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+.15);});}catch{}}
  function knockAndEnter(){if(!ready||entryState!=='door')return;tour.resetLook();entryState='knocking';knockStart=performance.now();ui.setDoorState('knocking');ui.announce('Toc toc. La porte s’ouvre.');if(!reduced)playKnock();knockTimer=setTimeout(()=>{if(entryState!=='knocking')return;entryState='opening';entryStart=performance.now();ui.setDoorState('opening');},reduced?250:1050);}
  function finishEntry(){if(entryState==='inside')return;clearTimeout(knockTimer);entryState='inside';tour.resetLook();if(doorPivot)doorPivot.rotation.y=1.92;ui.setDoorState('inside');}
  function ensureInside(){if(entryState==='inside')return;clearTimeout(knockTimer);finishEntry();}
  function previewSection(id){cancelPending();ensureInside();ui.dismiss(false);backRoom();ui.hideWelcome();tour.focusObject(id);document.body.dataset.activeSection=id;}
  function navigateSection(id){if(id==='about'){sitDown();return;}standUp(false);previewSection(id);pendingOpen=setTimeout(()=>{if(id==='projects')openGallery();else ui.openSection(id);},reduced?0:1250);}
  function sitDown(){cancelPending();ensureInside();ui.dismiss(false);ui.endGuide();backRoom();ui.hideWelcome();tour.focus('salon');seated=true;ui.startDocumentary(reduced,(i,c,state)=>drawTVChapter(i,c,state));ui.announce('Assieds-toi, le documentaire commence.');}
  function standUp(announce){if(!seated)return;seated=false;ui.stopDocumentary();drawIdleTV(tvTime);tour.focus('salon');if(announce)ui.announce('Debout. Continue à explorer librement.');}
  function goHome(){cancelPending();standUp(false);ensureInside();ui.dismiss(false);backRoom();tour.focus('overview');ui.showWelcome();}
  function toggleLight(){night=!night;document.body.dataset.theme=night?'night':'day';ui.setLight(night);}
  function cycleProject(direction){keyboardSelection=true;hovered=null;pointer.set(9,9);const at=activeIndices.indexOf(focusIndex);focusIndex=activeIndices[(at+direction+activeIndices.length)%activeIndices.length];ui.setSelected(focusIndex);}
  function mat(color,roughness=.8,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
  const black=mat('#242a27',.5),white=mat('#eeece3'),wallMat=mat('#efede5'),trimMat=mat('#dedbcf'),wood=mat('#ad7950');
  function box(w,h,d,material,x=0,y=0,z=0,parent=room){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function cyl(rt,rb,h,material,x,y,z,parent=room,segments=32){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function sphere(r,material,x,y,z,parent=room){const m=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),material);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
  function group(x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);room.add(g);return g;}
  function assemble(obj,at,offset=1,rotation=.08,grow=.3){tracks.push({obj,at:reduced?0:at*.5,duration:reduced?.01:.75,pos:obj.position.clone(),scale:obj.scale.clone(),rot:obj.rotation.clone(),offset:offset*.55,rotation:rotation*.6,grow});obj.visible=false;}
  function tex(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);return t;}
  let seed=88;function rand(){seed=(seed*16807)%2147483647;return(seed-1)/2147483646;}
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),mat('#c7dce5'));ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.receiveShadow=true;scene.add(ground);
  const foundation=box(8.0,.15,11.08,mat('#547781'),0,-.09,-.015);assemble(foundation,.05,.22,0);
  const rug=box(4.65,.028,3.85,mat('#dfb39e',1),-.65,.025,1.45);assemble(rug,1.25,.25,0);
  const rugBorder=box(4.78,.016,3.98,mat('#8c6283',1),-.65,.012,1.45);assemble(rugBorder,1.25,.25,0);
  // --- Atelier fermé : murs, plafond, porte d'entrée ---
  // Shell pieces never cast shadows, so the interior stays bright and readable.
  const shellMat=mat('#e9dcc4',.95),ceilingMat=mat('#f4ecdb',.95),corridorMat=mat('#dcc7a8',.95);
  function shellBox(w,h,d,material,x,y,z){const m=box(w,h,d,material,x,y,z);m.castShadow=false;return m;}
  assemble(shellBox(8.3,3.66,.14,shellMat,0,1.83,-5.62),.7,.5,0,.94);   // mur du fond
  assemble(shellBox(.14,3.66,11.4,shellMat,-4.07,1.83,0),.9,.5,0,.94);  // mur gauche
  assemble(shellBox(.14,3.66,11.4,shellMat,4.07,1.83,0),1.1,.5,0,.94);  // mur droit
  assemble(shellBox(8.3,.14,11.4,ceilingMat,0,3.66,0),1.5,.45,0,.96);   // plafond
  assemble(shellBox(5.57,3.66,.14,shellMat,-1.365,1.83,5.58),1.9,.5,0,.94); // façade, gauche de la porte
  assemble(shellBox(1.57,3.66,.14,shellMat,3.365,1.83,5.58),2.05,.5,0,.94); // façade, droite de la porte
  assemble(shellBox(1.16,1.30,.14,shellMat,2.0,3.01,5.58),2.2,.4,0,.94);    // linteau au-dessus de la porte
  [-3.6,0,3.6].forEach((z,i)=>assemble(shellBox(8.3,.16,.18,wood,0,3.52,z),1.65+i*.12,.35,0,.97)); // poutres
  const bulbMat=new THREE.MeshStandardMaterial({color:'#ffe2ae',emissive:'#ffc36a',emissiveIntensity:1.6,roughness:.4});
  [[-.85,1.45],[-2.1,-3.35],[2.03,-2.89]].forEach(([x,z],i)=>{      // suspensions
    const lampGroup=group(x,0,z);
    cyl(.012,.012,.55,black,0,3.32,0,lampGroup).castShadow=false;
    cyl(.15,.27,.24,mat('#df8065',.6),0,2.98,0,lampGroup).castShadow=false;
    sphere(.06,bulbMat,0,2.88,0,lampGroup).castShadow=false;
    assemble(lampGroup,2.3+i*.15,.3,0,.9);
  });
  const ceilingGlow=new THREE.PointLight('#ffd9a0',7,11,1.6);ceilingGlow.position.set(0,3.1,.4);scene.add(ceilingGlow);
  // Couloir d'arrivée, face à la porte
  assemble(shellBox(4.6,.08,3.9,mat('#c9ae8d',1),2.0,-.04,7.5),0,.3,0,.96); // sol du couloir
  assemble(shellBox(.14,3.66,3.9,corridorMat,-.37,1.83,7.5),1.3,.5,0,.94);
  assemble(shellBox(.14,3.66,3.9,corridorMat,4.37,1.83,7.5),1.45,.5,0,.94);
  assemble(shellBox(4.9,.14,3.9,ceilingMat,2.0,3.66,7.5),1.7,.45,0,.96);    // plafond du couloir
  assemble(shellBox(1.5,.03,.85,mat('#df8065',1),2.0,.015,6.3),3.4,.25,0,.9); // paillasson
  [-.28,4.28].forEach((x,i)=>{const sconce=sphere(.07,bulbMat,x,2.45,7.3);sconce.castShadow=false;assemble(sconce,2.5+i*.15,.25,0,.6);});
  const corridorLight=new THREE.PointLight('#ffcf96',9,8,1.7);corridorLight.position.set(2.0,2.7,7.7);scene.add(corridorLight);
  // Encadrement + porte pivotante (charnière à gauche, ouverture vers l'intérieur)
  const doorWood=mat('#8a5a3b',.65);
  assemble(shellBox(.1,2.46,.22,doorWood,1.40,1.23,5.58),2.6,.4,0,.95);
  assemble(shellBox(.1,2.46,.22,doorWood,2.60,1.23,5.58),2.7,.4,0,.95);
  assemble(shellBox(1.32,.1,.22,doorWood,2.0,2.44,5.58),2.8,.35,0,.95);
  doorPivot=new THREE.Group();doorPivot.position.set(1.44,0,5.58);room.add(doorPivot);
  const doorMat=mat('#276b76',.55),doorPanelMat=mat('#1f5963',.55);
  box(1.12,2.36,.07,doorMat,.56,1.18,0,doorPivot);
  box(.84,.82,.025,doorPanelMat,.56,1.74,.045,doorPivot);
  box(.84,.82,.025,doorPanelMat,.56,.60,.045,doorPivot);
  box(.84,.82,.025,doorPanelMat,.56,1.74,-.045,doorPivot);
  box(.84,.82,.025,doorPanelMat,.56,.60,-.045,doorPivot);
  const plaqueCanvas=canvas(512,240),plaqueCtx=plaqueCanvas.getContext('2d');
  plaqueCtx.fillStyle='#f6ecd7';plaqueCtx.fillRect(0,0,512,240);
  plaqueCtx.strokeStyle='#b98a4e';plaqueCtx.lineWidth=10;plaqueCtx.strokeRect(14,14,484,212);
  plaqueCtx.textAlign='center';text(plaqueCtx,'Cynthia',256,118,84,'#7c4a2d','Georgia');
  plaqueCtx.textAlign='center';text(plaqueCtx,'DESIGNER UX/UI',256,178,34,'#8a6a4a');
  const plaque=new THREE.Mesh(new THREE.PlaneGeometry(.64,.30),new THREE.MeshBasicMaterial({map:tex(plaqueCanvas)}));
  plaque.position.set(.56,1.74,.062);doorPivot.add(plaque);
  const brass=mat('#c9973f',.35,.8);
  sphere(.055,brass,1.0,1.05,.10,doorPivot);
  const knobStem=cyl(.018,.018,.09,brass,1.0,1.05,.05,doorPivot);knobStem.rotation.x=Math.PI/2;
  sphere(.045,brass,1.0,1.05,-.10,doorPivot);
  doorPivot.traverse(o=>{if(o.isMesh){o.userData={type:'door'};hitTargets.push(o);}});assemble(doorPivot,3.0,.35,0,.96); // la porte turquoise se pose en dernier

  // Keep the original interactive desk as one scaled workstation in the apartment.
  const workstation=group(-2.10,0,-2.66);workstation.scale.setScalar(.64);
  monitorGlow.position.set(-2.10,1.5,-3.2);lampLight.position.set(-1.04,1.3,-3.65);
  const deskTop=1.52;
  const shelf=group(0,deskTop+.13,-1.29);box(2.6,.075,.55,wood,0,0,0,shelf);box(.055,.24,.45,black,-1.12,-.14,0,shelf);box(.055,.24,.45,black,1.12,-.14,0,shelf);assemble(shelf,2.4,.8,.05);
  const computer=group(0,0,0);box(.54,.035,.35,black,0,deskTop+.19,-1.36,computer);box(.055,.34,.07,black,0,deskTop+.33,-1.48,computer);box(1.82,1.10,.075,black,0,2.35,-1.48,computer);box(.025,.025,.003,mat('#7d8d7f'),0,1.82,-1.438,computer);
  const screenCanvas=canvas(1440,864),sctx=screenCanvas.getContext('2d'),screenTexture=tex(screenCanvas);
  const screenMaterial=new THREE.MeshStandardMaterial({map:screenTexture,emissiveMap:screenTexture,emissive:'#ffffff',emissiveIntensity:.65,roughness:.35,metalness:0});
  screenMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.71,.98),screenMaterial);screenMesh.position.set(0,2.35,-1.436);screenMesh.userData.type='screen';computer.add(screenMesh);hitTargets.push(screenMesh);assemble(computer,2.7,1.3,.12);
  function drawScreen(index=-1){
    sctx.fillStyle='#18362a';sctx.fillRect(0,0,1440,864);text(sctx,'Cynthia.',65,82,42,'#e9eedf','Georgia');text(sctx,'DESIGN & DÉVELOPPEMENT',990,75,18,'#c7d7b9');text(sctx,'Des idées qui prennent vie.',65,190,66,'#eef1e7','Georgia');text(sctx,'Clique pour explorer mes réalisations.',68,246,22,'#bbccb5');
    [0,3,5].forEach((i,n)=>{const x=65+n*448,y=n===index?292:312;sctx.fillStyle=palette[i%palette.length];sctx.fillRect(x-5,y-5,416,431);sctx.drawImage(mockups[i],0,90,800,715,x,y,406,340);text(sctx,projects[i].name.split('—')[0].slice(0,23),x+18,y+392,26,'#293c30');});text(sctx,'UX/UI · WEB · EXPÉRIENCES INTERACTIVES',65,815,17,'#b9cbb3');text(sctx,`${projects.length} PROJETS`,1210,815,18,'#b9cbb3');screenTexture.needsUpdate=true;
  }
  drawScreen();
  const accessories=group();
  for(const x of[-1.31,1.31]){box(.3,.51,.29,white,x,deskTop+.255,-1.31,accessories);for(const[y,r]of[[deskTop+.17,.105],[deskTop+.39,.045]]){const cone=cyl(r,r,.018,black,x,y,-1.151,accessories);cone.rotation.x=Math.PI/2;const inner=cyl(r*.6,r*.8,.023,mat('#35423a',.5),x,y,-1.14,accessories);inner.rotation.x=Math.PI/2;}box(.38,.02,.34,black,x,deskTop+.015,-1.28,accessories);}
  const deskMat=box(1.65,.015,.61,mat('#333b36',1),.0,deskTop+.015,-.43,accessories);
  box(.85,.04,.28,black,-.2,deskTop+.043,-.44,accessories);for(let row=0;row<4;row++)for(let col=0;col<13;col++)box(.052,.015,.047,mat(col>10?'#a6906f':'#4c5750'),-.58+col*.061,deskTop+.071,-.54+row*.062,accessories);
  const mouseObj=sphere(.09,black,.58,deskTop+.05,-.40,accessories);mouseObj.scale.set(.7,.45,1.2);
  const phone=box(.18,.34,.023,black,.91,deskTop+.33,-.92,accessories);phone.rotation.x=-.15;const pc=canvas(128,256),pctx=pc.getContext('2d');pctx.fillStyle='#1b2925';pctx.fillRect(0,0,128,256);text(pctx,'cr.',12,120,72,'#e6e8c7','Georgia');text(pctx,'CONTACT',14,192,18,'#e6e8c7');const ph=new THREE.Mesh(new THREE.PlaneGeometry(.16,.29),new THREE.MeshBasicMaterial({map:tex(pc)}));ph.position.set(.91,deskTop+.33,-.905);ph.rotation.x=-.15;accessories.add(ph);box(.25,.035,.16,black,.91,deskTop+.16,-.92,accessories);
  phone.userData={type:'section',section:'contact',zone:'bureau'};ph.userData={...phone.userData};hitTargets.push(phone,ph);
  const paper=canvas(320,420),paperCtx=paper.getContext('2d');paperCtx.fillStyle='#f8f6ea';paperCtx.fillRect(0,0,320,420);text(paperCtx,'CYNTHIA',28,55,26);text(paperCtx,'Curriculum vitae',28,94,20,'#4e664e','Georgia');for(let i=0;i<11;i++){paperCtx.fillStyle=i%4===0?'#687b62':'#b8c2ad';paperCtx.fillRect(28,128+i*22,i%3===0?180:250,i%4===0?5:3);}const documentMesh=new THREE.Mesh(new THREE.PlaneGeometry(.34,.45),new THREE.MeshBasicMaterial({map:tex(paper)}));documentMesh.rotation.x=-Math.PI/2;documentMesh.position.set(1.28,deskTop+.025,-.27);documentMesh.userData={type:'section',section:'cv',zone:'bureau'};accessories.add(documentMesh);hitTargets.push(documentMesh);
  const lamp=group(1.69,deskTop,-1.53);cyl(.13,.16,.025,black,0,.03,0,lamp);cyl(.012,.012,.43,black,0,.25,0,lamp);const shadeMat=new THREE.MeshStandardMaterial({color:'#f2ddac',emissive:'#ffc36a',emissiveIntensity:.25,roughness:.7});cyl(.16,.23,.23,shadeMat,0,.53,0,lamp);assemble(lamp,3.5,.5,.1);assemble(accessories,3.0,.8,.1);
  const potmat=mat('#c5ae8d');
  const books=group(2.22,0,-1.79);box(.56,.58,.61,wood,0,.3,0,books);box(.6,.035,.65,black,0,.61,0,books);for(let i=0;i<5;i++)box(.07,.26+rand()*.12,.32,mat(['#e9dfc0','#a2674b','#435447','#bbad8b','#d6cfb6'][i]),-.17+i*.085,.8,-.08,books);assemble(books,3.7,.8,-.15);
  const mug=group(-1.0,deskTop,-.46);cyl(.068,.055,.14,mat('#d5c0a0'),0,.07,0,mug);cyl(.057,.057,.005,mat('#47382b'),0,.142,0,mug);const handle=new THREE.Mesh(new THREE.TorusGeometry(.045,.012,8,20),potmat);handle.position.set(-.065,.075,0);mug.add(handle);assemble(mug,3.9,.5,.1);
  for(const part of [shelf,computer,accessories,lamp,books,mug])workstation.add(part);
  function normalize(model,width,precise=false){let bounds=new THREE.Box3().setFromObject(model,precise),size=bounds.getSize(new THREE.Vector3());model.scale.multiplyScalar(width/size.x);bounds=new THREE.Box3().setFromObject(model,precise);const center=bounds.getCenter(new THREE.Vector3());model.position.x-=center.x;model.position.z-=center.z;model.position.y-=bounds.min.y;const wrap=new THREE.Group();wrap.add(model);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){m.envMapIntensity=.4;}}}});return wrap;}
  function groundBed(model){
    model.updateMatrixWorld(true);
    let frame;model.traverse(o=>{if(o.isMesh&&o.name.includes('bed_head'))frame=o;});
    if(!frame)return;
    const bounds=new THREE.Box3().setFromObject(frame,true),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    const c=canvas(256,256),ctx=c.getContext('2d');ctx.filter='blur(13px)';rounded(ctx,24,24,208,208,22,'rgba(36,29,20,.32)');
    const shadowMaterial=new THREE.MeshBasicMaterial({map:tex(c),transparent:true,depthWrite:false});
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(size.x+.24,size.z+.24),shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.position.set(center.x,.002,center.z);shadow.userData.decorative=true;model.add(shadow);
  }
  function tagModel(model,type,zone,section){model.traverse(o=>{if(!o.isMesh||o.userData.decorative)return;o.userData={...o.userData,type,zone,section};hitTargets.push(o);for(const m of(Array.isArray(o.material)?o.material:[o.material]))materialActions.set(m,{type,zone});});}
  /* --- Télé-film : photos plein écran, fondu enchaîné, Ken Burns, titres façon générique --- */
  // Résolution modérée : une texture géante ré-uploadée à chaque frame sature le GPU mobile
  // (tremblements, écran noir). Les textes restent grands, dessinés en unités logiques 720×400.
  const tvScale=innerWidth<=760?2:3;
  const tvCanvas=canvas(720*tvScale,400*tvScale),tvContext=tvCanvas.getContext('2d');tvContext.scale(tvScale,tvScale);const tvTexture=tex(tvCanvas);tvTexture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);tvTexture.generateMipmaps=false;tvTexture.minFilter=THREE.LinearFilter;
  const tvMaterial=new THREE.MeshStandardMaterial({map:tvTexture,emissiveMap:tvTexture,emissive:'#ffffff',emissiveIntensity:.95,roughness:.26});
  const tvGlow=new THREE.PointLight('#9bcbbd',.5,5,2);tvGlow.position.set(-3.25,2.0,1.45);scene.add(tvGlow);
  const TW=720,TH=400;
  const filmImages=new Map();
  function filmImage(path){if(!filmImages.has(path)){const img=new Image();img.src=assetURL(path);img.decode().then(()=>{if(reduced&&!seated)drawIdleTV(0);}).catch(()=>{});filmImages.set(path,img);}return filmImages.get(path);}
  // Préchargement : portraits, photos hackathon/awards, captures projets.
  const idlePhotos=['assets/portrait-home.webp','assets/gallery-01.webp','assets/gallery-02.webp','assets/gallery-03.webp','assets/gallery-04.webp','assets/portrait-about.webp','assets/project-04-1.webp','assets/project-06-1.webp','assets/portrait-secondary.webp'];
  [...idlePhotos,...portfolio.projects.map(p=>p.image)].forEach(filmImage);
  const clamp01=v=>Math.max(0,Math.min(1,v));
  const fadeInOut=(t,a=.12,b=.88)=>clamp01(Math.min(t/a,(1-t)/(1-b)));
  // Composition du film : colonne gauche (texte + chemin du parcours), photo à droite.
  const COL=296,PX=COL,PW=TW-COL;
  const PATH_STEPS=['2018–24 · Madagascar','2022 · Hackathon','2023 · Frontend Awards','2025 · La Réunion','2025–26 · Retailspot','Projets','2026 · Paris 8','2027 · Stage'];
  const STEP_MAP=[[-1],[0],[1,1,2],[3,4],[5,5,5,5],[6],[7]];
  function wrapText(ctx,str,maxW){const words=String(str).split(/\s+/),lines=[];let line='';for(const w of words){const test=line?line+' '+w:w;if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=w;}else line=test;}if(line)lines.push(line);return lines;}
  // Chemin sinueux façon itinéraire : portion parcourue en turquoise, à venir en pointillé.
  function drawPath(ctx,step,stepFloat){
    const xs=[64,196,74,208,70,200,92,204],y0=198,dy=24.5;
    const pts=xs.map((x,i)=>({x,y:y0+i*dy}));
    // Échantillonnage Catmull-Rom pour une courbe douce qui serpente.
    const dense=[],sub=24;
    for(let i=0;i<pts.length-1;i++){
      const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
      for(let j=0;j<sub;j++){const t=j/sub,t2=t*t,t3=t2*t;
        dense.push({x:.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),
                    y:.5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)});}
    }
    dense.push(pts[pts.length-1]);
    const trace=(upTo)=>{ctx.beginPath();dense.forEach((p,i)=>{if(i>upTo)return;i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});
      const i=Math.floor(upTo),f=upTo-i;if(f>0&&dense[i+1])ctx.lineTo(dense[i].x+(dense[i+1].x-dense[i].x)*f,dense[i].y+(dense[i+1].y-dense[i].y)*f);ctx.stroke();};
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    ctx.setLineDash([2.5,7]);ctx.strokeStyle='rgba(244,241,226,.45)';ctx.lineWidth=3;trace(dense.length-1);
    ctx.setLineDash([]);
    const traveled=Math.max(0,Math.min(7,stepFloat))*sub;
    if(traveled>0){ctx.strokeStyle='#4fc3cf';ctx.lineWidth=4.5;ctx.shadowColor='rgba(99,199,209,.55)';ctx.shadowBlur=12;trace(traveled);ctx.shadowBlur=0;}
    // Points d'étape + libellés courts, en alternance de côté.
    pts.forEach((p,i)=>{
      const active=i===step,done=i<step;
      ctx.beginPath();ctx.arc(p.x,p.y,active?6:4.5,0,Math.PI*2);
      if(active||done){ctx.fillStyle='#63c7d1';ctx.fill();}
      else{ctx.fillStyle='#0e2620';ctx.fill();ctx.strokeStyle='rgba(244,241,226,.55)';ctx.lineWidth=1.5;ctx.stroke();}
      if(active){ctx.beginPath();ctx.arc(p.x,p.y,10.5,0,Math.PI*2);ctx.strokeStyle='rgba(99,199,209,.8)';ctx.lineWidth=2;ctx.stroke();}
      ctx.font=active?'700 15px Arial':'500 14px Arial';
      ctx.fillStyle=active?'#ffffff':done?'rgba(244,241,226,.85)':'rgba(244,241,226,.6)';
      if(p.x<140){ctx.textAlign='left';ctx.fillText(PATH_STEPS[i],p.x+15,p.y+5);}
      else{ctx.textAlign='right';ctx.fillText(PATH_STEPS[i],p.x-15,p.y+5);}
    });
    // Marqueur de position, avance au fil du film.
    const mi=Math.min(dense.length-1,Math.floor(traveled)),mf=traveled-mi;
    const mp=dense[mi+1]?{x:dense[mi].x+(dense[mi+1].x-dense[mi].x)*mf,y:dense[mi].y+(dense[mi+1].y-dense[mi].y)*mf}:dense[mi];
    ctx.beginPath();ctx.arc(mp.x,mp.y,12,0,Math.PI*2);ctx.fillStyle='rgba(99,199,209,.22)';ctx.fill();
    ctx.beginPath();ctx.arc(mp.x,mp.y,5.5,0,Math.PI*2);ctx.fillStyle='#63c7d1';ctx.fill();
    ctx.beginPath();ctx.arc(mp.x,mp.y,2.2,0,Math.PI*2);ctx.fillStyle='#ffffff';ctx.fill();
    ctx.restore();ctx.textAlign='left';
  }
  function drawLeftColumn(ctx,{caption,big,small,contact,step=-1,stepFloat=0,alpha=1}={}){
    const grad=ctx.createLinearGradient(0,0,0,TH);grad.addColorStop(0,'#122e23');grad.addColorStop(1,'#0a1d15');
    ctx.fillStyle=grad;ctx.fillRect(0,0,COL,TH);
    ctx.fillStyle='rgba(99,199,209,.4)';ctx.fillRect(COL-1,0,1,TH);
    ctx.save();ctx.textAlign='left';
    ctx.fillStyle='#63c7d1';ctx.fillRect(24,26,22,2);
    ctx.font='700 12px Arial';ctx.fillStyle='rgba(127,209,218,.95)';
    ctx.fillText('MON PARCOURS'.split('').join('  '),24,46);
    ctx.globalAlpha=alpha;
    let y=74;
    if(big){
      ctx.fillStyle='#f4f1e2';ctx.font='30px Georgia';
      for(const line of wrapText(ctx,big,COL-48)){ctx.fillText(line,24,y);y+=35;}
      if(small){y+=2;ctx.font='600 13px Arial';ctx.fillStyle='rgba(232,201,168,.95)';ctx.fillText(small.split('').join('  '),24,y);y+=23;}
      if(contact){ctx.font='600 13px Arial';ctx.fillStyle='rgba(244,241,226,.95)';
        for(const line of wrapText(ctx,contact,COL-48)){ctx.fillText(line,24,y);y+=20;}}
    }else if(caption){
      const lines=String(caption).split('\n');
      ctx.fillStyle='#f4f1e2';ctx.font='700 21px Arial';
      for(const line of wrapText(ctx,lines[0],COL-48)){ctx.fillText(line,24,y);y+=26;}
      if(lines[1]){y+=3;ctx.font='500 15.5px Arial';ctx.fillStyle='rgba(240,236,220,.95)';
        for(const line of wrapText(ctx,lines[1],COL-48)){ctx.fillText(line,24,y);y+=20;}}
    }
    ctx.restore();ctx.textAlign='left';
    drawPath(ctx,step,stepFloat);
  }
  // Photo (cover) dans une zone, zoom lent + léger panoramique, point focal haut pour garder les visages.
  function drawPhotoCover(ctx,img,t,seed=0,alpha=1,fy=.22,region=null){
    if(!img||!img.complete||!img.naturalWidth)return false;
    const rx=region?region.x:0,rw=region?region.w:TW;
    const zoom=1.06+.09*t,scale=Math.max(rw/img.naturalWidth,TH/img.naturalHeight)*zoom;
    const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
    const panX=(seed%2?1:-1)*(t-.5)*Math.min(26,Math.max(0,(w-rw)/2)),panY=(t-.5)*Math.min(14,Math.max(0,(h-TH)/2));
    const x=rx+(rw-w)/2+panX,y=Math.min(0,(TH-h)*fy)+panY;
    ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(img,x,y,w,h);ctx.restore();return true;
  }
  // Capture projet : fond flouté + image nette contenue, dans la zone photo.
  function drawShotContain(ctx,img,t,alpha=1,region=null){
    if(!img||!img.complete||!img.naturalWidth)return false;
    const rx=region?region.x:0,rw=region?region.w:TW;
    ctx.save();ctx.globalAlpha=alpha;
    ctx.filter='blur(18px) brightness(.55)';const bs=Math.max(rw/img.naturalWidth,TH/img.naturalHeight)*1.15;
    ctx.drawImage(img,rx+(rw-img.naturalWidth*bs)/2,(TH-img.naturalHeight*bs)/2,img.naturalWidth*bs,img.naturalHeight*bs);
    ctx.filter='none';const s=Math.min((rw-56)/img.naturalWidth,(TH-56)/img.naturalHeight)*(1+.03*t);
    const w=img.naturalWidth*s,h=img.naturalHeight*s;
    ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=52;ctx.shadowOffsetY=16;
    ctx.drawImage(img,rx+(rw-w)/2,(TH-h)/2-8,w,h);ctx.restore();return true;
  }
  function drawShot(ctx,shot,t,seed,alpha,region=null){
    const img=filmImage(shot.src);
    return shot.contain?drawShotContain(ctx,img,t,alpha,region):drawPhotoCover(ctx,img,t,seed,alpha,shot.fy??.22,region);
  }
  // Séquence de plans : fondu enchaîné. Avec meta (film assis) : texte + chemin à gauche, photo à droite.
  // Sans meta (au repos) : photo plein écran, comme avant.
  function drawSequence(ctx,shots,progress,seedBase=0,meta=null){
    ctx.fillStyle='#0d1f18';ctx.fillRect(0,0,TW,TH);
    const n=shots.length,pos=clamp01(progress)*n,idx=Math.min(n-1,Math.floor(pos)),local=pos-idx;
    const fade=.22; // part du plan consacrée au fondu
    const region=meta?{x:PX,w:PW}:null;
    if(region){ctx.save();ctx.beginPath();ctx.rect(PX,0,PW,TH);ctx.clip();}
    drawShot(ctx,shots[idx],local,seedBase+idx,1,region);
    if(idx>0&&local<fade)drawShot(ctx,shots[idx-1],1,seedBase+idx-1,1-local/fade,region);
    if(region)ctx.restore();
    if(meta){
      const steps=meta.steps||shots.map(()=>0);
      const step=steps[idx]??0,nextStep=steps[Math.min(n-1,idx+1)]??step;
      const stepFloat=step+(nextStep-step)*local;
      drawLeftColumn(ctx,{caption:shots[idx].caption,big:meta.big,small:meta.small,contact:meta.contact,
        step,stepFloat,alpha:meta.big?clamp01(progress/.25):fadeInOut(local,.06,.96)});
      return;
    }
    // Au repos : voile bas léger, la photo domine.
    const grad=ctx.createLinearGradient(0,TH-84,0,TH);grad.addColorStop(0,'rgba(8,20,15,0)');grad.addColorStop(1,'rgba(8,20,15,.5)');
    ctx.fillStyle=grad;ctx.fillRect(0,TH-84,TW,84);
    const caption=shots[idx].caption;
    if(caption){
      const a=fadeInOut(local,.06,.96),lines=String(caption).split('\n');
      ctx.save();ctx.globalAlpha=a;ctx.textAlign='left';
      ctx.fillStyle='rgba(8,20,15,.42)';ctx.fillRect(0,TH-66,TW,50);
      ctx.fillStyle='rgba(223,128,101,.85)';ctx.fillRect(38,TH-66,22,2);
      ctx.fillStyle='#f4f1e2';ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=10;
      ctx.font='700 23px Arial';ctx.fillText(lines[0],38,TH-40);
      if(lines[1]){ctx.fillStyle='rgba(232,226,207,.92)';ctx.font='500 19px Arial';ctx.fillText(lines[1],38,TH-18);}
      ctx.restore();
    }
  }
  function drawTitleCard(ctx,progress,big,small,photo){
    ctx.fillStyle='#0d1f18';ctx.fillRect(0,0,TW,TH);
    ctx.save();ctx.beginPath();ctx.rect(PX,0,PW,TH);ctx.clip();
    drawPhotoCover(ctx,filmImage(photo),progress,1,1,0,{x:PX,w:PW});
    ctx.restore();
    drawLeftColumn(ctx,{big,small,step:-1,stepFloat:0,alpha:clamp01(progress/.22)});
  }
  // Au repos : défilement de photos en boucle plein écran, comme avant.
  function drawIdleTV(time){
    const ctx=tvContext,per=4.2,n=idlePhotos.length;
    if(reduced){drawSequence(ctx,[{src:idlePhotos[0],fy:0,caption:'Cynthia · Designer UX/UI'}],.5);tvTexture.needsUpdate=true;return;}
    const pos=(time/per)%n,idx=Math.floor(pos),local=pos-idx;
    drawSequence(ctx,idlePhotos.map(src=>({src,fy:src.includes('portrait-home')?0:src.includes('portrait')?.08:.22})),(idx+local)/n);
    ctx.save();ctx.globalAlpha=.88;ctx.fillStyle='#f4f1e2';ctx.font='600 17px Arial';ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=10;
    ctx.fillText('Cynthia · Designer UX/UI',38,TH-24);ctx.restore();
    tvTexture.needsUpdate=true;
  }
  drawIdleTV(0);
  // Assis : le film, séquence par séquence (piloté par la télécommande).
  let lastTVDraw=0,lastTVKey='';
  function drawTVChapter(i,c,state={}){
    const ctx=tvContext,total=state.total||5,progress=state.progress??0;
    const key=i+'|'+(state.paused?'p':'r'),nowMs=performance.now();
    if(key===lastTVKey&&progress<1&&nowMs-lastTVDraw<66)return; // ~15 fps max : upload texture allégé
    lastTVKey=key;lastTVDraw=nowMs;
    if(c.kind==='title')drawTitleCard(ctx,progress,c.big,c.small,c.shots[0].src);
    else if(c.kind==='end')drawSequence(ctx,c.shots,progress,i*7,{steps:STEP_MAP[i],big:c.big,small:c.small,contact:c.contact});
    else drawSequence(ctx,c.shots,progress,i*7,{steps:STEP_MAP[i]});
    // Progression discrète, dans l'écran, sous la photo
    const bw=PW-36,bx=PX+18,by=TH-12;
    ctx.fillStyle='rgba(244,241,226,.28)';ctx.fillRect(bx,by,bw,4);
    ctx.fillStyle='#4fc3cf';ctx.fillRect(bx,by,bw*((i+progress)/total),4);
    if(state.paused&&!state.reduced)text(ctx,i===total-1?'↺':'❚❚',TW-52,48,24,'#f4f1e2');
    tvTexture.needsUpdate=true;
  }
  tagModel(books,'section','bureau','skills');
  for(const [j,label] of ['PARCOURS','CHALLENGES'].entries()){
    const frame=group(.95+j*1.77,2.56,-4.30),c=canvas(480,650),ctx=c.getContext('2d');ctx.fillStyle=j?'#e7bd77':'#a9c5cb';ctx.fillRect(0,0,480,650);text(ctx,label,30,62,24,'#304936');text(ctx,j?'Créer.':'Grandir.',30,168,62,'#304936','Georgia');ctx.strokeStyle=j?'#9b615c':'#5d8494';ctx.lineWidth=5;for(let i=0;i<10;i++){ctx.beginPath();for(let x=45;x<440;x+=3){const y=370+Math.sin(x*.017+i*.13)*70+i*11;ctx.lineTo(x,y);}ctx.stroke();}text(ctx,j?'RENCONTRES & EXPÉRIENCES':'MADAGASCAR · MULTIMÉDIA',30,610,15);box(1.28,1.73,.045,black,0,0,0,frame);const art=new THREE.Mesh(new THREE.PlaneGeometry(1.20,1.65),new THREE.MeshBasicMaterial({map:tex(c)}));art.position.z=.026;frame.add(art);tagModel(frame,'section','chambre','parcours');assemble(frame,2.8+j*.25,.5,.04);
  }
  function mountTelevision(model){model.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(model,true),size=b.getSize(new THREE.Vector3());const panel=new THREE.Mesh(new THREE.PlaneGeometry(size.x*.95,size.y*.91),tvMaterial);panel.position.set(0,b.min.y+size.y*.51,b.max.z+.006);model.add(panel);}
  function explore(hit){if(hit.type==='door'){knockAndEnter();return;}if(hit.section){navigateSection(hit.section);return;}if(hit.type==='bed'){toggleLight();tour.focus('chambre');}else if(hit.zone){ui.endGuide();ui.hideWelcome();tour.focus(hit.zone);}hovered=null;pointerMoved=true;}
  const atelier=createAtelierWorld({room,assemble,tagModel,reduced});
  const loader=new GLTFLoader();
  const assets=[
    ['apartment.glb',8,[0,0,0],0,.15,room],
    ['plant.glb',1.15,[-3.40,0,-2.28],.15,3.4,room],
    ['bed.glb',3.15,[2.03,0,-2.89],0,1.7,room],
    ['sofa.glb',2.95,[1.38,.03,1.45],-Math.PI/2,2.15,room],
    ['coffee-table.glb',1.8,[-.85,.05,1.45],Math.PI/2,2.65,room],
    ['tv.glb',2.15,[-3.86,1.50,1.45],Math.PI/2,2.35,room],
    ['desk.glb',3.8,[0,0,-1.03],0,1.85,workstation],
    ['chair.glb',1.12,[.35,.035,.74],Math.PI+.15,3.2,workstation],
    ['laptop.glb',.54,[-.85,deskTop+.05,-1.19],.12,3.1,workstation]
  ];
  const modelInfo=[];
  Promise.all(assets.map(async([file,width,pos,rot,at,parent])=>{try{
    const gltf=await loader.loadAsync(`./assets/${file}`);const model=normalize(gltf.scene,width,['bed.glb','plant.glb'].includes(file));
    const finishes={
      'apartment.glb':{walls:'#bad5dc',painting:'#74949b'},
      'sofa.glb':{FABRIC_BLUE:'#276b76'},
      'bed.glb':{Blanket:'#8c7bb3',Pillow_Large:'#eee7d9',Pillow_Small:'#df936e'}
    }[file];
    if(finishes)model.traverse(o=>{if(o.isMesh)for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(finishes[m.name]){m.color.set(finishes[m.name]);m.map=null;m.roughness=.88;m.needsUpdate=true;}});
    if(file==='bed.glb')groundBed(model);if(file==='tv.glb')mountTelevision(model);const interaction={'bed.glb':['bed','chambre'],'tv.glb':['section','salon','about'],'sofa.glb':['section','salon','about'],'coffee-table.glb':['zone','salon'],'desk.glb':['zone','bureau'],'chair.glb':['zone','bureau'],'laptop.glb':['zone','bureau']}[file];if(interaction)tagModel(model,...interaction);model.name=file;model.position.set(...pos);model.rotation.y=rot;parent.add(model);
    const availableAt=(performance.now()-clockStart)/500+.1;
    if(file==='apartment.glb'){
      let importedWall;model.traverse(o=>{if(o.isMesh&&o.material?.name==='walls')importedWall=o.material;});
      if(importedWall){
        model.updateMatrixWorld(true);let wallMesh;model.traverse(o=>{if(o.isMesh&&o.material===importedWall)wallMesh=o;});
        const geo=wallMesh.geometry,p=geo.attributes.position,uv=geo.attributes.uv,ix=geo.index,v=new THREE.Vector3();let sample;
        for(let i=0;i<ix.count&&!sample;i+=3){const ids=[ix.getX(i),ix.getX(i+1),ix.getX(i+2)],center=new THREE.Vector3();for(const id of ids)center.add(v.fromBufferAttribute(p,id).applyMatrix4(wallMesh.matrixWorld));center.divideScalar(3);if(center.z<-4.1&&center.x>.1&&center.y>1){sample=ids.reduce((a,id)=>a.add(new THREE.Vector2(uv.getX(id),uv.getY(id))),new THREE.Vector2()).divideScalar(3);}}
        const patch=box(1.26,2.86,.04,importedWall,-.57,1.43,-4.48,model);if(sample){const a=patch.geometry.attributes.uv;for(let i=0;i<a.count;i++)a.setXY(i,sample.x,sample.y);a.needsUpdate=true;}
      }
      model.traverse(o=>{if(o.isMesh){const name=o.material?.name||'';const delay=name==='floor'?.12:name==='walls'?.55:1.05;assemble(o,Math.max(delay,availableAt),name==='floor'?.2:.8,0);}});
    }
    else assemble(model,Math.max(at,availableAt),.85,.12);
    modelInfo.push({file,size:new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).toArray()});
  }catch(e){failedAssets++;console.error(`Modèle ${file}`,e);if(file==='desk.glb'){const g=group(0,0,-1.03);workstation.add(g);box(3.8,.10,1.68,wood,0,deskTop-.05,0,g);for(const x of[-1.65,1.65])for(const z of[-.6,.6])box(.08,deskTop,.08,black,x,deskTop/2,z,g);assemble(g,Math.max(1.85,(performance.now()-clockStart)/500+.1),.9,.1);}}finally{loaded++;}})).then(()=>{rememberRoomMaterials();if(failedAssets){$('error-banner').textContent='Certains éléments 3D n’ont pas pu être chargés. La visite reste disponible.';$('error-banner').hidden=false;}});
  // Project cards unfold into an original curved exhibition inside the apartment.
  const ribbon=new THREE.Group();scene.add(ribbon);ribbon.visible=false;
  const ribbonCount=projects.length;
  const roomMaterials=new Map();
  room.traverse(o=>{if(o.isMesh)for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(!roomMaterials.has(m))roomMaterials.set(m,{opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite,color:m.color.clone()});});
  function rememberRoomMaterials(){room.traverse(o=>{if(o.isMesh)for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(!roomMaterials.has(m))roomMaterials.set(m,{opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite,color:m.color.clone()});});}
  function cardShape(){const w=1.72,h=2.24,r=.065,x=-w/2,y=-h/2;const shape=new THREE.Shape();shape.moveTo(x+r,y);shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);shape.lineTo(x+r,y+h);shape.quadraticCurveTo(x,y+h,x,y+h-r);shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);return new THREE.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2,steps:1,curveSegments:5});}
  const sharedCardShape=cardShape();
  const cardTextures=mockups.map(c=>tex(c));
  Promise.all(artworks.map(a=>a.ready)).then(()=>{cardTextures.forEach(t=>t.needsUpdate=true);drawScreen();});
  for(let n=0;n<ribbonCount;n++){
    const i=n,g=new THREE.Group();ribbon.add(g);
    const shellMaterial=new THREE.MeshPhysicalMaterial({color:palette[i%palette.length],roughness:.16,metalness:.32,clearcoat:1,clearcoatRoughness:.08});
    const shell=new THREE.Mesh(sharedCardShape,shellMaterial);shell.position.z=-.045;shell.castShadow=true;shell.userData={type:'project',index:n,project:i};g.add(shell);
    const faceMaterial=new THREE.MeshStandardMaterial({map:cardTextures[i],roughness:.32,emissive:'#ffffff',emissiveIntensity:.10});
    const face=new THREE.Mesh(new THREE.PlaneGeometry(1.64,2.16),faceMaterial);face.position.z=.016;face.userData={type:'project',index:n,project:i};g.add(face);
    const backMaterial=new THREE.MeshStandardMaterial({color:projects[i].color,roughness:.3,metalness:.2});const reverse=new THREE.Mesh(new THREE.PlaneGeometry(1.64,2.16),backMaterial);reverse.rotation.y=Math.PI;reverse.position.z=-.06;g.add(reverse);
    const edgeMaterial=new THREE.MeshStandardMaterial({color:['#b1e4ee','#91d6c1','#d6c3f3'][i%3],roughness:.1,metalness:.6,emissive:['#62abc4','#6cb99d','#a38bbf'][i%3],emissiveIntensity:.48});
    const edgeParts=[];for(const x of[-.85,.85])edgeParts.push(box(.012,2.14,.022,edgeMaterial,x,0,.012,g));for(const y of[-1.11,1.11])edgeParts.push(box(1.62,.012,.022,edgeMaterial,0,y,.012,g));
    galleryCards.push({g,face,shell,i:n,project:i,hover:0,materials:[shellMaterial,faceMaterial,backMaterial,edgeMaterial]});
  }
  // Soft studio reflections for the glossy card edges. No remote assets.
  const ec=canvas(1024,512),ectx=ec.getContext('2d');ectx.fillStyle='#17201e';ectx.fillRect(0,0,1024,512);
  const eg=ectx.createLinearGradient(0,0,0,512);eg.addColorStop(0,'#dce2dc');eg.addColorStop(.35,'#6f807c');eg.addColorStop(.65,'#141d1b');eg.addColorStop(1,'#3d4f4b');ectx.fillStyle=eg;ectx.fillRect(0,0,1024,512);
  for(const [x,color]of[[70,'#b4e4f6'],[420,'#ffffff'],[750,'#c7b5e6']]){ectx.fillStyle=color;ectx.fillRect(x,80,90,220);}
  const studioEnvironment=tex(ec);studioEnvironment.mapping=THREE.EquirectangularReflectionMapping;
  const cyanRim=new THREE.PointLight('#88d5ee',15,16,2);cyanRim.position.set(-4,3,4);scene.add(cyanRim);const violetRim=new THREE.PointLight('#baa3ed',12,15,2);violetRim.position.set(4,-1,4);scene.add(violetRim);
  const roomCam=new THREE.Vector3(),roomTarget=new THREE.Vector3(),galleryCam=new THREE.Vector3(),galleryTarget=new THREE.Vector3(),camPos=new THREE.Vector3(),look=new THREE.Vector3(),focusCam=new THREE.Vector3(),focusTarget=new THREE.Vector3(),doorCam=new THREE.Vector3(),seatedCam=new THREE.Vector3(.55,1.42,1.45),seatedTarget=new THREE.Vector3(-3.8,1.95,1.45),doorTarget=new THREE.Vector3(2.0,1.28,5.58),entryWaypoint=new THREE.Vector3(2.0,1.62,4.35);let isMobile=innerWidth<=760;const renderLook=new THREE.Vector3();let lastGalleryWheel=0;
  function layout(){
    isMobile=innerWidth<=760;camera.aspect=innerWidth/innerHeight;camera.fov=isMobile?58:46;
    renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.5:2));
    if(isMobile){
      roomTarget.set(-.9,1.1,-.8);roomCam.set(2.9,2.5,4.9);doorCam.set(2.0,1.55,8.55);seatedCam.set(.95,1.44,1.45); // un peu plus haut : on voit par-dessus le vase de la table basse
      galleryCam.set(-.6,2.05,3.25);galleryTarget.set(-.6,1.85,-1.8);
      focusCam.copy(galleryCam);focusTarget.copy(galleryTarget);
    }else{
      roomCam.set(3.35,2.75,4.85);roomTarget.set(-1.15,1.05,-.6);doorCam.set(2.0,1.62,8.7);seatedCam.set(.55,1.42,1.45); // un peu plus haut : on voit par-dessus le vase de la table basse
      galleryCam.set(-.6,2.4,4.3);galleryTarget.set(-.6,1.9,-1.8);
      focusCam.set(-.6,2.3,3.65);focusTarget.set(.0,1.9,-1.8);
    }
    camera.updateProjectionMatrix();tour.layout(roomCam,roomTarget,camera.aspect,isMobile,camera.fov);
  }
  layout();renderLook.copy(doorTarget);camera.position.copy(doorCam);camera.lookAt(doorTarget);addEventListener('resize',layout);
  function openGallery(){ensureInside();if(!ready){requestedGallery=true;return;}cancelPending();state='gallery';rememberRoomMaterials();document.body.dataset.view=state;ui.setView(state);ui.setSelected(focusIndex);renderer.domElement.focus({preventScroll:true});hovered=null;pointer.set(9,9);drawScreen();}
  function backRoom(){cancelPending();ui.dismiss(false);state='room';document.body.dataset.view=state;ui.setView(state);hovered=null;pointer.set(9,9);}
  function chooseProject(index){cancelPending();focusIndex=index;state='focus';document.body.dataset.view=state;ui.setView(state);ui.setSelected(index);hovered=null;pointer.set(9,9);pendingOpen=setTimeout(()=>ui.openProject(index),reduced?0:450);}
  function visibleTargets(){return state==='room'?hitTargets:galleryCards.filter(c=>c.g.visible).flatMap(c=>[c.face,c.shell]);}
  function pick(){if(ui.isOpen||ui.menuOpen)return null;scene.updateMatrixWorld(true);camera.updateMatrixWorld();raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(visibleTargets(),false);return hits.length?hits[0].object.userData:null;}
  function changeTour(delta){if(ui.isOpen||ui.menuOpen||seated)return;if(entryState==='door'){if(delta>24)knockAndEnter();return;}if(entryState!=='inside')return;if(!ui.$('.welcome').hidden){ui.hideWelcome();}if(!ui.scrollGuide(delta))tour.travel(delta);pointerMoved=true;}
  renderer.domElement.addEventListener('wheel',e=>{
    if(ui.isOpen||ui.menuOpen||e.ctrlKey||e.metaKey)return;e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    if(state==='gallery'){if(Math.abs(delta)>5&&performance.now()-lastGalleryWheel>550){cycleProject(delta>0?1:-1);lastGalleryWheel=performance.now();}return;}
    if(state==='room')changeTour(THREE.MathUtils.clamp(delta,-400,400));
  },{passive:false});
  renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('role','application');renderer.domElement.setAttribute('aria-label','Atelier fermé de Cynthia. Frappe à la porte ou clique-la pour entrer, puis balade-toi librement. Appartement interactif. Fais défiler ou glisse verticalement pour visiter le salon, le coin nuit puis le bureau. Clique sur un meuble pour t’en approcher, sur la télévision pour découvrir Cynthia, sur les cadres pour son parcours, sur le lit pour changer la lumière, sur l’ordinateur pour explorer les projets. Le menu Explorer donne accès aux six rubriques. Flèches haut et bas : étape précédente ou suivante. Origine : vue d’ensemble. Fin : bureau. Entrée : projets. Échap : retour.');
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||ui.isOpen||ui.menuOpen||e.target.closest?.('button,a,input,textarea,select'))return;
    if(entryState==='knocking'||entryState==='opening')return;
    if(e.key==='Escape'){if(entryState==='door')return;cancelPending();if(state==='focus'){state='gallery';ui.setView(state);}else if(state==='gallery')backRoom();else{ui.endGuide();goHome();}document.body.dataset.view=state;return;}
    if(state==='room'){
      if(['ArrowDown','ArrowRight','PageDown','+','='].includes(e.key)){e.preventDefault();if(entryState==='door'){knockAndEnter();return;}ui.hideWelcome();if(ui.guide>=0)ui.nextGuide();else tour.step(1);}
      if(['ArrowUp','ArrowLeft','PageUp','-','_'].includes(e.key)){e.preventDefault();if(ui.guide>=0)ui.previousGuide();else tour.step(-1);}
      if(e.key==='Home'){e.preventDefault();ui.endGuide();goHome();}
      if(e.key==='End'){e.preventDefault();ui.endGuide();ui.hideWelcome();tour.focus('bureau');}
      if((e.key==='Enter'||e.code==='Space')&&!e.repeat){e.preventDefault();if(entryState==='door'){knockAndEnter();return;}if(ui.guide>=0)navigateSection(sections[ui.guide].id);else openGallery();}
    }else{
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();cycleProject(['ArrowRight','ArrowDown'].includes(e.key)?1:-1);}
      if(e.key==='Enter'&&!e.repeat)chooseProject(focusIndex);
    }
  });
  renderer.domElement.addEventListener('pointermove',e=>{
    keyboardSelection=false;pointerMoved=true;
    mouse.set((e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.5)*2);lastMouseMove=performance.now();
    if(touchDrag?.id===e.pointerId){
      const dx=e.clientX-touchDrag.lastX,dy=e.clientY-touchDrag.last;
      if(Math.abs(e.clientX-touchDrag.startX)+Math.abs(e.clientY-touchDrag.start)>8)touchDrag.moved=true;
      if(touchDrag.moved){
        if(state==='room'&&entryState!=='knocking'&&entryState!=='opening'){
          // Free look: horizontal drag turns the head; a clearly vertical
          // swipe walks between zones. Both stay under the visitor's control.
          if(entryState==='inside')tour.dragLook(dx,dy*.55);
          if(Math.abs(dy)>Math.abs(dx)*1.6)changeTour(-dy*2.4);
        }else if(state==='gallery'&&Math.abs(touchDrag.start-e.clientY)>36&&performance.now()-lastGalleryWheel>550){cycleProject(touchDrag.start>e.clientY?1:-1);lastGalleryWheel=performance.now();touchDrag.start=e.clientY;}
        ignoreClickUntil=performance.now()+400;
      }
      touchDrag.last=e.clientY;touchDrag.lastX=e.clientX;return;
    }
    pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);
  });
  renderer.domElement.addEventListener('pointerleave',()=>{pointer.set(9,9);mouse.set(0,0);hovered=null;pointerMoved=true;});
  renderer.domElement.addEventListener('pointerdown',e=>{touchDrag={id:e.pointerId,start:e.clientY,last:e.clientY,startX:e.clientX,lastX:e.clientX,moved:false};try{renderer.domElement.setPointerCapture(e.pointerId);}catch{}pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);hovered=pick();});
  function releaseTouch(e){if(touchDrag?.id!==e.pointerId)return;if(touchDrag.moved)ignoreClickUntil=performance.now()+400;touchDrag=null;}
  renderer.domElement.addEventListener('pointerup',releaseTouch);renderer.domElement.addEventListener('pointercancel',releaseTouch);
  renderer.domElement.addEventListener('click',e=>{
    if(!ready||ui.isOpen||ui.menuOpen||entryState==='knocking'||entryState==='opening'||performance.now()<ignoreClickUntil)return;pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);const hit=pick();
    if(hit?.type==='screen'){navigateSection('projects');return;}
    if(state==='room'&&(hit?.zone||hit?.type==='door')){explore(hit);return;}
    if(hit?.type==='project'){if(state==='focus'){state='gallery';document.body.dataset.view=state;hovered=null;pointer.set(9,9);}else chooseProject(hit.index);return;}
    if(state==='focus'){state='gallery';document.body.dataset.view=state;}else if(state==='gallery')backRoom();
  });
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('Contexte graphique perdu.');});
  const dayBg=new THREE.Color('#c7dce5'),nightBg=new THREE.Color('#101e36'),dayWall=new THREE.Color('#efede5'),nightWall=new THREE.Color('#56615a');
  const ease=t=>1-Math.pow(1-t,3),smooth=t=>t*t*(3-2*t),projected=new THREE.Vector3();
  function tick(now){
    requestAnimationFrame(tick);if(document.hidden){lastTime=now;return;}const dt=Math.min((now-lastTime)/1000,renderer.isCompatibilityRenderer?.25:.06);lastTime=now;const elapsed=(now-clockStart)/1000;
    for(const t of tracks){const p=THREE.MathUtils.clamp((elapsed-t.at)/t.duration,0,1);t.obj.visible=p>0;if(p===0)continue;const e=ease(p);t.obj.position.copy(t.pos);t.obj.position.y+=(1-e)*t.offset;t.obj.scale.copy(t.scale).multiplyScalar(t.grow+(1-t.grow)*e);t.obj.rotation.set(t.rot.x,t.rot.y+(1-e)*t.rotation,t.rot.z);}
    const endAt=reduced?.1:2.6;const progress=Math.min(100,Math.floor((Math.min(elapsed/endAt,1)*.7+loaded/assets.length*.3)*100));if(progress!==lastProgress){lastProgress=progress;$('world').dataset.progress=String(progress);ui.setProgress(progress);}
    if(!ready&&loaded===assets.length&&elapsed>=endAt){ready=true;ui.setReady();if(requestedGallery)openGallery();}
    const rate=reduced?1:Math.min(1,dt*4);galleryAmount=THREE.MathUtils.lerp(galleryAmount,state!=='room'?1:0,rate);if(galleryAmount<.001)galleryAmount=0;if(galleryAmount>.999)galleryAmount=1;
    focusAmount=THREE.MathUtils.lerp(focusAmount,state==='focus'?1:0,rate);
    const stageReveal=smooth(THREE.MathUtils.clamp((galleryAmount-.16)/.70,0,1));
    themeAmount=THREE.MathUtils.lerp(themeAmount,night?1:0,rate);
    const galleryBackground=new THREE.Color('#253d53');scene.background.copy(dayBg).lerp(nightBg,themeAmount).lerp(galleryBackground,stageReveal);
    ground.material.color.copy(scene.background);ground.visible=true;room.visible=true;
    for(const[m,base]of roomMaterials){m.opacity=base.opacity;m.transparent=base.transparent;m.depthWrite=base.depthWrite;const action=materialActions.get(m),lit=hovered?.zone&&action?.zone===hovered.zone;const shade=(1-themeAmount*(m.isMeshBasicMaterial ? .46 : .22))*(1-stageReveal*.38);m.color.copy(base.color).multiplyScalar(shade);if(lit)m.color.lerp(new THREE.Color('#e7e7c9'),.06);}
    ambient.intensity=THREE.MathUtils.lerp(2.8-themeAmount*1.85,2.15,stageReveal);sun.intensity=THREE.MathUtils.lerp(4.6-themeAmount*3.9,3.4,stageReveal);fill.intensity=THREE.MathUtils.lerp(1.4-themeAmount*.6,1.6,stageReveal);lampLight.intensity=(.6+themeAmount*2.8)*(1-stageReveal);shadeMat.emissiveIntensity=.25+themeAmount*.8;tvGlow.intensity=(.25+themeAmount*.8)*(1-stageReveal);
    cyanRim.intensity=stageReveal*5;violetRim.intensity=stageReveal*4;
    scene.environment=stageReveal>.1?studioEnvironment:null;
    // Ease the pointer like a slow head turn; drift back to centre when it rests.
    const mouseGoal=(reduced||now-lastMouseMove>2600)?0:1,easeM=reduced?1:1-Math.exp(-dt*1.7);
    mouseSmooth.x+=(mouse.x*mouseGoal-mouseSmooth.x)*easeM;mouseSmooth.y+=(mouse.y*mouseGoal-mouseSmooth.y)*easeM;
    if(ready)tour.update(dt,now,mouseSmooth);
    ui.setHint(tour.zone);document.body.dataset.zone=tour.zone;$('world').dataset.tour=String(Math.round(tour.progress*100));
    seatAmount=THREE.MathUtils.lerp(seatAmount,seated?1:0,reduced?1:Math.min(1,dt*2.2));camPos.copy(tour.position).lerp(galleryCam,galleryAmount).lerp(focusCam,focusAmount).lerp(seatedCam,smooth(seatAmount));look.copy(tour.target).lerp(galleryTarget,galleryAmount).lerp(focusTarget,focusAmount).lerp(seatedTarget,smooth(seatAmount));if(seated&&!reduced){look.y-=mouseSmooth.y*.012;look.z+=mouseSmooth.x*.02;}
    let entryDrive=false;
    if(doorPivot){
      if(entryState==='knocking'){const k=(now-knockStart)/1050;doorPivot.rotation.y=reduced?0:Math.sin((now-knockStart)/42)*.014*Math.max(0,1-k);camPos.copy(doorCam);if(!reduced){camPos.x+=mouseSmooth.x*.032;camPos.y-=mouseSmooth.y*.018;}look.copy(doorTarget);if(!reduced){look.x+=mouseSmooth.x*.011;look.y-=mouseSmooth.y*.009;}entryDrive=true;}
      else if(entryState==='opening'){
        const t=THREE.MathUtils.clamp((now-entryStart)/(reduced?550:2400),0,1),e=smooth(t);
        doorPivot.rotation.y=1.92*smooth(THREE.MathUtils.clamp(t*1.7,0,1));
        const a=doorCam.clone().lerp(entryWaypoint,e),b=entryWaypoint.clone().lerp(camPos,e);
        camPos.copy(a.lerp(b,e));look.copy(doorTarget).lerp(look,smooth(THREE.MathUtils.clamp((t-.25)/.75,0,1)));
        entryDrive=true;
        if(t>=1){finishEntry();ui.showWelcome();ui.announce('Bienvenue chez Cynthia. Balade-toi librement.');}
      }else if(entryState==='door'){
        doorPivot.rotation.y=0;
        camPos.copy(doorCam);if(!reduced){camPos.x+=mouseSmooth.x*.032;camPos.y-=mouseSmooth.y*.018;}
        look.copy(doorTarget);if(!reduced){look.x+=mouseSmooth.x*.011;look.y-=mouseSmooth.y*.009;}
        entryDrive=true;
      }
    }
    if(entryDrive&&entryState==='opening'){camera.position.copy(camPos);renderLook.copy(look);}
    else if(entryDrive){const easeC=reduced?1:1-Math.exp(-dt*3.2);camera.position.lerp(camPos,easeC);renderLook.lerp(look,easeC);}
    else{camera.position.lerp(camPos,reduced?1:1-Math.exp(-dt*6));renderLook.lerp(look,reduced?1:1-Math.exp(-dt*5));}
    camera.lookAt(renderLook);
    if(!seated&&galleryAmount<.1){if(!reduced){tvTime+=dt;if(now-lastTVFrame>66){lastTVFrame=now;drawIdleTV(tvTime);}}}
    
    const vx=0,vy=isMobile&&state==='room'?innerHeight*.03*(1-Math.max(tour.progress,tour.shotMix)):0;camera.setViewOffset(innerWidth,innerHeight,vx,vy,innerWidth,innerHeight);camera.updateProjectionMatrix();
    // Cards unfold from the screen into a navigable arc; the apartment remains behind them.
    const entry=smooth(THREE.MathUtils.clamp((galleryAmount-.14)/.86,0,1));
    ribbon.visible=entry>.005;
    const hoverIndex=state==='gallery'?(hovered?.type==='project'?hovered.index:focusIndex):-1;
    if(!reduced&&state==='gallery')ribbonTime+=dt;
    screenMesh.getWorldPosition(projected);
    ribbon.position.copy(projected).lerp(new THREE.Vector3(-.6,1.9,-1.8),entry);
    ribbon.rotation.set(0,0,0);
    const selectedRank=Math.max(0,activeIndices.indexOf(focusIndex));
    galleryCards.forEach((cd)=>{
      const {g,face,i}=cd,rank=activeIndices.indexOf(i);
      if(rank<0){g.visible=false;cd.present=false;return;}
      let distance=rank-selectedRank;const total=activeIndices.length;
      if(distance>total/2)distance-=total;if(distance<-total/2)distance+=total;
      if(Math.abs(distance)>(isMobile?1:2)){g.visible=false;cd.present=false;return;}
      const p=THREE.MathUtils.clamp((entry-Math.abs(distance)*.06)/.88,0,1),e=ease(p),angle=distance*.47;
      const wave=reduced?0:Math.sin(ribbonTime*.65+rank)*.035;
      cd.hover=THREE.MathUtils.lerp(cd.hover,hoverIndex===i?1:0,Math.min(1,dt*7));
      const destination=new THREE.Vector3(Math.sin(angle)*(isMobile?2.45:3.35),wave-Math.abs(distance)*.055+cd.hover*.10,-(1-Math.cos(angle))*1.6+cd.hover*.16);
      const f=focusAmount;
      if(i===focusIndex)destination.lerp(new THREE.Vector3(isMobile?0:-1.35,.04,.5),f);
      destination.multiplyScalar(e);
      if(!cd.present||entry<.08)g.position.copy(destination);else g.position.lerp(destination,reduced?1:1-Math.exp(-dt*6));
      const tilt=(-angle*.48)*(1-f);
      g.rotation.x=THREE.MathUtils.lerp(g.rotation.x,-.035*(1-f),rate);
      g.rotation.y=THREE.MathUtils.lerp(g.rotation.y,tilt,rate);g.rotation.z=THREE.MathUtils.lerp(g.rotation.z,-distance*.035*(1-f),rate);
      const scale=(.035+.965*e)*(isMobile?.90:.85)*(i===focusIndex?1: .88)*(1+cd.hover*.045);
      g.scale.setScalar(scale);g.visible=p>.001;cd.present=g.visible;
      const opacity=entry*(i===focusIndex?1:1-focusAmount*.87);
      for(const m of cd.materials){m.transparent=opacity<.999;m.opacity=opacity;m.depthWrite=opacity>.99;}
      face.material.emissiveIntensity=.33+cd.hover*.12;
    });
    atelier.update(elapsed,tour.progress,entry);
    if(ready){
      if(pointerMoved||(state==='room'&&tour.moving&&now-lastPick>90)){hovered=pick();pointerMoved=false;lastPick=now;}
      renderer.domElement.style.cursor=hovered?'pointer':'default';
      if(state==='gallery')ui.setSelected(hovered?.type==='project'?hovered.index:focusIndex);
      if(state==='room'){
        const screenHit=hovered?.type==='screen';if(screenHit){raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObject(screenMesh,false)[0];const idx=hit?Math.max(0,Math.min(2,Math.floor(hit.uv.x*3))):-1;if(idx!==screenHover){screenHover=idx;drawScreen(idx);}}
        else if(screenHover!==-1){screenHover=-1;drawScreen();}
      }
    }
    screenMaterial.emissiveIntensity=THREE.MathUtils.lerp(screenMaterial.emissiveIntensity,screenHover>=0?1.1:.65,Math.min(1,dt*5));monitorGlow.intensity=.25+(screenHover>=0?.6:0)+themeAmount*.5;
    if(ready&&entryState==='inside'&&now-lastHotspots>75){lastHotspots=now;camera.updateMatrixWorld();const anchors={about:[-3.72,2.22,1.45],parcours:[1.85,2.90,-4.28],projects:[-2.1,1.65,-3.55],skills:[-.68,.75,-3.8],cv:[-1.28,1.01,-2.83],contact:[-1.52,1.27,-3.24]};ui.setHotspots(Object.entries(anchors).map(([id,pos])=>{projected.set(...pos).project(camera);let x=(projected.x*.5+.5)*innerWidth,y=(-projected.y*.5+.5)*innerHeight;return{id,x,y,visible:projected.z>-1&&projected.z<1&&x>30&&x<innerWidth-30&&y>95&&y<innerHeight-(ui.guide>=0?235:85)};}),tour.progress);}
    renderer.render(scene,camera);
  }
  requestAnimationFrame(tick);
}
