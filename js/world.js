// 3D world: two blocks. A working studio lot (Palmview, fictional) and the Sunset Blvd block where Julia lives. Every door opens.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {initStory} from './story.js';

const $=s=>document.querySelector(s);
const V3=THREE.Vector3,UP=new V3(0,1,0),PI=Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=THREE.MathUtils.lerp,smooth=THREE.MathUtils.smoothstep;
let seed=7;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=a=>a[Math.floor(rnd()*a.length)];

/* ================= renderer ================= */
const canvas=$('#c');
const MOB=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=1100,HT=document.documentElement;
if(matchMedia('(pointer:coarse)').matches)HT.classList.add('touch');const small=()=>HT.classList.toggle('mob',innerWidth<=760||innerHeight<=480);small();
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.95;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(52,1,0.15,1600);
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:MOB?0:4}));
composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),0.2,0.55,0.88);composer.addPass(bloom);
composer.addPass(new OutputPass());
let Q=(()=>{try{return localStorage.getItem('julia5yr.q')||(MOB?'medium':'high')}catch(e){return MOB?'medium':'high'}})();
let resK=1;const baseRatio=()=>Math.min(devicePixelRatio,(MOB?{high:2,medium:1.5,low:1}:{high:1.75,medium:1.25,low:1})[Q]);
// merge vertices that fall in the same small cell (and the same part of the texture): same shape and look from a few metres away, a fraction of the triangles
function lighter(g,cell){const p=g.attributes.position,uv=g.attributes.uv,ix=g.index,n=p.count,map=new Map(),to=new Uint32Array(n);for(let i=0;i<n;i++){const k=Math.round(p.getX(i)/cell)+','+Math.round(p.getY(i)/cell)+','+Math.round(p.getZ(i)/cell)+(uv?','+Math.round(uv.getX(i)*12)+','+Math.round(uv.getY(i)*12):'');let v=map.get(k);if(v===undefined){v=i;map.set(k,i)}to[i]=v}
 const out=[],m=ix?ix.count:n,seen=new Set();for(let i=0;i<m;i+=3){const a=to[ix?ix.getX(i):i],b=to[ix?ix.getX(i+1):i+1],c=to[ix?ix.getX(i+2):i+2];if(a===b||b===c||a===c)continue;const k=a+'_'+b+'_'+c;if(seen.has(k))continue;seen.add(k);out.push(a,b,c)}
 const o=new THREE.BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k]);o.setIndex(out);o.boundingSphere=g.boundingSphere;o.boundingBox=g.boundingBox;return o}
const LODS=[];
function cullCast(){const by=new Map();scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.isSkinnedMesh||/^jl_/.test(o.name))return;for(let p=o;p;p=p.parent)if(p===player.obj)return;let S=by.get(o.geometry);if(!S){o.skeleton.update();o.computeBoundingSphere();S=o.boundingSphere.clone();S.radius*=1.9;by.set(o.geometry,S)}if(!(S.radius>0))return;o.boundingSphere=S.clone();o.frustumCulled=true})}
function buildLOD(){cullCast();const made=new Map();scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh)return;const g=o.geometry,t=(g.index?g.index.count:g.attributes.position.count)/3;if(t<3000||!/potted_plant|street_lamp|fire_hydrant/.test(o.name))return;
  if(!made.has(g)){g.computeBoundingSphere();const R=g.boundingSphere.radius;made.set(g,/lamp/.test(o.name)?lighter(g,R/70):lighter(g,R/(/leaves/.test(o.name)?22:16)))}
  if(/pebbles/.test(o.name))o.castShadow=false;const w=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);LODS.push({o,hi:g,lo:made.get(g),w,near:/lamp/.test(o.name)?11:5});o.geometry=made.get(g)})}
function updateLOD(){const c=camera.position;for(const l of LODS){const d=Math.hypot(l.w.x-c.x,l.w.z-c.z),g=d<l.near?l.hi:l.lo;if(l.o.geometry!==g)l.o.geometry=g}}
function applyQuality(){resK=1;renderer.setPixelRatio(baseRatio());
 const n={high:4,medium:2,low:0}[Q];[composer.renderTarget1,composer.renderTarget2].forEach(r=>{r.samples=n;r.dispose()});
 bloom.enabled=MOB?Q==='high':Q!=='low';renderer.shadowMap.enabled=Q!=='low';if(sun){sun.shadow.mapSize.setScalar(Q==='high'?2048:1024);sun.shadow.map&&sun.shadow.map.dispose();sun.shadow.map=null}
 resize();scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)})}
function resize(){const w=innerWidth,h=innerHeight;small();if(!photoOn())camera.fov=Math.min(76,Math.max(52,2*Math.atan(Math.tan(PI*40/360)*h/w)*180/PI));renderer.setSize(w,h,false);composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);let photoOn=()=>false;

/* ================= loading ================= */
const mgr=new THREE.LoadingManager();
mgr.onProgress=(u,l,t)=>{$('#lbar').style.width=(l/t*100).toFixed(0)+'%';$('#ltxt').textContent=`Loading assets ${l} of ${t}`};
const texL=new THREE.TextureLoader(mgr),gltfL=new GLTFLoader(mgr),hdrL=new RGBELoader(mgr).setDataType(THREE.FloatType);
const ANISO=renderer.capabilities.getMaxAnisotropy();
const TEX={};
const SLIM=new Map(),SLIMMED=new Set();function slim(t,max=512){if(!MOB||!t||!t.isTexture||t.isDataTexture||!t.image)return;const im=t.image,w=im.width||0,h=im.height||0;if(Math.max(w,h)<=max||!w){if(SLIMMED.has(im))t.needsUpdate=true;return}let c=SLIM.get(im);if(!c){const k=max/Math.max(w,h);c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);SLIM.set(im,c);SLIMMED.add(c)}t.image=c;t.needsUpdate=true}
function slimAll(){if(!MOB)return;const seen=new Set(),big=[];scene.traverse(o=>{if(!o.material||o===player.obj)return;for(let p=o;p;p=p.parent)if(p===player.obj)return;for(const m of [].concat(o.material))for(const k in m){const t=m[k];if(t&&t.isTexture&&!seen.has(t)){seen.add(t);big.push(t)}}});for(const t of big)slim(t);for(const [im] of SLIM)if(im.close)im.close();else if(im.getContext){im.width=im.height=1}SLIM.clear();SLIMMED.clear()}
function texSet(n){if(TEX[n])return TEX[n];const L=k=>{const t=texL.load(`assets/${MOB?'texm':'tex'}/${n}_${k}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;return t};
 const s={map:L('diff'),normalMap:L('nor'),arm:L('arm')};s.map.colorSpace=THREE.SRGBColorSpace;return TEX[n]=s}
function pbr(n,o={}){const s=texSet(n);return new THREE.MeshStandardMaterial({map:s.map,normalMap:s.normalMap,roughnessMap:s.arm,aoMap:s.arm,...o})}
function wuv(g,s=1){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));let u,v;
  if(ax>=ay&&ax>=az){u=p.getZ(i);v=p.getY(i)}else if(ay>=az){u=p.getX(i);v=p.getZ(i)}else{u=p.getX(i);v=p.getY(i)}uv.setXY(i,u/s,v/s)}uv.needsUpdate=true;return g}
function paint(g,c){const col=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=col.r;a[i*3+1]=col.g;a[i*3+2]=col.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t}

/* ================= lights + sky ================= */
const FOGDAY=new THREE.Color(0xc7b6a6),FOGGOLD=new THREE.Color(0xd59a72);
let sun,moon,hemi,sunAz=0;
function lights(){sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.setScalar(Q==='high'?2048:1024);
 const sc=sun.shadow.camera;sc.left=-45;sc.right=45;sc.top=45;sc.bottom=-45;sc.near=1;sc.far=260;sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.04;
 scene.add(sun,sun.target);moon=new THREE.DirectionalLight(0x8fa6ff,0);scene.add(moon);hemi=new THREE.HemisphereLight(0xbfd4ff,0x6b5040,0.25);scene.add(hemi)}
function skyFrom(hdr){hdr.mapping=THREE.EquirectangularReflectionMapping;
 // find the sun in the HDRI and rotate the sky so it sets down the boulevard (west, -x)
 const {data,width,height}=hdr.image;let best=0,bi=0;for(let i=0;i<width*height;i+=3){const l=data[i*4]+data[i*4+1]+data[i*4+2];if(l>best){best=l;bi=i}}
 const u=(bi%width)/width;const a=(u-0.5)*2*PI;const target=PI*1.07;const rot=a-target;
 scene.background=hdr;scene.environment=hdr;scene.backgroundRotation.y=rot;scene.environmentRotation.y=rot;scene.backgroundBlurriness=0.0;
 sunAz=target;scene.fog=new THREE.FogExp2(0xc9a68a,0.0042);
 const row=Math.floor(height*0.49);const c=[0,0,0];for(let x=0;x<width;x++){const k=(row*width+x)*4;c[0]+=data[k];c[1]+=data[k+1];c[2]+=data[k+2]}const mx=Math.max(...c);FOGDAY.setRGB(c[0]/mx,c[1]/mx,c[2]/mx).multiplyScalar(.82);FOGGOLD.copy(FOGDAY).lerp(new THREE.Color(0xe0a070),.45)}

/* ================= city ================= */
const BK={};const MATS={};const colliders=[],circles=[];const DOOR={},SPOTS={};const I4=new THREE.Matrix4();const LOTPALMS=[],STAGELIGHTS=[];const signs=[],lampMats=[],nightBasics=[];
function addBox(b,w,h,d,x,y,z,m,col,uvs=2,rx=0,ry=0){const g=new THREE.BoxGeometry(w,h,d);wuv(g,uvs);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);g.translate(x,y,z);g.applyMatrix4(m);paint(g,col);(BK[b]||(BK[b]=[])).push(g);return g}
function addCyl(b,r,h,x,y,z,m,col,seg=16){const g=new THREE.CylinderGeometry(r,r,h,seg);wuv(g,2);g.translate(x,y,z);g.applyMatrix4(m);paint(g,col);(BK[b]||(BK[b]=[])).push(g)}
function aabb(m,w,h,d,ox=0,oz=0){const p=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z])=>new V3(x+ox,0,z+oz).applyMatrix4(m));
 const b={minX:Math.min(...p.map(v=>v.x)),maxX:Math.max(...p.map(v=>v.x)),minZ:Math.min(...p.map(v=>v.z)),maxZ:Math.max(...p.map(v=>v.z)),h};colliders.push(b);return b}
const WIN={glass:[],lit:[],frame:[]};
function windowAt(m,x,y,z,w=1.5,h=1.9,lit){const mm=new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion(),new V3(w,h,1)).premultiply(m);
 (lit?WIN.lit:WIN.glass).push(mm);WIN.frame.push(new THREE.Matrix4().compose(new V3(x,y,z-0.045),new THREE.Quaternion(),new V3(w+0.2,h+0.2,1)).premultiply(m))}
function signMesh(lines,{w=8,h=1.3,fg='#fff',bg='rgba(10,10,14,.92)',font='Oswald',neon=false}={}){
 const t=canvasTex(1024,Math.round(1024*h/w),(g,W,H)=>{if(bg){g.fillStyle=bg;g.fillRect(0,0,W,H)}else g.clearRect(0,0,W,H);
  g.textAlign='center';g.textBaseline='middle';const two=lines.length>1;const s1=H*(two?0.48:0.7);
  g.font=`700 ${s1}px ${font}, Impact, sans-serif`;let sz=s1;while(g.measureText(lines[0]).width>W*0.9&&sz>10){sz-=4;g.font=`700 ${sz}px ${font}, Impact, sans-serif`}
  if(neon){g.shadowColor=fg;g.shadowBlur=H*0.12}g.fillStyle=fg;g.fillText(lines[0],W/2,two?H*0.36:H/2);
  if(two){g.shadowBlur=0;g.font=`600 ${H*0.2}px Inter, sans-serif`;g.globalAlpha=.85;g.fillText(lines[1],W/2,H*0.76)}});
 const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.3,roughness:.5,transparent:!bg});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);signs.push(m);return mesh}
function placeAt(mesh,m,x,y,z,ry=0){mesh.position.set(x,y,z);mesh.rotation.y=ry;const g=new THREE.Group();g.add(mesh);g.matrixAutoUpdate=false;g.matrix.copy(m);scene.add(g);return mesh}

const PAL=[0xefe3cf,0xf2c8a8,0xf0c4c8,0xcfe3d4,0xc9785a,0xf4f2ee,0xf3e2a6,0xbdb8b0,0xe6d2b5,0xd7c4e6];
const SHOPS=['CAMERA RENTAL','COSTUME HOUSE','PROP HOUSE','CASTING','EDIT BAY','TAQUERIA','BOBA','BOOKSHOP','THRIFT','DINER','BAKERY','FLORIST','RECORDS','LAUNDROMAT','PHARMACY','BARBER','YOGA','FRAMES & ART','PHO','VINTAGE'];
function building(o){const {w,h,d}=o;const m=new THREE.Matrix4().compose(new V3(o.cx,0,o.cz),new THREE.Quaternion().setFromAxisAngle(UP,o.rot),new V3(1,1,1));
 const fz=d/2,tex=o.tex||pick(['white_stucco','painted_plaster_wall']),col=o.col??pick(PAL),trim=o.trim??0xe9e4da,shop=o.shop!==false&&!o.far;
 if(shop){addBox(tex,w,4.4,d-0.8,0,2.2,-0.4,m,col,3);addBox(tex,w,h-4.4,d,0,4.4+(h-4.4)/2,0,m,col,3)}else addBox(tex,w,h,d,0,h/2,0,m,col,3);
 addBox('trim',w+0.3,0.55,d+0.3,0,h-0.27,0,m,trim);
 if(!o.far){addBox('trim',w+0.1,0.28,0.28,0,4.45,fz,m,trim);
  for(let k=0;k<1+Math.floor(rnd()*3);k++)addBox('metal',1.6,1,1.3,(rnd()-.5)*(w-3),h+0.5,(rnd()-.5)*(d-4),m,0x9aa0a6)}
 if(shop){const sw=w-1.6;addBox('trim',0.8,4.4,0.8,-w/2+0.4,2.2,fz-0.4,m,trim);addBox('trim',0.8,4.4,0.8,w/2-0.4,2.2,fz-0.4,m,trim);
  addBox('trim',sw,0.4,0.25,0,0.2,fz-0.55,m,o.trimDark??0x2b2b30);
  (BK.shopin||(BK.shopin=[])).push(paint(new THREE.BoxGeometry(sw,3.3,0.04).translate(0,2.05,fz-0.75).applyMatrix4(m),o.glow??pick([0xffc58a,0xffd9a8,0xffb27a,0xfff0d0,0xffc0cc])));
  addBox('glass',sw,3.3,0.03,0,2.05,fz-0.6,m,0xffffff);
  for(let x=-sw/2;x<=sw/2+0.01;x+=sw/Math.max(2,Math.round(sw/2.4)))addBox('metal',0.09,3.3,0.09,x,2.05,fz-0.57,m,0x1b1b1f);
  addBox('metal',sw,0.08,0.09,0,3.0,fz-0.57,m,0x1b1b1f);
  addBox('metal',0.1,2.7,0.12,-0.95,1.35,fz-0.56,m,0x1b1b1f);addBox('metal',0.1,2.7,0.12,0.95,1.35,fz-0.56,m,0x1b1b1f);addBox('metal',2,0.1,0.12,0,2.7,fz-0.56,m,0x1b1b1f);
  addBox('metal',0.05,0.5,0.06,0.25,1.2,fz-0.5,m,0xc9b27a);
  if(o.awn!==false&&!o.theater&&!o.glassy){const ac=o.awn??pick([0x2f6b4f,0x7a2e2e,0x1f3b5a,0x3a3a3a,0xb05a2a,0x5b3b6b]);addBox('fabric',sw-0.2,0.06,1.7,0,3.95,fz+0.5,m,ac,2,0.36);addBox('fabric',sw-0.2,0.32,0.04,0,3.48,fz+1.3,m,ac)}
  if(o.sign!==false){const s=signMesh(o.sign||[pick(SHOPS)],{w:Math.min(sw-0.4,o.sign?9:6),h:o.sign?1.4:1,fg:o.signCol||pick(['#fff','#ffe8b0','#ffd0e0','#c8f0ff']),neon:!!o.neon});placeAt(s,m,0,o.sign?5.05:4.95,fz+0.09)}}
 // windows
 if(!o.noWin){const fh=o.glassy?3.6:3.4,ww=o.glassy?2.6:1.5,wh=o.glassy?2.8:1.9;for(let y=(shop?(o.sign?6.4:5.3):2.2);y+wh<h-0.9;y+=fh){const n=Math.max(1,Math.floor((w-2)/(o.glassy?3:3.2))),sp=(w-2)/n;
  for(let i=0;i<n;i++){const x=-w/2+1+sp*(i+.5);windowAt(m,x,y+wh/2,fz+0.06,ww,wh,rnd()<(o.far?.25:.45));if(!o.glassy)addBox('trim',ww+0.4,0.12,0.3,x,y-0.07,fz+0.12,m,trim);
   if(o.balcony&&i%2===0){addBox('trim',ww+1,0.15,1.1,x,y-0.1,fz+0.55,m,trim);addBox('metal',ww+1,0.05,0.05,x,y+0.9,fz+1.08,m,0x222226);for(let r=-(ww+1)/2;r<=(ww+1)/2;r+=0.25)addBox('metal',0.03,1,0.03,x+r,y+0.4,fz+1.08,m,0x222226)}}}}
 const b=aabb(m,w,h,d);b.id=o.id;return{m,b,fz}}

function buildCity(D){
 const asphalt=pbr('asphalt_02',{roughness:1}),walk=pbr('concrete_pavement',{roughness:1});
 // ground + roads
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000).rotateX(-PI/2),new THREE.MeshStandardMaterial({color:0x4a4440,roughness:1}));ground.position.y=-0.03;ground.receiveShadow=true;scene.add(ground);
 const road=(w,l,x,z,rot=0)=>{const g=new THREE.PlaneGeometry(w,l).rotateX(-PI/2);if(rot)g.rotateY(rot);g.translate(x,0,z);wuv(g,5);g.translate(0,(road.k=(road.k||0)+1)*0.004,0);const r=new THREE.Mesh(g,asphalt);r.receiveShadow=true;scene.add(r)};
 road(900,18,0,0);for(const x of [-60,60])road(12,900,x,0);
 const walkG=[];const sw=(x0,x1,z0,z1)=>{const g=new THREE.BoxGeometry(x1-x0,0.15,z1-z0);wuv(g,2.5);g.translate((x0+x1)/2,0.075,(z0+z1)/2);walkG.push(g)};
 for(const s of [-1,1]){const zs=[s*9,s*16].sort((a,b)=>a-b);for(const [a,b] of [[-450,-66],[-54,54],[66,450]])sw(a,b,zs[0],zs[1]);
  for(const cx of [-60,60])for(const e of [-1,1]){const xs=[cx+e*6,cx+e*7.5].sort((a,b)=>a-b);const zz=[s*16,s*450].sort((a,b)=>a-b);sw(xs[0],xs[1],zz[0],zz[1])}}
 const walks=new THREE.Mesh(mergeGeometries(walkG),walk);walks.receiveShadow=true;scene.add(walks);
 // curbs + paint
 const paintG=[],yellowG=[];const P=(arr,w,l,x,z,ry=0)=>{const g=new THREE.PlaneGeometry(w,l).rotateX(-PI/2);if(ry)g.rotateY(ry);g.translate(x,0.012,z);arr.push(g)};
 for(let x=-440;x<440;x+=9){if(Math.abs(Math.abs(x)-60)<9)continue;P(paintG,3,0.14,x,4.5);P(paintG,3,0.14,x,-4.5)}
 for(const z of [-0.16,0.16])P(yellowG,880,0.12,0,z);
 for(const cx of [-60,60]){for(let z=-8.4;z<8.4;z+=0.9)for(const e of [-1,1])P(paintG,3,0.45,cx+e*8.5,z);
  for(const s of [-1,1])for(let x=-5.6;x<5.6;x+=0.9)P(paintG,0.45,3,cx+x,s*12.5);
  P(paintG,0.4,8.6,cx-11,4.5);P(paintG,0.4,8.6,cx+11,-4.5)}
 const pm=new THREE.MeshStandardMaterial({color:0xe9e6dc,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2});
 const ym=new THREE.MeshStandardMaterial({color:0xe0b23a,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2});
 [[paintG,pm],[yellowG,ym]].forEach(([a,mt])=>{const ms=new THREE.Mesh(mergeGeometries(a),mt);ms.receiveShadow=true;scene.add(ms)});

 // the Sunset block (south side): every building has a door
 const SOUTH=[
  {id:'room',w:20,h:19,tex:'white_stucco',col:0xf3d9d2,trim:0x8a5a5a,balcony:true,sign:['PALM COURT','APARTMENTS'],signCol:'#ffe7ef',awn:0x5b3b6b},
  {f:'TAQUERIA',type:'food',w:10,awn:0xb05a2a,signCol:'#ffe8b0'},
  {id:'kitchen',w:14,h:10,tex:'white_stucco',col:0xf1e3cf,trim:0x6b3f2a,awn:0x2f6b4f,sign:['FAMÍLIA CAFÉ','COFFEE · CALL HOME'],signCol:'#ffd9a0',glow:0xffc070},
  {f:'BOOKSHOP',type:'shop',w:11,awn:0x1f3b5a},
  {f:'YOGA STUDIO',type:'gym',w:10,awn:0x3a3a3a,col:0xcfe3d4},
  {id:'agency',w:16,h:22,tex:'white_stucco',col:0xd9d6d0,trim:0x202226,trimDark:0x202226,glassy:true,sign:['TALENT AGENCY','CAREERS · CONTACTS · INTL OFFICE DESK'],signCol:'#ffffff',glow:0xfff0d8},
  {f:'EDIT BAY',type:'edit',w:11,awn:0x5b3b6b,col:0xd7c4e6},
  {id:'rent',w:14,h:10,tex:'white_stucco',col:0xcfe0e0,trim:0x2e4a5a,awn:0x2e4a5a,sign:['LEASING OFFICE','RENTALS · BUDGET HELP'],signCol:'#bff3ff'}];
 let x0=-53;for(const o of SOUTH){addPlace({...o,d:16,cx:x0+o.w/2,cz:24,rot:PI,h:o.h||(7+rnd()*7)},D);x0+=o.w}
 // newsstand kiosk on the sidewalk
 {const kx=-9.5;const m=new THREE.Matrix4().makeTranslation(kx,0,12.6);addBox('trim',4,2.6,1.8,0,1.3,0.3,m,0x5a2b1f);addBox('fabric',4.4,0.08,1.4,0,2.75,-0.9,m,0xb03a2e,2,-0.3);
  const mag=canvasTex(512,256,(g,W,H)=>{g.fillStyle='#222';g.fillRect(0,0,W,H);const cs=['#e63946','#f1c453','#2a9d8f','#f4a261','#8d6cab','#e9e9e9','#457b9d','#ff70a6'];for(let r=0;r<3;r++)for(let c=0;c<8;c++){g.fillStyle=pick(cs);g.fillRect(8+c*63,10+r*82,56,74);g.fillStyle='#0009';g.font='700 13px Inter';g.fillText(pick(['TRADES','PITCH','CASTING','INDIE','BOX OFFICE','STREAM']),12+c*63,28+r*82)}});
  const mm=new THREE.Mesh(new THREE.PlaneGeometry(3.6,1.6),new THREE.MeshStandardMaterial({map:mag,roughness:.6}));placeAt(mm,m,0,1.4,-0.61,PI);
  const nb=aabb(m,4,2.6,1.8,0,0.3);nb.id='news';DOOR.news={x:kx,z:11.0,yaw:PI,name:D.find(d=>d.id==='news').name,district:true,room:'news',kiosk:true}}
 buildLot(D);
 // scenery beyond the two blocks (not part of the map)
 for(const side of [-1,1])for(const [a,b] of [[-450,-66],[66,450]]){let x=a;while(b-x>0.5){let w=Math.min(b-x,8+rnd()*8);if(b-x-w<7)w=b-x;const far=Math.abs(x+w/2)>135;
   building({w,h:(far?8:6)+rnd()*10,d:16,cx:x+w/2,cz:side*24,rot:side<0?0:PI,far,shop:!far,sign:far?false:undefined});x+=w}}
 for(const cx of [-60,60])for(const e of [-1,1])for(const s of [-1,1]){let z=34;while(z<420){const w=10+rnd()*10,bx=cx+e*(7.5+7),bz=s*(z+w/2);if(Math.abs(bx)<54&&bz<-8&&bz>-110){z+=w;continue}building({w,h:8+rnd()*16,d:14,cx:bx,cz:bz,rot:-e*PI/2,far:true,shop:false});z+=w}}
 for(let i=0;i<60;i++){const s=rnd()<.5?-1:1,x=(rnd()-.5)*800,z=s*(60+rnd()*220);if(Math.abs(Math.abs(x)-60)<16)continue;if(Math.abs(x)<75&&z<0&&z>-130)continue;building({w:14+rnd()*20,h:12+rnd()*40,d:14+rnd()*16,cx:x,cz:z,rot:0,far:true,shop:false})}
 for(let i=0;i<18;i++){const x=520+rnd()*260,z=(rnd()-.5)*300;building({w:20+rnd()*20,h:60+rnd()*120,d:20+rnd()*20,cx:x,cz:z,rot:0,far:true,shop:false,glassy:true,col:pick([0x9aa6b2,0xb8c0c8,0x7d8a96])})}
 colliders.splice(0,colliders.length,...colliders.filter(b=>{const cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2;return Math.abs(cx)<160&&cz>-130&&cz<60}));

 // merge static buckets
 const vc={vertexColors:true};
 MATS.white_stucco=pbr('white_stucco',{...vc,roughness:1});MATS.painted_plaster_wall=pbr('painted_plaster_wall',{...vc,roughness:1});
 MATS.trim=new THREE.MeshStandardMaterial({...vc,roughness:.7});MATS.metal=new THREE.MeshStandardMaterial({...vc,roughness:.35,metalness:.7});
 MATS.fabric=new THREE.MeshStandardMaterial({...vc,roughness:.95,side:THREE.DoubleSide});
 MATS.glass=new THREE.MeshStandardMaterial({color:0x0e1a20,metalness:.2,roughness:.04,transparent:true,opacity:.42,envMapIntensity:2.2,depthWrite:false});
 MATS.shopin=new THREE.MeshBasicMaterial({...vc});nightBasics.push([MATS.shopin,.28,1.05]);
 for(const [k,list] of Object.entries(BK)){const mesh=new THREE.Mesh(mergeGeometries(list),MATS[k]);mesh.castShadow=k!=='glass'&&k!=='shopin';mesh.receiveShadow=true;if(k==='glass')mesh.renderOrder=2;scene.add(mesh)}
 const winG=new THREE.PlaneGeometry(1,1),frameG=new THREE.BoxGeometry(1,1,0.06);
 const gm=new THREE.MeshStandardMaterial({color:0x0c151a,metalness:.85,roughness:.06,envMapIntensity:1.6});
 MATS.lit=new THREE.MeshStandardMaterial({color:0x0c151a,metalness:.6,roughness:.08,emissive:0xffc890,emissiveIntensity:0});
 const fm=new THREE.MeshStandardMaterial({color:0xe9e4da,roughness:.6});
 [[WIN.glass,winG,gm],[WIN.lit,winG,MATS.lit],[WIN.frame,frameG,fm]].forEach(([arr,g,mt])=>{const im=new THREE.InstancedMesh(g,mt,arr.length);arr.forEach((m,i)=>im.setMatrixAt(i,m));im.receiveShadow=true;scene.add(im)});
}
const tcase=n=>n.toLowerCase().replace(/(^|\s)\w/g,c=>c.toUpperCase());
function addPlace(o,D){if(o.f&&!o.sign)o.sign=[o.f];const r=building(o);const id=o.id||('f_'+o.f.toLowerCase().replace(/[^a-z0-9]+/g,'_'));r.b.id=id;
 const door=new V3(0,0,r.fz+1.7).applyMatrix4(r.m);
 DOOR[id]={x:door.x,z:door.z,yaw:o.rot,name:o.id?D.find(d=>d.id===o.id).name:tcase(o.f),m:r.m,fz:r.fz,district:!!o.id,room:o.id||o.type,label:o.f||null,lot:o.cz<0};
 if(o.theater)theater(r.m,o.w,o.h,r.fz);if(o.stage)stage(r.m,o.w,o.h,r.fz,o.stageSign);return r}
const wall=(x0,x1,z0,z1,h=4.6,col=0xe9dcc4)=>{addBox('white_stucco',x1-x0,h,z1-z0,(x0+x1)/2,h/2,(z0+z1)/2,I4,col,3);colliders.push({minX:x0,maxX:x1,minZ:z0,maxZ:z1,h})};
function buildLot(D){
 const walk=pbr('concrete_pavement',{roughness:1}),asph=pbr('asphalt_02',{roughness:1});
 const slab=new THREE.Mesh(wuv(new THREE.BoxGeometry(108,0.15,84),2.5).translate(0,0.075,-58),walk);slab.receiveShadow=true;scene.add(slab);
 const lane=(w,l,x,z)=>{const g=wuv(new THREE.PlaneGeometry(w,l).rotateX(-PI/2),5);g.translate(x,0.158,z);const r=new THREE.Mesh(g,asph);r.receiveShadow=true;scene.add(r)};
 lane(9,82,0,-58);lane(104,6,0,-51);
 // front wall with gate, side and back walls
 wall(-53,-6.4,-17.2,-16.4);wall(6.4,53,-17.2,-16.4);wall(-54,-53,-100,-16.4);wall(53,54,-100,-16.4);wall(-54,54,-101,-100);
 addBox('trim',46.8,0.3,1.1,-29.7,4.75,-16.8,I4,0x8a6a4a);addBox('trim',46.8,0.3,1.1,29.7,4.75,-16.8,I4,0x8a6a4a);
 for(const x of [-5.7,5.7]){addBox('white_stucco',1.4,9,1.4,x,4.5,-16.8,I4,0xe9dcc4,3);addBox('trim',1.7,0.4,1.7,x,9.1,-16.8,I4,0x3a2a22);colliders.push({minX:x-.7,maxX:x+.7,minZ:-17.5,maxZ:-16.1,h:9})}
 addBox('trim',12.8,1.5,1.1,0,8.2,-16.8,I4,0x3a2a22);
 const g1=signMesh(['PALMVIEW STUDIOS'],{w:10,h:1.2,fg:'#f5d28a',bg:'#2a1d16'});placeAt(g1,I4,0,8.2,-16.22);
 const g2=signMesh(['PALMVIEW STUDIOS'],{w:10,h:1.2,fg:'#f5d28a',bg:'#2a1d16'});placeAt(g2,I4,0,8.2,-17.38,PI);
 const w1=signMesh(['PALMVIEW STUDIOS','STAGES · BACKLOT · PRODUCTION OFFICES'],{w:14,h:1.8,fg:'#3a2a22',bg:null});placeAt(w1,I4,-29.7,2.6,-16.38);
 const w2=signMesh(['CREW ENTRANCE','BADGES REQUIRED BEYOND THIS POINT'],{w:9,h:1.3,fg:'#3a2a22',bg:null});placeAt(w2,I4,29.7,2.6,-16.38);
 // guard booth and raised boom
 addBox('white_stucco',3,2.8,3,-8.6,1.55,-21,I4,0xe9dcc4,3);addBox('trim',3.6,0.25,3.6,-8.6,3.05,-21,I4,0x3a2a22);addBox('glass',3.04,1,2.4,-8.6,2,-21,I4,0xffffff);colliders.push({minX:-10.1,maxX:-7.1,minZ:-22.5,maxZ:-19.5,h:3});
 addBox('metal',0.5,1.1,0.5,-5,0.7,-19,I4,0x333333);addBox('fabric',0.14,5.5,0.14,-5,3.9,-19,I4,0xd94040);circles.push({x:-5,z:-19,r:.3});
 // soundstages, offices, shops
 addPlace({id:'stage',w:24,d:26,h:15,cx:-20,cz:-34,rot:PI/2,tex:'white_stucco',col:0xd8c7a6,trim:0x7b6a52,shop:false,noWin:true,stage:true,stageSign:['STAGE 8','CREW CALL 7 AM · QUIET ON SET']},D);
 addPlace({id:'planner',w:12,d:12,h:8,cx:-13,cz:-62,rot:PI/2,tex:'painted_plaster_wall',col:0xe7d7b8,trim:0x3d3d46,awn:0x3d3d46,sign:['PRODUCTION OFFICE','CALL SHEETS · SCHEDULES'],signCol:'#f5c451'},D);
 addPlace({f:'WARDROBE',type:'shop',w:14,d:12,h:7,cx:-13,cz:-85,rot:PI/2,awn:0x5b3b6b,col:0xe6d2b5},D);
 addPlace({f:'PROP SHOP',type:'shop',w:12,d:14,h:7,cx:-27,cz:-67,rot:0,awn:0x7a2e2e,col:0xbdb8b0},D);
 addPlace({id:'theater',w:20,d:20,h:12,cx:17,cz:-32,rot:-PI/2,tex:'painted_plaster_wall',col:0x8c2a34,trim:0xe8c37a,theater:true,sign:false,glow:0xffb27a},D);
 addPlace({f:'STAGE 5',type:'stage',w:26,d:26,h:15,cx:20,cz:-71,rot:-PI/2,tex:'white_stucco',col:0xcdbb98,trim:0x6a5a44,shop:false,noWin:true,stage:true,stageSign:['STAGE 5','ANOTHER SHOW · CLOSED SET']},D);
 addPlace({f:'COMMISSARY',type:'food',w:14,d:12,h:7,cx:37,cz:-38,rot:PI,awn:0x2f6b4f,col:0xf3e2a6},D);
 // backlot New York street: false fronts on both sides of a lane
 const NYC=['DELI','HARDWARE','HOTEL','PAWN','PHARMACY','DINER','BODEGA','SHOES','TAILOR','BAKERY','LAUNDRY','LIQUORS'];let ni=0;
 for(const [xc,rot] of [[-51,PI/2],[-38,-PI/2]])for(const [za,zb] of [[-46,-22],[-96,-56]]){let z=za;while(zb-z>0.5){let w=Math.min(zb-z,6.5+rnd()*3.5);if(zb-z-w<5)w=zb-z;
   building({w,d:4,h:7+rnd()*8,cx:xc,cz:z+w/2,rot,tex:'painted_plaster_wall',col:pick([0x8a4b3a,0x9c5b45,0x6e3b2e,0xb08a6a,0x7a6a5a,0x5a4a44]),trim:0xd8cfc0,sign:[NYC[ni++%NYC.length]],signCol:'#ffe8b0'});z+=w}}
 const bs=signMesh(['BACKLOT · NEW YORK STREET','FACADES ONLY · NOTHING BEHIND THE DOORS'],{w:7,h:1.4,fg:'#111',bg:'#f5c451'});placeAt(bs,I4,-44,3.4,-21.2);
 addBox('metal',0.12,3.4,0.12,-47.2,1.7,-21.2,I4,0x333);addBox('metal',0.12,3.4,0.12,-40.8,1.7,-21.2,I4,0x333);
 // trailers and the water tower
 for(const z of [-62,-74,-86]){addBox('trim',3,3,10,47,1.9,z,I4,0xeeeeee);addBox('metal',3.1,0.3,10.1,47,0.35,z,I4,0x333);addBox('trim',1,0.2,1.4,45,0.5,z+2,I4,0x777);colliders.push({minX:45.5,maxX:48.5,minZ:z-5,maxZ:z+5,h:3.4})}
 {const tx=44,tz=-25;for(const [a,b] of [[-2,-2],[2,-2],[-2,2],[2,2]]){addCyl('metal',0.18,14,tx+a,7,tz+b,I4,0x6e6a64,8);circles.push({x:tx+a,z:tz+b,r:.3})}
  addCyl('trim',3.4,5,tx,16.5,tz,I4,0xe4ddd0,28);const cone=new THREE.ConeGeometry(3.6,1.6,28);cone.translate(tx,19.8,tz);paint(cone,0x8a6a4a);(BK.trim||(BK.trim=[])).push(cone);
  const logo=signMesh(['PALMVIEW'],{w:5.4,h:1.4,fg:'#3a2a22',bg:null});placeAt(logo,I4,tx,16.6,tz+3.42)}
 for(let z=-26;z>-98;z-=14)for(const x of [-6.4,6.4])LOTPALMS.push([x,z]);
 SPOTS.bench={x:37.5,z:-22.6,kind:'bench'};SPOTS.take={x:-44,z:-68,kind:'take'};SPOTS.craft={x:7,z:-46.4,kind:'craft'}}
let marq=[];function theater(m,w,h,fz){const bulbs=[];
 for(let x=-w/2+1.3;x<w/2-1;x+=2.6)addBox('trim',0.45,h-4.6,0.25,x,4.4+(h-4.4)/2,fz+0.12,m,0xe8c37a);
 addBox('painted_plaster_wall',w*0.5,3,d16(),0,h+1.5,-1,m,0x8c2a34,3);addBox('trim',w*0.5+0.3,0.4,10.3,0,h+3,-1,m,0xe8c37a);
 addBox('metal',w-5,2.1,2.8,0,5.4,fz+1.4,m,0x1a1418);addBox('trim',w-4.8,0.18,3,0,6.5,fz+1.4,m,0xe8c37a);addBox('trim',w-4.8,0.18,3,0,4.3,fz+1.4,m,0xe8c37a);
 const mq=signMesh(['PITCH NIGHT','PATHS A · B · C  ·  VISION AND STRATEGY'],{w:w-5.4,h:1.6,fg:'#fff4d8',bg:'#16121a'});placeAt(mq,m,0,5.4,fz+2.82);marq=[mq,signMesh(['OPENING TONIGHT','FROM THE MOONWALK FILM FESTIVAL'],{w:w-5.4,h:1.6,fg:'#fff4d8',bg:'#16121a'})];placeAt(marq[1],m,0,5.4,fz+2.83);marq[1].visible=false;
 for(let x=-(w-5)/2;x<=(w-5)/2;x+=0.5)for(const y of [4.42,6.38])bulbs.push(new V3(x,y,fz+2.9).applyMatrix4(m));
 addBox('metal',1.4,10,0.45,w/2-3,10.6,fz+1.3,m,0x1a1418);
 const bl=signMesh(['P I T C H'],{w:9,h:1.2,fg:'#ff4f9a',bg:'#1a1418',neon:true});bl.geometry.rotateZ(-PI/2);placeAt(bl,m,w/2-3+0.71,10.6,fz+1.3,PI/2);
 const bl2=signMesh(['P I T C H'],{w:9,h:1.2,fg:'#ff4f9a',bg:'#1a1418',neon:true});bl2.geometry.rotateZ(PI/2);placeAt(bl2,m,w/2-3-0.71,10.6,fz+1.3,-PI/2);
 for(let y=6;y<15.5;y+=0.55)for(const s of [-1,1])bulbs.push(new V3(w/2-3+s*0.73,y,fz+1.3+0.24).applyMatrix4(m));
 ['PATH A · TV DEVELOPMENT','PATH B · INDIE PRODUCTION'].forEach((t,i)=>{const p=signMesh([t.split(' · ')[1],t.split(' · ')[0]],{w:1.5,h:2.2,fg:'#f5c451',bg:'#2a1020'});placeAt(p,m,(i?1:-1)*(w/2-1.5),2.1,fz-0.33)});
 const im=new THREE.InstancedMesh(new THREE.SphereGeometry(0.07,8,6),new THREE.MeshBasicMaterial({color:0xffd27a}),bulbs.length);bulbs.forEach((p,i)=>im.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)));scene.add(im);nightBasics.push([im.material,1.2,3.2])}
const d16=()=>10;
function stage(m,w,h,fz,sign=['STAGE 8','CREW CALL 7 AM']){const rx=-w/2+5.5;addBox('metal',8,7,0.2,rx,3.5,fz+0.1,m,0x8a8f94);for(let y=0.4;y<7;y+=0.35)addBox('metal',8,0.05,0.08,rx,y,fz+0.22,m,0x6e7378);
 addBox('trim',1.4,2.6,0.15,0,1.3,fz+0.05,m,0x2b2b30);addBox('trim',w+0.2,0.25,0.3,0,8.6,fz+0.1,m,0x7b6a52);addBox('trim',2.2,0.12,1.2,0,2.9,fz+0.6,m,0x2b2b30);
 const num=signMesh([sign[0].split(' ')[1]],{w:4,h:5,fg:'#2b2620',bg:null});placeAt(num,m,w/2-4,10.5,fz+0.03);
 const sg=signMesh(sign,{w:Math.min(12,w-10),h:1.6,fg:'#f4e8d0',bg:'#2b2620'});placeAt(sg,m,rx,9.6,fz+0.03);
 const rl=new THREE.MeshStandardMaterial({color:0x330000,emissive:0xff2020,emissiveIntensity:1.1});const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.22,16).rotateX(PI/2),rl);placeAt(lamp,m,0,3.3,fz+0.15);STAGELIGHTS.push(rl);
 const qs=signMesh(['RED LIGHT · DO NOT ENTER WHILE ROLLING'],{w:2.4,h:.35,fg:'#fff',bg:'#8b1010'});placeAt(qs,m,2.7,2.4,fz+0.12);
 for(let x=-w/2+3;x<w/2-2;x+=6)addBox('metal',0.4,0.3,0.6,x,7.6,fz+0.35,m,0x222)}

/* ---------- palms, lamps, props ---------- */
function palmGeos(){const H=11,seg=26,rad=10,pos=[],uv=[],idx=[];
 for(let i=0;i<=seg;i++){const t=i/seg,r=0.32-0.13*t+(i<2?0.08*(1-i/2):0),cx=0.8*t*t,y=H*t;for(let j=0;j<=rad;j++){const a=j/rad*PI*2;pos.push(cx+Math.cos(a)*r,y,Math.sin(a)*r);uv.push(j/rad,t*H/1.1)}}
 for(let i=0;i<seg;i++)for(let j=0;j<rad;j++){const a=i*(rad+1)+j,b=a+rad+1;idx.push(a,a+1,b,b,a+1,b+1)}
 const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));tg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));tg.setIndex(idx);tg.computeVertexNormals();
 const fronds=[];const frond=(L,W,lift,droop,col)=>{const P=[],U=[],I=[],S=12;for(let i=0;i<=S;i++){const t=i/S,w=W*Math.pow(Math.sin(PI*Math.min(1,t*1.08)),.6)*(1-.25*t)+.04,x=t*L,y=L*(lift*t-droop*t*t);
   for(const s of [-1,0,1]){P.push(x,y+(s?0.1*w:0),s*w/2);U.push((s+1)/2,t)}}
  for(let i=0;i<S;i++)for(let j=0;j<2;j++){const a=i*3+j;I.push(a,a+3,a+1,a+1,a+3,a+4)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return paint(g,col)};
 for(let k=0;k<18;k++){const g=frond(3.6+rnd()*1.2,1.25,0.55+rnd()*.25,0.75+rnd()*.3,pick([0x4c7a34,0x587f38,0x456d2e]));g.rotateZ(rnd()*.2);g.rotateY(k/18*PI*2+rnd()*.2);g.translate(0.8,11,0);fronds.push(g)}
 for(let k=0;k<7;k++){const g=frond(3,1,-0.9,0.1,0x8a6a3a);g.rotateY(k/7*PI*2);g.translate(0.8,10.9,0);fronds.push(g)}
 const fg=mergeGeometries(fronds);
 const leaf=canvasTex(128,512,(g,W,H)=>{g.clearRect(0,0,W,H);g.strokeStyle='#ddd';g.lineWidth=5;g.beginPath();g.moveTo(W/2,0);g.lineTo(W/2,H);g.stroke();
  for(let y=6;y<H-4;y+=6){const L=(W/2-4)*Math.pow(Math.sin(PI*y/H),.5);g.strokeStyle=`hsl(0,0%,${70+Math.random()*30}%)`;g.lineWidth=3.2;for(const s of [-1,1]){g.beginPath();g.moveTo(W/2,y);g.quadraticCurveTo(W/2+s*L*.5,y+L*.15,W/2+s*L,y+L*.45);g.stroke()}}});
 const bark=canvasTex(128,128,(g,W,H)=>{g.fillStyle='#7a6650';g.fillRect(0,0,W,H);for(let y=0;y<H;y+=9){g.fillStyle=`rgba(40,28,18,${.35+Math.random()*.3})`;g.fillRect(0,y,W,3+Math.random()*2)}for(let i=0;i<400;i++){g.fillStyle=`rgba(255,240,220,${Math.random()*.08})`;g.fillRect(Math.random()*W,Math.random()*H,2,2)}});bark.wrapS=bark.wrapT=THREE.RepeatWrapping;
 return{tg,fg,tm:new THREE.MeshStandardMaterial({map:bark,roughness:.95}),fm:new THREE.MeshStandardMaterial({map:leaf,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true,roughness:.75})}}
const lampSpots=[];let PALM_M=[];const PALMS=[];
/* ---------- her company on the block, and New York for season 3 ---------- */
const DIVWHERE={dev:'agency',svc:'f_stage_5',con:'f_edit_bay',lab:'f_bookshop'},DIVLABEL={dev:'DEVELOPMENT',svc:'PRODUCTION SERVICES',con:'CONTENT STUDIO',lab:'COMMUNITY LAB'};
let empireG=[],empireKey='';
function setEmpire(e){const k=JSON.stringify(e);if(k===empireKey)return;empireKey=k;for(const g of empireG)scene.remove(g);empireG=[];if(!e)return;
 const add=(id,lines,o,y,x=0)=>{const d=DOOR[id];if(!d)return;const m=signMesh(lines,o);placeAt(m,d.m,x,y,d.fz+0.16);empireG.push(m.parent)};
 for(const [dk,id] of Object.entries(DIVWHERE))if(e.div[dk])add(id,[e.name.toUpperCase(),DIVLABEL[dk]+' · '+'★'.repeat(e.div[dk])],{w:4.4,h:.95,fg:'#f5d28a',bg:'rgba(20,14,10,.94)'},dk==='dev'?4.1:3.55);
 if(e.hq)add('agency',[e.name.toUpperCase()],{w:11,h:1.6,fg:'#ffe7a8',bg:'rgba(12,10,16,.9)',neon:true},12.5)}
let nyG=null,cityNow='LA';
function treeGeo(){const t=new THREE.CylinderGeometry(.13,.2,4.2,7).translate(0,2.1,0);const cs=[];for(let i=0;i<6;i++){const a=i*1.05,r=i?1.1:0;cs.push(new THREE.IcosahedronGeometry(1.3+Math.random()*.5,1).translate(Math.cos(a)*r,4.6+Math.random()*1.2,Math.sin(a)*r))}return{t,c:mergeGeometries(cs)}}
function buildNY(){nyG=new THREE.Group();const g=treeGeo();const tm=new THREE.MeshStandardMaterial({color:0x4a3b2e,roughness:.95}),cm=new THREE.MeshStandardMaterial({color:0x4f6b34,roughness:.85,flatShading:true});
 const ti=new THREE.InstancedMesh(g.t,tm,PALM_M.length),ci=new THREE.InstancedMesh(g.c,cm,PALM_M.length);PALM_M.forEach((m,i)=>{ti.setMatrixAt(i,m);ci.setMatrixAt(i,m);ci.setColorAt(i,new THREE.Color().setHSL(.24+Math.random()*.05,.4,.25+Math.random()*.1))});ti.castShadow=ci.castShadow=true;ci.receiveShadow=true;nyG.add(ti,ci);
 const st=canvasTex(64,256,(x,w,h)=>{for(let y=0;y<h;y+=32){x.fillStyle=(y/32)%2?'#f6f2ea':'#e8551e';x.fillRect(0,y,w,32)}});
 for(const [x,z] of [[-30,0],[14,-3],[38,2.5]]){const c=new THREE.Mesh(new THREE.CylinderGeometry(.35,.4,2.4,16),new THREE.MeshStandardMaterial({map:st,roughness:.6}));c.position.set(x,1.2,z);c.castShadow=true;nyG.add(c);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(128,128,(q,w,h)=>{const r=q.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=r;q.fillRect(0,0,w,h)}),transparent:true,depthWrite:false}));sp.scale.set(3,4.5,1);sp.position.set(x,4.4,z);sp.userData.steam=1;nyG.add(sp)}
 const s1=signMesh(['PALMVIEW EAST · BROOKLYN'],{w:10,h:1.2,fg:'#f5d28a',bg:'#1d2230'});s1.position.set(0,8.2,-16.12);const s2=s1.clone();s2.position.z=-17.48;s2.rotation.y=PI;nyG.add(s1,s2);
 const s3=signMesh(['FILM ROW','BROOKLYN, NY'],{w:3.2,h:1.2,fg:'#fff',bg:'#0b6b3a'});s3.position.set(-54.6,4.2,0);s3.rotation.y=PI/2;const s4=s3.clone();s4.position.x=54.6;s4.rotation.y=-PI/2;nyG.add(s3,s4);
 scene.add(nyG)}
function setCity(c){if(c===cityNow||!DOORS.LA)return;cityNow=c;const ny=c==='NY';for(const k in DOOR)delete DOOR[k];Object.assign(DOOR,ny?DOORS.NY:DOORS.LA);MIS.pts=ny?NYPTS:LAPTS;giverKey='';guestKey='';hideCrowd();
 if(!title&&!cut&&ZONES[zoneAt(player.pos.x,player.pos.z)].city!==c){player.pos.copy(L('room',0,0.15,4.5));player.yaw=DOOR.room.yaw;cam.yaw=player.yaw+PI}}
async function streetProps(P){const pg=palmGeos();const pm=[];
 for(const s of [-1,1])for(let x=-440;x<440;x+=16){if(Math.abs(Math.abs(x)-60)<10)continue;if(Object.values(DOOR).some(d=>Math.abs(d.x-x-4)<3.5&&Math.sign(d.z)===s))continue;
  const sc=.85+rnd()*.4,p=new V3(x+4,0.15,s*10.3);pm.push(new THREE.Matrix4().compose(p,new THREE.Quaternion().setFromAxisAngle(UP,rnd()*PI*2),new V3(sc,sc,sc)));if(Math.abs(x)<130)circles.push({x:p.x,z:p.z,r:.45})}
 for(const [x,z] of LOTPALMS){if(Object.values(DOOR).some(d=>Math.hypot(d.x-x,d.z-z)<4))continue;const sc=.8+rnd()*.35;pm.push(new THREE.Matrix4().compose(new V3(x,0.15,z),new THREE.Quaternion().setFromAxisAngle(UP,rnd()*PI*2),new V3(sc,sc,sc)));circles.push({x,z,r:.45})}
 PALM_M=pm;for(const [g,mt] of [[pg.tg,pg.tm],[pg.fg,pg.fm]]){const im=new THREE.InstancedMesh(g,mt,pm.length);pm.forEach((m,i)=>im.setMatrixAt(i,m));im.castShadow=true;im.receiveShadow=true;scene.add(im);PALMS.push(im)}
 const lamp=P.lamp.scene;let lampH=new THREE.Box3().setFromObject(lamp).getSize(new V3()).y;
 lamp.traverse(o=>{if(o.isMesh){o.castShadow=true;const mt=o.material;if(/glass|light|bulb|lamp|emis/i.test(mt.name+o.name)){mt.emissive=new THREE.Color(0xffd29a);mt.emissiveIntensity=0;lampMats.push(mt)}}});
 for(const s of [-1,1])for(let x=-436;x<440;x+=24){if(Math.abs(Math.abs(x)-60)<10)continue;const l=lamp.clone();l.scale.setScalar(7/lampH);l.position.set(x,0.15,s*9.7);l.rotation.y=s<0?PI/2:-PI/2;scene.add(l);if(Math.abs(x)<130){circles.push({x,z:s*9.7,r:.25});lampSpots.push(new V3(x+(s<0?0:0),6.6,s*8.2))}}
 for(const z of [-30,-58,-86])for(const e of [-1,1]){const x=e*5.4;const l=lamp.clone();l.scale.setScalar(7/lampH);l.position.set(x,0.15,z);l.rotation.y=e<0?0:PI;scene.add(l);circles.push({x,z,r:.25});lampSpots.push(new V3(x-e*1.4,6.6,z))}
 const put=(src,x,z,ry=0,sc=1)=>{const o=src.scene.clone();o.position.set(x,0.15,z);o.rotation.y=ry;o.scale.setScalar(sc);o.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true}});scene.add(o);return o};
 for(const [id,d] of Object.entries(DOOR)){if(d.kiosk||!d.m)continue;for(const e of [-1,1]){const p=new V3(e*1.9,0,d.fz+0.8).applyMatrix4(d.m);put(P.plant,p.x,p.z);circles.push({x:p.x,z:p.z,r:.4})}}
 for(const [x,s] of [[-36,1],[-24,-1],[14,1],[24,-1],[40,-1],[70,1],[-70,1]]){put(P.bench,x,s*11.2,s<0?0:PI);circles.push({x,z:s*11.2,r:1})}
 put(P.bench,37.5,-21.4,PI);circles.push({x:37.5,z:-21.4,r:1});
 for(const [x,s] of [[-51,1],[-50,-1],[51,1],[50,-1],[-14,-1]]){put(P.hydrant,x,s*9.6);circles.push({x,z:s*9.6,r:.3})}
 for(const [x,s] of [[-40,-1],[2.5,1],[-18,-1],[18,-1],[40,-1]]){put(P.planter,x,s*15);circles.push({x,z:s*15,r:.9})}
 put(P.car,62.5,-24,0);put(P.car,-57.5,22,PI);circles.push({x:62.5,z:-24,r:2.4},{x:-57.5,z:22,r:2.4});
 // film-shoot barricades at the edges of the walkable area
 const stripes=canvasTex(256,64,(g,W,H)=>{for(let i=-2;i<12;i++){g.fillStyle=i%2?'#f5f5f5':'#ff6a1a';g.beginPath();g.moveTo(i*28,0);g.lineTo(i*28+28,0);g.lineTo(i*28,H);g.lineTo(i*28-28,H);g.fill()}});
 const bm=new THREE.MeshStandardMaterial({map:stripes,roughness:.6});
 const barricade=(x,z,ry,w=3)=>{const g=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(w,0.3,0.06),bm);b.position.y=1;g.add(b);for(const e of [-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(0.08,1.1,0.5),new THREE.MeshStandardMaterial({color:0xdedede}));l.position.set(e*(w/2-0.2),0.55,0);g.add(l)}
  g.position.set(x,0.15,z);g.rotation.y=ry;g.traverse(c=>c.castShadow=true);scene.add(g)};
 for(const s of [-1,1])for(const x of [-54.4,54.4])barricade(x,s*12.5,PI/2,6.6);
 for(const x of [-54.4,54.4])for(const s of [-1,1]){const fs=signMesh(['SIDEWALK CLOSED','FILMING IN PROGRESS'],{w:2.4,h:1,fg:'#111',bg:'#f5c451'});fs.position.set(x,1.9,s*12.5);fs.rotation.y=x<0?PI/2:-PI/2;scene.add(fs)}
 lotDressing(P,put);
 // hills to the north
 const hg=new THREE.PlaneGeometry(2600,700,160,50).rotateX(-PI/2);const hp=hg.attributes.position;const cols=[];
 for(let i=0;i<hp.count;i++){const x=hp.getX(i),z=hp.getZ(i);const t=(z+350)/700;const n=Math.sin(x*.006)*.5+Math.sin(x*.017+1.3)*.3+Math.sin(x*.041+z*.02)*.15+Math.sin(x*.09+z*.05)*.05;
  const y=Math.max(0,(1-t)*(90+n*110))*smooth(1-t,0,.25);hp.setY(i,y);const c=new THREE.Color().setHSL(.08+n*.02,.25,.38+y/900).lerp(new THREE.Color(0xb7a0a0),.45);cols.push(c.r,c.g,c.b)}
 hg.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));hg.computeVertexNormals();
 const hills=new THREE.Mesh(hg,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,fog:false}));hills.position.set(0,-2,-700);scene.add(hills);MATS.hills=hills.material}

function lotDressing(P,put){const dk=new THREE.MeshStandardMaterial({color:0x1b1b1d,roughness:.5,metalness:.5}),wood=new THREE.MeshStandardMaterial({color:0x9c7650,roughness:.8});
 const headM=new THREE.MeshStandardMaterial({color:0x222,emissive:0xfff0d6,emissiveIntensity:1.4});
 const mk=(geo,mt,x,y,z,g)=>{const m=new THREE.Mesh(geo,mt);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m};
 const stand=(x,z,ry,h=3.2)=>{const g=new THREE.Group();for(let i=0;i<3;i++){const a=i/3*PI*2;const l=mk(new THREE.CylinderGeometry(.025,.025,1.3,6),dk,Math.cos(a)*.42,.55,Math.sin(a)*.42,g);l.rotation.set(Math.sin(a)*.5,0,-Math.cos(a)*.5)}
  mk(new THREE.CylinderGeometry(.03,.03,h,8),dk,0,h/2,0,g);const hd=mk(new THREE.BoxGeometry(.7,.55,.45),dk,0,h,0,g);mk(new THREE.PlaneGeometry(.6,.45),headM,0,h,.231,g);hd.rotation.x=-.25;
  g.position.set(x,0.15,z);g.rotation.y=ry;scene.add(g);circles.push({x,z,r:.45})};
 const camera3=(x,z,ry)=>{const g=new THREE.Group();mk(new THREE.BoxGeometry(1.1,.35,.8),dk,0,.35,0,g);mk(new THREE.CylinderGeometry(.06,.06,1,8),dk,0,1,0,g);mk(new THREE.BoxGeometry(.32,.32,.6),dk,0,1.6,0,g);mk(new THREE.CylinderGeometry(.11,.13,.3,16).rotateX(PI/2),dk,0,1.6,.42,g);
  for(let i=-2;i<=2;i++)mk(new THREE.BoxGeometry(.1,.04,6),wood,i*.12+0,.17,-2.2,g).visible=i%2===0;g.position.set(x,0.15,z);g.rotation.y=ry;scene.add(g);circles.push({x,z,r:.7})};
 const chair=(x,z,ry,lbl)=>{const g=new THREE.Group();const cv=new THREE.MeshStandardMaterial({color:0x111,roughness:.9});mk(new THREE.BoxGeometry(.55,.05,.45),cv,0,.62,0,g);mk(new THREE.BoxGeometry(.55,.32,.03),cv,0,.95,-.22,g);
  for(const a of [-1,1])for(const b of [-1,1])mk(new THREE.BoxGeometry(.04,.62,.04),wood,a*.26,.31,b*.2,g);g.position.set(x,0.15,z);g.rotation.y=ry;scene.add(g);circles.push({x,z,r:.35})};
 const apple=(x,z,n=3)=>{for(let i=0;i<n;i++)addBox('fabric',.5,.2,.3,x+(i%2)*.1,.25+i*.2,z,I4,0x9c7650)};
 // backlot crew setup
 // backlot party dressing: string lights zigzag across the street, two high-top tables at the ends
 {const bm=new THREE.MeshStandardMaterial({color:0xfff0d0,emissive:0xffc070,emissiveIntensity:0,roughness:.4});lampMats.push(bm);const bg=new THREE.SphereGeometry(.08,8,6),pts=[];
  const wire=new THREE.LineBasicMaterial({color:0x222222});
  for(let z=-60,i=0;z>-92;z-=6,i++){const a=new V3(i%2?-40.3:-47.7,4.7,z),b=new V3(i%2?-47.7:-40.3,4.7,z-6),seg=[];
   for(let k=0;k<=12;k++){const t=k/12,p=a.clone().lerp(b,t);p.y-=Math.sin(t*PI)*.7;seg.push(p);if(k%2===1)pts.push(p.clone().add(new V3(0,-.12,0)))}
   scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seg),wire))}
  const im=new THREE.InstancedMesh(bg,bm,pts.length);pts.forEach((p,i)=>im.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)));scene.add(im);
  for(const z of [-63,-75,-87])lampSpots.push(new V3(-44,4.2,z));
  for(const z of [-63.5,-88.5]){const t=new THREE.Group();mk(new THREE.CylinderGeometry(.45,.45,.05,20),dk,0,1.08,0,t);mk(new THREE.CylinderGeometry(.04,.04,1.05,8),dk,0,.54,0,t);mk(new THREE.CylinderGeometry(.25,.25,.03,16),dk,0,.02,0,t);t.position.set(-44,0.15,z);scene.add(t);circles.push({x:-44,z,r:.5})}}
 // outside Stage 8 and Stage 5
 stand(-5.8,-27.5,-PI/2);chair(-6,-40,-PI/2);chair(-6,-41,-PI/2);apple(-6.2,-43.5,2);stand(5.8,-64,PI/2);
 // craft services table
 const tb=new THREE.Group();mk(new THREE.BoxGeometry(2.4,.06,.8),new THREE.MeshStandardMaterial({color:0xf2f2f2}),0,.78,0,tb);for(const a of [-1,1])mk(new THREE.BoxGeometry(.05,.78,.7),dk,a*1.1,.39,0,tb);
 for(let i=0;i<5;i++)mk(new THREE.CylinderGeometry(.06,.06,.16,10),new THREE.MeshStandardMaterial({color:pick([0xc0392b,0x2980b9,0xf1c40f,0x27ae60])}),-0.9+i*.42,.89,0,tb);
 mk(new THREE.CylinderGeometry(.18,.18,.5,16),dk,1,1.06,.1,tb);tb.position.set(7.6,0.15,-47.6);scene.add(tb);circles.push({x:7.6,z:-47.6,r:1.1});
 const cs=signMesh(['CRAFT SERVICES'],{w:2.2,h:.45,fg:'#111',bg:'#ffffff'});cs.position.set(7.6,2.1,-47.9);scene.add(cs);addBox('metal',.06,2,.06,6.5,1.1,-47.9,I4,0x333);addBox('metal',.06,2,.06,8.7,1.1,-47.9,I4,0x333)}

/* ---------- golf carts on the lot ---------- */
const carts=[];
function spawnCarts(){const body=new THREE.MeshPhysicalMaterial({color:0xf4f4f0,roughness:.35,clearcoat:.6}),seat=new THREE.MeshStandardMaterial({color:0x7a1f2a,roughness:.8}),roof=new THREE.MeshStandardMaterial({color:0x2a2a2e,roughness:.6});
 for(const [x,dir,z0] of [[-2.2,-1,-30],[2.2,1,-80]]){const g=new THREE.Group();const add=(geo,mt,px,py,pz)=>{const m=new THREE.Mesh(geo,mt);m.position.set(px,py,pz);m.castShadow=true;g.add(m);return m};
  add(new THREE.BoxGeometry(1.2,.45,2.4),body,0,.55,0);add(new THREE.BoxGeometry(1.1,.18,.6),seat,0,.85,-.15);add(new THREE.BoxGeometry(1.1,.5,.12),seat,0,1.1,-.45);add(new THREE.BoxGeometry(1.3,.06,2.1),roof,0,2.05,-.1);
  for(const a of [-1,1])for(const b of [-1,1])add(new THREE.CylinderGeometry(.03,.03,1.2,6),roof,a*.6,1.45,b*.95-.1);for(const a of [-1,1])for(const b of [-1,1])add(new THREE.CylinderGeometry(.22,.22,.18,16).rotateZ(PI/2),tireM,a*.62,.22,b*.8);
  scene.add(g);carts.push({g,x,z:z0,dir,v:0})}}
function updateCarts(dt){for(const c of carts){let tgt=3.2;const dz=(player.pos.z-c.z)*c.dir;if(!inside&&Math.abs(player.pos.x-c.x)<1.6&&dz>0&&dz<7&&!(dz<1.65&&Math.abs(player.pos.x-c.x)>.9))tgt=0;c.v+=clamp(tgt-c.v,-6*dt,2*dt);c.z+=c.v*c.dir*dt;
  if(c.dir<0&&c.z<-96){c.dir=1;c.x=2.2}else if(c.dir>0&&c.z>-22){c.dir=-1;c.x=-2.2}c.g.position.set(c.x,0.16,c.z);c.g.rotation.y=c.dir>0?0:PI}}

/* ---------- traffic ---------- */
const cars=[];let carGeo;
function carGeometries(){const sh=new THREE.Shape();sh.moveTo(-2.25,0.32);sh.lineTo(-1.87,0.32);sh.absarc(-1.45,0.32,0.42,PI,0,true);sh.lineTo(1.03,0.32);sh.absarc(1.45,0.32,0.42,PI,0,true);
 sh.lineTo(2.15,0.32);sh.quadraticCurveTo(2.38,0.34,2.38,0.6);sh.lineTo(2.32,0.78);sh.quadraticCurveTo(2.2,0.9,1.9,0.93);sh.lineTo(0.95,1.0);sh.lineTo(-1.75,1.02);sh.quadraticCurveTo(-2.2,1.0,-2.28,0.85);sh.lineTo(-2.32,0.5);sh.quadraticCurveTo(-2.32,0.32,-2.25,0.32);
 const body=new THREE.ExtrudeGeometry(sh,{depth:1.7,bevelEnabled:true,bevelThickness:.08,bevelSize:.07,bevelSegments:4,curveSegments:10});body.translate(0,0,-0.85);
 const cs=new THREE.Shape();cs.moveTo(0.95,0.98);cs.lineTo(0.12,1.42);cs.quadraticCurveTo(-0.25,1.48,-0.65,1.46);cs.lineTo(-1.12,1.42);cs.lineTo(-1.78,1.0);cs.lineTo(0.95,0.98);
 const cab=new THREE.ExtrudeGeometry(cs,{depth:1.5,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:3});cab.translate(0,0,-0.75);
 const wheel=new THREE.CylinderGeometry(.34,.34,.24,22).rotateX(PI/2),rim=new THREE.CylinderGeometry(.21,.21,.26,14).rotateX(PI/2);
 return{body,cab,wheel,rim,light:new THREE.BoxGeometry(.06,.13,.42)}}
const glassM=new THREE.MeshStandardMaterial({color:0x0a0f14,metalness:.6,roughness:.05,envMapIntensity:2});
const tireM=new THREE.MeshStandardMaterial({color:0x151515,roughness:.9}),rimM=new THREE.MeshStandardMaterial({color:0xbfc4c8,metalness:.9,roughness:.25});
const headM=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff2d8,emissiveIntensity:.2}),tailM=new THREE.MeshStandardMaterial({color:0x550000,emissive:0xff1a1a,emissiveIntensity:.4});
function makeCar(color){const g=new THREE.Group();const pm=new THREE.MeshPhysicalMaterial({color,metalness:.55,roughness:.3,clearcoat:1,clearcoatRoughness:.06});g.userData.paint=pm;
 const add=(geo,mt,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mt);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m};
 add(carGeo.body,pm);add(carGeo.cab,glassM);const roof=add(new THREE.BoxGeometry(1.15,.05,1.5),pm,-0.48,1.47,0);
 const wheels=[];for(const x of [-1.45,1.45])for(const z of [-.86,.86]){const w=add(carGeo.wheel,tireM,x,.34,z);add(carGeo.rim,rimM,x,.34,z);wheels.push(w)}
 for(const z of [-.6,.6]){add(carGeo.light,headM,2.36,.66,z);add(carGeo.light,tailM,-2.33,.74,z)}
 scene.add(g);return{g,wheels}}
const LANES=[[-6.4,-1],[-2.6,-1],[2.6,1],[6.4,1]];
function spawnTraffic(){carGeo=carGeometries();const cols=[0xf2f2f2,0x111214,0x9ea3a8,0x7a0f1a,0x1b2a4a,0xe8e1d0,0x2d2d30,0x6a6f74,0x0f3d2e,0xd9d2c3];
 LANES.forEach(([z,dir],li)=>{for(let i=0;i<5;i++){const c=makeCar(pick(cols));c.lane=li;c.z=z;c.dir=dir;c.x=-420+i*170+rnd()*60;c.v=c.cruise=10+rnd()*4;cars.push(c)}})}
const LIGHTS=[];
function trafficLights(){const pole=new THREE.MeshStandardMaterial({color:0x3a3d40,metalness:.6,roughness:.4});
 for(const cx of [-60,60])for(const dir of [1,-1]){const sx=cx-dir*9.5,sz=dir>0?9.6:-9.6;const g=new THREE.Group();
  const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.14,6.2,10),pole);p.position.y=3.1;g.add(p);const arm=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,7,8),pole);arm.rotation.x=PI/2;arm.position.set(0,6,-Math.sign(sz)*3.5);g.add(arm);
  const heads=[];for(const off of [2.6,6.2]){const h=new THREE.Mesh(new THREE.BoxGeometry(.35,1.05,.35),new THREE.MeshStandardMaterial({color:0x1a1a1a}));h.position.set(0,5.4,-Math.sign(sz)*off);g.add(h);
   const ls=[0xff2a2a,0xffb21a,0x2aff7a].map((c,i)=>{const m=new THREE.MeshStandardMaterial({color:0x111,emissive:c,emissiveIntensity:0});const s=new THREE.Mesh(new THREE.CircleGeometry(.11,14),m);s.position.set(-dir*0.18,5.75-i*.33,-Math.sign(sz)*off);s.rotation.y=-dir*PI/2;g.add(s);return m});heads.push(ls)}
  g.position.set(sx,0.15,sz);g.traverse(o=>o.castShadow=true);scene.add(g);circles.push({x:sx,z:sz,r:.25});LIGHTS.push({cx,dir,stop:cx-dir*9,heads})}}
const lightPhase=t=>{const c=t%18;return c<11?'g':c<13?'y':'r'};
function updateTraffic(dt,t){const ph=lightPhase(t);for(const L of LIGHTS)for(const h of L.heads){h[0].emissiveIntensity=ph==='r'?4:0;h[1].emissiveIntensity=ph==='y'?4:0;h[2].emissiveIntensity=ph==='g'?4:0}
 for(const c of cars){let target=c.cruise;const ahead=cars.filter(o=>o!==c&&o.lane===c.lane&&(o.x-c.x)*c.dir>0).reduce((m,o)=>Math.min(m,(o.x-c.x)*c.dir),1e9);
  if(ahead<16)target=Math.min(target,(ahead-7)*1.2);
  if(ph!=='g')for(const L of LIGHTS){if(L.dir!==c.dir)continue;const dd=(L.stop-c.x)*c.dir;if(dd>0.5&&dd<40)target=Math.min(target,(dd-1)*0.9)}
  if(!inside&&Math.abs(player.pos.z-c.z)<1.7){const dd=(player.pos.x-c.x)*c.dir;if(dd>0&&dd<11&&!(dd<2.8&&Math.abs(player.pos.z-c.z)>1.2))target=Math.min(target,(dd-3.5)*1.4)}
  target=Math.max(0,target);c.v+=clamp(target-c.v,-9*dt,3.5*dt);c.x+=c.v*c.dir*dt;
  if(c.x*c.dir>430){c.x=-430*c.dir;c.v=c.cruise}c.g.position.set(c.x,0.02,c.z);c.g.rotation.y=c.dir>0?0:PI;c.wheels.forEach(w=>w.rotation.z-=c.v*dt/.34)}}

/* ---------- characters ---------- */
let CLIPS={};const mixers=[];
function prepChar(gltf,height){const o=gltf.scene;o.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true;c.frustumCulled=false;if(c.material.map)c.material.map.anisotropy=ANISO}});
 const s=new THREE.Box3().setFromObject(o).getSize(new V3());o.scale.multiplyScalar(height/s.y);return o}
const REST=new WeakMap();
function bakeRetarget(srcRoot,clips,tgtRoot,map,restT){const Q=THREE.Quaternion;const sb={},tb=[];srcRoot.traverse(o=>{if(o.isBone)sb[o.name]=o});tgtRoot.traverse(o=>{if(o.isBone)tb.push(o)});
 const pose=r=>{if(!REST.has(r)){const m=[];r.traverse(o=>{if(o.isBone)m.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])});REST.set(r,m)}for(const [o,p,q,sc] of REST.get(r)){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(sc)}};pose(srcRoot);srcRoot.updateMatrixWorld(true);const sRest=new Map();for(const n in sb)sRest.set(sb[n],sb[n].getWorldQuaternion(new Q()).invert());
 pose(tgtRoot);if(restT)restT(tgtRoot);tgtRoot.updateMatrixWorld(true);const tRest=new Map(),tLoc=new Map();tb.forEach(b=>{tRest.set(b,b.getWorldQuaternion(new Q()));tLoc.set(b,b.quaternion.clone())});
 const pairs=tb.map(b=>[b,sb[map(b.name)]]);const rootPar=tb[0].parent.getWorldQuaternion(new Q());const mixer=new THREE.AnimationMixer(srcRoot);const out={};
 for(const clip of clips){const a=mixer.clipAction(clip);a.play();const fps=30,n=Math.max(2,Math.ceil(clip.duration*fps)+1),times=new Float32Array(n),vals=new Map(tb.map(b=>[b,new Float32Array(n*4)]));
  for(let i=0;i<n;i++){const t=Math.min(clip.duration,i/fps);times[i]=t;mixer.setTime(t);srcRoot.updateMatrixWorld(true);const W=new Map();
   for(const [b,sbone] of pairs){const pw=W.get(b.parent)||(b.parent.isBone?null:rootPar);let w;if(sbone){w=sbone.getWorldQuaternion(new Q()).multiply(sRest.get(sbone)).multiply(tRest.get(b))}else w=pw.clone().multiply(tLoc.get(b));W.set(b,w);
    const l=pw.clone().invert().multiply(w);vals.get(b).set([l.x,l.y,l.z,l.w],i*4)}}
  a.stop();a.reset();out[clip.name]=new THREE.AnimationClip(clip.name,clip.duration,pairs.filter(p=>p[1]).map(([b])=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,vals.get(b))))}
 pose(tgtRoot);return out}
function alignRest(src,map){return tgt=>{const sb={};src.traverse(o=>{if(o.isBone)sb[o.name]=o});src.updateMatrixWorld(true);const tb=[];tgt.traverse(o=>{if(o.isBone)tb.push(o)});
 const A=new V3(),B=new V3(),C=new V3(),D=new V3(),q=new THREE.Quaternion(),pw=new THREE.Quaternion(),bw=new THREE.Quaternion();
 for(const b of tb){if(/Hips|Eye|HeadTop|_End|4$/.test(b.name))continue;const s=sb[map(b.name)];if(!s)continue;let cs=b.children.filter(x=>x.isBone&&sb[map(x.name)]);if(!cs.length)continue;
  const c=cs.find(x=>/Middle1|Neck|Spine|ForeArm|Hand$|Leg$|Foot$|ToeBase$|Arm$|Head$/.test(x.name))||cs[0];const sc=sb[map(c.name)];
  tgt.updateMatrixWorld(true);b.getWorldPosition(A);c.getWorldPosition(B);s.getWorldPosition(C);sc.getWorldPosition(D);B.sub(A).normalize();D.sub(C).normalize();if(B.lengthSq()<.5||D.lengthSq()<.5)continue;
  q.setFromUnitVectors(B,D);b.parent.getWorldQuaternion(pw);b.getWorldQuaternion(bw);bw.premultiply(q);b.quaternion.copy(pw.invert().multiply(bw))}
 tgt.updateMatrixWorld(true)}}
function retarget(src,strip){const out={};for(const c of src){const k=c.clone();k.tracks=k.tracks.filter(t=>t.name.endsWith('.quaternion')).map(t=>{const n=t.clone();if(strip)n.name=n.name.replace('mixamorig','');return n});out[c.name]=k}return out}
function rig(obj,clips){const mixer=new THREE.AnimationMixer(obj);mixers.push(mixer);const acts={};for(const [n,c] of Object.entries(clips))acts[n]=mixer.clipAction(c);
 let cur=null;const play=(n,f=.25,once=false)=>{const a=acts[n];if(!a||cur===a&&!once)return;a.reset();a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat);a.clampWhenFinished=once;a.enabled=true;a.setEffectiveWeight(1);
  if(cur)a.crossFadeFrom(cur,f,true);a.play();cur=a};return{mixer,acts,play,get cur(){return cur}}}
const player={pos:new V3(-80,0.15,12.6),yaw:PI/2,vel:0,obj:null,r:null};
const npcs=[];
const EIGHT=['w1','m1','w2','m2','w3','m3','w4','m4'];
function spawnNPCs(){const talkAt=['kitchen','stage','theater','agency','f_commissary'];
 for(let i=0;i<20;i++){const o=figure(EIGHT[(i*3+(i>>3))%8],i%3),r=o.userData.r;o.visible=true;const s=rnd()<.5?-1:1;
  const kind=i<10?'blvd':i<15?'lot':'talk';const n={o,r,kind,speed:1.15+rnd()*.35,talk:0,dir:rnd()<.5?-1:1};
  if(kind==='blvd'){n.z=s*(11.4+rnd()*3.2);n.x=(rnd()-.5)*100}
  else if(kind==='lot'){n.x=pick([-1,1])*(5.2+rnd()*1);n.z=-22-rnd()*72}
  else{const d=DOOR[talkAt[i-15]];const t=new V3(3.2,0,d.fz+1.4).applyMatrix4(d.m);n.x=t.x;n.z=t.z;n.face=d.yaw+PI*.75}
  r.play(kind==='talk'?'idle':'walk',0);r.acts[kind==='talk'?'idle':'walk'].time=rnd()*2;r.acts.walk.timeScale=n.speed/1.3;npcs.push(n)}}
function updateNPCs(dt){const P=player.pos;const ny=cityNow==='NY',zk=cut?zoneAt(camera.position.x,camera.position.z):zoneAt(P.x,P.z);for(const n of npcs){const vis=!n.hid&&(ny?(zk==='nyst'&&n.kind==='blvd'):zk==='la');n.o.visible=vis;if(!vis)continue;
  if(ny){if(n.ns==null){n.ring=rnd()<.5?0:1;n.ns=rnd()*400}const R=n.ring?[-31,31.9,-81.1,81.1]:[-17.6,17.6,-67.6,67.6];const per=2*((R[1]-R[0])+(R[3]-R[2]));n.ns=((n.ns+n.dir*n.speed*dt)%per+per)%per;const q=rectPt(R,n.ns);let ox=0,oz=0;const dx=P.x-q.x,dz=P.z-q.z;if(Math.hypot(dx,dz)<2.4&&(dx*q.hx+dz*q.hz)*n.dir>0){const sd=-dx*q.hz+dz*q.hx;ox=-q.hz*(sd>0?-1.1:1.1);oz=q.hx*(sd>0?-1.1:1.1)}n.nox=lerp(n.nox||0,ox,dt*2);n.noz=lerp(n.noz||0,oz,dt*2);n.o.position.set(q.x+n.nox,.15,q.z+n.noz);n.o.rotation.y=Math.atan2(q.hx*n.dir,q.hz*n.dir);continue}
  if(n.kind==='blvd'){let z=n.z;const dx=P.x-n.x,dz=P.z-n.z;if(Math.abs(dx)<2.2&&Math.abs(dz)<1&&dx*n.dir>0)z+=(dz>0?-1:1)*1.1;
   n.x+=n.dir*n.speed*dt;if(Math.abs(n.x)>52){n.dir*=-1;n.x=clamp(n.x,-52,52)}n.cz=lerp(n.cz??z,z,dt*2);n.o.position.set(n.x,0.15,n.cz);n.o.rotation.y=n.dir>0?PI/2:-PI/2}
  else if(n.kind==='lot'){let x=n.x;if(n.x>0&&Math.abs(n.z-(DOOR.theater?DOOR.theater.z:-32))<4.5)x=2.6;const dx=P.x-n.x,dz=P.z-n.z;if(Math.abs(dz)<2.2&&Math.abs(dx)<1&&dz*n.dir>0)x+=(dx>0?-1:1)*1.1;
   n.z+=n.dir*n.speed*dt;if(n.z>-20||n.z<-97){n.dir*=-1;n.z=clamp(n.z,-97,-20)}n.cx=lerp(n.cx??x,x,dt*2);n.o.position.set(n.cx,0.15,n.z);n.o.rotation.y=n.dir>0?0:PI}
  else{n.o.position.set(n.x,0.15,n.z);n.o.rotation.y=n.face;n.talk-=dt;if(n.talk<0){n.talk=4+rnd()*6;n.r.play(pick(['agree','headShake','idle']),.4,true);setTimeout(()=>n.r.play('idle',.4),2600)}}}}

/* ---------- interiors ---------- */
const IN=new V3(0,0,2600);const rooms={};let inside=null,roomLight,roomFill;
function buildInterior(P){const g=new THREE.Group();g.position.copy(IN);scene.add(g);
 const floor=new THREE.Mesh(wuv(new THREE.BoxGeometry(14,0.2,10),1.6),pbr('wood_floor'));floor.position.y=-0.1;floor.receiveShadow=true;g.add(floor);
 const wallM=pbr('painted_plaster_wall',{color:0xf2ebe2,roughness:1});const W=(w,h,d,x,y,z)=>{const m=new THREE.Mesh(wuv(new THREE.BoxGeometry(w,h,d),2),wallM);m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=true;g.add(m);return m};
 W(14,3.6,0.25,0,1.8,-5);W(0.25,3.6,10,-7,1.8,0);W(0.25,3.6,10,7,1.8,0);
 const base=new THREE.MeshStandardMaterial({color:0xf8f6f2,roughness:.6});for(const [w,d,x,z] of [[14,.05,0,-4.86],[.05,10,-6.86,0],[.05,10,6.86,0]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,.14,d),base);b.position.set(x,.07,z);g.add(b)}
 const view=canvasTex(1024,512,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#6d7fb5');gr.addColorStop(.55,'#f2a66a');gr.addColorStop(1,'#ffd9a0');c.fillStyle=gr;c.fillRect(0,0,w,h);
  c.fillStyle='#4a3a4a';for(let x=0;x<w;x+=30+Math.random()*40){const bh=60+Math.random()*180;c.fillRect(x,h-bh,26+Math.random()*30,bh)}c.fillStyle='#2c2430';for(let i=0;i<5;i++){const x=Math.random()*w;c.fillRect(x,h-260,5,260);for(let k=0;k<9;k++){c.beginPath();c.ellipse(x,h-262,46,10,k*.35,0,7);c.fill()}}});
 const win=new THREE.Mesh(new THREE.PlaneGeometry(4.2,2),new THREE.MeshBasicMaterial({map:view}));win.position.set(1.8,1.9,-4.86);g.add(win);
 const frame=new THREE.MeshStandardMaterial({color:0x2b2b2e,roughness:.5});for(const [w,h,x,y] of [[4.4,.1,1.8,2.95],[4.4,.1,1.8,.85],[.1,2.2,-.4,1.9],[.1,2.2,4,1.9],[.06,2,1.8,1.9]]){const f=new THREE.Mesh(new THREE.BoxGeometry(w,h,.12),frame);f.position.set(x,y,-4.82);g.add(f)}
 const lampG=new THREE.Mesh(new THREE.CylinderGeometry(.5,.35,.3,24,1,true),new THREE.MeshStandardMaterial({color:0x222,side:THREE.DoubleSide,emissive:0xffcf9a,emissiveIntensity:.6}));lampG.position.set(0,3.2,-1);g.add(lampG);
 roomLight=new THREE.PointLight(0xffd2a0,30,22,1.6);roomLight.position.set(0,3,-0.6);roomLight.castShadow=true;roomLight.shadow.mapSize.setScalar(512);roomLight.shadow.bias=-0.002;g.add(roomLight);
 roomFill=new THREE.SpotLight(0xffe8d0,60,30,0.7,0.6,1.4);roomFill.position.set(-2,6,8);roomFill.target.position.set(0,0.8,-2);g.add(roomFill,roomFill.target);roomLight.visible=roomFill.visible=false;
 const put=(k,src,x,z,ry=0,sc=1,y=0)=>{const o=src.scene.clone();o.position.set(x,y,z);o.rotation.y=ry;o.scale.setScalar(sc);o.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true}});(rooms[k]||(rooms[k]=new THREE.Group())).add(o);return o};
 const box=(k,w,h,d,x,y,z,col,mt={})=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:col,roughness:.6,...mt}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;(rooms[k]||(rooms[k]=new THREE.Group())).add(m);return m};
 const art=(k,lines,x,y,z,w=1.6,h=1.1,fg='#fff',bg='#222',ry=0)=>{const s=signMesh(lines,{w,h,fg,bg});s.position.set(x,y,z);s.rotation.y=ry;(rooms[k]||(rooms[k]=new THREE.Group())).add(s)};
 const rug=(k,col)=>box(k,4.6,.02,3.2,0,.01,0.4,col,{roughness:1});
 // her room
 put('room',P.sofa,-4.6,-3.6,0);put('room',P.mirror,4.6,-4.75,0,1,0);put('room',P.plant,-6.2,-4.2);put('room',P.ctable,-4.4,-1.6);rug('room',0xc9a3b8);
 box('room',2,.5,1.5,5,.25,-1,0xe8e0f0);box('room',2,.12,1.5,5,.56,-1,0xfafafa);art('room',['TOKYO','2027'],-4.6,2.3,-4.84,1.2,1.6,'#fff','#c2185b');
 // family kitchen (cafe)
 box('kitchen',5,1,1,-2.5,.5,-4,0x6b3f2a);box('kitchen',5.1,.06,1.1,-2.5,1.03,-4,0xeeeeee,{roughness:.2});put('kitchen',P.chair,3.6,-1,-.6);put('kitchen',P.chair,5,-2.4,-1.2);put('kitchen',P.ctable,4.6,-.8);put('kitchen',P.plant,-6.2,-4.2);rug('kitchen',0x2f6b4f);
 art('kitchen',['FAMÍLIA','CAFÉ'],-2.5,2.4,-4.84,2.2,1,'#ffd9a0','#3a2215');
 // theater
 box('theater',9,.5,3,0,.25,-3.4,0x2a1015);for(let r=0;r<2;r++)for(let c=-2;c<=2;c++)put('theater',P.chair,c*1.7,1.4+r*1.8,PI,.9);
 art('theater',['PITCH NIGHT','VISION · PATHS A · B · C'],0,2.2,-4.84,5,1.6,'#ffe8b0','#16121a');{const sl=new THREE.SpotLight(0xffd6a0,80,20,.5,.5,1.2);sl.position.set(0,4,2);sl.target.position.set(0,1,-3.4);rooms.theater.add(sl,sl.target)}
 // talent agency
 put('agency',P.desk,-3.2,-3.2,0);put('agency',P.chair,-3.2,-1.6,PI);put('agency',P.chair,3.6,-1.4,-.8);put('agency',P.plant,6,-4.2);put('agency',P.plant,-6.2,-4.2);rug('agency',0x30343a);
 art('agency',['TALENT','AGENCY'],-3.2,2.3,-4.84,2.4,1,'#fff','#202226');art('agency',['TRIBECA','JUNE 2027'],5.4,1.9,-4.84,1,1.4,'#111','#f5c451');
 // soundstage
 box('stage',14,.01,10,0,.012,0,0x2a2a2a,{roughness:.9});for(const [x,z] of [[-4,-2],[4,-2.6],[-1,-3.8]]){box('stage',.06,2.4,.06,x,1.2,z,0x111);box('stage',1.2,.8,.15,x,2.6,z,0xffffff,{emissive:0xfff3e0,emissiveIntensity:1.6})}
 box('stage',.5,.35,.6,3,1.55,1,0x111);box('stage',.06,1.4,.06,3,.7,1,0x111);put('stage',P.car,-1.5,-2.2,.3,.95);art('stage',['STAGE 8','QUIET ON SET'],0,2.6,-4.84,3,1,'#ff4f4f','#111');
 // planner
 put('planner',P.desk,-3.4,-3.3,0);put('planner',P.sofa,3.8,-3.8,0);put('planner',P.plant,-6.2,-4.2);rug('planner',0x3d3d46);
 const covey=canvasTex(512,384,(c,w,h)=>{c.fillStyle='#fafafa';c.fillRect(0,0,w,h);c.strokeStyle='#222';c.lineWidth=4;c.strokeRect(8,8,w-16,h-16);c.beginPath();c.moveTo(w/2,8);c.lineTo(w/2,h-8);c.moveTo(8,h/2);c.lineTo(w-8,h/2);c.stroke();
  c.font='700 26px Inter';c.fillStyle='#c2185b';[['Q1 DO NOW',24,40],['Q2 SCHEDULE',w/2+16,40],['Q3 DELEGATE',24,h/2+32],['Q4 DROP',w/2+16,h/2+32]].forEach(([t,x,y])=>c.fillText(t,x,y));
  const notes=['#ffe066','#9be7ff','#ffb3c7','#b8f2a0'];for(let i=0;i<10;i++){c.fillStyle=notes[i%4];c.fillRect(30+Math.random()*(w-110),60+Math.random()*(h-120),60,46)}});
 const cb=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.4),new THREE.MeshStandardMaterial({map:covey,roughness:.5}));cb.position.set(-3.4,2,-4.84);rooms.planner.add(cb);
 // rent office
 put('rent',P.desk,0,-3.1,0);put('rent',P.chair,-.9,-1.6,PI);put('rent',P.chair,.9,-1.6,PI);for(let i=0;i<3;i++)box('rent',.9,1.3,.6,-5.5+i*.95,.65,-4.5,0x6b7378,{metalness:.5,roughness:.4});rug('rent',0x2e4a5a);
 art('rent',['RENT A ROOM','NOT AN APARTMENT'],3.6,2,-4.84,2.2,1,'#bff3ff','#1d3140');
 // newsstand
 for(let s=0;s<4;s++){box('news',5,.05,.45,-3,.5+s*.55,-4.6,0x5a2b1f);for(let i=0;i<9;i++)box('news',.42,.48,.04,-5.2+i*.55,.78+s*.55,-4.5,pick([0xe63946,0xf1c453,0x2a9d8f,0xf4a261,0x8d6cab,0xe9e9e9,0x457b9d]))}
 box('news',2.5,1,.8,3.5,.5,-2.5,0x5a2b1f);art('news',['TICKER','LATE CONTRACTION · POLICY SUPPORT'],3,2.5,-4.84,4,.7,'#ffcf6e','#111');
 // everyday places: food, shop, gym, edit (stage reuses the Stage 8 set)
 box('food',5,1,1,-2.5,.5,-4.1,0x3a2a22);box('food',5.1,.06,1.1,-2.5,1.03,-4.1,0xdddddd,{roughness:.25});for(const [x,z] of [[2.6,-1.6],[4.8,.4],[1.4,1.2]]){put('food',P.ctable,x,z);put('food',P.chair,x+1,z-.6,-.8,.85)}put('food',P.plant,-6.2,-4.2);rug('food',0x6b3f2a);
 for(let i=0;i<3;i++)box('food',1.3,.8,.04,-4+i*1.5,2.4,-4.86,0x111,{emissive:0xfff2d0,emissiveIntensity:.25});
 for(let s=0;s<4;s++)for(const x of [-5.6,-3.8,4.2])box('shop',1.6,.05,.5,x,.3+s*.62,-4.6,0x6b4a2f);for(const x of [-5.6,-3.8,4.2])for(let s=0;s<4;s++)for(let i=0;i<7;i++)box('shop',.14,.42,.32,x-.6+i*.2,.55+s*.62,-4.55,pick([0xc0392b,0x2c3e50,0xf1c40f,0x8e44ad,0x16a085,0xe67e22,0xecf0f1]));
 box('shop',2.2,.9,.9,1,.45,-1.2,0x6b4a2f);put('shop',P.chair,3.6,.6,-.6);put('shop',P.plant,6.2,-1);rug('shop',0x1f3b5a);
 for(const x of [-3,-.6,1.8])box('gym',1.8,.03,.7,x,.015,-.6,pick([0x7fb3a6,0xc9a3b8,0x9fb0d8]));put('gym',P.mirror,4.6,-4.75,0,1.2);put('gym',P.plant,-6.2,-4.2);put('gym',P.plant,6.2,-4.2);
 for(const x of [-3.4,2.6]){put('edit',P.desk,x,-3.3,0);put('edit',P.chair,x,-1.8,PI);for(const o of [-.45,.45])box('edit',.75,.45,.04,x+o,1.2,-3.6,0x0b0b10,{emissive:0x3a6aff,emissiveIntensity:.5})}rug('edit',0x30343a);
 const plq=canvasTex(1024,256,()=>{});const plM=new THREE.MeshStandardMaterial({map:plq,emissiveMap:plq,emissive:0xffffff,emissiveIntensity:.35,roughness:.5});const plMesh=new THREE.Mesh(new THREE.PlaneGeometry(3.4,.85),plM);plMesh.position.set(-2.6,3.2,-4.84);g.add(plMesh);
 placard=(t)=>{plMesh.visible=!!t;if(!t)return;const c=plq.image,x=c.getContext('2d');x.fillStyle='#16121a';x.fillRect(0,0,c.width,c.height);x.fillStyle='#ffe8b0';x.textAlign='center';x.textBaseline='middle';x.font='700 150px Oswald, Impact, sans-serif';x.fillText(t,c.width/2,c.height/2+6);plq.needsUpdate=true};
 for(const k in rooms){rooms[k].visible=false;g.add(rooms[k])}}
let placard=()=>{};

/* ---------- Japan dressing ---------- */
let japanG,petals;
function japanDressing(){japanG=new THREE.Group();const lm=new THREE.MeshBasicMaterial({color:0xff5a3c});const pos=[];
 for(let x=-44;x<=44;x+=22){for(let i=0;i<=10;i++){const t=i/10,z=-14+28*t,y=7.4-Math.sin(PI*t)*1.4;pos.push(new V3(x,y,z))}}
 const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.28,12,8).scale(1,1.3,1),lm,pos.length);pos.forEach((p,i)=>im.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)));japanG.add(im);nightBasics.push([lm,.9,2.4]);
 const banner=signMesh(['東京 · TOKYO SEMESTER','SPRING 2027 · CONTACTS AND IDEAS'],{w:10,h:1.6,fg:'#fff',bg:'#c2185b'});banner.position.set(-40,7,0);banner.rotation.y=PI/2;japanG.add(banner);
 const pg=new THREE.BufferGeometry();const n=600,pa=new Float32Array(n*3);for(let i=0;i<n;i++){pa[i*3]=(Math.random()-.5)*60;pa[i*3+1]=Math.random()*14;pa[i*3+2]=(Math.random()-.5)*40}pg.setAttribute('position',new THREE.BufferAttribute(pa,3));
 const pt=canvasTex(32,32,(c)=>{c.fillStyle='#ffc0d4';c.beginPath();c.ellipse(16,16,12,7,.6,0,7);c.fill()});petals=new THREE.Points(pg,new THREE.PointsMaterial({map:pt,size:.22,transparent:true,depthWrite:false,alphaTest:.2}));japanG.add(petals);
 japanG.visible=false;scene.add(japanG)}

/* ---------- goal marker ---------- */
let marker,beam,goalId=null;
/* ---------- missions: givers, waypoint, ambient subtitles ---------- */
let MIS={pts:{}},wp=null;const givers=[];let giverKey='';
function resolveAt(at,giver){if(!at)return null;if(at.startsWith('spot:')){const s=SPOTS[at.slice(5)];return s&&{x:s.x+(giver?1.8:0),z:s.z+(giver?1.2:0)}}
 if(at.startsWith('pt:')){const p=MIS.pts[at.slice(3)];return p&&{x:p[0],z:p[1]}}const d=DOOR[at];if(!d)return null;if(!giver)return{x:d.x,z:d.z};
 const sx=Math.cos(d.yaw),sz=-Math.sin(d.yaw);return{x:d.x+sx*3.2,z:d.z+sz*3.2}}
function iconTex(ch,col){return canvasTex(128,128,(x,w,h)=>{x.fillStyle=col;x.beginPath();x.arc(64,64,50,0,7);x.fill();x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=6;x.stroke();x.fillStyle='#1b1404';x.font='900 64px Inter,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,68)})}
let ICON=null;
function setGivers(list){const k=cityNow+JSON.stringify(list);if(k===giverKey)return;giverKey=k;if(!ICON)ICON={story:iconTex('★','#f5c451'),job:iconTex('$','#f2f2f2')};
 for(const g of givers){scene.remove(g.ring,g.icon);letGo(g.npc)}givers.length=0;const used=new Set();
 for(const m of list){const p=resolveAt(m.at,true);if(!p)continue;const col=m.kind==='story'?0xf5c451:0xffffff;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.7,.85,40),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.75,depthWrite:false,side:THREE.DoubleSide}));ring.rotation.x=-PI/2;ring.position.set(p.x,.2,p.z);ring.renderOrder=2;
  const icon=new THREE.Sprite(new THREE.SpriteMaterial({map:ICON[m.kind],depthTest:false,transparent:true,fog:false}));icon.scale.setScalar(.55);icon.position.set(p.x,2.45,p.z);icon.renderOrder=5;scene.add(ring,icon);
  const npc=figure(...castOf(m.who,m.fem||/script|costume|coordinator|agent/i.test(m.who||''),used));npc.position.set(p.x+(m.at==='pt:gate'?1.6:0),.15,p.z);npc.visible=true;
  givers.push({...m,x:p.x,z:p.z,ring,icon,npc})}}
/* party guests and recruits: NPCs the story places, talked to with E */
const guests=[];let guestKey='';
function setGuests(list){const k=cityNow+JSON.stringify(list||[]);if(k===guestKey)return;guestKey=k;for(const g of guests){if(g.ring)scene.remove(g.ring);if(g.beam)scene.remove(g.beam);if(g.icon)scene.remove(g.icon);if(g.npc&&!g.crowd)letGo(g.npc)}guests.length=0;const used=new Set();
 const cl=(list||[]).filter(m=>m.crowd);if(cl.length){if(!crowdState||crowdState.key!==cl.map(m=>m.id).join(','))placeCrowd(cl)}else if(crowdState)hideCrowd();if(!list)return;
 if(!ICON)ICON={story:iconTex('★','#f5c451'),job:iconTex('$','#f2f2f2')};if(!ICON.talk)ICON.talk=iconTex('…','#8fd3ff');
 for(const m of list){if(m.crowd){const c=crowdState&&crowdState.byId[m.id];if(c)guests.push({...m,x:c.x,z:c.z,ring:null,npc:c.o});continue}const p0=resolveAt(m.at,true);if(!p0)continue;const p={x:p0.x+(m.dx||0),z:p0.z+(m.dz||0)};
  const ring=new THREE.Mesh(new THREE.RingGeometry(.55,.68,36),new THREE.MeshBasicMaterial({color:m.done?0x777777:0x8fd3ff,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}));ring.rotation.x=-PI/2;ring.position.set(p.x,.2,p.z);ring.renderOrder=2;scene.add(ring);
  const npc=m.call||m.noBody?null:figure(...(m.bro?['brother',0]:castOf(m.who,m.fem,used)));if(npc){npc.position.set(p.x,.15,p.z);npc.rotation.y=m.yaw||0;npc.visible=true;npc.userData.r.play('idle',0)}
  let bm=null,ic=null;if(!m.done){if(!beamB){beamB=beam.material.clone();beamB.color=new THREE.Color(0x6fc4ff);beamB.opacity=.75}bm=new THREE.Mesh(beam.geometry,beamB);bm.position.set(p.x,20,p.z);bm.renderOrder=1;ic=new THREE.Sprite(new THREE.SpriteMaterial({map:ICON.talk,depthTest:false,transparent:true,fog:false}));ic.scale.setScalar(.6);ic.position.set(p.x,m.noBody?1.7:2.4,p.z);ic.renderOrder=5;scene.add(bm,ic)}
  guests.push({...m,x:p.x,z:p.z,ring,npc,beam:bm,icon:ic})}}
let beamB=null;
/* how far, and which way from where she is looking */
function dirTo(q){let t=null;if(q.id){t=guests.find(g=>g.id===q.id)}else t=wp;if(!t||inside)return null;const d=guidePoint(t);if(!d)return null;const dx=d.x-player.pos.x,dz=d.z-player.pos.z,a=Math.atan2(dx*-Math.cos(cam.yaw)+dz*Math.sin(cam.yaw),-dx*Math.sin(cam.yaw)-dz*Math.cos(cam.yaw));return{m:Math.round(Math.hypot(dx,dz)),a:'↑↖←↙↓↘→↗'[((Math.round(a/(PI/4))%8)+8)%8],via:!!d.portal}}
function updateGuests(dt,t){for(const g of guests){if(g.ring){g.ring.visible=!inside&&!cut&&!g.done;g.ring.material.opacity=.4+.3*Math.sin(t*3+g.x)}if(g.beam){const on=!inside&&!cut&&!g.done&&!photoG;g.icon.visible=on;g.icon.position.y=(g.noBody?1.7:2.4)+Math.sin(t*2+g.x)*.06;g.beam.visible=on&&Math.hypot(player.pos.x-g.x,player.pos.z-g.z)>5}if(g.npc){g.npc.visible=!inside;const dx=player.pos.x-g.x,dz=player.pos.z-g.z;if(Math.hypot(dx,dz)<6){const want=Math.atan2(dx,dz);g.npc.rotation.y+=Math.atan2(Math.sin(want-g.npc.rotation.y),Math.cos(want-g.npc.rotation.y))*Math.min(1,dt*4)}}}}
function setWaypoint(w){if(!w){wp=null;return}const p=resolveAt(w.at,w.giver);if(!p){wp=null;return}wp={...w,x:p.x,z:p.z,h:0,fired:false}}
let filmG=null,photoG=null;function setFilm(id,hit){if(!id){filmG=null;player.obj.visible=true;return}const g=guests.find(x=>x.id===id);if(!g)return;filmG=g;player.obj.visible=false;if(hit&&g.npc)g.npc.userData.r.play('agree',.2,true)}
/* snow and rain around the camera, New York outdoors only */
let nyLeaf=null,weather=null,WX=null,duster=null;
function setWeather(k){if(k===weather)return;weather=k;if(!WX&&k){const n=3200,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=Math.random()*50-25;a[i*3+1]=Math.random()*22;a[i*3+2]=Math.random()*50-25}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const dot=canvasTex(32,32,(x,w,h)=>{const r=x.createRadialGradient(16,16,1,16,16,15);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,w,h)});
  const snow=new THREE.Points(g,new THREE.PointsMaterial({map:dot,size:.11,transparent:true,opacity:.9,depthWrite:false}));
  const m=2600,b=new Float32Array(m*6);for(let i=0;i<m;i++){const x=Math.random()*26-13,y=Math.random()*22,z=Math.random()*26-13;b.set([x,y,z,x+.04,y+.75,z],i*6)}const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(b,3));
  const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xdbe6f0,transparent:true,opacity:.5,depthWrite:false}));snow.frustumCulled=rain.frustumCulled=false;scene.add(snow,rain);WX={snow,rain};
  const dm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,map:canvasTex(512,512,(x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<900;i++){const X=Math.random()*w,Y=Math.random()*h,q=14+Math.random()*46,gr=x.createRadialGradient(X,Y,1,X,Y,q);gr.addColorStop(0,'rgba(244,248,255,.34)');gr.addColorStop(1,'rgba(244,248,255,0)');x.fillStyle=gr;for(const ox of[-w,0,w])for(const oz of[-h,0,h]){x.setTransform(1,0,0,1,ox,oz);x.fillRect(X-q,Y-q,q*2,q*2)}x.setTransform(1,0,0,1,0,0)}})});dm.map.wrapS=dm.map.wrapT=THREE.RepeatWrapping;
  duster=new THREE.Group();const quad=(x,z,w,d,y)=>{const pg=new THREE.PlaneGeometry(w,d).rotateX(-PI/2),u=pg.attributes.uv,p=pg.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,(p.getX(i)+x)/13,(p.getZ(i)+z)/13);const q=new THREE.Mesh(pg,dm);q.position.set(x,y,z);q.receiveShadow=true;duster.add(q)};for(const r of NYSW)quad(r[0]+r[2]/2,r[1]+r[3]/2,r[2],r[3],.158);quad(NX,0,150,220,.012);scene.add(duster)}
 if(nyLeaf){if(k==='snow')nyLeaf.material.color.setRGB(3,2.2,5.2);else nyLeaf.material.color.set(0x557a3a)}
 applyTime(curT)}
function updateWeather(dt){if(!WX)return;const z=zoneAt(camera.position.x,camera.position.z),out=!inside&&(z==='nyst'||z==='nyroof');WX.snow.visible=out&&weather==='snow';WX.rain.visible=out&&weather==='rain';duster.visible=weather==='snow';
 const o=WX.snow.visible?WX.snow:WX.rain.visible?WX.rain:null;if(!o)return;const P=o.geometry.attributes.position,A=P.array,sn=o===WX.snow,n=P.count,st=sn?1:2,v=(sn?1.5:15)*dt,t=performance.now()/1000;o.position.set(camera.position.x,camera.position.y-9,camera.position.z);
 for(let i=0;i<n;i+=st){const k=i*3;A[k+1]-=v;if(sn){A[k]+=Math.sin(t+i)*.25*dt;A[k+2]+=Math.cos(t*.8+i)*.2*dt}if(A[k+1]<0){A[k+1]+=22}if(!sn)A[k+4]=A[k+1]+.75}P.needsUpdate=true}
let sayQ=[],sayT=null;function say(lines){sayQ.push(...lines);if(!sayT)sayNext()}
function sayNext(){const l=sayQ.shift();if(!l||cut){sayT=null;sayQ=[];if(!cut)showSub();return}showSub(l[0],l[1]);sayT=setTimeout(sayNext,1900+l[1].length*45)}
let stickOn=null;function updateMissions(dt,t){{const v=!(ui||cut||inside||title||photoG||cine);if(v!==stickOn){stickOn=v;$('#joy').classList.toggle('show',v);if(!v&&joy.on){joy.on=false;joy.x=joy.y=0;$('#joy').style.cssText='';$('#joy').classList.remove('on');$('#joy i').style.transform=''}}}for(const g of givers){g.ring.material.opacity=.45+.3*Math.sin(t*3);g.icon.position.y=2.45+Math.sin(t*2+g.x)*.06;g.ring.visible=g.icon.visible=!inside&&!cut;
  if(g.npc){const dx=player.pos.x-g.x,dz=player.pos.z-g.z;const want=Math.hypot(dx,dz)<7?Math.atan2(dx,dz):g.npc.rotation.y;g.npc.rotation.y+=Math.atan2(Math.sin(want-g.npc.rotation.y),Math.cos(want-g.npc.rotation.y))*Math.min(1,dt*4);g.npc.visible=!inside}}
 if(!wp||wp.scene||wp.fired||inside||ui||cut||title)return;const d=Math.hypot(wp.x-player.pos.x,wp.z-player.pos.z),bar=$('#mis .hold');
 if(d<(wp.r||4.2)){if(wp.hold){wp.h+=dt;if(bar){bar.style.display='block';bar.firstChild.style.width=Math.min(100,wp.h/wp.hold*100)+'%'}if(wp.h<wp.hold)return}wp.fired=true;if(bar)bar.style.display='none';story.arrive()}
 else if(wp.hold&&wp.h>0){wp.h=0;if(bar)bar.style.display='none'}}
function makeMarker(){const t=canvasTex(16,256,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(245,196,81,0)');g.addColorStop(1,'rgba(245,196,81,.5)');c.fillStyle=g;c.fillRect(0,0,w,h)});
 beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,40,20,1,true),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));beam.position.y=20;
 marker=new THREE.Group();const d=new THREE.Mesh(new THREE.OctahedronGeometry(.32).scale(1,1.6,1),new THREE.MeshBasicMaterial({color:0xffd060}));d.position.y=3;marker.add(beam,d);marker.userData.d=d;scene.add(marker)}

/* ================= input + camera ================= */
const keys={};let ui=false,cine=false,title=true,dragging=null,cut=null,PLACES={spots:{}},actor=null;const cam={yaw:PI*0.62,pitch:0.28,dist:4.6,ty:0,t:new V3()};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(cut){if(e.key==='Escape')cut.skip=true;if([' ','Enter','Escape'].includes(e.key)){e.preventDefault();cut.next&&cut.next()}return}const k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=true;if(e.key==='Shift')keys.shift=true;
 if(title)return;if(photoG){e.preventDefault();if(['e',' ','Enter'].includes(k)&&!e.repeat)photoSnap();return}if(k==='e'&&!ui&&near)enter(near);if(k==='q'&&!ui&&story.ditch)story.ditch();if(k==='m'&&!ui&&!inside)story.missionsApp();if(k==='p'&&!inside)story.phone();if(k==='u'&&!ui&&!inside)story.unstick();if(k.startsWith('Arrow')||k===' ')e.preventDefault()});
addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=false;if(e.key==='Shift')keys.shift=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
let pinch=null;const joy={on:false,id:null,ox:0,oy:0,x:0,y:0};const touchy=matchMedia('(pointer:coarse)').matches;
canvas.addEventListener('pointerdown',e=>{canvas.focus();if(cut){cut.next&&cut.next();return}if(touchy&&e.clientX<innerWidth*0.45&&!inside){joy.on=true;joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;joy.x=joy.y=0;const j=$('#joy');j.style.display='block';j.style.left=(e.clientX-60)+'px';j.style.top=(e.clientY-60)+'px';j.style.bottom='auto';j.classList.add('on');return}if(dragging&&e.pointerType==='touch'&&!pinch){pinch={id:e.pointerId,x:e.clientX,y:e.clientY,d:Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)};return}
 dragging={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(joy.on&&e.pointerId===joy.id){joy.x=clamp((e.clientX-joy.ox)/50,-1,1);joy.y=clamp((e.clientY-joy.oy)/50,-1,1);$('#joy i').style.transform=`translate(${joy.x*35}px,${joy.y*35}px)`;return}
 if(pinch&&dragging&&(e.pointerId===pinch.id||e.pointerId===dragging.id)){const o=e.pointerId===pinch.id?pinch:dragging;o.x=e.clientX;o.y=e.clientY;const d=Math.hypot(pinch.x-dragging.x,pinch.y-dragging.y);cam.dist=clamp(cam.dist-(d-pinch.d)*.02,1.8,10);pinch.d=d;return}
 if(dragging&&e.pointerId===dragging.id){const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;dragging.x=e.clientX;dragging.y=e.clientY;if(photoG){photoG.yaw-=dx*.0022;photoG.pitch=clamp(photoG.pitch-dy*.0022,-.6,.9);return}cam.yaw-=dx*0.005;cam.pitch=clamp(cam.pitch+dy*0.004,-0.15,1.2);if(inside)cam.yaw=clamp(cam.yaw,-0.55,0.55)}});
const endPtr=e=>{if(joy.on&&e.pointerId===joy.id){joy.on=false;joy.x=joy.y=0;$('#joy').style.cssText='';$('#joy').classList.remove('on');$('#joy i').style.transform=''}if(dragging&&e.pointerId===dragging.id)dragging=null;if(pinch&&(!dragging||e.pointerId===pinch.id))pinch=null};
canvas.addEventListener('pointerup',endPtr);canvas.addEventListener('pointercancel',endPtr);
canvas.addEventListener('wheel',e=>{cam.dist=clamp(cam.dist+e.deltaY*0.004,1.8,10);e.preventDefault()},{passive:false});
const ray=new THREE.Ray(),hit=new V3(),box3=new THREE.Box3();
function camCollide(t,want,dist){ray.origin.copy(t);ray.direction.copy(want).sub(t).normalize();let d=dist;
 for(const b of colliders){if(Math.abs((b.minX+b.maxX)/2-t.x)>40)continue;box3.min.set(b.minX,0,b.minZ);box3.max.set(b.maxX,b.h,b.maxZ);if(ray.intersectBox(box3,hit)){const h=hit.distanceTo(t);if(h<d)d=Math.max(1.1,h-0.3)}}return d}

/* ================= movement ================= */
let near=null;
function collide(p){const r=.38;vehiclePush(p,r);for(let k=0;k<4;k++){const x0=p.x,z0=p.z;collideOnce(p,r);if(Math.abs(p.x-x0)+Math.abs(p.z-z0)<1e-4)break}}
function collideOnce(p,r){for(const b of colliders){if(p.x>b.minX-r&&p.x<b.maxX+r&&p.z>b.minZ-r&&p.z<b.maxZ+r){const cx=clamp(p.x,b.minX,b.maxX),cz=clamp(p.z,b.minZ,b.maxZ);let dx=p.x-cx,dz=p.z-cz;const d=Math.hypot(dx,dz);
  if(d>1e-4&&d<r){p.x=cx+dx/d*r;p.z=cz+dz/d*r}else if(d<=1e-4){const o=[[p.x-b.minX,-1,0],[b.maxX-p.x,1,0],[p.z-b.minZ,0,-1],[b.maxZ-p.z,0,1]].sort((a,b)=>a[0]-b[0])[0];if(o[1])p.x=o[1]<0?b.minX-r:b.maxX+r;else p.z=o[2]<0?b.minZ-r:b.maxZ+r}}}
 for(const c of circles){const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),R=c.r+r;if(d<R&&d>1e-4){p.x=c.x+dx/d*R;p.z=c.z+dz/d*R}}
 const Zn=ZONES[zoneAt(p.x,p.z)];p.x=clamp(p.x,Zn.x0,Zn.x1);p.z=clamp(p.z,Zn.z0,Zn.z1)}
/* a map of every spot she can walk to, per area. If she is ever anywhere else (a bad exit, an old save, a shove), she goes to the nearest open spot */
const REACH={},RG=.25;
function reach(zk){if(zk in REACH)return REACH[zk];if(zk==='campus'||zk==='air')return REACH[zk]=null;const Z=ZONES[zk],nx=Math.floor((Z.x1-Z.x0)/RG)+1,nz=Math.floor((Z.z1-Z.z0)/RG)+1,A=new Int32Array(nx*nz).fill(-1),r=.36;
 const block=(x0,x1,z0,z1,hit)=>{for(let j=Math.max(0,Math.ceil((z0-r-Z.z0)/RG)),J=Math.min(nz-1,Math.floor((z1+r-Z.z0)/RG));j<=J;j++)for(let i=Math.max(0,Math.ceil((x0-r-Z.x0)/RG)),I=Math.min(nx-1,Math.floor((x1+r-Z.x0)/RG));i<=I;i++)if(hit(Z.x0+i*RG,Z.z0+j*RG))A[j*nx+i]=0};
 for(const b of colliders)block(b.minX,b.maxX,b.minZ,b.maxZ,(x,z)=>Math.hypot(x-clamp(x,b.minX,b.maxX),z-clamp(z,b.minZ,b.maxZ))<r);
 for(const c of circles)block(c.x-c.r,c.x+c.r,c.z-c.r,c.z+c.r,(x,z)=>Math.hypot(x-c.x,z-c.z)<c.r+r);
 let lab=0,best=0,bn=0;for(let s=0;s<A.length;s++){if(A[s]!==-1)continue;lab++;let n=0;const q=[s];A[s]=lab;while(q.length){const c=q.pop(),i=c%nx,j=(c-i)/nx;n++;if(i>0&&A[c-1]===-1){A[c-1]=lab;q.push(c-1)}if(i<nx-1&&A[c+1]===-1){A[c+1]=lab;q.push(c+1)}if(j>0&&A[c-nx]===-1){A[c-nx]=lab;q.push(c-nx)}if(j<nz-1&&A[c+nx]===-1){A[c+nx]=lab;q.push(c+nx)}}if(n>bn){bn=n;best=lab}}
 return REACH[zk]={Z,nx,nz,A,best}}
function canStand(x,z){const G=reach(zoneAt(x,z));if(!G)return true;const i=Math.round((x-G.Z.x0)/RG),j=Math.round((z-G.Z.z0)/RG);for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const u=i+a,v=j+b;if(u>=0&&v>=0&&u<G.nx&&v<G.nz&&G.A[v*G.nx+u]===G.best)return true}return false}
function nearestOpen(x,z){const G=reach(zoneAt(x,z));if(!G)return{x,z};let d=1e9,o=null;for(let c=0;c<G.A.length;c++)if(G.A[c]===G.best){const i=c%G.nx,j=(c-i)/G.nx,X=G.Z.x0+i*RG,Y=G.Z.z0+j*RG,h=(X-x)*(X-x)+(Y-z)*(Y-z);if(h<d){d=h;o={x:X,z:Y}}}return o||{x,z}}
function rescue(){const p=player.pos;if(canStand(p.x,p.z))return false;const o=nearestOpen(p.x,p.z),far=Math.hypot(o.x-p.x,o.z-p.z)>1.5;p.x=o.x;p.z=o.z;player.vel=0;if(far){cam.t.set(p.x,1.7,p.z);camera.position.set(p.x+Math.sin(cam.yaw)*2,2.2,p.z+Math.cos(cam.yaw)*2)}return true}
function unstick(){if(cut||inside||title)return false;rescue();const p=player.pos,zk=zoneAt(p.x,p.z),L=[];for(const q of PORTALS){if(q.toZone===zk)L.push({x:q.to.x,z:q.to.z});if(q.from===zk)L.push({x:q.x,z:q.z})}
 for(const d of Object.values(DOOR))if(zoneAt(d.x,d.z)===zk)L.push({x:d.x,z:d.z});const c=L.map(q=>({q,d:Math.hypot(q.x-p.x,q.z-p.z)})).filter(o=>o.d>2&&canStand(o.q.x,o.q.z)).sort((a,b)=>a.d-b.d)[0];if(!c)return false;
 const t=nearestOpen(c.q.x,c.q.z);p.x=t.x;p.z=t.z;player.vel=0;cam.pitch=.22;cam.t.set(p.x,1.7,p.z);camera.position.set(p.x+Math.sin(cam.yaw)*3,2.2,p.z+Math.cos(cam.yaw)*3);return true}
function updatePlayer(dt){if(!ui&&!cut&&!title&&!inside&&!cine)rescue();let ix=(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0)+joy.x,iz=(keys.w||keys.ArrowUp?1:0)-(keys.s||keys.ArrowDown?1:0)-joy.y;
 if(ui||cine||inside||title||cut||photoG)ix=iz=0;const len=Math.hypot(ix,iz);const run=keys.shift||Math.hypot(joy.x,joy.y)>0.95;
 const p=player.pos;const onPath=p.z>-15.7&&p.z<15.7;
 if(len>0.1){const fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw),rx=-fz,rz=fx;let mx=fx*iz+rx*ix,mz=fz*iz+rz*ix;const L=Math.hypot(mx,mz);mx/=L;mz/=L;
  const sp=(run?5.4:1.9)*Math.min(1,len);player.vel=lerp(player.vel,sp,dt*6);const want=Math.atan2(mx,mz);let d=want-player.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));player.yaw+=d*Math.min(1,dt*10);
  p.x+=mx*player.vel*dt;p.z+=mz*player.vel*dt;collide(p);{const dr=curOutfit==='dress'||curOutfit==='black';player.r.play(player.vel>3.2&&!dr?'run':'walk',.2);player.r.acts.walk.timeScale=clamp(player.vel/(dr?2:1.5),.6,dr?2.1:1.4)}}
 else{player.vel=lerp(player.vel,0,dt*10);if(!inside&&!cine&&!cut&&player.r.cur&&['walk','run'].includes(player.r.cur.getClip().name))player.r.play('idle',.3)}
 {const zk=zoneAt(p.x,p.z);p.y=zk==='la'?(Math.abs(p.z)>9?0.15:0):zk==='campus'?0:zk==='nyst'?(nyOnRoad(p.x,p.z)?0:0.15):0.15}
 if(inside)p.y=0;player.obj.position.copy(p);player.obj.rotation.y=player.yaw;
 near=null;if(!inside&&!ui&&!title&&!cine&&!photoG){let best=2.4;if(false)for(const [id,d] of Object.entries(DOOR)){const h=Math.hypot(d.x-p.x,d.z-p.z);if(h<best){best=h;near=id}}if(false)for(const [id,sp] of Object.entries(SPOTS)){const h=Math.hypot(sp.x-p.x,sp.z-p.z);if(h<Math.min(best,2.2)){best=h;near='spot:'+id}}const pickN=(L,R,id,at)=>{if(near)return;let b=1e9;L.forEach((q,i)=>{const o=at?at(q):q;if(!o)return;const h=Math.hypot(o.x-p.x,o.z-p.z);if(h<(typeof R==='function'?R(q):R)&&h<b){b=h;near=id(q,i)}})};
  pickN(guests,1.9,g=>'guest:'+g.id,g=>g.done?null:g);pickN(givers,1.9,g=>'giver:'+g.id);pickN(PORTALS,q=>q.r+.9,(q,i)=>'portal:'+i);
  pickN(fillers,1.6,f=>'filler:'+f.i,f=>f.o.visible&&!f.talked?f:null);pickN(servers,1.5,(v,i)=>'server:'+i,v=>v.o.visible?v.o.position:null);pickN(fillers,1.6,f=>'filler:'+f.i,f=>f.o.visible?f:null)}
 const pr=$('#prompt');if(near){pr.style.display='block';if(near.startsWith('guest:')){const g=guests.find(x=>'guest:'+x.id===near);pr.innerHTML=g.crowd?'<kbd>E</kbd>Talk to this guest':`<kbd>E</kbd>${g.verb||'Talk to '+g.who}`}else if(near.startsWith('filler:')){pr.innerHTML='<kbd>E</kbd>Talk to this guest'}else if(near.startsWith('server:')){pr.innerHTML='<kbd>E</kbd>Talk to the server'}else if(near.startsWith('portal:')){pr.innerHTML='<kbd>E</kbd>'+PORTALS[+near.slice(7)].label}else if(near.startsWith('giver:')){const g=givers.find(x=>'giver:'+x.id===near);pr.innerHTML=`<kbd>E</kbd>Talk to ${/^[A-Z][a-z]+ [A-Z]/.test(g.who)?g.who:'the '+g.who} · ★ ${g.title}`}else if(near.startsWith('spot:')){const k=near.slice(5);pr.innerHTML=`<kbd>E</kbd>${PLACES.spots[k].verb}`}else pr.innerHTML=story.locked(near)?`${DOOR[near].name} · closed during the Japan semester`:`<kbd>E</kbd>Enter ${DOOR[near].name}`}else pr.style.display='none'}
$('#prompt').onclick=()=>near&&enter(near);
function updateCamera(dt){if(title){const t=performance.now()/1000;camera.position.set(-6+Math.sin(t*.05)*16,17+Math.sin(t*.13)*1.5,7);camera.lookAt(2,3,-52);return}
 if(cut){const c=cut.cam;if(c){const k=smooth(clamp((performance.now()-c.t0)/c.T,0,1),0,1);camera.position.lerpVectors(c.from,c.to,k);const tO=c.track==='cap'?flyCap:plane;if(c.track==='land'&&plane){c.lk=c.lk||c.look.clone();c.lk.x+=(AX+clamp((plane.position.x-AX)*.9,-42,78)-c.lk.x)*.06;camera.lookAt(c.lk)}else if(c.track&&tO&&tO.visible){c.lk=c.lk||c.look.clone();if(c.track!=='cap'||flyCap.userData.v.y>-.6)c.lk.lerp(tO.position,c.track==='cap'?.08:.14);camera.lookAt(c.lk)}else camera.lookAt(c.look)}return}
 if(inside){const tgt=IN.clone().add(new V3(1.2,1.1,-0.5));const want=tgt.clone().add(new V3(Math.sin(cam.yaw)*7,2.6+cam.pitch*3,Math.cos(cam.yaw)*7));camera.position.lerp(want,1-Math.exp(-dt*5));cam.t.lerp(tgt,1-Math.exp(-dt*5));camera.lookAt(cam.t);return}
 if(cine){cam.yaw+=dt*.12}
 if(photoG){photoCam(dt);return}
 if(filmG){const n=filmG.npc?filmG.npc.position:new V3(filmG.x,.15,filmG.z),a=Math.atan2(player.pos.x-n.x,player.pos.z-n.z);const lk=new V3(n.x,n.y+1.28,n.z),d=camCollide(lk,lk.clone().add(new V3(Math.sin(a),.08,Math.cos(a))),2.5);camera.position.lerp(new V3(n.x+Math.sin(a)*d,n.y+1.5,n.z+Math.cos(a)*d),1-Math.exp(-dt*9));camera.lookAt(lk);cam.t.copy(lk);return}
 const t=player.pos.clone().add(new V3(0,1.55,0));const cp=Math.cos(cam.pitch);const off=new V3(Math.sin(cam.yaw)*cp,Math.sin(cam.pitch),Math.cos(cam.yaw)*cp);
 const zz=ZONES[zoneAt(player.pos.x,player.pos.z)],cd=zz.indoor?Math.min(cam.dist,3.3):cam.dist;const want=t.clone().addScaledVector(off,cd);const d=camCollide(t,want,cd);const fin=t.clone().addScaledVector(off,d);fin.y=Math.max(fin.y,0.4);if(zz.indoor)fin.y=Math.min(fin.y,player.pos.y+(zoneAt(player.pos.x,player.pos.z)==='hall'?4.6:2.9));
 camera.position.lerp(fin,1-Math.exp(-dt*12));cam.t.lerp(t,1-Math.exp(-dt*14));camera.lookAt(cam.t);}


/* ---------- Julia: fair warm skin and long straight brown hair on the stylized body ---------- */
function styleJulia(root){let m;root.traverse(x=>{if(x.isSkinnedMesh)m=x});if(!m)return;const g=m.geometry,uv=g.attributes.uv,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
 const bones=m.skeleton.bones,H=bones.findIndex(b=>/Head$/.test(b.name)),HT=bones.findIndex(b=>/HeadTop_End$/.test(b.name));const mat=m.material,src=mat.map.image;mat.metalness=0;mat.metalnessMap=null;
 root.userData.srcImg=src;root.userData.flipY=mat.map.flipY;root.userData.cs=mat.map.colorSpace;const N=src.width,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.drawImage(src,0,0,N,N);const id=x.getImageData(0,0,N,N),D=id.data;const orig=new Uint8ClampedArray(D);
 const px=(u,v)=>{const X=Math.min(N-1,Math.max(0,Math.floor(u*N))),Y=Math.min(N-1,Math.max(0,Math.floor((mat.map.flipY?1-v:v)*N)));const i=(Y*N+X)*4;return[orig[i],orig[i+1],orig[i+2]]};
 const dark=p=>.3*p[0]+.59*p[1]+.11*p[2]<70&&Math.max(...p)-Math.min(...p)<40;
 const headW=i=>{let w=0;for(let k=0;k<4;k++){const b=si.getComponent(i,k);if(b===H||b===HT)w+=sw.getComponent(i,k)}return w};
 // drop the bun hairstyle: dark triangles skinned to the head
 const I=g.index.array,keep=[];for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],cc=I[t+2];if((headW(a)+headW(b)+headW(cc))/3>.5){let d=0;for(const v of [a,b,cc])if(dark(px(uv.getX(v),uv.getY(v))))d++;
  if(d===3&&dark(px((uv.getX(a)+uv.getX(b)+uv.getX(cc))/3,(uv.getY(a)+uv.getY(b)+uv.getY(cc))/3)))continue;}keep.push(a,b,cc)}
 const LZ=[[],[]],GL=new Set(),P=g.attributes.position,HM=new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[H],m.bindMatrix),hv=new THREE.Vector3();
 {const km=new Map(),rep=new Int32Array(P.count),par=new Int32Array(P.count);
  for(let i=0;i<P.count;i++){const k=P.getX(i).toFixed(4)+','+P.getY(i).toFixed(4)+','+P.getZ(i).toFixed(4);if(!km.has(k))km.set(k,i);rep[i]=km.get(k);par[i]=i}
  const f=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i};for(let t=0;t<keep.length;t+=3){const A=f(rep[keep[t]]);par[f(rep[keep[t+1]])]=A;par[f(rep[keep[t+2]])]=A}
  const C=new Map();for(let t=0;t<keep.length;t+=3){const r=f(rep[keep[t]]);let c=C.get(r);if(!c)C.set(r,c={n:0,hw:0,b:new THREE.Box3()});c.n++;for(let k=0;k<3;k++){const i=keep[t+k];hv.fromBufferAttribute(P,i).applyMatrix4(HM);c.b.expandByPoint(hv);c.hw+=headW(i)/3}}
  const eye=c=>c.b.min.z>5.5&&c.b.max.z<9.6&&c.b.min.y>4.5&&c.b.max.y<12.5&&Math.max(Math.abs(c.b.min.x),Math.abs(c.b.max.x))<7.5&&c.n>100;
  const drop=new Set([...C].filter(([r,c])=>c.hw/c.n>.5&&(c.n<10||(c.n<30&&c.b.min.y>18)||(c.b.max.z<.5&&c.n<200))).map(([r])=>r));const k2=[];for(let t=0;t<keep.length;t+=3)if(!drop.has(f(rep[keep[t]])))k2.push(keep[t],keep[t+1],keep[t+2]);{const fy0=mat.map.flipY,k3=[];for(let t=0;t<k2.length;t+=3){let cxx=0,cyy=0,cz=0,u=0,v=0;for(let q=0;q<3;q++){hv.fromBufferAttribute(P,k2[t+q]).applyMatrix4(HM);cxx+=hv.x/3;cyy+=hv.y/3;cz+=hv.z/3;u+=uv.getX(k2[t+q])/3;v+=uv.getY(k2[t+q])/3}
  let dropT=false;if((headW(k2[t])+headW(k2[t+1])+headW(k2[t+2]))/3>.5&&Math.abs(cxx)>7.4&&cyy>-2&&cyy<24&&cz<8){const X=Math.min(N-1,Math.max(0,Math.round(u*N))),Y=Math.min(N-1,Math.max(0,Math.round((fy0?1-v:v)*N))),i=(Y*N+X)*4,r=orig[i],gg=orig[i+1],bb=orig[i+2];const mx=Math.max(r,gg,bb),mn=Math.min(r,gg,bb);if(r>gg+50||(mx-mn<28&&mx>150))dropT=true}if(!dropT&&(headW(k2[t])+headW(k2[t+1])+headW(k2[t+2]))/3>.5&&Math.abs(cxx)>8.3&&cz>1&&cyy>2&&cyy<21){const X=Math.min(N-1,Math.max(0,Math.round(u*N))),Y=Math.min(N-1,Math.max(0,Math.round((fy0?1-v:v)*N))),i=(Y*N+X)*4,r=orig[i],gg=orig[i+1],bb=orig[i+2];if(r>135&&gg>95&&r-bb>45)dropT=true}
  if((headW(k2[t])+headW(k2[t+1])+headW(k2[t+2]))/3>.5&&(Math.abs(cxx)>11.1||(Math.abs(cxx)>8.6&&cz<4.2&&cyy>1)||(Math.abs(cxx)>2.1&&Math.abs(cxx)<9.6&&cyy>5.9&&cyy<11.6&&cz>-1)||(Math.abs(cxx)>6.8&&cz<3.8&&cyy>.5&&cyy<10)||cyy>22.4||(cz<3.2&&cyy>19)))dropT=true;
  if(!dropT)k3.push(k2[t],k2[t+1],k2[t+2])}k2.length=0;k2.push(...k3)}
 const isG=new Set([...C].filter(([r,c])=>c.hw/c.n>.5&&c.b.min.z>10).map(([r])=>r));for(let t=0;t<k2.length;t+=3)if(isG.has(f(rep[k2[t]])))GL.add(t);keep.length=0;keep.push(...k2)}
 const REG=new Uint8Array(N*N),YM=new Float32Array(N*N);const glB=new THREE.Box3();let earX=0,headTop=0;const HS=[];for(let y=-4;y<=27;y++)HS.push({x:0,zn:99,zx:-99,n:0});
 {const tv=new THREE.Vector3();for(const t of GL)for(let q=0;q<3;q++){tv.fromBufferAttribute(P,keep[t+q]).applyMatrix4(HM);glB.expandByPoint(tv)}
  for(let t=0;t<keep.length;t+=3){if(GL.has(t))continue;for(let q=0;q<3;q++){const i=keep[t+q];if(headW(i)<.5)continue;tv.fromBufferAttribute(P,i).applyMatrix4(HM);if(tv.y>3&&tv.y<9&&tv.z>-1&&tv.z<8)earX=Math.max(earX,Math.abs(tv.x));headTop=Math.max(headTop,tv.y);
   const bi=Math.round(tv.y)+4;if(bi>=0&&bi<HS.length){const h=HS[bi];h.x=Math.max(h.x,Math.abs(tv.x));h.zn=Math.min(h.zn,tv.z);h.zx=Math.max(h.zx,tv.z);h.n++}}}}
 g.setIndex(keep.filter((_,i)=>!GL.has(i-i%3)));
 // skin: warm brown tones become a fair, warm tone with the same shading
 for(let i=0;i<D.length;i+=4){const r=D[i],gg=D[i+1],b=D[i+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),l=(mx+mn)/2;if(mx<28||mx===mn)continue;let h;const d=mx-mn;
  if(mx===r)h=((gg-b)/d+6)%6;else if(mx===gg)h=(b-r)/d+2;else h=(r-gg)/d+4;h*=60;const sat=d/(255-Math.abs(2*l-255)||1);
  if(h>4&&h<42&&sat>.18&&sat<.75&&l<190&&r>gg&&gg>=b*.8){const k=.84+.16*Math.min(1.2,l/55);D[i]=188*k;D[i+1]=146*k;D[i+2]=121*k}}
 {const bn=bones.map(b=>b.name.replace('mixamorig',''));const fy=mat.map.flipY,tp=i=>[uv.getX(i)*N,(fy?1-uv.getY(i):uv.getY(i))*N];
  const dom=(a,b,cc)=>{const w={};for(const v of [a,b,cc])for(let k=0;k<4;k++){const n=bn[si.getComponent(v,k)];w[n]=(w[n]||0)+sw.getComponent(v,k)}return Object.entries(w).sort((p,q)=>q[1]-p[1])[0][0]};
  const isSkin=(r,gg,b)=>{const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);return r>gg&&gg>=b*.8&&b>gg*.55&&mx-mn>18&&mx>40&&r-b>25};
  const paint=(r,gg,b,kind)=>{const l=(r*.3+gg*.59+b*.11);if(kind==='blouse'){const k=Math.min(1.04,Math.max(.72,.78+l/600));return[240*k,236*k,228*k]}if(kind==='pants'){const k=.75+l/500;return[34*k,38*k,52*k]}if(kind==='face'){return[236,198,170]}return null};
  for(let t=0;t<keep.length;t+=3){const a=keep[t],b=keep[t+1],cc=keep[t+2];const d=dom(a,b,cc);let kind=null,face=false;
   if(GL.has(t))kind='glass';else if(/^(Spine|Spine1|Spine2|Hips)$/.test(d))kind='torso';else if(/(UpLeg|Leg)$/.test(d))kind='pants';else if(/(Shoulder|[tT]Arm)$/.test(d))kind='sleeve';else if(/^Head/.test(d)){hv.fromBufferAttribute(P,a).applyMatrix4(HM);}
   if(!kind&&!face)continue;const [A,B,Cc]=[tp(a),tp(b),tp(cc)];const den=(B[1]-Cc[1])*(A[0]-Cc[0])+(Cc[0]-B[0])*(A[1]-Cc[1]);if(Math.abs(den)<1e-6)continue;
   const x0=Math.max(0,Math.floor(Math.min(A[0],B[0],Cc[0]))-1),x1=Math.min(N-1,Math.ceil(Math.max(A[0],B[0],Cc[0]))+1),y0=Math.max(0,Math.floor(Math.min(A[1],B[1],Cc[1]))-1),y1=Math.min(N-1,Math.ceil(Math.max(A[1],B[1],Cc[1]))+1);
   for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){const l1=((B[1]-Cc[1])*(X-Cc[0])+(Cc[0]-B[0])*(Y-Cc[1]))/den,l2=((Cc[1]-A[1])*(X-Cc[0])+(A[0]-Cc[0])*(Y-Cc[1]))/den;if(l1<-.06||l2<-.06||1-l1-l2<-.06)continue;
    const i=(Y*N+X)*4,r=orig[i],gg=orig[i+1],bb=orig[i+2];let out=null;
    if(kind==='glass'){if(r>gg+35){const l=r*.3+gg*.59+bb*.11;out=l>170?[236,232,226]:[78+l*.18,70+l*.16,66+l*.15]}else if(r*.3+gg*.59+bb*.11<=205)out=[38,30,28]}
    else if(kind==='sleeve'){if(!isSkin(r,gg,bb)||r*.3+gg*.59+bb*.11<42)out=[238,234,226]}else if(kind==='pants'){if(!isSkin(r,gg,bb))out=paint(r,gg,bb,'pants')}
    else if(kind==='torso'){if(d==='Spine2'&&isSkin(r,gg,bb))continue;out=paint(r,gg,bb,d==='Hips'&&!isSkin(r,gg,bb)?'pants':'blouse')}
    if(out){D[i]=out[0];D[i+1]=out[1];D[i+2]=out[2]}}}
  {const yv=new THREE.Vector3();for(let t=0;t<keep.length;t+=3){if(GL.has(t))continue;const a=keep[t],b=keep[t+1],cc=keep[t+2];const d=dom(a,b,cc);let code=-1;
   if(/^(Spine|Spine1|Spine2|Hips)$/.test(d))code=10;else if(/(UpLeg|Leg)$/.test(d))code=2;else if(/(Shoulder|Arm|ForeArm)$/.test(d))code=3;else if(/Hand/.test(d))code=4;else if(/(Foot|ToeBase|Toe_End)$/.test(d))code=5;if(code<0)continue;
   const ys=[a,b,cc].map(v=>yv.fromBufferAttribute(P,v).applyMatrix4(HM).y);const [A,B,Cc]=[tp(a),tp(b),tp(cc)];const den=(B[1]-Cc[1])*(A[0]-Cc[0])+(Cc[0]-B[0])*(A[1]-Cc[1]);if(Math.abs(den)<1e-6)continue;
   const x0=Math.max(0,Math.floor(Math.min(A[0],B[0],Cc[0]))-1),x1=Math.min(N-1,Math.ceil(Math.max(A[0],B[0],Cc[0]))+1),y0=Math.max(0,Math.floor(Math.min(A[1],B[1],Cc[1]))-1),y1=Math.min(N-1,Math.ceil(Math.max(A[1],B[1],Cc[1]))+1);
   for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){const l1=((B[1]-Cc[1])*(X-Cc[0])+(Cc[0]-B[0])*(Y-Cc[1]))/den,l2=((Cc[1]-A[1])*(X-Cc[0])+(A[0]-Cc[0])*(Y-Cc[1]))/den;if(l1<-.06||l2<-.06||1-l1-l2<-.06)continue;
    const i=Y*N+X,o4=i*4,r=orig[o4],gg=orig[o4+1],bb=orig[o4+2];let c=code;if(c===10)c=(d==='Spine2'&&isSkin(r,gg,bb))?0:(d==='Hips'&&!isSkin(r,gg,bb))?2:1;else if(c===2&&isSkin(r,gg,bb))c=6;
    if(c){REG[i]=c;YM[i]=l1*ys[0]+l2*ys[1]+(1-l1-l2)*ys[2]}}}}}
 // repaint the face in head space: even skin, soft blush, brows and lips
 const SK=[188,146,121],HD=new Uint8Array(N*N);root.userData.headMask=HD;root.userData.fair=D;
 {const pv=new THREE.Vector3(),jobs=[];let ly=0,ln=0;const mixc=(c,d,k)=>[c[0]+(d[0]-c[0])*k,c[1]+(d[1]-c[1])*k,c[2]+(d[2]-c[2])*k],sst=(a,b,u)=>{const t=Math.min(1,Math.max(0,(u-a)/(b-a)));return t*t*(3-2*t)};
  for(let t=0;t<keep.length;t+=3){if(GL.has(t))continue;const id3=[keep[t],keep[t+1],keep[t+2]];if((headW(id3[0])+headW(id3[1])+headW(id3[2]))/3<.5)continue;jobs.push([id3,id3.map(i=>[uv.getX(i)*N,(mat.map.flipY?1-uv.getY(i):uv.getY(i))*N]),id3.map(i=>{pv.fromBufferAttribute(P,i).applyMatrix4(HM);return[pv.x,pv.y,pv.z]})])}
  const each=f=>{for(const [,[A,B,Cc],Q] of jobs){const den=(B[1]-Cc[1])*(A[0]-Cc[0])+(Cc[0]-B[0])*(A[1]-Cc[1]);if(Math.abs(den)<1e-6)continue;const x0=Math.max(0,Math.floor(Math.min(A[0],B[0],Cc[0]))-1),x1=Math.min(N-1,Math.ceil(Math.max(A[0],B[0],Cc[0]))+1),y0=Math.max(0,Math.floor(Math.min(A[1],B[1],Cc[1]))-1),y1=Math.min(N-1,Math.ceil(Math.max(A[1],B[1],Cc[1]))+1);
   const ex=1.5/Math.sqrt(Math.abs(den));for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){const l1=((B[1]-Cc[1])*(X-Cc[0])+(Cc[0]-B[0])*(Y-Cc[1]))/den,l2=((Cc[1]-A[1])*(X-Cc[0])+(A[0]-Cc[0])*(Y-Cc[1]))/den,l3=1-l1-l2;if(l1<-ex||l2<-ex||l3<-ex)continue;f((Y*N+X)*4,l1*Q[0][0]+l2*Q[1][0]+l3*Q[2][0],l1*Q[0][1]+l2*Q[1][1]+l3*Q[2][1],l1*Q[0][2]+l2*Q[1][2]+l3*Q[2][2])}}};
  each((i,x3,y3,z3)=>{if(Math.abs(x3)<3&&y3>1&&y3<7&&z3>9&&orig[i]>60&&orig[i]>orig[i+1]*2){ly+=y3;ln++}});ly=ln>8?ly/ln:3.9;root.userData.lipY=[ly,ln];
  each((i,x3,y3,z3)=>{const ax=Math.abs(x3);if(y3<-1.2&&z3<6)return;let c=SK;
   c=mixc(c,[192,116,100],.34*Math.exp(-(((ax-6)/2.4)**2+((y3-4.6)/1.9)**2)));c=mixc(c,[188,146,121],.4*sst(1,-2,y3));
   if(z3>3&&ax>1.7&&ax<8.2){const k=(ax-1.9)/6,yc=13.95+.75*Math.sin(Math.min(1,Math.max(0,k))*PI*.72),th=.6*(1-.6*Math.max(0,k))*sst(-.04,.12,k)*sst(1.04,.86,k);const d=Math.abs(y3-yc);c=mixc(c,[92,62,47],.9*sst(th+.22,th-.22,d)*(th>.05?1:0))}
   if(z3>7&&ax<3){const w=2.35,q2=ax/w;if(q2<1){const e=Math.sqrt(1-q2*q2),up=.62*Math.pow(1-q2,.6)*(1-.28*Math.exp(-((ax/.35)**2))),lo=.85*e,dy=y3-ly;const inU=sst(up+.14,up-.14,dy)*sst(-.1,.04,dy),inL=sst(-lo-.16,-lo+.14,dy)*sst(.1,-.04,dy);c=mixc(c,[188,92,90],.9*inU);c=mixc(c,[204,112,106],.9*inL);c=mixc(c,[128,56,56],.75*sst(.16,.02,Math.abs(dy)))}}
   D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];HD[i>>2]=1})}
 for(const Lz of LZ){if(!Lz.length)continue;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let k=0;k<Lz.length;k+=3){x0=Math.min(x0,Lz[k]);x1=Math.max(x1,Lz[k]);y0=Math.min(y0,Lz[k+1]);y1=Math.max(y1,Lz[k+1])}
  const cx=(x0+x1)/2,cy=(y0+y1)/2,rw=(x1-x0)/2||1,rh=(y1-y0)/2||1;
  for(let k=0;k<Lz.length;k+=3){const u=(Lz[k]-cx)/rw,v=(Lz[k+1]-cy)/rh,i=Lz[k+2],d=Math.hypot(u,v*1.05);let o;
   if(Math.hypot(u+.16,v+.2)<.11)o=[255,255,255];else if(d<.3)o=[46,28,20];else if(d<.4)o=[110,72,46];else if(d<.47&&Math.abs(v)<.36)o=[250,248,246];else{const k2=1-.12*d;o=[232*k2,196*k2,172*k2]}
   if(v<-.5&&Math.abs(u)<.6)o=[90,60,44];D[i]=o[0];D[i+1]=o[1];D[i+2]=o[2]}}
 x.putImageData(id,0,0);const tex=new THREE.CanvasTexture(c);tex.flipY=mat.map.flipY;tex.colorSpace=mat.map.colorSpace;tex.anisotropy=ANISO;mat.map=tex;mat.needsUpdate=true;
 const Bn={};bones.forEach(b=>Bn[b.name.replace('mixamorig','')]=b);const binv=m.skeleton.boneInverses,hipI=bones.indexOf(Bn.Hips),kneeI=bones.indexOf(Bn.LeftLeg);
 const org=i=>new THREE.Vector3().applyMatrix4(new THREE.Matrix4().copy(binv[i]).invert());const kneeH=org(kneeI).applyMatrix4(binv[H]),hipH=org(hipI).applyMatrix4(binv[H]),kneeHip=org(kneeI).applyMatrix4(binv[hipI]);
 const hipM=new THREE.Matrix4().multiplyMatrices(binv[hipI],m.bindMatrix);const hipDom=new Uint8Array(P.count);{const bn=bones.map(b=>b.name.replace('mixamorig',''));for(let i=0;i<P.count;i++){let best=0,bw=-1;for(let k=0;k<4;k++){const w=sw.getComponent(i,k);if(w>bw){bw=w;best=si.getComponent(i,k)}}hipDom[i]=/^(Hips|Spine|Spine1|UpLeg|LeftUpLeg|RightUpLeg|LeftLeg|RightLeg)$/.test(bn[best])?1:0}}
 const J=JLD={m,mat,N,flipY:mat.map.flipY,cs:mat.map.colorSpace,base:new Uint8ClampedArray(D),orig,REG,YM,tex:{casual:tex},extra:{},B:Bn,hemY:hipH.y+.55*(kneeH.y-hipH.y),cutA:hipH.y,cutB:hipH.y+.5*(kneeH.y-hipH.y),hipM,hipDom,kneeHip,red:new THREE.Color("rgb(165,18,38)"),blk:new THREE.Color('rgb(32,30,36)')};
 // hair, in head-bone space (centimetres, +z is the face). Strands leave a center part, follow the skull, then fall.
 const hb=bones[H],S2=bones.indexOf(Bn.Spine2);const grp=new THREE.Group();grp.name='juliaHair';const top=23.4,eX=10.6;
 const goldM=new THREE.MeshStandardMaterial({color:0xd8b25a,roughness:.25,metalness:.9});
 const smo=(a,b,u)=>{const t=Math.min(1,Math.max(0,(u-a)/(b-a)));return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t;
 const hairT=canvasTex(1024,1024,(q,w,h)=>{q.fillStyle='#6a4330';q.fillRect(0,0,w,h);
  for(let i=0;i<2600;i++){const X=Math.random()*w,d=Math.random()<.55;q.strokeStyle=d?`rgba(40,22,12,${.18+Math.random()*.3})`:`rgba(196,136,92,${.1+Math.random()*.22})`;q.lineWidth=.7+Math.random()*1.5;const y0=Math.random()*h*.5-h*.1,y1=y0+h*(.4+Math.random()*.7),k=Math.random()*10-5;q.beginPath();q.moveTo(X,y0);q.bezierCurveTo(X+k,y0+(y1-y0)*.35,X-k,y0+(y1-y0)*.7,X+k*.5,y1);q.stroke()}});
 hairT.wrapS=THREE.RepeatWrapping;hairT.anisotropy=ANISO;const cm=new THREE.MeshStandardMaterial({map:hairT,roughness:.52,side:THREE.DoubleSide});
 const CY=10.4,CZ=.5,skull=(d,off)=>{const rz=d.z>0?10.9:11.1,ry=d.y>0?13:12;return new THREE.Vector3(d.x*(11.1+off),CY+d.y*(ry+off),CZ+d.z*(rz+off))};
 const rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s)};const D2=Math.PI/180,tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3();
 // one strand: a=0 at the face edge, 1 at the back of the head; u runs root to tip
 const strand=(s,a,u,o)=>{const psi=lerp(37,126,smo(0,1,Math.min(1,a/.62)*.5+.0)*2>1?1:smo(0,1,Math.min(1,a/.62)*.5)*2)*D2,phi=(a>1?180+(a-1)*110:lerp(63,180,Math.pow(a,.92)))*D2;
  tmpA.set(s*.002,Math.sin(psi),Math.cos(psi)).normalize();tmpB.set(s*Math.sin(phi),-.1,Math.cos(phi)).normalize();const H0=.4,lift=o.off;
  if(u<H0){const t=u/H0,w=Math.acos(Math.max(-1,Math.min(1,tmpA.dot(tmpB)))),sw=Math.sin(w)||1;const d=tmpA.clone().multiplyScalar(Math.sin((1-t)*w)/sw).addScaledVector(tmpB,Math.sin(t*w)/sw).normalize();return skull(d,lift*lerp(.25,1,smo(0,.22,t))+.4*Math.sin(t*Math.PI))}
  const p=skull(tmpB,lift),t=(u-H0)/(1-H0),y=lerp(p.y,o.end(a),t),k=smo(p.y+1,o.ky,y);const [x,z]=o.col(a,y);return new THREE.Vector3(lerp(p.x,s*x,k),y,lerp(p.z,z,k))};
 const sheet=(s,a0,a1,nA,nU,nC,o)=>{const pos=[],uvs=[],idx=[];for(let j=0;j<=nU;j++){const u=j/nU;for(let i=0;i<=nA;i++){const f=i/nA,ci=Math.min(nC-1,Math.floor(f*nC)),cf=(ci+.5)/nC,r=rnd(ci*3.1+(s>0?7:0)+o.seed),tp=smo(.66,1,u)*(o.tp||.42);
   const fe=lerp(f,cf,tp),a=lerp(a0,a1,fe),q=(f*nC-ci)*2-1;const uu=u*(1-.07*r*smo(.4,1,u)-.035*q*q*smo(.8,1,u));const p=strand(s,a,uu,o);
   const bump=(1-q*q)*(.08+.3*smo(.25,.8,u))*(.6+.5*r)-.1;const c=new THREE.Vector3(p.x,0,p.z-(u>.5?-3:CZ)).normalize();p.x+=c.x*bump;p.z+=c.z*bump;const wv=smo(.5,1,u)*.45;p.x+=Math.sin(u*9+r*6)*wv;p.z+=Math.cos(u*8+r*5)*wv*.6;
   pos.push(p.x,p.y,p.z);uvs.push((lerp(a0,a1,f)*1.6+(s>0?.37:0)+o.seed*.13),1-u)}}
  {const W=nA+1,js=Math.round(nU*.22);for(let it=0;it<14;it++)for(let j=js;j<nU;j++){const k=.5*Math.min(1,(j-js+1)/4);for(let i=0;i<W;i++)for(let c=0;c<3;c++){const q=(j*W+i)*3+c;pos[q]+=((pos[q-W*3]+pos[q+W*3])/2-pos[q])*k}}}
  for(let j=0;j<nU;j++)for(let i=0;i<nA;i++){const a=j*(nA+1)+i,b=a+nA+1;if(s>0)idx.push(a,b,a+1,b,b+1,a+1);else idx.push(a,a+1,b,b,a+1,b+1)}
  const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));hg.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));hg.setIndex(idx);hg.computeVertexNormals();return hg};
 const backCol=(a,y)=>{const w=a*PI/2,sg=w>PI/2?-1:1,n=1-.12*smo(-8,-28,y);return[sg*10*Math.pow(Math.abs(Math.cos(w)),.7)*n,-5.2-3.4*Math.sin(w)]},frontCol=(a,y)=>{const f=Math.min(1,a/.24);return[9.6-.2*f-1.1*smo(0,-9,y),lerp(6.2,1.2,f)+(1.6-1.2*f)*smo(-2,-10,y)]};
 const geos=[];for(const s of [-1,1]){
  geos.push(sheet(s,.03,1.1,100,40,11,{off:.55,seed:1,ky:-4,end:a=>-25-3.5*Math.sin(a*PI/2),col:backCol}));
  geos.push(sheet(s,.05,1.06,60,30,7,{off:.25,seed:5,ky:-4,end:a=>-23.5-3*Math.sin(a*PI/2),col:(a,y)=>{const c=backCol(a,y);return[c[0]*.96,c[1]+.7]}}));
  geos.push(sheet(s,0,.27,40,34,3,{off:.85,seed:9,tp:.25,ky:-3,end:a=>lerp(-11,-5,Math.min(1,a/.26)),col:frontCol}))}
 // the scalp closes the head behind the face
 {const sg=new THREE.SphereGeometry(1,36,28),p=sg.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const q=skull(v,-.6);p.setXYZ(i,q.x,q.y,q.z)}const I2=[],ix=sg.index.array;for(let t=0;t<ix.length;t+=3){const zz=(p.getZ(ix[t])+p.getZ(ix[t+1])+p.getZ(ix[t+2]))/3,yy=(p.getY(ix[t])+p.getY(ix[t+1])+p.getY(ix[t+2]))/3;if(yy>-.5&&(zz<3.2||yy>20.3))I2.push(ix[t],ix[t+1],ix[t+2])}sg.setIndex(I2);sg.computeVertexNormals();geos.push(sg);
  // skin continued past the face edge: copies the face's own surface where there is one and eases outward from it where there is not
  const NW=56,NH=44,fg=new THREE.SphereGeometry(1,NW,NH),fp=fg.attributes.position,ds=[],cs=[[],[],[]],C0=new THREE.Vector3(0,CY,CZ),fy2=mat.map.flipY,seen=new Set();
  for(const i of g.index.array){if(seen.has(i)||headW(i)<.6)continue;seen.add(i);const q=new THREE.Vector3().fromBufferAttribute(P,i).applyMatrix4(HM);const d=q.clone().sub(C0),r=d.length();if(q.z<1||q.y<0)continue;d.divideScalar(r);ds.push([d.x,d.y,d.z,r]);
   if(q.z>4&&q.y>2&&q.y<19&&Math.abs(q.x)>5){const X=Math.min(N-1,Math.floor(uv.getX(i)*N)),Y=Math.min(N-1,Math.floor((fy2?1-uv.getY(i):uv.getY(i))*N)),k=(Y*N+X)*4;if(D[k]>D[k+2]+20&&D[k]>120)for(let c=0;c<3;c++)cs[c].push(D[k+c])}}
  const med=c=>{const l=cs[c].sort((p,q)=>p-q);return l.length?Math.round(l[l.length>>1]):[236,198,170][c]},skinC=SK;
  const rad=new Float32Array(fp.count),fix=new Uint8Array(fp.count);for(let i=0;i<fp.count;i++){v.fromBufferAttribute(fp,i);let best=0,n=0;for(const d of ds)if(d[0]*v.x+d[1]*v.y+d[2]*v.z>.9955){best+=d[3];n++}
   if(n>1){rad[i]=best/n-.14;fix[i]=1}else{rad[i]=skull(v,-.7).sub(C0).length();if(v.z<.12)fix[i]=1}}
  const W=NW+1;for(let it=0;it<160;it++)for(let j=1;j<NH;j++)for(let i=0;i<W;i++){const k=j*W+i;if(fix[k])continue;rad[k]=(rad[k-W]+rad[k+W]+rad[j*W+(i+1)%W]+rad[j*W+(i+W-1)%W])/4}
  for(let it=0;it<5;it++){const o2=rad.slice();for(let j=1;j<NH;j++)for(let i=0;i<W;i++){const k=j*W+i;rad[k]=o2[k]*.4+.15*(o2[k-W]+o2[k+W]+o2[j*W+(i+1)%W]+o2[j*W+(i+W-1)%W])}}
  for(let i=0;i<fp.count;i++){v.fromBufferAttribute(fp,i).multiplyScalar(rad[i]).add(C0);fp.setXYZ(i,v.x,v.y,v.z)}
  const I3=[],fx=fg.index.array;for(let t=0;t<fx.length;t+=3){let zz=0,yy=0,xx=0;for(let q=0;q<3;q++){zz+=fp.getZ(fx[t+q])/3;yy+=fp.getY(fx[t+q])/3;xx+=fp.getX(fx[t+q])/3}if(zz>1.2&&yy>-1.2&&yy<21.5&&(Math.abs(xx)>6||yy>14||(yy>4.6&&yy<12.8&&Math.abs(xx)>=0)))I3.push(fx[t],fx[t+1],fx[t+2])}fg.setIndex(I3);fg.computeVertexNormals();
  const fm=new THREE.Mesh(fg,new THREE.MeshStandardMaterial({color:new THREE.Color('rgb('+skinC+')'),roughness:mat.roughness,metalness:mat.metalness,envMapIntensity:mat.envMapIntensity}));fm.name='jl_under';hb.add(fm);
  // eyes: almond whites, brown irises, a lash line
  const eyT=canvasTex(256,256,(q,w,h)=>{q.fillStyle='#f4efe9';q.fillRect(0,0,w,h);const g2=q.createRadialGradient(128,128,8,128,128,54);g2.addColorStop(0,'#120a07');g2.addColorStop(.42,'#140b08');g2.addColorStop(.5,'#5a3520');g2.addColorStop(.9,'#7a4c2e');g2.addColorStop(1,'#2c1a12');q.fillStyle=g2;q.beginPath();q.arc(128,128,54,0,7);q.fill();q.fillStyle='#fff';q.beginPath();q.arc(112,106,10,0,7);q.fill()});
  const eyM=new THREE.MeshStandardMaterial({map:eyT,roughness:.25}),laM=new THREE.MeshStandardMaterial({color:0x1c120e,roughness:.8,side:THREE.DoubleSide}),lidM=fm.material;
  const rAt=(x,y)=>{const d=new THREE.Vector3(x,y-CY,10).normalize();let b=0,w=0;for(let i=0;i<fp.count;i++){tmpA.fromBufferAttribute(fp,i).sub(C0);const r=tmpA.length();const c=tmpA.dot(d)/r;if(c>.992){b+=r;w++}}return d.multiplyScalar(w?b/w:11).add(C0)};
  for(const s of [-1,1]){const E=new THREE.Group();E.name='jl_eye';const c=rAt(s*4.5,8.7);E.position.copy(c);E.position.z+=.5;E.position.x+=s*.15;E.scale.set(1.18,1.02,1.18);E.rotation.y=s*.34;E.rotation.z=s*.07;
   const sh=new THREE.Shape();sh.moveTo(-2,-.1);sh.quadraticCurveTo(-.9,1.35,.5,1.2);sh.quadraticCurveTo(1.5,1,2.05,.25);sh.quadraticCurveTo(1,-.95,-.2,-.95);sh.quadraticCurveTo(-1.3,-.85,-2,-.1);
   const eg=new THREE.ShapeGeometry(sh,18),ep=eg.attributes.position,eu=eg.attributes.uv;for(let i=0;i<ep.count;i++){const x=ep.getX(i),y=ep.getY(i);ep.setZ(i,.3-.07*x*x);eu.setXY(i,.5+x/4.6,.5+(y-.1)/4.6)}eg.computeVertexNormals();const em=new THREE.Mesh(eg,eyM);E.add(em);
   const pts=[[-2,-.1],[-1.2,.82],[-.2,1.2],[.8,1.14],[1.6,.78],[2.35,.5]].map(([x,y])=>new THREE.Vector3(x,y,.42-.07*x*x));const la=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,.13,6),laM);E.add(la);
   if(s<0)E.scale.x=-1.18;hb.add(E)}}
 // above the neck the hair belongs to the head; below it, to a bone on the upper back, so it can't swing through her body
 {const M=new THREE.Matrix4().copy(binv[S2]).multiply(new THREE.Matrix4().copy(binv[H]).invert()),pv=new THREE.Vector3(0,-3,-6.5),hB=new THREE.Bone();hB.name='jl_hairB';const sc0=new THREE.Vector3();M.decompose(hB.position,hB.quaternion,sc0);hB.scale.copy(sc0);hB.position.copy(pv).applyMatrix4(M);bones[S2].add(hB);J.hairB=hB;J.hairQ=hB.quaternion.clone();
  const sk=new THREE.Skeleton([hb,hB],[new THREE.Matrix4(),new THREE.Matrix4().makeTranslation(-pv.x,-pv.y,-pv.z)]);
  for(const hg of geos){const hp=hg.attributes.position,n=hp.count,a=new Uint16Array(n*4),w=new Float32Array(n*4);for(let i=0;i<n;i++){const k=1-smo(-10,2,hp.getY(i));a[i*4+1]=1;w[i*4]=1-k;w[i*4+1]=k}
   hg.setAttribute('skinIndex',new THREE.BufferAttribute(a,4));hg.setAttribute('skinWeight',new THREE.BufferAttribute(w,4));const hm=new THREE.SkinnedMesh(hg,cm);hm.name='jl_hair';hm.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-18,0),70);grp.add(hm);hm.bind(sk,new THREE.Matrix4())}}
 // cat-eye sunglasses: glossy black frames, gold hinges, brown-to-rose gradient lenses
 if(glB.isEmpty())glB.set(new THREE.Vector3(-9,5.5,11),new THREE.Vector3(9,10.5,13));const gc=glB.getCenter(new THREE.Vector3()),gs=glB.getSize(new THREE.Vector3());
 const lw=6.5,lh=4.5,fzz=Math.min(glB.max.z+.1,12.1),gy=gc.y+.2;
 const cat=(w,h)=>{const q=new THREE.Shape();q.moveTo(-w*.5,-h*.05);q.bezierCurveTo(-w*.5,-h*.52,w*.18,-h*.58,w*.42,-h*.26);q.bezierCurveTo(w*.6,0,w*.64,h*.46,w*.56,h*.6);q.bezierCurveTo(w*.3,h*.52,-w*.2,h*.42,-w*.45,h*.32);q.bezierCurveTo(-w*.56,h*.25,-w*.52,h*.05,-w*.5,-h*.05);return q};
 const lensT=canvasTex(64,128,(q,w,h)=>{const g2=q.createLinearGradient(0,0,0,h);g2.addColorStop(0,'#160b0a');g2.addColorStop(.55,'#45191d');g2.addColorStop(1,'#b45f6c');q.fillStyle=g2;q.fillRect(0,0,w,h)});
 const lensM=new THREE.MeshStandardMaterial({map:lensT,roughness:.05,metalness:.4,transparent:true,opacity:.97,envMapIntensity:1.1,side:THREE.DoubleSide}),frM=new THREE.MeshStandardMaterial({color:0x121012,roughness:.2,metalness:.15,side:THREE.DoubleSide});
 const shades=new THREE.Group();shades.name='jl_shades';const hinge=[];
 for(const s of [-1,1]){const L=new THREE.Group();const outer=cat(lw+.9,lh+.85);outer.holes.push(cat(lw,lh));const fg=new THREE.ExtrudeGeometry(outer,{depth:.5,bevelEnabled:true,bevelThickness:.14,bevelSize:.12,bevelSegments:2,curveSegments:24});fg.translate(0,0,-.3);L.add(new THREE.Mesh(fg,frM));
  const lg=new THREE.ShapeGeometry(cat(lw,lh),24);const pa=lg.attributes.position,uv=lg.attributes.uv;for(let i=0;i<pa.count;i++)uv.setXY(i,(pa.getX(i)+lw/2)/lw,(pa.getY(i)+lh/2)/lh);L.add(new THREE.Mesh(lg,lensM));
  const hn=new THREE.Mesh(new THREE.SphereGeometry(.32,8,6),goldM);hn.position.set(lw*.56,lh*.34,.1);L.add(hn);L.position.set(s*(1.2+lw*.5),gy,fzz);L.rotation.y=s*.2;if(s<0)L.scale.x=-1;shades.add(L);
  hinge.push(new THREE.Vector3(s*(1.2+lw*.5+lw*.56*Math.cos(.2)),gy+lh*.34,fzz-lw*.56*Math.sin(.2)))}
 {const br=new THREE.Mesh(new THREE.BoxGeometry(2.6,.45,.5),frM);br.position.set(0,gy+lh*.2,fzz+.1);shades.add(br)}
 for(const a of hinge){const b=new THREE.Vector3(Math.sign(a.x)*(eX+.4),gy+.9,1.6);const len=a.distanceTo(b);const t=new THREE.Mesh(new THREE.BoxGeometry(.34,.55,len),frM);t.position.copy(a).add(b).multiplyScalar(.5);t.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),b.clone().sub(a).normalize());shades.add(t)}
 hb.add(shades);
 {const hs=new THREE.Group(),dk=new THREE.MeshStandardMaterial({color:0x17161c,roughness:.45});const bd=new THREE.Mesh(new THREE.TorusGeometry(12.9,.75,8,40,PI),dk);bd.scale.y=(top+1.6-gy)/12.9;bd.position.set(0,gy,1.5);hs.add(bd);for(const a of[-1,1]){const c=new THREE.Mesh(new THREE.CylinderGeometry(3.3,3.3,2.4,20).rotateZ(PI/2),dk);c.position.set(a*12.8,gy-1.5,1.5);hs.add(c)}const bo=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,13,8),dk);bo.position.set(-10.6,gy-6.5,7);bo.rotation.set(1.15,0,.25);hs.add(bo);const mi=new THREE.Mesh(new THREE.SphereGeometry(.95,10,8),dk);mi.position.set(-9,gy-9.2,12.6);hs.add(mi);hs.name='jl_headset';hs.visible=false;hb.add(hs);J.extra.headset=hs}
 // the mortarboard (graduation only)
 {const capG=new THREE.Group();capG.name='jl_cap';const cmB=new THREE.MeshStandardMaterial({color:0x1d1512,roughness:.7});const crown=new THREE.Mesh(new THREE.CylinderGeometry(11.9,12.5,5.6,32),cmB);crown.position.set(0,top-1.0,2.4);capG.add(crown);
  const board=new THREE.Mesh(new THREE.BoxGeometry(31,1.1,31),cmB);board.position.set(0,top+2.1,2.4);capG.add(board);const bt=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,.6,12),goldM);bt.position.set(0,top+2.9,2.4);capG.add(bt);
  const cord=new THREE.Mesh(new THREE.BoxGeometry(14,.3,.3),goldM);cord.position.set(7,top+2.75,2.4);capG.add(cord);const tas=new THREE.Mesh(new THREE.CylinderGeometry(.5,1,9,8),goldM);tas.position.set(14.4,top-2.1,2.4);capG.add(tas);
  capG.rotation.x=-.1;capG.position.y=-2.7;capG.visible=false;capG.traverse(o=>{if(o.isMesh)o.castShadow=true});hb.add(capG);J.extra.cap=capG}
 // a dress skirt and a gown robe hung from the hips
 {const kd=J.kneeHip.y;J.extra.legs=buildLegs(J);{const b=new THREE.Mesh(new THREE.TorusGeometry(1,.06,10,56).rotateX(PI/2),new THREE.MeshStandardMaterial({color:0xd8b25a,metalness:.85,roughness:.28}));b.scale.set(8.3,11,7.1);b.position.set(0,5.4,2.45);b.name='jl_belt';b.visible=false;b.castShadow=true;J.B.Hips.add(b);J.extra.belt=b;}J.extra.skirt=hipShell(J,9,kd*.6,0,new THREE.MeshStandardMaterial({color:J.red.clone(),roughness:.42,side:THREE.DoubleSide}),'jl_skirt');
  J.extra.robe=buildRobe(J)}
 grp.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});hb.add(grp)}
/* ---------- the cast: eight background designs (four women, four men) and a fixed look for every named character.
   All of them share Julia's body, face and painting style; shape, hair, face, skin and clothes are drawn per design ---------- */
let CB=null;const CASTT={},FIGS={};
const sst=(a,b,u)=>{const t=Math.min(1,Math.max(0,(u-a)/(b-a)));return t*t*(3-2*t)};
const prof=(K,y)=>{let i=0;while(i<K.length-2&&y<K[i+1][0])i++;const A=K[i],B=K[i+1],t=clamp((y-A[0])/(B[0]-A[0]),0,1);return A.slice(1).map((v,c)=>v+(B[c+1]-v)*t)};
const S3=(r,g,b)=>new THREE.Color().setRGB(r/255,g/255,b/255,THREE.SRGBColorSpace);
// palettes are [top, inner, bottom, shoes]
const LOOKS={
 w1:{skin:[112,72,50],hair:'afro',hc:0x1c120e,brow:[34,22,18],lips:[132,62,62],iris:'#3a2216',hoops:2.1,top:'knit',fit:'wide',h:1.0,pal:[[0xe0a526,0xe0a526,0x7a3b22,0xf2ece0],[0x2f7f74,0x2f7f74,0x2a2c36,0x17161a],[0xd9c3e8,0xd9c3e8,0x3b4f7a,0xf2f2f2]]},
 w2:{skin:[228,188,156],hair:'bob',hc:0x15131a,brow:[38,30,30],lips:[196,84,88],iris:'#2c1b14',top:'blazer',fit:'slim',h:.97,pal:[[0xe0694f,0xf7f3ea,0x23252f,0x17161a],[0x27355c,0xe9eef6,0x27355c,0x17161a],[0x8fb8a8,0xffffff,0xe9dfcc,0xb07a4a]]},
 w3:{skin:[236,200,178],hair:'topknot',hc:0xa8481f,brow:[140,72,40],lips:[206,112,102],iris:'#3f6b4a',specs:'round',freckles:1,top:'turtle',fit:'straight',h:1.03,pal:[[0x3f6b46,0x3f6b46,0xd8c6a2,0x6b4226],[0x1f2530,0x1f2530,0x8a5a3a,0x17161a],[0xc9788c,0xc9788c,0x34405e,0xf2f2f2]]},
 w4:{skin:[170,118,84],hair:'braid',hc:0x1e1512,brow:[40,26,20],lips:[164,74,72],iris:'#3a2216',studs:1,top:'shirt',fit:'straight',h:.99,pal:[[0x1f8a93,0xffffff,0xf0e8da,0xb07a4a],[0xf0c9b8,0xffffff,0x5a2436,0x17161a],[0x6a5acd,0xffffff,0x20222c,0xf2f2f2]]},
 m1:{male:1,skin:[104,67,47],hair:'fade',hc:0x15100e,brow:[28,19,16],lips:[112,62,56],iris:'#2e1b12',beard:1,top:'knit',fit:'straight',h:1.1,pal:[[0xefe5d0,0xefe5d0,0x56603a,0x6b4226],[0x8a2f2f,0x8a2f2f,0x22252e,0xf2f2f2],[0x44688f,0x44688f,0xb9a27c,0x2a1d18]]},
 m2:{male:1,skin:[238,202,180],hair:'quiff',hc:0xb98a4e,brow:[150,108,64],lips:[198,124,112],iris:'#4a7396',specs:'square',stubble:[176,138,108],top:'shirt',fit:'slim',h:1.12,pal:[[0x8fb4e0,0xffffff,0x2c3550,0x6b4226],[0xf3efe6,0xffffff,0x6b5a44,0x2a1d18],[0xb7d3b0,0xffffff,0x23252f,0xf2f2f2]]},
 m3:{male:1,skin:[224,182,148],hair:'fringe',hc:0x121116,brow:[30,25,26],lips:[188,112,100],iris:'#251812',top:'bomber',fit:'slim',h:1.06,pal:[[0x2b2d33,0xf4f4f0,0x8d8f96,0xf2f2f2],[0x5b6b3c,0xf4f4f0,0x1c1d22,0x17161a],[0x7a2f45,0xe9e3d6,0x2c3550,0xf2f2f2]]},
 m4:{male:1,skin:[184,134,100],hair:'shag',hc:0x2b1a12,brow:[44,28,20],lips:[166,96,84],iris:'#4a2d1a',tache:1,top:'stripe',fit:'straight',h:1.08,pal:[[0xf4efe2,0xc2452f,0x31466e,0xf2f2f2],[0xf4efe2,0x1f2b48,0xa8875c,0x6b4226],[0xe9c85a,0x2b5a4a,0x23252f,0x17161a]]},
 // people with names
 bianca:{skin:[146,98,72],hair:'waves',hc:0x1a100d,brow:[34,20,16],lips:[172,28,44],iris:'#2c180f',drops:1,top:'blazer',fit:'wide',h:1.05,pal:[[0x6b1f3a,0x17141a,0x6b1f3a,0x17141a]]},
 sebastian:{male:1,skin:[226,186,158],hair:'swept',hc:0xc9c9cc,brow:[150,146,144],lips:[188,118,106],iris:'#5f7f97',beard:1,bc:0xb9b8b8,top:'blazer',fit:'slim',square:0xc9a24a,h:1.13,pal:[[0x1b2747,0xfbfbf8,0x1b2747,0x3a2216]]},
 dani:{skin:[202,152,116],hair:'crop',hc:0x33201a,brow:[48,30,24],lips:[178,92,84],iris:'#4a2d1a',studs:1,cans:1,top:'vest',fit:'cargo',h:.98,pal:[[0xf0b429,0x23252b,0x4e5a3a,0xb0562c]]},
 corinne:{skin:[240,208,190],hair:'chignon',hc:0xeadfbe,brow:[170,144,108],lips:[186,64,72],iris:'#6f8fa6',studs:1,top:'blazer',fit:'wide',h:1.06,pal:[[0xf3ecdd,0x141317,0xf3ecdd,0x141317]]},
 brother:{male:1,skin:[236,198,174],hair:'messy',hc:0x7d4f35,brow:[92,62,47],lips:[196,116,106],iris:'#6a4028',top:'hoodie',fit:'straight',h:1.08,pal:[[0x1f2c4d,0x1f2c4d,0x3a3d45,0xf2ece0]]},
 graham:{male:1,skin:[230,176,154],hair:'receding',hc:0x8a8580,brow:[120,112,106],lips:[184,108,98],iris:'#5c6b72',top:'suit',tie:0x8a1f2b,fit:'straight',wide:1.12,h:1.06,pal:[[0x6b6f78,0xf4f6fa,0x6b6f78,0x17161a]]},
 renata:{skin:[190,138,102],hair:'lowbun',hc:0x2a1712,brow:[46,28,22],lips:[176,52,62],iris:'#33200f',hoops:1.3,top:'blazer',fit:'slim',h:1.01,pal:[[0x146b4f,0xf2e8d6,0x1b1c22,0x17161a]]},
 owen:{male:1,skin:[128,84,60],hair:'bald',hc:0x15100e,brow:[36,24,20],lips:[126,70,62],iris:'#2e1b12',specs:'round',stubble:[84,56,42],top:'blazer',neck:'turtle',fit:'straight',h:1.1,pal:[[0xb98a54,0x17161a,0x2a2c34,0x3a2216]]}};
const WTR=[[0xf7f7f4,0xffffff,0x17181c,0x17161a]];LOOKS.srv1={...LOOKS.m3,top:'shirt',pal:WTR};LOOKS.srv2={...LOOKS.w2,top:'shirt',pal:WTR};LOOKS.srv3={...LOOKS.m1,top:'shirt',pal:WTR};
const WHO=[[/^Bianca/,'bianca'],[/^Sebastian/,'sebastian'],[/^Dani/,'dani'],[/^Corinne/,'corinne'],[/brother/i,'brother'],[/^Graham Pike/,'graham'],[/^Renata Soto/,'renata'],[/^Owen Hale/,'owen'],[/^Maya/,'w2'],[/^Priya/,'w4'],[/^Ama\b/,'w1'],[/^Theo/,'m2'],[/^Luis/,'m4'],[/^Lawyer/,'w3',1],[/^New PA/,'w4',2],[/^1st AD/,'m1',2],[/^Guard/,'m3',1],[/^Exec$/,'graham']];
const hash=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
/* who should play this person: named people always look like themselves; everyone else is one of the eight, and the same person every time */
function castOf(who,fem,used){who=(who||'').replace(/^(the|your) /,'');for(const [re,k,p] of WHO)if(re.test(who))return[k,p||0];const h=hash(who);let i=h%4;const g=fem?'w':'m';if(used)for(let t=0;t<4&&used.has(g+(i+1));t++)i=(i+1)%4;if(used)used.add(g+(i+1));return[g+(i+1),1+(h>>>4)%2]}

/* a map of Julia's painted surface: which body part each texel is on, and where it sits (centimetres, from the head joint) */
function castBase(){const J=JLD,m=J.m,g=m.geometry,N=1024,bones=m.skeleton.bones,bn=bones.map(b=>b.name.replace('mixamorig','')),H=bn.indexOf('Head'),P=g.attributes.position,uv=g.attributes.uv,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
 const HM=new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[H],m.bindMatrix),n=P.count,X=new Float32Array(n*3),v=new V3(),grp=new Uint8Array(n);
 const code=b=>/^(Hips|Spine)/.test(b)?1:/^Neck/.test(b)?7:/^Head/.test(b)?8:/(UpLeg|Leg)$/.test(b)?2:/(Shoulder|Arm)$/.test(b)?3:/Hand/.test(b)?4:5;
 for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(HM);X[i*3]=v.x;X[i*3+1]=v.y;X[i*3+2]=v.z;const w={};let b=0,k0=0;for(let k=0;k<4;k++){const c=code(bn[si.getComponent(i,k)]);w[c]=(w[c]||0)+sw.getComponent(i,k)}for(const c in w)if(w[c]>b){b=w[c];k0=+c}grp[i]=k0}
 const G=new Uint8Array(N*N),A=new Float32Array(N*N*3),I=g.index.array,fy=J.flipY;
 for(let t=0;t<I.length;t+=3){const q=[I[t],I[t+1],I[t+2]],c=q.map(i=>[uv.getX(i)*N-.5,(fy?1-uv.getY(i):uv.getY(i))*N-.5]),[a,b,d]=c,den=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1]);if(Math.abs(den)<1e-7)continue;const ex=Math.min(.5,.8/Math.sqrt(Math.abs(den))),gg=grp[q[0]]===grp[q[1]]?grp[q[0]]:grp[q[2]];
  for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1])-1)),y1=Math.min(N-1,Math.ceil(Math.max(a[1],b[1],d[1])+1));y<=y1;y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0])-1)),x1=Math.min(N-1,Math.ceil(Math.max(a[0],b[0],d[0])+1));x<=x1;x++){const l1=((b[1]-d[1])*(x-d[0])+(d[0]-b[0])*(y-d[1]))/den,l2=((d[1]-a[1])*(x-d[0])+(a[0]-d[0])*(y-d[1]))/den,l3=1-l1-l2;const mn=Math.min(l1,l2,l3);if(mn<-ex)continue;const o=y*N+x;if(mn<0&&G[o])continue;G[o]=gg;for(let k=0;k<3;k++)A[o*3+k]=l1*X[q[0]*3+k]+l2*X[q[1]*3+k]+l3*X[q[2]*3+k]}}
 for(let it=0;it<8;it++){const G2=G.slice();for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){const o=y*N+x;if(G2[o])continue;for(const d of [-1,1,-N,N])if(G2[o+d]){G[o]=G2[o+d];for(let k=0;k<3;k++)A[o*3+k]=A[(o+d)*3+k];break}}}
 const eyes=[];let under=null;bones[H].traverse(o=>{if(o.name==='jl_eye')eyes.push(o);if(o.name==='jl_under')under=o});for(const e of eyes)e.updateMatrix();
 const lipY=(player.obj.userData.lipY||[3.9])[0];
 return CB={N,G,A,X,grp,HM,HI:HM.clone().invert(),H,bn,binv:m.skeleton.boneInverses,lipY,eyes,under,strand:hairTex()}}
function hairTex(){const t=canvasTex(512,512,(q,w,h)=>{q.fillStyle='#b4b4b4';q.fillRect(0,0,w,h);for(let i=0;i<1500;i++){const X=Math.random()*w,d=Math.random()<.55;q.strokeStyle=d?`rgba(60,60,60,${.14+Math.random()*.26})`:`rgba(255,255,255,${.14+Math.random()*.3})`;q.lineWidth=.6+Math.random()*1.4;const y0=Math.random()*h*.6-h*.2,y1=y0+h*(.4+Math.random()*.7),k=Math.random()*8-4;q.beginPath();q.moveTo(X,y0);q.bezierCurveTo(X+k,y0+(y1-y0)*.35,X-k,y0+(y1-y0)*.7,X+k*.5,y1);q.stroke()}});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;return t}

/* beard, 0 to 1, over the lower face */
function beardAt(L,x,y,z){if(!L.beard&&!L.stubble&&!L.tache)return 0;const a=Math.abs(x),ly=CB.lipY;if(z<-1||y>9)return 0;
 const mo=sst(3.5,2.9,a)*sst(ly+.55,ly+.95,y)*sst(ly+2.3,ly+1.8,y)*sst(6,9,z);if(L.tache)return mo;
 const line=lerp(ly+1.6,8.6,sst(3.4,9.4,a)),side=sst(line+.5,line-.5,y)*sst(2.7,3.5,a),chin=sst(ly-1.05,ly-1.7,y);return Math.max(mo,side,chin)*sst(-4.6,-2.4,y)}
/* ---------- paint ---------- */
const CODE=(L,g,x,y,z)=>{ // 0 skin, 1 top, 2 inner, 3 bottom, 4 shoes, 5 sole, 6 lapel, 7 line, 8 belt, 9 tie, 10 pocket square, 11 gold
 const a=Math.abs(x),T=L.top,jac=T==='blazer'||T==='suit'||T==='bomber'||T==='vest';
 if(g===5||y<-126)return y<-133.6?5:y<-126.5||z>6?4:3;if(g===4)return 0;
 if(y<-60)return L.fit==='cargo'&&y<-78&&y>-92&&a>15?12:3;
 if(g===3&&a>13){if(L.gown)return 1;const end=T==='shirt'?(L.male?41:53.5):T==='stripe'?25:T==='vest'?24:53.5;if(a>end)return jac&&a<55.5&&T!=='vest'?2:0;if(T==='shirt'&&a>end-2.6)return 7;if(T==='vest')return a<13.5?1:2;if(T==='bomber'&&a>50)return 7;if(T==='stripe')return Math.floor(a/2.1)%2?2:1;return 1}
 if(g===8)return 0;
 const fr=z>1,open=L.gown?1.2:T==='shirt'?5.2:T==='stripe'||T==='knit'||T==='hoodie'||T==='vest'?1.6:L.neck==='turtle'||T==='turtle'?-9:T==='suit'?-.4:jac&&!L.male?5.5:3.8;
 if(T==='turtle'||(L.neck==='turtle')){if(y>-2.6)return 0;if(y>-7.3&&a<8)return L.neck==='turtle'?2:1}
 else{if(a<8&&y>-6.4+1.7*sst(4.5,7.5,a)-(fr?open*Math.exp(-((x/3.6)**2)):0))return 0}
 if(L.gown)return 1;
 if(y<-41.5&&!jac)return 3;if((T==='shirt'||T==='turtle')&&!L.male&&y<-33.2)return y>-35.4?8:3;if(T==='shirt'&&L.male&&y<-35)return y>-37.2?8:3;if(y<(jac&&T!=='bomber'&&T!=='vest'?(L.male?-50.5:-47):-44))return 3;
 if(jac){if(!fr)return y<-40?(T==='bomber'?7:1):1;if(T==='bomber'||T==='vest'){if(a<(T==='vest'?3.3:2.6))return y<-36?3:y<-34?8:2;if(a<(T==='vest'?3.8:3.2))return 7;if(T==='vest'&&((y<-17&&y>-22&&a>5.5&&a<10)||(y<-29&&y>-36&&a>4.6&&a<10.5)))return 7;return T==='bomber'&&y<-39?7:1}
  const V=y>-25?lerp(0,5.4,clamp((y+25)/17,0,1)):y<-30?(-30-y)*.16:0;if(a<V){if(T==='suit'&&y>-27&&a<.75+(-8-y)*.05)return 9;return y<-35?3:2}if(y>-25&&a<V+3.1*sst(-25,-21,y))return 6;if(y<-25.2&&y>-26.6&&Math.abs(x-.2)<.7)return 11;if(L.square&&x>5.2&&x<8.6&&y<-14.6&&y>-16.4)return 10;return a<V+.35?7:1}
 if(T==='shirt'){if(fr&&a<.2)return 7;if(fr&&a<.55&&Math.abs(((y%5)+5)%5-2.5)<.45)return 7;if(fr&&x>3.6&&x<8.2&&y<-15&&y>-15.7)return 7;return 1}
 if(T==='stripe')return Math.floor((y+100)/2.1)%2?2:1;if(T==='knit')return y<-39.6?7:1;if(T==='hoodie')return fr&&((y<-31&&y>-39.5&&Math.abs(a-(9.2+(y+31)*.28))<.35)||Math.abs(y+31)<.3&&a<9.2)||y<-39.8?7:1;return 1};
function castPaint(L,pal){const {N,G,A,lipY:ly}=CB,D=new Uint8Array(N*N*4),c=k=>{const q=new THREE.Color(k);return[q.r,q.g,q.b].map(v=>Math.round(THREE.MathUtils.clamp(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055,0,1)*255))};
 const [tp,inn,bt,sh]=pal.map(c),sc=(q,k)=>[q[0]*k,q[1]*k,q[2]*k],dk=q=>(q[0]+q[1]+q[2])/3<70?sc(q,1.3).map(v=>v+6):sc(q,.8),sole=(sh[0]+sh[1]+sh[2])/3>200?sc(sh,.86):(L.top==='blazer'||L.top==='suit')?sc(sh,.6):[238,234,226];
 const K=[L.skin,tp,inn,bt,sh,sole,dk(tp),sc(dk(tp),.9),[52,36,28],c(L.tie||0),c(L.square||0),[206,164,82],dk(bt)];const mx=(p,q,k)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k,p[2]+(q[2]-p[2])*k],bc=L.bc?c(L.bc):c(L.hc),SK=L.skin,bl=mx(SK,[200,84,74],.42);
 const KC=new Uint8Array(N*N);for(let i=0,n=N*N;i<n;i++)if(G[i])KC[i]=CODE(L,G[i],A[i*3],A[i*3+1],A[i*3+2]);
 for(let i=0,n=N*N;i<n;i++){const g=G[i];let q;const x=A[i*3],y=A[i*3+1],z=A[i*3+2],a=Math.abs(x);if(!g)q=SK;else{const k=KC[i];q=K[k];if(i>N&&i<n-N&&g!==8&&((KC[i-1]!==k&&G[i-1])||(KC[i+1]!==k&&G[i+1])||(KC[i-N]!==k&&G[i-N])||(KC[i+N]!==k&&G[i+N]))){const r=G[i+1]?3:-3,d=G[i+N]?N*3:-N*3,j=i*3;let a0=0,a1=0,a2=0;const ok=Math.abs(A[j+r]-x)+Math.abs(A[j+r+1]-y)+Math.abs(A[j+r+2]-z)<3,ok2=Math.abs(A[j+d]-x)+Math.abs(A[j+d+1]-y)+Math.abs(A[j+d+2]-z)<3;for(const s of [-.375,-.125,.125,.375])for(const t of [-.375,-.125,.125,.375]){const p=K[CODE(L,g,x+(ok?s*(A[j+r]-x):0)+(ok2?t*(A[j+d]-x):0),y+(ok?s*(A[j+r+1]-y):0)+(ok2?t*(A[j+d+1]-y):0),z+(ok?s*(A[j+r+2]-z):0)+(ok2?t*(A[j+d+2]-z):0))];a0+=p[0];a1+=p[1];a2+=p[2]}q=[a0/16,a1/16,a2/16]}
   if(!k&&(g===8||g===7)){q=mx(q,bl,(L.male?.2:.5)*Math.exp(-(((a-6)/2.4)**2+((y-4.6)/1.9)**2))*(z>2?1:0));
    if(L.freckles&&z>6&&y>4.4&&y<8.2&&a<7.5){const s=Math.sin(Math.floor(x*2.6)*127.1+Math.floor(y*2.6)*311.7)*43758.5;if(s-Math.floor(s)>.83&&Math.hypot((x*2.6)%1-(x<0?-.5:.5),(y*2.6)%1-.5)<.34)q=mx(q,[178,106,70],.5)}
    if(z>3&&a>1.5&&a<8.4){const t=(a-1.9)/6,yc=(L.male?13.5:13.95)+(L.male?.45:.75)*Math.sin(clamp(t,0,1)*PI*.72),th=(L.male?.92:.6)*(1-.55*Math.max(0,t))*sst(-.04,.12,t)*sst(1.04,.86,t);q=mx(q,L.brow,.92*sst(th+.22,th-.22,Math.abs(y-yc))*(th>.05?1:0))}
    const B=beardAt(L,x,y,z);if(B>0)q=mx(q,L.stubble||bc,B*(L.stubble?.55:.94));
    if(z>7&&a<3){const w=L.male?2.5:2.35,s=a/w;if(s<1){const e=Math.sqrt(1-s*s),up=(L.male?.45:.62)*Math.pow(1-s,.6)*(1-.28*Math.exp(-((a/.35)**2))),lo=(L.male?.62:.85)*e,dy=y-ly;q=mx(q,sc(L.lips,.93),.9*sst(up+.14,up-.14,dy)*sst(-.1,.04,dy));q=mx(q,mx(L.lips,[255,190,180],.12),.9*sst(-lo-.16,-lo+.14,dy)*sst(.1,-.04,dy));q=mx(q,sc(L.lips,.6),.75*sst(.16,.02,Math.abs(dy)))}}}}
  const o=i*4;D[o]=Math.min(255,q[0]);D[o+1]=Math.min(255,q[1]);D[o+2]=Math.min(255,q[2]);D[o+3]=255}
 let O=D,M=N;if(MOB){M=N>>1;O=new Uint8Array(M*M*4);for(let y=0;y<M;y++)for(let x=0;x<M;x++)for(let q=0;q<4;q++){const a=(y*2*N+x*2)*4+q;O[(y*M+x)*4+q]=(D[a]+D[a+4]+D[a+N*4]+D[a+N*4+4])>>2}}
 const t=new THREE.DataTexture(O,M,M,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.flipY=JLD.flipY;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=ANISO;t.needsUpdate=true;return t}

/* ---------- shape ---------- */
const FEMT=[[-6,8.3,-2.3,9.7],[-8,10,-4.4,7.6],[-12,10.4,-4.7,12.4],[-16,10.2,-4.4,14.1],[-20,9.9,-2.8,14],[-24,8.2,-2,11.8],[-28,7.2,-2.3,10],[-32,7.6,-3.7,9.6],[-36,9.5,-6,10.4],[-40,11.8,-7.5,10.7],[-44,13.3,-8.7,10.5],[-48,14.3,-8.5,10],[-52,14.8,-7.1,9.4],[-60,15.7,-6.4,9.2]],
 MALT=[[-6,8.6,-3,8],[-8,11,-5.2,8.6],[-12,13,-6.2,10.6],[-16,13,-6.2,11.2],[-20,12.3,-5.4,11],[-24,11.9,-4.9,10.6],[-28,11.6,-4.8,10.4],[-32,11.5,-5.1,10.2],[-36,11.6,-5.8,10],[-40,11.9,-6.4,9.8],[-44,12.3,-6.8,9.7],[-48,12.7,-6.9,9.5],[-52,13.5,-6.9,9.3],[-60,15.4,-6.4,9.2]];
const FIT={slim:[[-60,8.2],[-79,5.9],[-100,5],[-118,4.5],[-128,4.5]],straight:[[-60,8.4],[-79,7],[-100,6.6],[-118,6.5],[-128,6.6]],wide:[[-60,8.6],[-79,8.2],[-100,8.9],[-118,9.7],[-128,10]],cargo:[[-60,8.8],[-79,8],[-100,7.8],[-116,7],[-122,5.2],[-128,4.8]]};
function headShape(L,p){if(!L.male)return;const j=sst(9,2,p.y)*sst(-4,0,p.y);p.x*=1+.1*j;if(p.z>4)p.z+=.55*sst(2.5,0,p.y)*sst(-3.5,-.5,p.y)}
function castBody(L){const J=JLD,{X,grp,HI,bn}=CB,g=J.m.geometry.clone(),P=g.attributes.position,n=P.count,v=new V3(),legX=y=>lerp(6.6,10.5,clamp((-43-y)/82,0,1)),F=FIT[L.fit],w=L.wide||1,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
 for(let i=0;i<n;i++){v.set(X[i*3],X[i*3+1],X[i*3+2]);const s=Math.sign(v.x)||1,a=Math.abs(v.x),G=grp[i];
  if(G===8||G===7){if(L.male){const k=G===7?sst(1,-2,v.y):0;v.x*=1+.22*k;v.z=1.5+(v.z-1.5)*(1+.14*k);if(G===8)headShape(L,v)}}
  else if(G===3&&a>12||G===4){const k=L.male?1.42:1,q=G===4?1+(L.male?.22:0):1,sl=G===3?sst(12,17,a):1;const loose=(L.top==='knit'||L.top==='bomber'||L.top==='blazer'||L.top==='suit'||L.top==='hoodie'||(L.top==='shirt'&&a<(L.male?41:53)))&&G===3&&a<53.5?1.16:1;const f=G===4?q:1+(k*loose-1)*sl;v.y=-9.6+(v.y+9.6)*f;v.z=1.7+(v.z-1.7)*f}
  else if(v.y>-60&&G!==5){if(L.male||L.top==='knit'||L.top==='hoodie'){const A=prof(FEMT,v.y),B=L.male?prof(MALT,v.y):A.map((q,c)=>c===0?Math.max(q,10.6-.02*Math.abs(v.y+24)):c===1?Math.min(q,-4):Math.max(q,11.6)),in1=sst(14,10,a)*sst(-60,-52,v.y)*sst(-3,-8,v.y)+(a>=10&&v.y<-30?1:0);const k=Math.min(1,in1);const x2=a*B[0]/A[0]*w,m1=(A[1]+A[2])/2,m2=(B[1]+B[2])/2,h1=(A[2]-A[1])/2,h2=(B[2]-B[1])/2;if(L.male&&v.y<-8.5&&v.y>-56){const u=a/A[0],q=(v.z-m1)/h1,d=Math.hypot(u,q)||1,e=2/2.5,cu=u/d,cq=q/d,kk=k*sst(-8.5,-12,v.y)*sst(-56,-50,v.y)*sst(.45,.7,d);v.x=s*lerp(lerp(a,x2,k),B[0]*w*Math.pow(cu,e),kk);v.z=lerp(lerp(v.z,m2+(v.z-m1)*h2/h1,k),m2+h2*(w>1&&cq>0?1.16:1)*Math.sign(cq)*Math.pow(Math.abs(cq),e),kk)}else{v.x=s*lerp(a,x2,k);v.z=lerp(v.z,m2+(v.z-m1)*h2/h1,k)}}}
  if(v.y<-58&&v.y>-127.5&&(G===2||G===5)){const ax=s*legX(v.y),az=1.9,dx=v.x-ax,dz=v.z-az,d=Math.hypot(dx,dz)||1,R=prof(F,v.y)[0]*(G===5&&v.y<-124?.96:1),k=sst(-58,-68,v.y)*(G===5?sst(-127.5,-124,v.y):1);const r=lerp(d,R,k);v.x=ax+dx/d*r;v.z=az+dz/d*r;if(k>.5&&v.x*s<.6)v.x=s*.6}
  v.applyMatrix4(HI);P.setXYZ(i,v.x,v.y,v.z)}
 smoothNormals(g);if(g.attributes.tangent)g.deleteAttribute('tangent');return g}
function smoothNormals(g){const P=g.attributes.position,I=g.index.array,O=CB.X,key=new Map(),rep=new Int32Array(P.count),A=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const k=O[i*3].toFixed(3)+','+O[i*3+1].toFixed(3)+','+O[i*3+2].toFixed(3);if(!key.has(k))key.set(k,i);rep[i]=key.get(k)}
 const a=new V3(),b=new V3(),c=new V3();for(let t=0;t<I.length;t+=3){a.fromBufferAttribute(P,I[t]);b.fromBufferAttribute(P,I[t+1]).sub(a);c.fromBufferAttribute(P,I[t+2]).sub(a);b.cross(c);for(let k=0;k<3;k++){const r=rep[I[t+k]]*3;A[r]+=b.x;A[r+1]+=b.y;A[r+2]+=b.z}}
 const Nn=g.attributes.normal;for(let i=0;i<P.count;i++){const r=rep[i]*3,l=Math.hypot(A[r],A[r+1],A[r+2])||1;Nn.setXYZ(i,A[r]/l,A[r+1]/l,A[r+2]/l)}}

/* ---------- small solid parts, merged into one coloured mesh per bone ---------- */
function Parts(){const l=[];const add=(g,col,f)=>{g=g.index?g.toNonIndexed():g;for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);const n=g.attributes.position.count,a=new Float32Array(n*3),c=new THREE.Color(),b=col instanceof THREE.Color?col:new THREE.Color(col),p=g.attributes.position;for(let i=0;i<n;i++){c.copy(b);if(f)f(c,p.getX(i),p.getY(i),p.getZ(i));a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));l.push(g);return g};return{add,l,mesh:mat=>l.length?new THREE.Mesh(mergeGeometries(l),mat):null}}
const castM={};const CM=()=>castM.v||(castM.v=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,side:THREE.DoubleSide}));
const skullP=(d,off)=>new V3(d.x*(11.1+off),10.4+d.y*((d.y>0?13:12)+off),.5+d.z*((d.z>0?10.9:11.1)+off));
const dirAE=(a,e)=>new V3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e));
/* the edge of the hair, as an angle up from the middle of the head, going round from the face to the nape */
const EDGE=[[0,41],[28,40],[46,34],[60,16],[67,-8],[74,-22],[80,-14],[88,6],[100,4],[108,-22],[124,-44],[180,-56]];
const edgeAt=(a,T)=>{const d=Math.abs(a)/D2R;let i=0;while(i<T.length-2&&d>T[i+1][0])i++;const A=T[i],B=T[i+1];return lerp(A[1],B[1],sst(A[0],B[0],d))*D2R};const D2R=PI/180;
const n3=(x,y,z)=>{const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s)};
const vn=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-X),v=f(y-Y),w=f(z-Z);const L=(a,b,t)=>a+(b-a)*t;return L(L(L(n3(X,Y,Z),n3(X+1,Y,Z),u),L(n3(X,Y+1,Z),n3(X+1,Y+1,Z),u),v),L(L(n3(X,Y,Z+1),n3(X+1,Y,Z+1),u),L(n3(X,Y+1,Z+1),n3(X+1,Y+1,Z+1),u),v),w)};
function cap(o){const NA=o.na||96,NT=o.nt||30,pos=[],uv=[],idx=[],E=o.edge||EDGE,pole=(o.pole||new V3(0,1,0)).clone().normalize();for(let j=0;j<=NT;j++)for(let i=0;i<=NA;i++){const a=i/NA*PI*2-PI,t=j/NT,ed=dirAE(a,edgeAt(a,E)),w=Math.acos(clamp(pole.dot(ed),-1,1)),sw=Math.sin(w)||1,d=pole.clone().multiplyScalar(Math.sin((1-t)*w)/sw).addScaledVector(ed,Math.sin(t*w)/sw).normalize();
   const th=o.th(a,t,d),q=skullP(d,-.5+(th+.5)*Math.pow(sst(1.001,o.lip||.86,t),.6));if(o.mod)o.mod(q,a,t,d);pos.push(q.x,q.y,q.z);uv.push((a+PI)/PI*2*(o.us||1),1-t*(o.vs||.8))}
 for(let j=0;j<NT;j++)for(let i=0;i<NA;i++){const a=j*(NA+1)+i,b=a+NA+1;idx.push(a,b,a+1,b,b+1,a+1)}return geoOf(pos,uv,idx,NA,NT)}
function geoOf(pos,uv,idx,NA,NT){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();if(NA){const n=g.attributes.normal;for(let j=0;j<=NT;j++){const a=j*(NA+1),b=a+NA,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l)}}return g}
/* hair that hangs: from the side of the head round the back, down to a hem */
function fall(o){const NA=o.na||84,NT=26,pos=[],uv=[],idx=[],a0=o.a0*D2R;for(let j=0;j<=NT;j++)for(let i=0;i<=NA;i++){const f=i/NA,a=a0+(2*PI-2*a0)*f,t=j/NT,c=Math.cos(a),s=Math.sin(a),y0=o.y0??13,y=lerp(y0,o.end(Math.abs(Math.atan2(s,c))/D2R),t),yy=clamp((y-10.4)/(y>10.4?13:12),-1,1),r=y>7?Math.sqrt(Math.max(0,1-yy*yy)):Math.sqrt(1-Math.pow(-3.4/12,2));const b=o.r(t,a);let x=s*(11.1*r+b),z=.5+c*(11*r+b);const lk=o.lock?o.lock(f*(o.nl||14),t):0;x+=s*lk;z+=c*lk;const ed=Math.min(1,Math.min(f,1-f)*18);if(o.tuck)x-=s*(1-ed)*.4;pos.push(x,y,z);uv.push(f*4,1-t*.8)}
 for(let j=0;j<NT;j++)for(let i=0;i<NA;i++){const a=j*(NA+1)+i,b=a+NA+1;idx.push(a,b,a+1,b,b+1,a+1)}return geoOf(pos,uv,idx)}
const ball=(x,y,z,rx,ry,rz,bump=0,k=.5)=>{const g=new THREE.SphereGeometry(1,32,24),p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),b=1+bump*(vn(X*k*8+9,Y*k*8+9,Z*k*8+9)-.5);p.setXYZ(i,x+X*rx*b,y+Y*ry*b,z+Z*rz*b)}g.computeVertexNormals();return g};
const curl=(amp,fq)=>(a,t,d)=>amp*Math.pow(Math.abs(Math.sin(vn(d.x*fq+7,d.y*fq+7,d.z*fq+7)*PI*1.6)),.8);
const HAIR={
 afro:()=>{const c=curl(1.5,9),e=EDGE.map(([a,v])=>[a,v]);return[cap({na:150,nt:56,edge:e,lip:.8,th:(a,t,d)=>5.6+2*Math.max(0,d.y)-1.6*Math.max(0,d.z)*(1-Math.max(0,d.y))+c(a,t,d)})]},
 bob:()=>[cap({th:(a,t,d)=>1.5+.5*d.y}),fall({a0:57,y0:15,end:()=>-3.4,r:(t)=>1.3+1.3*Math.sin(t*PI*.75)-.5*sst(.8,1,t),lock:(f,t)=>.22*Math.sin(f*PI*2)*t}),bangs(46,12.6,1.5)],
 topknot:()=>[cap({th:(a,t,d)=>.75+.12*Math.sin(a*26)*t}),ball(0,27,-2.4,5,4.6,5,.22,.45),new THREE.TorusGeometry(2.6,.8,10,24).rotateX(PI/2).translate(0,23.6,-2.2)],
 braid:()=>[cap({th:(a,t,d)=>.9+.35*sst(.02,.2,Math.abs(d.x))-.1,mod:(q,a,t,d)=>{if(Math.abs(d.x)<.05&&d.y>.3&&d.z>-.3)q.y-=.35}}),...braid()],
 fade:()=>[cap({na:120,nt:40,lip:.97,th:(a,t,d)=>.15+1.9*sst(.25,.62,d.y)+curl(.45,14)(a,t,d)*sst(.2,.6,d.y)})],
 quiff:()=>[cap({na:110,nt:36,lip:.93,th:(a,t,d)=>.35+1.1*sst(.1,.5,d.y)+3.2*sst(.2,.75,d.z)*sst(.35,.75,d.y)+.25*Math.sin((d.x+.4*d.z)*24),mod:(q,a,t,d)=>{const k=sst(.3,.8,d.z)*sst(.4,.7,d.y);q.x+=1.4*k;q.z+=.5*k}})],
 fringe:()=>[cap({na:110,nt:34,lip:.95,th:(a,t,d)=>.8+1.5*sst(0,.6,d.y)+.35*Math.sin(a*13+t*5)*sst(-.2,.5,d.y)}),bangs(40,14.4,2,1.1)],
 shag:()=>{const c=curl(1,7);return[cap({na:130,nt:44,lip:.9,th:(a,t,d)=>1.9+c(a,t,d)}),fall({a0:70,y0:13,na:110,end:d=>lerp(-1,-4,sst(70,130,d)),r:(t,a)=>1.9+1.2*Math.sin(t*PI)+.7*Math.sin(a*19+t*9),lock:(f,t)=>.6*Math.abs(Math.sin(f*PI))*t})]},
 waves:()=>{const r=(t,a)=>2.2+3.4*Math.sin(Math.min(1,t*1.05)*PI*.62)+.8*Math.sin(t*13+Math.cos(a)*2);return[cap({na:120,nt:36,pole:new V3(-.38,.92,.1),th:(a,t,d)=>2+.4*Math.sin(t*9)+.9*Math.max(0,d.x)*sst(0,.5,d.y)}),fall({a0:60,y0:15.5,na:120,nl:16,end:d=>lerp(-6.4,-10.5,sst(60,140,d)),r,lock:(f,t)=>.55*Math.sin(f*PI*2)*t})]},
 swept:()=>[cap({na:120,nt:36,lip:.94,edge:EDGE.map(([a,v])=>[a,a<50?v+4:v]),th:(a,t,d)=>.4+1.7*sst(0,.65,d.y)+.9*sst(.2,.7,d.z)*sst(.4,.8,d.y)+.2*Math.sin(d.x*34)*sst(.1,.4,d.y)})],
 crop:()=>{const c=curl(1.5,8);return[cap({na:140,nt:48,lip:.93,th:(a,t,d)=>.25+sst(.1,.5,d.y+.25*d.x)*(2.4+c(a,t,d)),mod:(q,a,t,d)=>{q.x-=1.6*sst(.45,.9,d.y)}}),bangs(26,15.2,2.6,1.6,1)]},
 chignon:()=>[cap({pole:new V3(.4,.9,.1),th:(a,t,d)=>1+.3*sst(.2,.7,d.z)+.08*Math.sin(a*22)}),ball(0,3.6,-13.4,5.4,4.6,3.8,.1,.3),new THREE.TorusGeometry(3.3,1.1,10,28).translate(0,3.6,-15)],
 messy:()=>[cap({na:130,nt:40,lip:.95,th:(a,t,d)=>.6+1.8*sst(0,.6,d.y)+1.1*vn(d.x*5+3,d.y*5,d.z*5)*sst(.1,.6,d.y)+.3*Math.sin(d.x*22+d.z*7)}),bangs(30,16.2,1.8,1.5)],
 receding:()=>[cap({lip:.95,edge:[[0,62],[14,66],[30,58],[44,44],[58,22],[67,-4],[74,-18],[80,-12],[88,6],[100,4],[108,-22],[124,-44],[180,-56]],th:(a,t,d)=>.35+.45*sst(.2,.8,d.y)+.1*Math.sin(d.x*30)})],
 lowbun:()=>[cap({th:(a,t,d)=>.85+.25*sst(.02,.2,Math.abs(d.x)),mod:(q,a,t,d)=>{if(Math.abs(d.x)<.05&&d.y>.3)q.y-=.35}}),ball(0,.6,-12.6,4.4,4,3.6,.08,.3)],
 bald:()=>[]};
/* a fringe across the forehead */
function bangs(w,y1,th,jag=.35,side=0){const NA=44,NT=12,pos=[],uv=[],idx=[],W=w*D2R;for(let j=0;j<=NT;j++)for(let i=0;i<=NA;i++){const f=i/NA,a=(f*2-1)*W,t=j/NT,e0=62*D2R,yE=y1+jag*Math.abs(Math.sin(f*17+side))+(side?f*2:0)+.9*Math.pow(Math.abs(f*2-1),3),e1=Math.asin(clamp((yE-10.4)/13,-.9,.9)),e=lerp(e0,e1,t),q=skullP(dirAE(a*(1+.12*t*side),e),th*(.95-.45*t*t));pos.push(q.x,q.y,q.z+.35*Math.sin(t*PI));uv.push(f*1.4,1-t*.6)}for(let j=0;j<NT;j++)for(let i=0;i<NA;i++){const a=j*(NA+1)+i,b=a+NA+1;idx.push(a,b,a+1,b,b+1,a+1)}return geoOf(pos,uv,idx)}
function braid(){const o=[],P=[[0,3,-11.4],[3.6,-2,-11],[8.6,-5.5,-6.6],[10.6,-7.5,1],[9.6,-12,8.5],[8.4,-18,12.6],[7.8,-25,13.2],[7.6,-31,12.4]].map(p=>new V3(...p)),c=new THREE.CatmullRomCurve3(P);for(let i=0;i<=19;i++){const t=i/19,p=c.getPoint(t),r=2.5-.9*t,T=c.getTangent(t);const g=new THREE.SphereGeometry(1,14,10).scale(r*.8,r*.95,r*.62).rotateZ(i%2?.55:-.55).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0,-1,0),T)).translate(p.x+(i%2?.5:-.5),p.y,p.z);o.push(g)}const t=c.getPoint(1);o.push(new THREE.ConeGeometry(1.5,3.6,12).rotateX(PI).translate(t.x,t.y-2,t.z));return o}

/* a mirrored part needs its triangles turned round again */
function turn(g,M){if(M.determinant()>=0)return g;for(const k in g.attributes){const a=g.attributes[k].array;for(let i=0;i<a.length;i+=9)for(let q=0;q<3;q++){const t=a[i+3+q];a[i+3+q]=a[i+6+q];a[i+6+q]=t}}return g}
function castHead(L){const H=Parts(),sk=S3(...L.skin),v=new V3(),hc=new THREE.Color(L.bc||L.hc),st=L.stubble&&S3(...L.stubble);
 // the skin past the face edge, and a closed skull behind it
 const bd=(c,x,y,z)=>{const b=beardAt(L,x,y,z);if(b>0)c.lerp(st||hc,b*(st?.55:.94))};
 {const g=CB.under.geometry.clone(),p=g.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);headShape(L,v);p.setXYZ(i,v.x,v.y,v.z)}H.add(g,sk,bd)}
 {const g=new THREE.SphereGeometry(1,44,32),p=g.attributes.position,I=g.index.array,k=[];for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const q=skullP(v,-.62);p.setXYZ(i,q.x,q.y,q.z)}for(let t=0;t<I.length;t+=3){const z=(p.getZ(I[t])+p.getZ(I[t+1])+p.getZ(I[t+2]))/3;if(z<2.4)k.push(I[t],I[t+1],I[t+2])}g.setIndex(k);H.add(g,sk)}
 // ears
 if(!/bob|waves|shag|afro/.test(L.hair))for(const s of [-1,1]){const e=new THREE.SphereGeometry(1,20,16).scale(.85,2.75,1.75).rotateX(-.18).rotateY(s*.35).translate(s*11.15,7.7,-.4);H.add(e,sk);H.add(new THREE.TorusGeometry(1,.22,8,20).scale(1.15,1.95,.7).rotateY(PI/2+s*.35).rotateX(-.18).translate(s*11.75,7.9,-.2),sk);H.add(new THREE.SphereGeometry(1,12,10).scale(.35,1.15,.7).rotateY(s*.35).translate(s*11.85,7.4,0),sk.clone().multiplyScalar(.62))}
 // eyes: a fine grid, so the iris is drawn by vertex colour
 const iris=new THREE.Color(L.iris),wh=S3(244,239,233),ink=S3(20,12,9),lash=S3(...(L.male?L.brow.map(q=>q*.8):[26,17,14]));
 for(const E of CB.eyes){const M=E.matrix.clone();if(L.male)M.multiply(new THREE.Matrix4().makeScale(.94,.82,1));const pos=[],idx=[],NX2=44,NY2=20,U=x=>x<.5?-.1+1.32*Math.sin(clamp((x+2)/2.5,0,1)*PI/2)**1.0:lerp(1.22,.25,Math.pow((x-.5)/1.55,1.7)),Lo=x=>-.95*Math.sqrt(Math.max(0,1-((x+.1)/2.12)**2))*.98+(x>0?.25*(x/2.05)**2:-.1*(x/2)**2);
  for(let j=0;j<=NY2;j++)for(let i=0;i<=NX2;i++){const x=-2+4.05*i/NX2,y=lerp(Math.min(Lo(x),U(x)),U(x),j/NY2);pos.push(x,y,.3-.07*x*x)}for(let j=0;j<NY2;j++)for(let i=0;i<NX2;i++){const a=j*(NX2+1)+i,b=a+1,c=a+NX2+1;idx.push(a,b,c,b,c+1,c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const tc=new THREE.Color();H.add(g,wh,(c,x,y)=>{const d=Math.hypot(x,y-.1),h=Math.hypot(x+.3,y-.5);if(h<.2)c.set(0xffffff);else if(d<.46)c.copy(ink);else if(d<1)c.copy(tc.copy(iris).lerp(ink,d>.88?.6:0));});turn(H.l[H.l.length-1].applyMatrix4(M),M);
  const pts=[[-2,-.1],[-1.2,.82],[-.2,1.2],[.8,1.14],[1.6,.78],[L.male?2.05:2.35,L.male?.3:.5]].map(([x,y])=>new V3(x,y,.42-.07*x*x));const lg=H.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),18,L.male?.085:.13,5),lash);turn(lg.applyMatrix4(M),M)}
 if(L.beard||L.tache)H.add(beardGeo(L),hc);
 if(L.specs){const fr=L.specs==='round'?S3(120,74,38):S3(24,22,28),z=12.9;for(const s of [-1,1]){let g;if(L.specs==='round')g=new THREE.TorusGeometry(3.15,.26,8,36);else{const q=(w,h,r)=>{const p=new THREE.Shape();p.moveTo(-w+r,-h);p.lineTo(w-r,-h);p.quadraticCurveTo(w,-h,w,-h+r);p.lineTo(w,h-r);p.quadraticCurveTo(w,h,w-r,h);p.lineTo(-w+r,h);p.quadraticCurveTo(-w,h,-w,h-r);p.lineTo(-w,-h+r);p.quadraticCurveTo(-w,-h,-w+r,-h);return p},o=q(3.5,2.5,1);o.holes.push(q(3,2,.8));g=new THREE.ExtrudeGeometry(o,{depth:.45,bevelEnabled:false,curveSegments:8})}H.add(g.rotateY(s*.16).translate(s*4.55,8.5,z-.35),fr);const a=new V3(s*7.75,9.3,z-.8),b=new V3(s*11.6,9.2,.2),m=a.clone().lerp(b,.4);m.x=s*10.9;H.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,m,b),10,.22,6),fr)}H.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V3(-1.4,9,z+.1),new V3(0,9.8,z+.4),new V3(1.4,9,z+.1)),8,.22,6),fr)}
 const gold=S3(222,178,84);for(const s of [-1,1]){if(L.hoops)H.add(new THREE.TorusGeometry(L.hoops,.24,8,28).rotateY(PI/2+.3*s).translate(s*(L.hair==='afro'?12.1:11.6),4.6-L.hoops,.3),gold);if(L.studs)H.add(new THREE.SphereGeometry(.5,10,8).translate(s*11.9,5.2,.2),gold);if(L.drops)H.add(new THREE.SphereGeometry(1,10,8).scale(.5,1.6,.5).translate(s*12.4,1.6,4.4),gold)}
 return H.mesh(CM())}
/* the beard is the face's own surface, lifted a little */
function beardGeo(L){const {X,grp}=CB,I=JLD.m.geometry.index.array,pos=[],v=new V3(),C=new V3(0,5,2);for(let t=0;t<I.length;t+=3){const q=[I[t],I[t+1],I[t+2]];if(q.some(i=>grp[i]!==8))continue;const b=q.map(i=>beardAt(L,X[i*3],X[i*3+1],X[i*3+2]));if(Math.min(...b)<.02)continue;q.forEach((i,k)=>{v.set(X[i*3],X[i*3+1],X[i*3+2]);headShape(L,v);const d=v.clone().sub(C).normalize();v.addScaledVector(d,(L.tache?.55:.75)*b[k]-.08);pos.push(v.x,v.y,v.z)})}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
/* collars, jacket hems, hoods, ties: returned per bone, in head-joint space */
function castWear(L,pal){const o={Neck:Parts(),Spine2:Parts(),Hips:Parts()},[tp,inn,bt]=pal.map(k=>new THREE.Color(k)),nr=L.male?7.2:5.9,T=L.top,jac=T==='blazer'||T==='suit';
 const ring=(y0,y1,r0,r1,gap,zc,tilt,n=40)=>{const pos=[],idx=[];for(let j=0;j<=3;j++)for(let i=0;i<=n;i++){const a=gap+(2*PI-2*gap)*i/n,t=j/3,r=lerp(r0,r1,t),y=lerp(y0,y1,t)-tilt*Math.max(0,Math.cos(a));pos.push(Math.sin(a)*r,y,zc+Math.cos(a)*r*.95)}for(let j=0;j<3;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g};
 if(T==='turtle'||L.neck==='turtle'){const c=T==='turtle'?tp:inn;o.Neck.add(new THREE.TorusGeometry(nr*.93,1.15,10,32).rotateX(PI/2).translate(0,-4.4,1.4),c);o.Neck.add(new THREE.TorusGeometry(nr,1.1,10,32).rotateX(PI/2).translate(0,-6,1.4),c)}
 if(T==='shirt'||T==='suit'||(T==='blazer'&&L.male&&!L.neck)){const c=T==='shirt'?tp.clone().multiplyScalar(.92):inn;o.Spine2.add(ring(-3.2,-7,nr*.95,nr*1.32,T==='suit'?.16:.34,1.5,2.2),c)}
 if(jac&&!(L.neck&&0))o.Spine2.add(ring(-4.8,-8,nr*1.12,nr*1.5,1.15,1,1.6),tp.clone().multiplyScalar(.86));
 if(T==='bomber'||T==='vest')o.Spine2.add(ring(-4.6,-8,nr*1.12,nr*1.4,.5,1.3,2.2),tp.clone().multiplyScalar(.78));
 if(T==='hoodie'){o.Spine2.add(new THREE.TorusGeometry(nr*1.25,1.9,12,32).rotateX(PI/2-.3).scale(1.1,1,1).translate(0,-7.2,.2),tp.clone().multiplyScalar(.88));o.Spine2.add(new THREE.SphereGeometry(1,20,14).scale(8.6,6.2,3.4).translate(0,-11,-7.2),tp.clone().multiplyScalar(.88));for(const s of [-1,1])o.Spine2.add(new THREE.CylinderGeometry(.28,.28,7,6).rotateX(-.1).translate(s*2.6,-13.6,11.9),0xf2f0ea)}
 if(T==='suit')o.Spine2.add(new THREE.ConeGeometry(1.5,2.4,4).rotateX(PI).scale(1,1,.6).translate(0,-8.3,9.8),L.tie);
 if(jac||T==='vest'){// the jacket below the waist, open at the front
  const M=L.male?MALT:FEMT,w=L.wide||1,n=56,nj=10,pos=[],idx=[],y0=-31,y1=jac?(L.male?-52:-47):-41;for(let j=0;j<=nj;j++){const t=j/nj,y=lerp(y0,y1,t),[X,b,f]=prof(M,y),m=(b+f)/2,h=(f-b)/2,gap=lerp(.12,jac?.34:.3,t),of=lerp(.15,L.male?2.1:2.7,Math.pow(t,.7));for(let i=0;i<=n;i++){const a=gap+(2*PI-2*gap)*i/n;pos.push(Math.sin(a)*(X*w+of),y+(jac?.9*t*Math.cos(a):0),m+Math.cos(a)*(h*(w>1?1.06:1)+of))}}for(let j=0;j<nj;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();o.Hips.add(g,tp)}
 if(L.cans){const k=S3(26,26,30);o.Neck.add(new THREE.TorusGeometry(7.4,.7,8,32,PI*1.3).rotateZ(-PI*.15-PI/2+PI/2).rotateX(PI/2).rotateY(PI).translate(0,-4.4,1.6),k);for(const s of [-1,1])o.Neck.add(new THREE.CylinderGeometry(2.5,2.5,1.7,18).rotateZ(PI/2).rotateY(s*-.5).translate(s*6.6,-6.2,7.4),k);o.Hips.add(new THREE.BoxGeometry(3,6,1.8).translate(13.8,-36,2.4),k);o.Hips.add(new THREE.CylinderGeometry(.3,.3,5,6).translate(14.6,-31,2.4),k)}
 return o}

function castTemplate(k,pi,gown){const id=k+pi+(gown?'g':'');if(CASTT[id])return CASTT[id];if(!CB)castBase();const L=gown?{...LOOKS[k],gown:1,top:'gown',fit:'straight',cans:0,neck:null}:LOOKS[k],pal=gown?[0x3e261b,0x3e261b,0x221c1b,0x17161a]:LOOKS[k].pal[pi%LOOKS[k].pal.length];
 const S=CASTT['_'+k]||(CASTT['_'+k]={});if(!S.head){S.head=castHead(LOOKS[k]);const hg=HAIR[L.hair]();if(hg.length){const hm=castM[L.hc]||(castM[L.hc]=new THREE.MeshStandardMaterial({map:CB.strand,color:new THREE.Color(L.hc).multiplyScalar(1.9),roughness:.55,side:THREE.DoubleSide}));const pr=L.hair==='braid'?[hg.slice(0,1),hg.slice(1)]:[hg];S.hair=pr.map(q=>new THREE.Mesh(q.length>1?mergeGeometries(q.map(g=>g.index?g.toNonIndexed():g).map(g=>{for(const n of Object.keys(g.attributes))if(!/^(position|normal|uv)$/.test(n))g.deleteAttribute(n);return g})):q[0],hm))}}
 const gk=gown?'bodyG':'body';if(!S[gk])S[gk]=castBody(L);
 const o=SkeletonUtils.clone(player.obj);o.position.set(0,0,0);o.rotation.set(0,0,0);o.userData={};o.visible=true;{const rm=[];o.traverse(c=>{if(/^(jl_|juliaHair)/.test(c.name))rm.push(c)});rm.forEach(c=>c.parent&&c.parent.remove(c))}
 let sm=null;const B={};o.traverse(c=>{if(c.isSkinnedMesh)sm=c;if(c.isBone)B[c.name.replace('mixamorig','')]=c});
 sm.geometry=S[gk];sm.visible=true;sm.material=new THREE.MeshStandardMaterial({map:castPaint(L,pal),roughness:.72});sm.frustumCulled=false;
 const put=(bone,mesh)=>{const i=CB.bn.indexOf(bone),M=new THREE.Matrix4().multiplyMatrices(CB.binv[i],new THREE.Matrix4().copy(CB.binv[CB.H]).invert());const q=mesh.clone();q.applyMatrix4(M);q.castShadow=q.receiveShadow=true;q.frustumCulled=false;B[bone].add(q)};
 put('Head',S.head);if(S.hair){put('Head',S.hair[0]);if(S.hair[1])put('Spine2',S.hair[1])}
 if(gown){for(const [bn,r] of JLD.extra.robe){const rb=r.clone();rb.visible=true;if(L.male){rb.scale.x*=/Spine2|Hips/.test(bn)?1.12:1.1;if(!/Spine2|Hips/.test(bn))rb.scale.z*=1.1}B[bn].add(rb)}const c=JLD.extra.cap.clone();c.visible=true;c.position.y+=L.hair==='afro'?4.5:L.hair==='topknot'?1:L.hair==='quiff'?1.2:.4;c.scale.x*=1.04;c.scale.z*=1.04;B.Head.add(c)}
 else{const W=castWear(L,pal);for(const bn in W){const q=W[bn].mesh(CM());if(q)put(bn,q)}}
 if(L.male){for(const s of ['Left','Right'])B[s+'Arm'].position.y+=3.1*(L.wide||1);B.Head.scale.multiplyScalar(.95)}
 o.scale.multiplyScalar(L.h);return CASTT[id]=o}
/* a person: figures are kept and reused once nobody is using them */
function figure(k,pi=0,gown=false){const id=k+'|'+(pi%LOOKS[k].pal.length)+(gown?'g':''),L=FIGS[id]||(FIGS[id]=[]);let f=L.find(o=>!o.userData.held);if(!f){f=SkeletonUtils.clone(castTemplate(k,pi%LOOKS[k].pal.length,gown));f.userData={look:k,pal:pi};f.userData.r=rig(f,CASTCLIPS);scene.add(f);L.push(f)}f.userData.held=true;f.visible=false;f.userData.r.play('idle',0);return f}
function letGo(f){if(f){f.visible=false;f.userData.held=false}}
let CASTCLIPS=null;
/* ================= enter / leave ================= */
let dark=false;const fade=(on)=>new Promise(r=>{if(dark===on)return r();dark=on;$('#fade').style.opacity=on?1:0;setTimeout(r,on?460:120)});
async function enter(id){if(id.startsWith('portal:')){goPortal(PORTALS[+id.slice(7)]);return}if(id.startsWith('filler:')){talkFiller(fillers[+id.slice(7)]);return}if(id.startsWith('server:')){const sv=servers[+id.slice(7)];talkFiller({o:sv.o,x:sv.o.position.x,z:sv.o.position.z,k:'server',city:sv.city});return}if(id.startsWith('guest:')){const g=guests.find(x=>'guest:'+x.id===id);if(g){player.yaw=Math.atan2(g.x-player.pos.x,g.z-player.pos.z);if(g.npc)g.npc.userData.r.play('agree',.3,true);story.talk(g.id)}return}if(id.startsWith('giver:')){const g=givers.find(x=>'giver:'+x.id===id);if(g){player.yaw=Math.atan2(g.x-player.pos.x,g.z-player.pos.z);if(g.npc&&g.npc.userData.r)g.npc.userData.r.play('agree',.3,true);story.offerMission(g.id)}return}if(id.startsWith('spot:')){const k=id.slice(5);const sp=SPOTS[k];player.yaw=Math.atan2(sp.x-player.pos.x,sp.z-player.pos.z);player.r.play('idle',.3);story.openPlace(k,true);return}
 if(story.locked(id)){story.toast('Stage 8 is on pause during the Japan semester.');return}
 const d=DOOR[id];ui=true;await fade(true);inside=id;for(const k in rooms)rooms[k].visible=k===d.room;placard(d.district?null:d.name.toUpperCase());roomLight.visible=roomFill.visible=true;
 player.saved={x:player.pos.x,z:player.pos.z};player.pos.set(IN.x-1.2,0,IN.z+0.8);player.yaw=0.35;cam.yaw=0;cam.pitch=.1;camera.position.copy(IN).add(new V3(0,4,9));cam.t.copy(IN);
 player.r.play('idle',0);applyTime(curT);$('#hud').style.opacity=.35;await fade(false);d.district?story.openDistrict(id):story.openPlace(d.label)}
async function leave(silent){if(!inside)return;const id=inside;story.leaveInside();await fade(true);inside=null;for(const k in rooms)rooms[k].visible=false;roomLight.visible=roomFill.visible=false;
 const d=DOOR[id];player.pos.set(d.x,0.15,d.z-(d.kiosk?0.6:0));player.yaw=d.yaw;cam.yaw=d.yaw+PI;cam.pitch=.22;applyTime(curT);$('#hud').style.opacity=1;ui=false;await fade(false);story.afterLeave()}

/* ================= time of day ================= */
let curT=1,tgtT=1;const FOGNIGHT=new THREE.Color(0x0c0e18);
function applyTime(f){const elev=THREE.MathUtils.degToRad(-7+33*f);const day=smooth(elev,-0.08,0.1),warm=1-smooth(elev,0.04,0.42),night=1-day;
 const dir=new V3(Math.cos(elev)*Math.cos(sunAz),Math.sin(elev),Math.cos(elev)*Math.sin(sunAz));
 sun.color.setRGB(1,.93-.38*warm,.84-.6*warm);sun.intensity=inside?0:3.4*day;moon.intensity=inside?0:.4*night;moon.position.set(.3,1,.5);
 const tp=inside?IN:player.pos;sun.position.copy(tp).addScaledVector(dir,120);sun.target.position.copy(tp);
 scene.environmentIntensity=inside?.35:.1+.9*day*(.75+.25*(1-warm));scene.backgroundIntensity=.03+.97*day;hemi.intensity=inside?.35:.08+.25*day;
 scene.fog.color.copy(FOGDAY).lerp(FOGGOLD,warm*day).lerp(FOGNIGHT,night);scene.fog.density=.0038+.0012*warm;if(weather){sun.intensity*=.22;hemi.intensity*=1.5;scene.backgroundIntensity*=.55;scene.fog.density=weather==='snow'?.0105:.0085;scene.fog.color.lerp(new THREE.Color(weather==='snow'?0xb9c2cf:0x77818d),.65*day)}
 if(MATS.hills)MATS.hills.color.setScalar(.25+.75*day);
 renderer.toneMappingExposure=inside?1:.92+.25*night;bloom.strength=inside?.12:.12+.5*night;bloom.threshold=night>.5?.7:.88;
 MATS.lit.emissiveIntensity=.05+1.6*night;signs.forEach(m=>m.emissiveIntensity=.35+2.2*night);lampMats.forEach(m=>m.emissiveIntensity=6*night);
 nightBasics.forEach(n=>{if(!n[3])n[3]=n[0].color.clone();n[0].color.copy(n[3]).multiplyScalar(lerp(n[1],n[2],night))});headM.emissiveIntensity=.2+4*night;tailM.emissiveIntensity=.5+2*night;
 poolNight=night;updatePools();
 const tod=f>.8?'Afternoon':f>.55?'Late afternoon':f>.3?'Golden hour':f>.05?'Sunset':'Night';$('#tod').textContent=`${tod} · ${clock(f)}`}
const clock=f=>{const mins=13*60+(1-f)*7.6*60;let h=Math.floor(mins/60),m=Math.floor(mins%60/15)*15;const ap=h>=12?'PM':'AM';h=h%12||12;return`${h}:${String(m).padStart(2,'0')} ${ap}`};
const _sm=new THREE.Matrix4(),_si=new THREE.Matrix4(),_sc=new V3(),_sd=new V3(),_O=new V3(),_UP=new V3(0,1,0);
function snapSun(tp){_sd.copy(sun.position).sub(sun.target.position);const L=_sd.length();_sd.normalize();_sm.lookAt(_sd,_O,_UP);_si.copy(_sm).invert();_sc.copy(tp).applyMatrix4(_si);const ts=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;_sc.x=Math.round(_sc.x/ts)*ts;_sc.y=Math.round(_sc.y/ts)*ts;_sc.applyMatrix4(_sm);sun.target.position.copy(_sc);sun.position.copy(_sc).addScaledVector(_sd,L)}
const pools=[];function lampPools(){for(let i=0;i<6;i++){const l=new THREE.PointLight(0xffc98a,0,18,1.8);scene.add(l);pools.push(l)}}
let poolNight=0;function updatePools(){const p=player.pos;const s=lampSpots.slice().sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p));const far=s[pools.length]?s[pools.length].distanceTo(p):1e9;pools.forEach((l,i)=>{if(!s[i]){l.intensity=0;return}l.position.copy(s[i]);l.intensity=(ZONES[zoneAt(p.x,p.z)].indoor?Math.max(poolNight,.75):poolNight)*14*clamp((far-s[i].distanceTo(p))/6,0,1)})}

/* ================= cutscenes ================= */
const wv=(x,y,z)=>new V3(x,y,z);
function L(id,x,y,out){const d=DOOR[id];return new V3(x,y,d.fz+out).applyMatrix4(d.m)}
function faceYaw(a,b){return Math.atan2(b.x-a.x,b.z-a.z)}
/* a film camera, a soft light and a chair */
let kitG=null;function setKit(q){if(!kitG){kitG=new THREE.Group();const K=new THREE.MeshStandardMaterial({color:0x17161c,roughness:.5}),add=(g,m,x,y,z,r=[0,0,0])=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(...r);o.castShadow=true;kitG.add(o)};for(const a of[0,2.1,4.2])add(new THREE.CylinderGeometry(.018,.022,1.35,8),K,.2+Math.sin(a)*.22,.64,2.2+Math.cos(a)*.22,[-Math.cos(a)*.32,0,Math.sin(a)*.32]);add(new THREE.BoxGeometry(.24,.28,.5),K,.2,1.45,2.2);add(new THREE.CylinderGeometry(.08,.1,.26,18),K,.2,1.45,1.82,[PI/2,0,0]);add(new THREE.BoxGeometry(.05,.12,.16),K,.36,1.5,2.4);
add(new THREE.CylinderGeometry(.02,.02,2.3,8),K,1.7,1.15,2.6);add(new THREE.BoxGeometry(1,.75,.12),K,1.7,2.35,2.6,[.2,.35,0]);add(new THREE.PlaneGeometry(.9,.65),new THREE.MeshStandardMaterial({color:0xfff1d6,emissive:0xffe6bd,emissiveIntensity:1.5}),1.68,2.335,2.53,[.2,PI+.35,0]);scene.add(kitG)}kitG.position.set(q.x,.02,q.z);kitG.visible=true}
function shotDef(n){if(n==='onset'){if(cityNow!=='NY')n='stage8';else{const q=nearestOpen(NX+27.5,56);setKit(q);return{from:wv(q.x-2.7,1.8,q.z-3.6),to:wv(q.x-1.5,1.62,q.z-2),look:wv(q.x,1.38,q.z+.6),p:{a:wv(q.x+.5,.15,q.z+.7),yaw:PI+.25},actor:wv(q.x-.75,.15,q.z+.35)}}}const cs=campusShot(n);if(cs)return cs;const air=airShot(n);if(air)return air;if(cityNow==='NY'){const m=nyShot(n);if(typeof m==='string')n='__door:'+m;else if(m)return m}const doorShot=id=>{const d=DOOR[id];return{from:L(id,-4,2,6.5),to:L(id,-2.6,1.8,4.2),look:L(id,0,1.7,0),p:{a:L(id,0.4,0.15,1.4),yaw:d.yaw+PI},actor:L(id,-1.2,.15,2.6)}};
 switch(n){
  case 'lotCrane':return{from:wv(-36,30,18),to:wv(10,17,-8),look:wv(0,4,-52),p:{a:wv(0,.15,-10),b:wv(0,.15,-24),yaw:PI}};
  case 'gate':return{from:wv(5.5,2,-6.5),to:wv(3.6,1.8,-11.2),look:wv(-.5,1.5,-18),p:{a:wv(0,.15,-9),b:wv(0,.15,-15.4),yaw:PI},actor:wv(-3.2,.15,-18.6)};
  case 'stage8':return{from:L('stage',4,2.2,7),to:L('stage',2.6,1.9,4.6),look:L('stage',.2,1.5,1.3),p:{a:L('stage',-.6,.15,1.7)},actor:L('stage',.9,.15,.9)};
  case 'backlot':return{from:wv(-44,1.8,-24),to:wv(-44,2.3,-38),look:wv(-44,2,-72),p:{a:wv(-44,.15,-28),b:wv(-44,.15,-40),yaw:PI}};
  case 'tower':return{from:wv(26,1.6,-20),to:wv(30,2.6,-28),look:wv(44,12,-25),p:{a:wv(36,.15,-23),yaw:faceYaw(wv(36,0,-23),wv(44,0,-25))}};
  case 'bench':return{from:wv(29.8,1.5,-18.4),to:wv(30.8,1.6,-19.1),look:wv(39.5,4.6,-24),p:{a:wv(37.4,.15,-22.7),yaw:faceYaw(wv(37.4,0,-22.7),wv(44,0,-25))}};
  case 'blvd':return{from:wv(-6,2.2,-4),to:wv(-11,3,-6),look:wv(-60,5,4),p:{a:wv(-4,.15,-12),b:wv(-14,.15,-12),yaw:-PI/2}};
  case 'theater':return doorShot('theater');case 'taqueria':return doorShot('f_taqueria');case 'commissary':return doorShot('f_commissary');case 'apt':return doorShot('room');case 'cafe':return doorShot('kitchen');case 'agency':return doorShot('agency');
  case 'sunset':return{from:wv(14,1.1,-1.5),to:wv(6,1.6,-3),look:wv(-80,7,2),p:{a:wv(2,.15,-11.5),b:wv(-6,.15,-11.5),yaw:-PI/2}};
  case 'grad':return{from:wv(-44,1.62,-57.6),to:wv(-44,1.58,-58.6),look:wv(-44,1.45,-61),p:{a:wv(-44,.15,-61),yaw:0}};
  case 'sky':return{from:wv(0,1.4,-40),to:wv(0,1.6,-41.5),look:wv(-6,26,-95),p:{a:wv(30,.15,-40)}};
  case 'gateOut':return{from:wv(.5,1.8,-7),to:wv(0,2.8,-3),look:wv(0,2.5,-26),p:{a:wv(0,.15,-26),b:wv(0,.15,-15),yaw:0}};
  default:if(n&&n.startsWith('__door:'))return doorShot(n.slice(7));return{from:camera.position.clone(),to:camera.position.clone(),look:player.pos.clone().add(wv(0,1.5,0)),p:{a:player.pos.clone()}}}}
const subDur=t=>1900+t.length*48;
function waitStep(ms){return new Promise(r=>{if(!cut||cut.skip)return r();const done=()=>{clearTimeout(tm);if(cut)cut.next=null;r()};const tm=setTimeout(done,ms);cut.next=done})}
function showSub(sp,tx){const el=$('#subs');if(!sp&&!tx){el.style.opacity=0;return}const th=/thinking/.test(sp);
 el.innerHTML=(sp?`<b>${sp.replace(' (thinking)','')}</b>${th?' <i>thinking</i>':''}<br>`:'')+`<span class="${th?'th':''}">${tx}</span>`;el.style.opacity=1}
function twoShot(sd){const a=sd.actor.clone(),b=sd.p.a.clone(),d=b.clone().sub(a).setY(0);const L=d.length()||1;d.divideScalar(L);if(L>1.7||L<1.15){b.copy(a).addScaledVector(d,1.45);if(sd.p.b)sd.p={...sd.p,b:undefined};sd.p={...sd.p,a:b}}const tall=innerWidth<innerHeight*.8,far=tall?3.5:2.75,m=a.clone().lerp(b,tall?.5:.42);m.y+=tall?1.2:1.33;let best=null;for(const s of [1,-1])for(const k of [.35,.7,1.1,0]){const n=new V3(-d.z*s,0,d.x*s).addScaledVector(d,k).normalize(),to=m.clone().addScaledVector(n,far);to.y+=.12;const r=camCollide(m,to,far),q=r-([...circles,...(kitG&&kitG.visible?[{x:kitG.position.x+.2,z:kitG.position.z+2.15,r:.35},{x:kitG.position.x+1.7,z:kitG.position.z+2.6,r:.5}]:[])].some(c=>{const x=c.x-m.x,z=c.z-m.z,t=clamp(x*n.x+z*n.z,0,r);return Math.hypot(x-n.x*t,z-n.z*t)<c.r+.35})?1.6:0);if(!best||q>best.q+.25)best={r,n,q}}const r=Math.max(1.5,best.r-.1),at=q=>{const p=m.clone().addScaledVector(best.n,q);p.y+=.12;return p};sd.look=m;sd.from=at(r);sd.to=at(Math.max(1.4,r-.35))}
async function cutscene(sc){if(cut||!sc||!sc.shots||!sc.shots.length&&!sc.card)return;
 clearTimeout(sayT);sayT=null;sayQ=[];const prevUI=ui;ui=true;cut={skip:false,next:null,cam:null};if(homeGlow)homeGlow.visible=false;clearTimeout(think.t);$('#thought').style.opacity=0;$('#prompt').style.display='none';
 const saved={p:player.pos.clone(),yaw:player.yaw},t0=tgtT;if(sc.time!=null){curT=tgtT=sc.time;applyTime(curT)}
 await fade(true);setGown(!!(sc.shots[0]&&sc.shots[0].gown));let needIn=true;const up=()=>{if(needIn){needIn=false;setTimeout(()=>fade(false),60)}};$('#hud').style.display='none';$('#letter').style.transition='none';$('#letter2').style.transition='none';$('#letter').style.height=$('#letter2').style.height='11vh';$('#cutskip').style.display='block';
 if(sc.card&&!cut.skip){const c=$('#card');c.innerHTML=`<h1>${sc.card[0]}</h1><p>${sc.card[1]||''}</p>`;const sd=shotDef(sc.shots[0]?.shot);cut.cam={from:sd.from,to:sd.from.clone().lerp(sd.to,.25),look:sd.look,t0:performance.now(),T:3200};
  player.pos.copy(sd.p.a);player.yaw=sd.p.yaw??player.yaw;c.style.opacity=1;up();await waitStep(3200);c.style.opacity=0}
 for(const sh of sc.shots){if(!cut||cut.skip)break;const sd=shotDef(sh.shot);if(JLD)JLD.extra.headset.visible=!!sh.headset;setGown(!!sh.gown);if(sd.planeLine)flyLine(sd.planeLine);else if(sh.plane||sd.takeoff)flyPlane(sd);else if(plane&&!sd.land)plane.visible=false;if(sd.air)airCap(sd.air);else stopToss();if(sd.land)landPlane(sd.land);else landOff();{letGo(actor);actor=null;if(sh.actor&&sd.actor){const w=(sh.subs.find(x=>x[0]&&!/^Julia/.test(x[0]))||['1st AD'])[0];actor=figure(...castOf(w,/PA|Costume/.test(w)))}}const T=sh.subs.reduce((a,x)=>a+subDur(x[1]),0)+400;
  if(sh.actor&&sd.actor)twoShot(sd);
  cut.cam={from:sd.from,to:sd.to,look:sd.look,track:sd.track,t0:performance.now(),T};player.pos.copy(sd.p.a);for(const n of npcs){n.hid=n.o.position.distanceTo(sd.p.a)<11||n.o.position.distanceTo(sd.to)<6}
  if(sh.actor&&sd.actor){actor.visible=true;actor.position.copy(sd.actor);actor.rotation.y=faceYaw(sd.actor,sd.p.a);player.yaw=faceYaw(sd.p.a,sd.actor);actor.userData.r.play('idle',0)}else player.yaw=sd.p.yaw??player.yaw;
  cut.walk=sd.p.b?{a:sd.p.a,b:sd.p.b,t0:performance.now(),T:Math.min(T,6500)}:null;player.r.play(sd.p.b?'walk':'idle',.2);if(sd.p.b)player.r.acts.walk.timeScale=1;up();
  for(const [sp,tx] of sh.subs){if(!cut||cut.skip)break;showSub(sp,tx);
   if(sh.actor&&sp&&!/^Julia/.test(sp)){const A=actor;A.userData.r.play(Math.random()<.5?'agree':'headShake',.3,true);setTimeout(()=>A.userData.r.play('idle',.4),2200)}
   else if(sp==='Julia'&&!cut.walk){player.r.play('agree',.3,true);setTimeout(()=>cut&&!cut.walk&&player.r.play('idle',.4),2200)}
   await waitStep(subDur(tx))}}
 showSub();stopToss();landOff();if(JLD)JLD.extra.headset.visible=false;if(kitG)kitG.visible=false;setGown(false);if(plane)plane.visible=false;$('#card').style.opacity=0;letGo(actor);actor=null;npcs.forEach(n=>n.hid=false);$('#cutskip').style.display='none';await fade(true);
 player.pos.copy(saved.p);player.yaw=saved.yaw;cam.yaw=player.yaw+PI;cam.pitch=.22;player.r.play('idle',0);if(sc.time!=null){curT=tgtT=t0;applyTime(curT)}
 cut=null;$('#letter').style.height=$('#letter2').style.height='0';setTimeout(()=>{$('#letter').style.transition=$('#letter2').style.transition=''},50);if(!title)$('#hud').style.display='block';ui=prevUI;
 const t=player.pos.clone().add(wv(0,1.55,0));camera.position.copy(t).add(wv(Math.sin(cam.yaw)*cam.dist,1.2,Math.cos(cam.yaw)*cam.dist));cam.t.copy(t);await fade(false)}
let gown=null,plane=null,homeGlow=null;

function flyPlane(sd){if(sd.takeoff||(plane&&plane.userData.gear)){if(!plane){plane=buildPlane();scene.add(plane)}if(sd.takeoff){planeStart(sd.takeoff);return}plane.userData.mode='line'}if(!plane){plane=new THREE.Group();const wm=new THREE.MeshStandardMaterial({color:0xf2f4f7,roughness:.4,metalness:.2}),am=new THREE.MeshStandardMaterial({color:0x2a5fbf,roughness:.5});
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.55,.45,9,16),wm);body.rotation.z=PI/2;plane.add(body);const nose=new THREE.Mesh(new THREE.SphereGeometry(.55,16,12),wm);nose.position.x=4.5;nose.scale.set(1.4,1,1);plane.add(nose);
  const wing=new THREE.Mesh(new THREE.BoxGeometry(2.2,.12,10),wm);wing.position.x=.3;plane.add(wing);const tail=new THREE.Mesh(new THREE.BoxGeometry(1.2,2,.12),am);tail.position.set(-4,1.1,0);plane.add(tail);const st2=new THREE.Mesh(new THREE.BoxGeometry(1,.1,3.4),wm);st2.position.set(-4,.3,0);plane.add(st2);
  const stripe=new THREE.Mesh(new THREE.CylinderGeometry(.56,.5,6,16,1,true),am);stripe.rotation.z=PI/2;stripe.scale.set(1,1,.2);stripe.position.set(.5,-.15,0);plane.add(stripe);scene.add(plane)}
 const L0=sd.look.clone();plane.userData.a=L0.clone().add(wv(-60,-10,8));plane.userData.b=L0.clone().add(wv(55,12,-6));plane.userData.t0=performance.now();plane.position.copy(plane.userData.a);plane.lookAt(plane.userData.b);plane.rotateY(-PI/2);plane.rotateX(-.12);plane.visible=true}
function updateCut(){if(plane&&plane.visible&&plane.userData.mode==='land')stepLand();else if(plane&&plane.visible&&plane.userData.mode==='takeoff'){const u=plane.userData,now=performance.now();stepPlane(u,Math.min(.1,(now-u.last)/1000));u.last=now;placePlane()}else if(plane&&plane.visible&&plane.userData.a){const k=clamp((performance.now()-plane.userData.t0)/(plane.userData.T||9000),0,1);plane.position.lerpVectors(plane.userData.a,plane.userData.b,k)}if(!cut||!cut.walk)return;const w=cut.walk;const k=clamp((performance.now()-w.t0)/w.T,0,1);player.pos.lerpVectors(w.a,w.b,k);if(k>=1){cut.walk=null;player.r.play('idle',.3)}}
/* ---------- thoughts (subtle guidance) ---------- */
let goalInfo={id:null,th:'',key:''};const shownThoughts=new Set();let GUIDE=(()=>{try{return localStorage.getItem('julia5yr.g')||'subtle'}catch(e){return'subtle'}})();
function think(t,ms=6500){if(!t)return;const el=$('#thought');el.innerHTML=`<b>Julia</b> <i>thinking</i><br><span>${t}</span>`;el.style.opacity=1;clearTimeout(think.t);think.t=setTimeout(()=>el.style.opacity=0,ms)}
function checkThoughts(){if(title||ui||cut||inside||story.modalOpen()||!goalInfo.id||!goalInfo.th||shownThoughts.has(goalInfo.key))return;const d=DOOR[goalInfo.id];if(!d)return;
 if(Math.hypot(d.x-player.pos.x,d.z-player.pos.z)<16){shownThoughts.add(goalInfo.key);think(goalInfo.th)}}

/* ================= minimap ================= */
const mini=$('#mini'),mg=mini.getContext('2d');
function drawMini(){const W=mini.width,S=2.2,p=player.pos;mg.save();mg.clearRect(0,0,W,W);mg.beginPath();mg.arc(W/2,W/2,W/2,0,7);mg.clip();mg.fillStyle='#24212c';mg.fillRect(0,0,W,W);
 mg.translate(W/2,W/2);mg.rotate(cam.yaw);mg.scale(S,S);mg.translate(-p.x,-p.z);
 const mzk=zoneAt(p.x,p.z);if(mzk==='nyst'){mg.fillStyle='#3d3a47';mg.fillRect(NX-500,-500,1000,1000);mg.fillStyle='#55515f';for(const r of NYSW)mg.fillRect(r[0],r[1],r[2],r[3])}else if(mzk==='la'){
 mg.fillStyle='#3d3a47';mg.fillRect(-500,-9,1000,18);for(const x of [-60,60])mg.fillRect(x-6,-500,12,1000);mg.fillStyle='#55515f';mg.fillRect(-500,9,1000,7);mg.fillRect(-500,-16,1000,7);
 mg.fillStyle='#4b4757';mg.fillRect(-53,-100,106,84);mg.fillStyle='#3d3a47';mg.fillRect(-4.5,-99,9,82);mg.fillRect(-52,-54,104,6)}else{const Zr=ZONES[mzk];mg.fillStyle='#4b4757';mg.fillRect(Zr.x0-.6,Zr.z0-.6,Zr.x1-Zr.x0+1.2,Zr.z1-Zr.z0+1.2)}
 mg.fillStyle='#f5c451';for(const q of PORTALS){if(zoneAt(q.x,q.z)!==mzk)continue;mg.beginPath();mg.arc(q.x,q.z,.9,0,7);mg.fill()}
 for(const b of colliders){const id=b.id||'';mg.fillStyle=id.startsWith('f_')?'#8a6cc8':id?'#ff3d8b':'#17151d';mg.fillRect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);if(id&&id===goalId){mg.strokeStyle='#f5c451';mg.lineWidth=GUIDE==='clear'?1.4:.6;mg.strokeRect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ)}}
 mg.fillStyle='#fff';for(const sp of Object.values(SPOTS)){mg.beginPath();mg.arc(sp.x,sp.z,1.1,0,7);mg.fill()}
 mg.fillStyle='#9aa0aa';for(const c of cars)mg.fillRect(c.x-2.2,c.z-0.9,4.4,1.8);for(const c of carts)mg.fillRect(c.x-.6,c.z-1.2,1.2,2.4);if(mzk==='nyst')for(const c of nyTaxis)mg.fillRect(c.g.position.x-1.4,c.g.position.z-1.4,2.8,2.8);
 for(const g of givers){mg.fillStyle=g.kind==='story'?'#f5c451':'#ffffff';mg.beginPath();mg.arc(g.x,g.z,2.4,0,7);mg.fill();mg.fillStyle='#1b1404';mg.save();mg.translate(g.x,g.z);mg.rotate(-cam.yaw);mg.font='900 3.6px Inter';mg.textAlign='center';mg.textBaseline='middle';mg.fillText(g.kind==='story'?'★':'$',0,.2);mg.restore()}
 mg.restore();
 if(!inside)for(const g of guests){if(g.done||g.crowd)continue;const d=guidePoint(g),dx=d.x-p.x,dz=d.z-p.z,a=Math.atan2(dz,dx)+cam.yaw,r=Math.min(Math.hypot(dx,dz)*S,W/2-18);mg.fillStyle='#6fc4ff';mg.strokeStyle='#0b2233';mg.lineWidth=2;mg.beginPath();mg.arc(W/2+Math.cos(a)*r,W/2+Math.sin(a)*r,10,0,7);mg.fill();mg.stroke();mg.fillStyle='#0b2233';mg.font='800 13px Inter';mg.textAlign='center';mg.fillText((g.who||'?').replace(/^(the|your) /,'').charAt(0).toUpperCase(),W/2+Math.cos(a)*r,W/2+Math.sin(a)*r+5)}
 const pinT=guidePoint(wp||(goalId&&GUIDE==='clear'&&DOOR[goalId]));if(pinT&&!inside){const d=pinT;const dx=d.x-p.x,dz=d.z-p.z;const a=Math.atan2(dz,dx)+cam.yaw;const dist=Math.hypot(dx,dz)*S;const r=Math.min(dist,W/2-18);
  mg.fillStyle='#f5c451';mg.beginPath();mg.arc(W/2+Math.cos(a)*r,W/2+Math.sin(a)*r,10,0,7);mg.fill();mg.fillStyle='#1b1404';mg.font='800 13px Inter';mg.textAlign='center';mg.fillText('!',W/2+Math.cos(a)*r,W/2+Math.sin(a)*r+5)}
 mg.save();mg.translate(W/2,W/2);mg.rotate(-(player.yaw-cam.yaw)+PI);mg.fillStyle='#fff';mg.beginPath();mg.moveTo(0,-14);mg.lineTo(9,10);mg.lineTo(0,5);mg.lineTo(-9,10);mg.closePath();mg.fill();mg.restore();
 mg.fillStyle='#fffa';mg.font='700 20px Inter';mg.textAlign='center';const nS=mzk.startsWith('ny')?-1:1;mg.fillText('N',W/2+nS*Math.sin(cam.yaw)*(W/2-20),W/2-nS*Math.cos(cam.yaw)*(W/2-20)+7)}

/*NYSTART*/
/* ================= New York street, office tower, roof garden, brownstone; the Palmview Theater party hall; the airport ================= */
const NX=3000,HZ=1500,HX=NX+1500;
const DOORS={LA:null,NY:{}};let LAPTS=null;
const NYPTS={backlot:[NX+1,-HZ+1],roof:[NX+1,-HZ+1],lane:[NX-25,30],gate:[NX+32,-31],tower:[NX+32,-31],corner:[NX-17.5,-67.5],trailers:[NX+31.5,60],scout1:[NX-17.5,55],scout2:[NX-17.5,0],scout3:[NX-6,-67.5],hall:[NX,0],subway:[NX+1.5,80.5]};
const ZONES={
 la:{x0:-53.4,x1:53.4,z0:-99.4,z1:15.6,city:'LA'},
 hall:{x0:-16.4,x1:16.4,z0:HZ-12.4,z1:HZ+12.4,city:'LA',indoor:true,name:'Palmview Theater'},
 nyst:{x0:NX-34.6,x1:NX+34.6,z0:-84.6,z1:84.6,city:'NY'},
 nyoff:{x0:NX-21.2,x1:NX+21.2,z0:HZ-14.2,z1:HZ+14.2,city:'NY',indoor:true,name:'St. James Pictures · Floor 32'},
 nyroof:{x0:NX-18.4,x1:NX+18.4,z0:-HZ-13.4,z1:-HZ+13.4,city:'NY',name:'Roof garden'},
 nyhome:{x0:HX-6,x1:HX+6,z0:-4,z1:4,city:'NY',indoor:true,name:'Brownstone apartment'},
 campus:{x0:-300,x1:300,z0:-3300,z1:-2700,city:''},
 air:{x0:-3400,x1:-2600,z0:-400,z1:400,city:''}};
function zoneAt(x,z){if(z<-2000&&Math.abs(x)<2000)return'campus';if(x<-2000)return'air';if(x>4000)return'nyhome';if(x>2000){if(z>1000)return'nyoff';if(z<-1000)return'nyroof';return'nyst'}if(z>1000)return'hall';return'la'}
const PORTALS=[];
function portal(o){PORTALS.push({...o,from:zoneAt(o.x,o.z),toZone:zoneAt(o.to.x,o.to.z)})}
async function goPortal(q){ui=true;await fade(true);player.pos.set(q.to.x,0.15,q.to.z);player.yaw=q.to.yaw;player.vel=0;cam.yaw=q.to.yaw+PI;cam.pitch=.2;
 camera.position.copy(player.pos).add(new V3(Math.sin(cam.yaw)*3,2,Math.cos(cam.yaw)*3));cam.t.copy(player.pos).add(new V3(0,1.55,0));applyTime(curT);updatePools();
 await new Promise(r=>setTimeout(r,140));ui=false;await fade(false);if(q.msg&&story)story.toast(q.msg)}
function guidePoint(t){if(!t)return null;const pz=zoneAt(player.pos.x,player.pos.z),tz=zoneAt(t.x,t.z);if(pz===tz)return t;
 const prev={[pz]:null},qq=[pz];while(qq.length){const z=qq.shift();if(z===tz)break;for(const P of PORTALS)if(P.from===z&&!(P.toZone in prev)){prev[P.toZone]=P;qq.push(P.toZone)}}
 if(!(tz in prev))return t;let P=prev[tz];while(P&&P.from!==pz)P=prev[P.from];return P?{x:P.x,z:P.z,portal:true}:t}

/* ---------- materials and helpers for the new sets ---------- */
function brickTex(){return canvasTex(512,512,(g,W,H)=>{g.fillStyle='#d8d0c8';g.fillRect(0,0,W,H);const bh=32,bw=96;for(let r=0;r<H/bh;r++){const off=(r%2)*bw/2;for(let c=-1;c<W/bw+1;c++){const l=150+Math.random()*70;g.fillStyle=`rgb(${l},${l*.92|0},${l*.88|0})`;g.fillRect(c*bw+off+3,r*bh+3,bw-6,bh-6)}}})}
function setMats(){if(MATS.brick)return;const vc={vertexColors:true};const bt=brickTex();bt.repeat.set(1,1);
 MATS.brick=new THREE.MeshStandardMaterial({...vc,map:bt,roughness:.95});MATS.inwall=new THREE.MeshStandardMaterial({...vc,roughness:.92});MATS.carpet=new THREE.MeshStandardMaterial({...vc,roughness:1});
 MATS.floorwood=pbr('wood_floor',{...vc,roughness:.6});MATS.gold=new THREE.MeshStandardMaterial({...vc,roughness:.28,metalness:.85});MATS.gloss=new THREE.MeshStandardMaterial({...vc,roughness:.18,metalness:.1});
 MATS.glasswall=new THREE.MeshStandardMaterial({color:0xcfe6ee,metalness:.1,roughness:.05,transparent:true,opacity:.18,depthWrite:false,envMapIntensity:1.5});
 MATS.glow=new THREE.MeshBasicMaterial({...vc});nightBasics.push([MATS.glow,.85,1.25]);MATS.stone=pbr('concrete_pavement',{...vc,roughness:.9})}
const NOSHADOW=new Set(['glass','glasswall','shopin','inwall','carpet','floorwood','glow','stone']);
function clearBK(){for(const k in BK)delete BK[k];WIN.glass.length=WIN.lit.length=WIN.frame.length=0}
let winGM,winFM;
function flushTo(group){for(const [k,list] of Object.entries(BK)){if(!list.length)continue;const mesh=new THREE.Mesh(mergeGeometries(list),MATS[k]);mesh.castShadow=!NOSHADOW.has(k);mesh.receiveShadow=true;if(k==='glass'||k==='glasswall')mesh.renderOrder=2;group.add(mesh)}
 if(!winGM){winGM=new THREE.MeshStandardMaterial({color:0x1a2228,metalness:.5,roughness:.22,envMapIntensity:.55});winFM=new THREE.MeshStandardMaterial({color:0xe9e4da,roughness:.6})}
 const winG=new THREE.PlaneGeometry(1,1),frameG=new THREE.BoxGeometry(1,1,0.06);
 [[WIN.glass,winG,winGM],[WIN.lit,winG,MATS.lit],[WIN.frame,frameG,winFM]].forEach(([arr,g,mt])=>{if(!arr.length)return;const im=new THREE.InstancedMesh(g,mt,arr.length);arr.forEach((m,i)=>im.setMatrixAt(i,m));im.receiveShadow=true;group.add(im)});clearBK()}
const T4=(x,z,ry=0)=>new THREE.Matrix4().compose(new V3(x,0,z),new THREE.Quaternion().setFromAxisAngle(UP,ry),new V3(1,1,1));
const box=(b,w,h,d,x,y,z,col,ry=0)=>addBox(b,w,h,d,0,y,0,T4(x,z,ry),col);
const solid=(x0,x1,z0,z1,h=3)=>colliders.push({minX:Math.min(x0,x1),maxX:Math.max(x0,x1),minZ:Math.min(z0,z1),maxZ:Math.max(z0,z1),h});
function nyDoor(id,name,x,z,yaw,extra={}){const m=T4(x,z,yaw);const p=new V3(0,0,1.7).applyMatrix4(m);DOORS.NY[id]={x:p.x,z:p.z,yaw,name,m,fz:0,district:false,room:null,label:null,...extra}}
function sign3(lines,o,x,y,z,ry,grp){const s=signMesh(lines,o);s.position.set(x,y,z);s.rotation.y=ry;(grp||scene).add(s);return s}
function skylineTex(night){return canvasTex(1024,512,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#8fb3d9');gr.addColorStop(.7,'#d9e4ee');gr.addColorStop(1,'#eef1f4');c.fillStyle=gr;c.fillRect(0,0,w,h);
 for(let L=0;L<3;L++){c.fillStyle=['#a9b4c0','#7d8896','#556070'][L];for(let x=-20;x<w;){const bw=26+Math.random()*60,bh=h*(.25+Math.random()*(.45+L*.12));c.fillRect(x,h-bh,bw,bh);if(L===2){c.fillStyle='#ffffff22';for(let yy=h-bh+6;yy<h;yy+=10)for(let xx=x+4;xx<x+bw-4;xx+=8)if(Math.random()<.5)c.fillRect(xx,yy,4,5);c.fillStyle='#556070'}x+=bw+2}}})}
function nightWinTex(){return canvasTex(128,256,(c,w,h)=>{c.fillStyle='#1a1d24';c.fillRect(0,0,w,h);for(let y=4;y<h;y+=10)for(let x=4;x<w;x+=10){if(Math.random()<.42){c.fillStyle=Math.random()<.8?'#ffd890':'#cfe4ff';c.fillRect(x,y,6,6)}else{c.fillStyle='#2a2f38';c.fillRect(x,y,6,6)}}})}

/* ---------- the airliner ---------- */
function buildPlane(){const g=new THREE.Group();const wm=new THREE.MeshStandardMaterial({color:0xf3f5f8,roughness:.35,metalness:.25}),am=new THREE.MeshStandardMaterial({color:0x1f4fa8,roughness:.45}),dm=new THREE.MeshStandardMaterial({color:0x22262c,roughness:.5,metalness:.6}),win=new THREE.MeshStandardMaterial({color:0x101418,roughness:.2});
 const add=(geo,mt,x,y,z,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mt);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;g.add(m);return m};
 add(new THREE.CylinderGeometry(1.95,1.95,26,28),wm,0,0,0,0,0,PI/2);const nose=add(new THREE.SphereGeometry(1.95,28,16,0,PI*2,0,PI/2),wm,13,0,0,0,0,-PI/2);nose.scale.set(1,1.5,1);
 const tl=add(new THREE.ConeGeometry(1.95,8,28),wm,-17,0.55,0,0,0,PI/2);tl.scale.set(1,1,.9);
 add(new THREE.BoxGeometry(22,.32,.05),win,1,.75,1.96);add(new THREE.BoxGeometry(22,.32,.05),win,1,.75,-1.96);add(new THREE.BoxGeometry(1.3,.6,3.2),win,14.1,.95,0,0,0,-.5);
 add(new THREE.CylinderGeometry(1.97,1.97,18,28,1,true,PI*.62,PI*.76),am,-1,0,0,0,0,PI/2);
 for(const s of [-1,1]){add(new THREE.BoxGeometry(5.2,.38,17),wm,-1,-.7,s*9.4,0,-s*.42,0);add(new THREE.BoxGeometry(2,.3,5.6),wm,-17.2,1.1,s*3.4,0,-s*.4,0);
  add(new THREE.CylinderGeometry(1,1.05,4,20),dm,1.6,-1.6,s*5.6,0,0,PI/2);add(new THREE.CylinderGeometry(.82,.82,.1,20),new THREE.MeshStandardMaterial({color:0x0a0a0a}),3.62,-1.6,s*5.6,0,0,PI/2)}
 add(new THREE.BoxGeometry(4.6,6,.3),am,-17.6,3.6,0,0,0,-.5);
 const gear=[];for(const [x,z] of [[10,0],[-1.5,1.6],[-1.5,-1.6]]){const gg=new THREE.Group();const st=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,1.6,8),dm);st.position.y=-.8;gg.add(st);const wh=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.45,16).rotateX(PI/2),tireM);wh.position.y=-1.6;gg.add(wh);gg.position.set(x,-1.7,z);g.add(gg);gear.push(gg)}
 const nav=new THREE.Mesh(new THREE.SphereGeometry(.18,8,6),new THREE.MeshBasicMaterial({color:0xff3030}));nav.position.set(-1,-.7,-17.6);g.add(nav);const nav2=nav.clone();nav2.material=new THREE.MeshBasicMaterial({color:0x30ff60});nav2.position.z=17.6;g.add(nav2);
 g.userData.gear=gear;g.scale.setScalar(.9);return g}

/* ---------- build everything ---------- */
const nyTaxis=[];let nyG2=null,hallG=null,airG=null,roofSky=null;
function buildVenues(P){setMats();clearBK();
 DOORS.LA=Object.assign({},DOOR);LAPTS=MIS.pts;LAPTS.hall=[0,HZ-2];Object.assign(LAPTS,{d1:[-44,-63],d2:[-43.2,-71],d3:[-44.6,-77],d4:[-43,-82],d5:[-44,-87],d6:[-44,-57.5]});
 buildRedCarpet(P);buildHall(P);buildNYStreet(P);buildOffice(P);buildRoof(P);buildHome(P);buildAirport(P);buildCampus(P)}

/* red carpet in front of the Palmview Theater on the lot */
function buildRedCarpet(P){const g=new THREE.Group();scene.add(g);const d=DOOR.theater;
 box('carpet',4.2,.03,2.6,4.9,.165,d.z,0x9a1420);for(const s of [-1,1])for(let x=3.2;x<=6.8;x+=1.2){box('gold',.12,1,.12,x,.65,d.z+s*1.55,0xd8b45a);box('gold',.26,.06,.26,x,1.17,d.z+s*1.55,0xd8b45a)}
 for(const s of [-1,1])box('fabric',3.6,.08,.08,5,.98,d.z+s*1.55,0x7a0f18);
 const sr=canvasTex(1024,256,(c,w,h)=>{c.fillStyle='#111';c.fillRect(0,0,w,h);c.font='700 30px Oswald, Impact';c.textAlign='center';c.textBaseline='middle';for(let y=0;y<4;y++)for(let x=0;x<5;x++){c.fillStyle=(x+y)%2?'#f5c451':'#ffffff';c.fillText((x+y)%2?'MOONWALK':'PALMVIEW',102+x*205,32+y*64)}});
 const bd=new THREE.Mesh(new THREE.PlaneGeometry(4.6,2.6),new THREE.MeshStandardMaterial({map:sr,roughness:.7}));bd.position.set(6.62,1.6,d.z-4.6);bd.rotation.y=-PI/2;g.add(bd);
 const bm=new THREE.MeshBasicMaterial({color:0xfff4d8,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});nightBasics.push([bm,0,1]);
 for(const [x,z,a] of [[6.6,d.z+9.6,.3],[6.6,d.z-9.6,-.3]]){box('metal',.8,.9,.8,x,.6,z,0x2a2a2e);const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,4,110,16,1,true).translate(0,55,0),bm);beam.position.set(x,1.4,z);beam.rotation.set(a,0,.35);g.add(beam);circles.push({x,z,r:.5})}
 flushTo(g)}

/* the theater party hall: entered through the theater doors */
const VENUE={};
function buildHall(P){hallG=new THREE.Group();scene.add(hallG);const cz=HZ,W=33,D=25;
 box('floorwood',W+1,.3,D+1,0,0,cz,0x6a4632);box('carpet',W-3,.02,D-8,0,.16,cz-3,0x3a1018);
 box('inwall',W+1,6,.4,0,3,cz-D/2-.2,0x5a1620);box('inwall',W+1,6,.4,0,3,cz+D/2+.2,0x5a1620);box('inwall',.4,6,D,-W/2-.2,3,cz,0x5a1620);box('inwall',.4,6,D,W/2+.2,3,cz,0x5a1620);
 solid(-W/2-1,W/2+1,cz-D/2-1,cz-D/2,6);solid(-W/2-1,W/2+1,cz+D/2,cz+D/2+1,6);solid(-W/2-1,-W/2,cz-D/2,cz+D/2,6);solid(W/2,W/2+1,cz-D/2,cz+D/2,6);
 box('inwall',W+1,.3,D+1,0,6.1,cz,0x2a0c10);for(let x=-14;x<=14;x+=7)for(let z=-10;z<=10;z+=5)box('gold',5.6,.12,3.6,x,5.9,cz+z,0x8a6a30);
 for(let x=-14;x<=14;x+=4.66){box('gold',.5,6,.3,x,3,cz-D/2+.1,0xc9a24a);box('gold',.5,6,.3,x,3,cz+D/2-.1,0xc9a24a)}for(let z=-10;z<=10;z+=4){box('gold',.3,6,.5,-W/2+.1,3,cz+z,0xc9a24a);box('gold',.3,6,.5,W/2-.1,3,cz+z,0xc9a24a)}
 box('gold',W,.18,.2,0,1.05,cz-D/2+.25,0xc9a24a);box('gold',W,.18,.2,0,1.05,cz+D/2-.25,0xc9a24a);
 // entrance doors and the red carpet with ropes
 box('gloss',3.2,3.2,.12,0,1.75,cz+D/2-.05,0x2a0c10);box('gold',3.6,.2,.2,0,3.45,cz+D/2-.1,0xd8b45a);sign3(['EXIT TO THE LOT'],{w:1.8,h:.36,fg:'#fff',bg:'#7a0f18'},0,3.85,cz+D/2-.26,PI,hallG);
 box('carpet',2.6,.03,10.4,0,.18,cz+7.2,0xa3121e);
 for(const s of [-1,1]){for(let z=3;z<=12;z+=1.5){box('gold',.12,1,.12,s*1.7,.65,cz+z,0xd8b45a);box('gold',.24,.06,.24,s*1.7,1.17,cz+z,0xd8b45a)}box('fabric',.08,.08,9,s*1.7,.98,cz+7.5,0x7a0f18);solid(s*1.7-.08,s*1.7+.08,cz+3,cz+12.4,1.1)}
 const sr=canvasTex(1024,512,(c,w,h)=>{c.fillStyle='#0e0d12';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';for(let y=0;y<8;y++)for(let x=0;x<4;x++){const k=(x+y)%2;c.font=k?'700 26px Oswald, Impact':'600 20px Inter';c.fillStyle=k?'#f5c451':'#ffffff';c.fillText(k?'MOONWALK FILM FESTIVAL':'PALMVIEW STUDIOS',128+x*256,32+y*64)}});
 const bd=new THREE.Mesh(new THREE.PlaneGeometry(8.4,3.6),new THREE.MeshStandardMaterial({map:sr,roughness:.75,emissiveMap:sr,emissive:0xffffff,emissiveIntensity:.08}));bd.position.set(-3.3,1.95,cz+7.6);bd.rotation.y=PI/2;hallG.add(bd);solid(-3.5,-3.2,cz+3.4,cz+11.8,3.8);
 VENUE.hall={photogs:[[3.5,cz+5.4,-PI/2],[3.4,cz+7.8,-PI/2],[3.6,cz+10.2,-PI/2]]};
 // ballroom: stage and screen, bar, chandeliers, cocktail tables
 box('gloss',14,.45,3.4,0,.38,cz-D/2+1.9,0x1a0a0e);solid(-7,7,cz-D/2,cz-D/2+3.6,.6);
 const scr=canvasTex(1024,512,(c,w,h)=>{const gr=c.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#2a0c3a');gr.addColorStop(1,'#0a1a3a');c.fillStyle=gr;c.fillRect(0,0,w,h);c.textAlign='center';c.fillStyle='#f5c451';c.font='700 92px Oswald, Impact';c.fillText('BUZZ NIGHT',w/2,210);c.fillStyle='#fff';c.font='600 40px Inter';c.fillText('MOONWALK FILM FESTIVAL · UNIQUE VOICES',w/2,300);c.font='500 30px Inter';c.fillStyle='#ffffffaa';c.fillText('Sponsors: thank you for standing next to them.',w/2,370)});
 const sm=new THREE.Mesh(new THREE.PlaneGeometry(11,5.2),new THREE.MeshBasicMaterial({map:scr}));sm.position.set(0,3.3,cz-D/2+.25);hallG.add(sm);
 box('gloss',1.6,1.15,10,-W/2+1.4,.72,cz-4,0x2a0c10);box('gold',1.8,.08,10.2,-W/2+1.4,1.32,cz-4,0xd8b45a);box('inwall',.4,2.6,10,-W/2+.25,2.7,cz-4,0x14080a);solid(-W/2,-W/2+2.25,cz-9,cz+1,1.3);
 for(let i=0;i<24;i++)box('glow',.12,.34,.12,-W/2+.5,2.1+Math.floor(i/8)*.62,cz-8.4+(i%8)*1.2,pick([0xffc070,0x9ad0ff,0xff8aa0,0xfff0c0]));
 VENUE.hall.bar=[-W/2+.55,cz-4,PI/2];
 const chm=new THREE.MeshStandardMaterial({color:0xfff6e0,emissive:0xffd890,emissiveIntensity:1.6,roughness:.2,metalness:.3});
 for(const [x,z] of [[-8,-4],[0,-3],[8,-4],[0,5]]){const c=new THREE.Group();for(let r=0;r<3;r++){const rad=.9-r*.25;for(let k=0;k<14;k++){const a=k/14*PI*2;const s=new THREE.Mesh(new THREE.OctahedronGeometry(.09),chm);s.position.set(Math.cos(a)*rad,-r*.35,Math.sin(a)*rad);c.add(s)}}
  const core=new THREE.Mesh(new THREE.SphereGeometry(.25,12,8),chm);core.position.y=-.4;c.add(core);c.position.set(x,4.9,cz+z);hallG.add(c);lampSpots.push(new V3(x,4.2,cz+z))}
 lampSpots.push(new V3(-12,3.5,cz+8),new V3(12,3.5,cz+8));
 const tbl=[[-10,-6],[-6,1],[-1,-8],[5,-7],[10,-1],[11,6],[6,3],[-11,6],[-6,-8.5],[2,0]];
 for(const [x,z] of tbl){box('fabric',1.3,.04,1.3,x,1.12,cz+z,0xf4f0e8);box('metal',.08,1,.08,x,.62,cz+z,0x222);box('glow',.08,.12,.08,x,1.2,cz+z,0xffc070);circles.push({x,z:cz+z,r:.55})}
 VENUE.hall.spots=crowdSpots(tbl.map(([x,z])=>[x,cz+z]));VENUE.hall.servers=[[-12,cz-9],[12,cz-9],[12,cz+2],[-8,cz+2],[-12,cz-9]].map(([x,z])=>new V3(x,.15,z));
 for(const [x,z] of [[-14,-10],[14,-10],[-14,10],[14,10]]){const o=P.plant.scene.clone();o.position.set(x,.15,cz+z);o.scale.setScalar(1.3);hallG.add(o);circles.push({x,z:cz+z,r:.5})}
 flushTo(hallG);
 portal({x:DOOR.theater.x+.9,z:DOOR.theater.z,r:.8,label:'Walk the red carpet inside · Palmview Theater',to:{x:0,z:cz+10.2,yaw:PI},msg:'Palmview Theater'});portal({x:0,z:cz+11.6,r:1,label:'Leave the party · back to the lot',to:{x:DOOR.theater.x-2.2,z:DOOR.theater.z,yaw:-PI/2},msg:'Back on the lot'})}
function crowdSpots(tables){const S=[];for(const [x,z] of tables)for(let k=0;k<3;k++){const a=k/3*PI*2+Math.random()*.6;S.push([x+Math.cos(a)*1.05,z+Math.sin(a)*1.05,Math.atan2(-Math.cos(a),-Math.sin(a))])}return S}

/* the New York street */
function walkup(cx,cz,w,rot,o={}){const h=o.h||13+rnd()*9;const r=building({w,d:14,h,cx,cz,rot,tex:o.brick===false?'painted_plaster_wall':'white_stucco',col:o.col??pick([0x8a4b3a,0x9c5b45,0x7a3e30,0xa0644c,0x6e3b2e,0xb3896a,0x8d8478]),trim:o.trim??0xe3d9c8,sign:o.sign??false,signCol:o.signCol||'#ffffff',awn:o.awn,glow:o.glow,shop:o.shop!==false,far:o.far});
 if(o.brick!==false&&!o.far)addBox('brick',w-.02,h-4.6,.05,0,4.5+(h-4.6)/2,r.fz+.01,r.m,o.col??0x9c5b45,2.4);
 if(o.fire&&!o.far){for(let y=5.2;y<h-2;y+=3.4){addBox('metal',4.2,.08,1.2,w/2-3,y,r.fz+.6,r.m,0x2a2a2e);addBox('metal',4.2,.05,.05,w/2-3,y+1,r.fz+1.18,r.m,0x2a2a2e);for(let x=-2;x<=2;x+=.35)addBox('metal',.03,1,.03,w/2-3+x,y+.5,r.fz+1.18,r.m,0x2a2a2e);addBox('metal',.06,3.5,.06,w/2-4.6,y+1.5,r.fz+.9,r.m,0x2a2a2e,2,0,0)}}
 if(o.tower&&!o.far){addCyl('trim',1.6,2.6,0,0,0,new THREE.Matrix4().makeTranslation(0,h+2.6,-2).premultiply(r.m),0x8a6a4a,14);const cone=new THREE.ConeGeometry(1.75,1.1,14);cone.translate(0,h+4.45,-2);cone.applyMatrix4(r.m);paint(cone,0x5a4634);(BK.trim||(BK.trim=[])).push(cone);for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])addBox('metal',.12,1.4,.12,a*1.1,h+.7,-2+b*1.1,r.m,0x333333)}
 return r}
function brownstone(cx,cz,w,rot,num,julia){const h=13;const col=julia?0x6e4636:pick([0x6a4434,0x74503c,0x5e3c2e,0x7a5644]);const r=building({w,d:14,h,cx,cz,rot,tex:'painted_plaster_wall',col,trim:0xd6c8b0,shop:false,sign:false});
 const m=r.m,fz=r.fz;addBox('trim',w+.3,1.1,.7,0,h-.6,fz+.2,m,0x4a3326);for(let y=h-1.5;y<h-1;y+=.25)addBox('trim',w+.1,.08,.4,0,y,fz+.2,m,0x5a3e2e);
 // stoop: five steps up to a parlor-floor door, iron railings, areaway fence
 const sx=-w/2+2.2;for(let i=0;i<6;i++)addBox('painted_plaster_wall',2.4,.3*(i+1),.55,sx,.15*(i+1),fz+3.3-i*.55,m,col,3);
 addBox('painted_plaster_wall',2.4,1.8,1.4,sx,.9,fz+.7,m,col,3);for(const s of [-1,1]){for(let i=0;i<7;i++)addBox('metal',.04,.9,.04,sx+s*1.2,.45+i*.27+.3,fz+3.4-i*.5,m,0x16161a);addBox('metal',.06,.06,3.6,sx+s*1.2,1.4,fz+1.8,m,0x16161a,2,.5)}
 addBox('trim',1.3,2.5,.12,sx,3.05,fz+.06,m,julia?0x2f1d16:0x3a2418);addBox('glass',1.2,.5,.05,sx,4.55,fz+.07,m,0xffffff);addBox('trim',1.7,.18,.3,sx,4.95,fz+.15,m,0xd6c8b0);
 for(let x=sx+1.8;x<w/2-.4;x+=.32)addBox('metal',.035,.95,.035,x,.62,fz+3.2,m,0x16161a);addBox('metal',w/2-sx-1.6,.05,.05,(sx+1.6+w/2)/2,1.1,fz+3.2,m,0x16161a);
 const nm=signMesh([String(num)],{w:.5,h:.3,fg:'#f5d28a',bg:'#1a1210'});placeAt(nm,m,sx+.95,3.6,fz+.08);
 const p=new V3(sx,0,fz).applyMatrix4(m);const q=new V3(sx,0,fz+3.6).applyMatrix4(m);solid(Math.min(p.x,q.x),Math.max(p.x,q.x),p.z-1.25,p.z+1.25,2);
 const fa=new V3(sx+1.6,0,fz+3.2).applyMatrix4(m),fb=new V3(w/2,0,fz+3.2).applyMatrix4(m);solid(p.x,fa.x+.05,Math.min(fa.z,fb.z),Math.max(fa.z,fb.z),1.2);
 return{r,stoop:new V3(sx,0,fz+4.1).applyMatrix4(m)}}
const NYSW=[];
const NYLOOP=(()=>{const S=[];const L=(x0,z0,hx,hz,len)=>S.push({t:'L',x0,z0,hx,hz,len});const A=(cx,cz,a0)=>S.push({t:'A',cx,cz,r:5,a0,len:PI*5/2});
 L(25,-70,0,1,140);A(20,70,0);L(20,75,-1,0,40);A(-20,70,PI/2);L(-25,70,0,-1,140);A(-20,-70,PI);L(-20,-75,1,0,40);A(20,-70,PI*1.5);
 let tot=0;for(const s of S){s.s0=tot;tot+=s.len}return{S,L:tot}})();
function loopAt(s){const Lp=NYLOOP;s=((s%Lp.L)+Lp.L)%Lp.L;let g=Lp.S[0];for(const q of Lp.S)if(s>=q.s0)g=q;const u=s-g.s0;
 if(g.t==='L')return{x:NX+g.x0+g.hx*u,z:g.z0+g.hz*u,hx:g.hx,hz:g.hz,arc:false};const a=g.a0+u/g.r;return{x:NX+g.cx+g.r*Math.cos(a),z:g.cz+g.r*Math.sin(a),hx:-Math.sin(a),hz:Math.cos(a),arc:true}}
function nyOnRoad(x,z){const rx=Math.abs(x-NX),rz=Math.abs(z);return(rx>20&&rx<30)||(rz>70&&rz<80)}
function buildNYStreet(P){nyG2=new THREE.Group();scene.add(nyG2);const asph=pbr('asphalt_02',{roughness:1}),walk=pbr('concrete_pavement',{roughness:1});const X=x=>NX+x;
 // one asphalt sheet under the neighbourhood; sidewalks are raised slabs on it, laid so that none overlap
 const ground=new THREE.Mesh(wuv(new THREE.PlaneGeometry(1000,1000).rotateX(-PI/2),5),asph);ground.position.set(NX,0,0);ground.receiveShadow=true;nyG2.add(ground);
 const wg=[];const sw=(x0,x1,z0,z1)=>{const g=new THREE.BoxGeometry(x1-x0,.15,z1-z0);wuv(g,2.5);g.translate(X((x0+x1)/2),.075,(z0+z1)/2);wg.push(g);NYSW.push([X(x0),z0,x1-x0,z1-z0])};
 const segZ=[[-400,-80],[-70,70],[80,400]],segX=[[-400,-36],[-15,15],[36,400]];
 for(const s of [-1,1])for(const [a,b] of segZ){sw(s<0?-36:30,s<0?-30:36,a,b);sw(s<0?-20:15,s<0?-15:20,a,b)}
 for(const s of [-1,1])for(const [a,b] of segX){const zi=s<0?[-70,-65]:[65,70],zo=s<0?[-86,-80]:[80,86];sw(a,b,zi[0],zi[1]);sw(a,b,zo[0],zo[1])}
 sw(-15,15,-65,65);
 const wm=new THREE.Mesh(mergeGeometries(wg),walk);wm.receiveShadow=true;nyG2.add(wm);
 // paint: dashed lane lines, crosswalks at the four corners
 const pg=[];const PP=(w,l,x,z)=>{const g=new THREE.PlaneGeometry(w,l).rotateX(-PI/2);g.translate(X(x),.012,z);pg.push(g)};
 for(const s of [-1,1]){for(let z=-396;z<400;z+=7){if(Math.abs(Math.abs(z)-75)<9)continue;PP(.14,3,s*25,z)}for(let x=-396;x<400;x+=7){if(Math.abs(Math.abs(x)-25)<9)continue;PP(3,.14,x,s*75)}}
 for(const sx of [-1,1])for(const sz of [-1,1]){for(let k=0;k<9;k++){const x=sx*(20.6+k*1.08);PP(.55,3,x,sz*67.6);PP(.55,3,x,sz*82.4)}for(let k=0;k<9;k++){const z=sz*(70.6+k*1.08);PP(3,.55,sx*17.6,z);PP(3,.55,sx*32.4,z)}}
 {const ms=new THREE.Mesh(mergeGeometries(pg),new THREE.MeshStandardMaterial({color:0xe9e6dc,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2}));ms.receiveShadow=true;nyG2.add(ms)}
 const doorAt=(id,name,fx,fz,yaw)=>nyDoor(id,name,fx,fz,yaw);
 // west side of the west avenue: brownstones (Julia's is the seventh), the library, the management office, shops
 let z=65,num=208;for(let i=0;i<9;i++){const w=8;const julia=i===6;const b=brownstone(X(-42),z-w/2,w,PI/2,num,julia);if(julia){const s=b.stoop;doorAt('stoop','Your brownstone',X(-35),z-w/2,PI/2);portal({x:s.x,z:s.z,r:.7,label:'Go inside · your brownstone',to:{x:HX+3,z:2.6,yaw:PI},msg:'Home'});NYPTS.stoop=[s.x+.6,s.z]}z-=w;num+=2}
 {const w=16,cz=z-w/2;const r=building({w,d:14,h:15,cx:X(-42),cz,rot:PI/2,tex:'white_stucco',col:0xd9d2c2,trim:0xbfb6a4,shop:false,sign:false});
  for(let x=-w/2+2;x<=w/2-2;x+=3)addBox('white_stucco',.7,6,.7,x,3,r.fz+.6,r.m,0xe8e2d4,3);addBox('white_stucco',w,.9,1.4,0,6.4,r.fz+.6,r.m,0xe8e2d4,3);for(let i=0;i<3;i++)addBox('white_stucco',w-1,.18,.5,0,.09+i*.18,r.fz+1.6-i*.3,r.m,0xd9d2c2,3);
  addBox('trim',2,3,.1,0,1.7,r.fz+.05,r.m,0x2a2520);sign3(['PUBLIC LIBRARY','BROOKLYN BRANCH'],{w:6,h:1.2,fg:'#2a2520',bg:null},X(-35)+.08,7.6,cz,PI/2,nyG2);doorAt('agency','Public library (calls with Brown)',X(-35),cz,PI/2);z-=w}
 for(const [id,w,sg,awn,name] of [['rent',10,'MANAGEMENT OFFICE · LEASING',0x2e4a5a,'Management office'],[null,8,'LAUNDROMAT',0x3a6a8a],[null,8,'BODEGA · OPEN 24 HRS',0xb03a2e],[null,8,'NAIL SALON',0x5b3b6b],[null,8,'HARDWARE',0x7a2e2e]]){const cz=z-w/2;walkup(X(-42),cz,w,PI/2,{sign:[sg],awn,signCol:'#fff3d8',fire:rnd()<.6,tower:rnd()<.3});if(id)doorAt(id,name,X(-35),cz,PI/2);z-=w}
 // the inner block, west face (looking at the brownstones): the corner café, the bookshop, the taqueria
 z=51;for(const [id,w,sg,awn,name,o={}] of [['kitchen',10,'CORNER CAFÉ',0x2f6b4f,'Corner Café',{glow:0xffc070}],['f_bookshop',10,'BOOKS · USED & NEW',0x1f3b5a,'Bookshop'],[null,8,'WINE & SPIRITS',0x5b3b6b],['f_taqueria',10,'TAQUERIA',0xb05a2a,'Taqueria'],[null,8,'PIZZA · BY THE SLICE',0x7a1f1f],[null,10,'DRY CLEANER',0x2e4a5a],[null,10,'FLOWERS',0x2f6b4f],[null,8,'TAILOR',0x3a3a3a],[null,10,'RECORDS',0x5b3b6b],[null,8,'BARBER',0x1f3b5a],[null,10,'THRIFT',0xb05a2a]]){const cz=z-w/2;walkup(X(-8),cz,w,-PI/2,{sign:[sg],awn,signCol:'#fff3d8',fire:rnd()<.5,tower:rnd()<.25,glow:o.glow});if(id)doorAt(id,name,X(-15),cz,-PI/2);z-=w}
 // the inner block, east face: the post house, bagels, the pharmacy, coffee roasters
 z=51;for(const [id,w,sg,awn,name,o={}] of [['f_edit_bay',10,'POST HOUSE · EDIT BAY',0x5b3b6b,'Post house (edit bay)',{glow:0x9ad0ff}],[null,8,'BAGELS',0xb05a2a],[null,10,'PHARMACY',0x1f3b5a],[null,12,'COFFEE · ROASTERS',0x3a3a3a,null,{glow:0xffc070}],[null,8,'SHOES',0x7a2e2e],[null,10,'BAKERY',0xb05a2a],[null,8,'CHECK CASHING',0x2f6b4f],[null,12,'HARDWARE',0x3a3a3a],[null,8,'LIQUORS',0x7a1f1f],[null,8,'DRY CLEANER',0x2e4a5a],[null,8,'NEWS · LOTTO',0x7a2e2e]]){const cz=z-w/2;walkup(X(8),cz,w,PI/2,{sign:[sg],awn,signCol:'#fff3d8',fire:rnd()<.5,tower:rnd()<.25,glow:o.glow});if(id)doorAt(id,name,X(15),cz,PI/2);z-=w}
 // the inner block's two ends: the deli on the south corner, a bakery on the north
 walkup(-0+X(-7),-58,16,PI,{sign:['DELI · GROCERY'],awn:0x2f6b4f,fire:true});walkup(X(8),-58,14,PI,{sign:['FLOWERS · PLANTS'],awn:0x2f6b4f});
 walkup(X(-6),58,18,0,{sign:['BAKERY · ESPRESSO'],awn:0xb05a2a,glow:0xffc070,fire:true});walkup(X(9),58,12,0,{sign:['BOOKS'],awn:0x1f3b5a});
 // east side of the east avenue: flowers, the cinema, the diner, the St. James Pictures tower
 z=65;walkup(X(42),z-5,10,-PI/2,{sign:['FLOWERS'],awn:0x2f6b4f,fire:true});z-=10;
 {const w=22,cz=z-w/2;const r=building({w,d:14,h:16,cx:X(42),cz,rot:-PI/2,tex:'white_stucco',col:0x7a2e34,trim:0xe8c37a,shop:true,sign:false,awn:false,glow:0xffb27a});
  addBox('metal',w-4,2.2,2.8,0,5.4,r.fz+1.4,r.m,0x1a1418);addBox('trim',w-3.8,.18,3,0,6.55,r.fz+1.4,r.m,0xe8c37a);addBox('trim',w-3.8,.18,3,0,4.25,r.fz+1.4,r.m,0xe8c37a);
  const mq=signMesh(['KINGSBRIDGE CINEMA','TONIGHT · MOONWALK BROOKLYN · PREMIERE'],{w:w-4.4,h:1.7,fg:'#fff4d8',bg:'#16121a',neon:true});placeAt(mq,r.m,0,5.4,r.fz+2.82);
  const bl=[];for(let x=-(w-4)/2;x<=(w-4)/2;x+=.5)for(const y of [4.3,6.5])bl.push(new V3(x,y,r.fz+2.9).applyMatrix4(r.m));const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:0xffd27a}),bl.length);bl.forEach((p,i)=>im.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)));nyG2.add(im);nightBasics.push([im.material,1.2,3.2]);
  doorAt('theater','Kingsbridge Cinema',X(35),cz,-PI/2);z-=w}
 walkup(X(42),z-7,14,-PI/2,{sign:['DINER · OPEN LATE'],awn:0x7a1f1f,fire:true,glow:0xffc070});z-=14;walkup(X(42),z-5,10,-PI/2,{sign:['WINE & SPIRITS'],awn:0x5b3b6b});z-=10;
 {const w=48,cz=z-w/2,d=30;const r=building({w,d,h:150,cx:X(35+d/2),cz,rot:-PI/2,tex:'white_stucco',col:0x8e9aa6,trim:0x3a4048,trimDark:0x202226,glassy:true,shop:true,sign:false,awn:false,glow:0xfff0d8});
  addBox('metal',w*.5,.4,4,0,4.6,r.fz+2,r.m,0x202226);sign3(['ST. JAMES PICTURES','LOBBY · ELEVATORS TO FLOOR 32 AND THE ROOF'],{w:10,h:1.5,fg:'#f5d28a',bg:'#15171c'},X(35)-.09,6.2,cz,-PI/2,nyG2);
  for(const s of [-1,1]){box('metal',.14,7,.14,X(31.6),3.6,cz+s*8,0x9aa0a6);const fl=signMesh([''],{w:1.6,h:1,fg:'#fff',bg:s>0?'#1f3b5a':'#8a1c2a'});fl.position.set(X(31.6),6.4,cz+s*8+.85);fl.rotation.y=-PI/2;nyG2.add(fl);circles.push({x:X(31.6),z:cz+s*8,r:.2})}
  doorAt('tower','St. James Pictures tower',X(35),cz,-PI/2);NYPTS.gate=[X(32),cz];NYPTS.tower=[X(32),cz];portal({x:X(33.8),z:cz,r:1.1,label:'Take the elevator · St. James Pictures, Floor 32',to:{x:NX-18.4,z:HZ,yaw:PI/2},msg:'St. James Pictures · Floor 32'});z-=w}
 for(const [w,sg,awn] of [[10,'SHOES',0x7a2e2e],[8,'PHARMACY',0x1f3b5a],[8,'BAKERY',0xb05a2a]]){walkup(X(42),z-w/2,w,-PI/2,{sign:[sg],awn,fire:true,tower:rnd()<.3});z-=w}
 // across the cross streets: the next blocks north and south
 for(const s of [-1,1]){let x=-15;for(const [w,sg,awn] of [[10,s<0?'TAILOR':'DRY CLEANER',0x3a3a3a],[10,s<0?'CHECK CASHING':'HARDWARE',0x7a2e2e],[10,s<0?'SHOES':'WINE & SPIRITS',0x5b3b6b]]){walkup(X(x+w/2),s*92,w,s<0?0:PI,{sign:[sg],awn,fire:true,tower:rnd()<.3});x+=w}}
 const farB=(cx,cz,w,d,rot)=>building({w,d,h:14+rnd()*26,cx,cz,rot,far:true,shop:false});
 for(const s of [-1,1]){for(let zz=99;zz<300;){const w=10+rnd()*8;farB(X(-42),s*(zz+w/2),w,14,PI/2);farB(X(42),s*(zz+w/2),w,14,-PI/2);farB(X(-8),s*(zz+w/2),w,14,-PI/2);farB(X(8),s*(zz+w/2),w,14,PI/2);zz+=w}
  for(let xx=35;xx<300;){const w=10+rnd()*8;for(const sx of [-1,1]){farB(X(sx*(xx+w/2)),s*92,w,14,s<0?0:PI);if(xx>49)farB(X(sx*(xx+w/2)),s*58,w,14,s<0?PI:0)}xx+=w}}
  for(let i=0;i<70;i++){const s=rnd()<.5?-1:1,x=X(s*(90+rnd()*260)),zz=(rnd()-.5)*700;building({w:16+rnd()*20,h:30+rnd()*120,d:16+rnd()*20,cx:x,cz:zz,rot:0,far:true,shop:false,glassy:rnd()<.5,col:pick([0x9aa6b2,0xb8c0c8,0x7d8a96,0xa89f94,0x8c8276])})}
 solid(X(-1.5),X(1.5),-52,52,13);
 // street furniture along the curbs: lamps, trees, hydrants
 const doors=Object.values(DOORS.NY);const clearOf=(x,zz)=>!doors.some(d=>Math.hypot(d.x-x,d.z-zz)<3.2);
 const lamp=P.lamp.scene;const lh=new THREE.Box3().setFromObject(lamp).getSize(new V3()).y;const tg=treeGeo(),tms=[];
 const putLamp=(x,zz,ry)=>{const l=lamp.clone();l.scale.setScalar(7/lh);l.position.set(x,.15,zz);l.rotation.y=ry;nyG2.add(l);circles.push({x,z:zz,r:.25});lampSpots.push(new V3(x-Math.cos(ry)*1.4,6.6,zz+Math.sin(ry)*1.4))};
 const putTree=(x,zz)=>{if(!clearOf(x,zz))return;tms.push(new THREE.Matrix4().compose(new V3(x,.15,zz),new THREE.Quaternion().setFromAxisAngle(UP,rnd()*6),new V3(1,.9+rnd()*.3,1)));circles.push({x,z:zz,r:.35});box('trim',1.4,.06,1.4,x,.17,zz,0x3a2e24)};
 for(const s of [-1,1]){for(let zz=-60;zz<=60;zz+=20){putLamp(X(s*19.4),zz,s<0?0:PI);putLamp(X(s*30.4),zz+10,s<0?PI:0)}for(let zz=-55;zz<=55;zz+=11){if(Math.abs(zz%20)<3)continue;putTree(X(s*19.2),zz+3);if(s<0||(zz<14&&zz>-42))continue;putTree(X(30.6),zz-2)}
  for(let xx=-10;xx<=10;xx+=20){putLamp(X(xx),s*69.4,s<0?-PI/2:PI/2);putLamp(X(xx),s*80.6,s<0?PI/2:-PI/2)}}
 const ti=new THREE.InstancedMesh(tg.t,new THREE.MeshStandardMaterial({color:0x4a3b2e,roughness:.95}),tms.length),ci=new THREE.InstancedMesh(tg.c,new THREE.MeshStandardMaterial({color:0x557a3a,roughness:.85,flatShading:true}),tms.length);tms.forEach((m,i)=>{ti.setMatrixAt(i,m);ci.setMatrixAt(i,m);ci.setColorAt(i,new THREE.Color().setHSL(.25+rnd()*.05,.42,.27+rnd()*.08))});ti.castShadow=ci.castShadow=true;nyLeaf=ci;nyG2.add(ti,ci);
 for(const [x,zz] of [[-19.3,24],[30.6,40],[-30.6,-30],[19.3,-40],[-6,69.3],[6,-80.7]]){const o=P.hydrant.scene.clone();o.position.set(X(x),.15,zz);nyG2.add(o);circles.push({x:X(x),z:zz,r:.3})}
 // a subway entrance on the north corner, a steam stack in the cross street, a hot dog cart by the tower
 {const sx=X(6),sz=82.8;for(const [w,d,x,zz] of [[4.2,.08,0,-1.3],[4.2,.08,0,1.3],[.08,2.6,2.05,0]])box('metal',w,1.05,d,sx+x,.68,sz+zz,0x1f5a3a);const gm=new THREE.MeshStandardMaterial({color:0x2aff7a,emissive:0x2aff7a,emissiveIntensity:1.2});lampMats.push(gm);
  for(const zz of [-1.3,1.3]){box('metal',.08,2.4,.08,sx-2.05,1.3,sz+zz,0x1f5a3a);const gl=new THREE.Mesh(new THREE.SphereGeometry(.22,14,10),gm);gl.position.set(sx-2.05,2.6,sz+zz);nyG2.add(gl)}sign3(['SUBWAY','UPTOWN & THE BRONX · DOWNTOWN & BROOKLYN'],{w:2.6,h:.7,fg:'#fff',bg:'#111'},sx-2.1,1.6,sz,-PI/2,nyG2);solid(sx-2.1,sx+2.1,sz-1.35,sz+1.35,1.2)}
 {const st=canvasTex(64,256,(x,w,h)=>{for(let y=0;y<h;y+=32){x.fillStyle=(y/32)%2?'#f6f2ea':'#e8551e';x.fillRect(0,y,w,32)}});const c=new THREE.Mesh(new THREE.CylinderGeometry(.35,.4,2.4,16),new THREE.MeshStandardMaterial({map:st,roughness:.6}));c.position.set(X(-8),1.2,78.6);c.castShadow=true;nyG2.add(c);circles.push({x:X(-8),z:78.6,r:.4});
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(128,128,(q,w,h)=>{const r=q.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=r;q.fillRect(0,0,w,h)}),transparent:true,depthWrite:false}));sp.scale.set(3,4.5,1);sp.position.set(X(-8),4.4,78.6);nyG2.add(sp)}
 box('metal',1,1,1.8,X(32.2),.65,4,0xc0c4c8);box('fabric',1.6,.06,2.2,X(32.2),2.2,4,0xe0b23a);box('metal',.05,1,.05,X(32.2),1.7,4,0x444);circles.push({x:X(32.2),z:4,r:1});
 // taxis on the one-way loop around the block
 const cols=[0xf2b705,0xf2b705,0xf2b705,0x111214,0xf2b705,0x9ea3a8,0xf2b705];const tsign=new THREE.BoxGeometry(.9,.28,.3),tsm=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff3c0,emissiveIntensity:.5});
 for(let i=0;i<cols.length;i++){const c=makeCar(cols[i]);if(cols[i]===0xf2b705){const s=new THREE.Mesh(tsign,tsm);s.position.set(-.5,1.62,0);c.g.add(s)}c.s=i*NYLOOP.L/cols.length+rnd()*8;c.v=0;c.cruise=7+rnd()*2;c.yawW=0;nyTaxis.push(c);const q=loopAt(c.s);c.g.position.set(q.x,.02,q.z)}
 flushTo(nyG2);
 for(let i=colliders.length-1;i>=0;i--){const b=colliders[i],cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2;if(cx>2000&&cx<4000&&Math.abs(cz)<1000&&(Math.abs(cx-NX)>52||Math.abs(cz)>100))colliders.splice(i,1)}}
function updateTaxis(dt){if(cityNow!=='NY')return;const p=player.pos,onSt=zoneAt(p.x,p.z)==='nyst',L=NYLOOP.L;
 for(const c of nyTaxis){let tg=c.cruise;let ahead=1e9;for(const o of nyTaxis){if(o===c)continue;const d=((o.s-c.s)%L+L)%L;if(d<ahead)ahead=d}if(ahead<14)tg=Math.min(tg,(ahead-6.5)*1.2);
  const q=loopAt(c.s);if(loopAt(c.s+9).arc||q.arc)tg=Math.min(tg,4.5);
  if(onSt){const dx=p.x-q.x,dz=p.z-q.z,f=dx*q.hx+dz*q.hz,sd=Math.abs(-dx*q.hz+dz*q.hx);if(f>0&&f<11&&sd<2&&!(f<2.8&&sd>1.2))tg=Math.min(tg,(f-3.4)*1.4)}
  tg=Math.max(0,tg);c.v+=clamp(tg-c.v,-9*dt,3.2*dt);c.s=(c.s+c.v*dt)%L;const r=loopAt(c.s);c.g.position.set(r.x,.02,r.z);c.yawW=Math.atan2(-r.hz,r.hx);c.g.rotation.y=c.yawW;c.wheels.forEach(w=>w.rotation.z-=c.v*dt/.34)}}
/* floor 32: open office, glass conference rooms, Sebastian's corner office, elevators to the lobby and the roof */
function glassWall(x0,z0,x1,z1,gaps=[]){const horiz=Math.abs(z1-z0)<.01;const L=horiz?x1-x0:z1-z0;let segs=[[0,L]];for(const [a,b] of gaps){const n=[];for(const [s,e] of segs){if(b<=s||a>=e){n.push([s,e]);continue}if(a>s)n.push([s,a]);if(b<e)n.push([b,e])}segs=n}
 for(const [s,e] of segs){const l=e-s,m=s+l/2;if(l<.05)continue;if(horiz){box('glasswall',l,3,.06,x0+m,1.65,z0,0xffffff);box('metal',l,.08,.1,x0+m,3.1,z0,0x30343a);box('metal',l,.06,.1,x0+m,.2,z0,0x30343a);solid(x0+s,x0+e,z0-.06,z0+.06,3.2)}
  else{box('glasswall',.06,3,l,x0,1.65,z0+m,0xffffff);box('metal',.1,.08,l,x0,3.1,z0+m,0x30343a);box('metal',.1,.06,l,x0,.2,z0+m,0x30343a);solid(x0-.06,x0+.06,z0+s,z0+e,3.2)}}
 for(const [a,b] of gaps)for(const t of [a,b]){if(horiz)box('metal',.08,3,.12,x0+t,1.65,z0,0x30343a);else box('metal',.12,3,.08,x0,1.65,z0+t,0x30343a)}}
function buildOffice(P){const g=new THREE.Group();scene.add(g);const ox=NX,oz=HZ,W=43,D=29;const X=x=>ox+x,Z=z=>oz+z;
 box('carpet',W+1,.3,D+1,ox,0,oz,0x5d626a);for(let x=-20;x<=20;x+=5)box('carpet',.08,.005,D,X(x),.151,oz,0x50555c);
 box('inwall',W+1,.25,D+1,ox,3.55,oz,0xf3f3f1);for(let x=-18;x<=18;x+=6)for(let z=-12;z<=12;z+=6)box('glow',3.6,.04,.5,X(x),3.41,Z(z),0xfbfbff);
 const view=skylineTex();const vm=new THREE.MeshBasicMaterial({map:view,fog:false});
 // window walls (east, north, south), solid core wall (west) with elevators
 for(const [x,z,w,ry] of [[W/2+.5,0,D,-PI/2],[0,-D/2-.5,W,0],[0,D/2+.5,W,PI]]){const pl=new THREE.Mesh(new THREE.PlaneGeometry(w,3.4),vm);pl.position.set(X(x),1.75,Z(z));pl.rotation.y=ry;g.add(pl)}
 for(let z=-D/2;z<=D/2;z+=2.4)box('metal',.14,3.4,.14,X(W/2+.1),1.75,Z(z),0x2a2e34);for(let x=-W/2;x<=W/2;x+=2.4){box('metal',.14,3.4,.14,X(x),1.75,Z(-D/2-.1),0x2a2e34);box('metal',.14,3.4,.14,X(x),1.75,Z(D/2+.1),0x2a2e34)}
 box('metal',.4,.5,D,X(W/2+.1),.25,oz,0x2a2e34);box('metal',W,.5,.4,ox,.25,Z(-D/2-.1),0x2a2e34);box('metal',W,.5,.4,ox,.25,Z(D/2+.1),0x2a2e34);
 solid(X(W/2),X(W/2+1),Z(-D/2-1),Z(D/2+1),4);solid(X(-W/2-1),X(W/2+1),Z(-D/2-1),Z(-D/2),4);solid(X(-W/2-1),X(W/2+1),Z(D/2),Z(D/2+1),4);
 box('inwall',.5,3.5,D+1,X(-W/2-.25),1.75,oz,0xd8d4cc);solid(X(-W/2-1),X(-W/2),Z(-D/2),Z(D/2),4);
 for(const z of [-2.8,2.8]){box('metal',.1,2.4,1.5,X(-W/2+.02),1.35,Z(z),0xb8bcc2);box('metal',.12,.08,1.6,X(-W/2+.04),2.6,Z(z),0x2a2e34)}
 sign3(['↓ LOBBY · STREET'],{w:2.2,h:.4,fg:'#fff',bg:'#22262c'},X(-W/2+.08),2.95,oz,PI/2,g);
 portal({x:X(-W/2+.7),z:Z(-2.8),r:1,label:'Elevator down to the street',to:{x:NX+31.4,z:DOORS.NY.tower.z,yaw:-PI/2},msg:'Street level'});portal({x:X(-W/2+.7),z:Z(2.8),r:1,label:'Elevator down to the street',to:{x:NX+31.4,z:DOORS.NY.tower.z,yaw:-PI/2},msg:'Street level'});
 // roof elevator on the north wall near the core
 box('metal',1.5,2.4,.1,X(-15),1.35,Z(-D/2+.05),0xc9a24a);sign3(['↑ ROOF GARDEN'],{w:1.8,h:.4,fg:'#1b1404',bg:'#f5c451'},X(-15),2.95,Z(-D/2+.12),0,g);
 portal({x:X(-15),z:Z(-D/2+.8),r:.9,label:'Elevator up to the roof garden',to:{x:NX-12,z:-HZ,yaw:PI/2},msg:'Roof garden'});
 // reception and the company wall
 box('gloss',3.4,1.1,1,X(-12),.7,Z(-5.2),0xf4f2ee);box('gold',3.5,.06,1.1,X(-12),1.27,Z(-5.2),0xc9a24a);solid(X(-13.7),X(-10.3),Z(-5.7),Z(-4.7),1.2);
 box('inwall',5,3.2,.25,X(-11),1.75,Z(-D/2+.2),0x2a2e34);sign3(['ST. JAMES PICTURES','FLOOR 32 · DEVELOPMENT · PRODUCTION'],{w:4.6,h:1.2,fg:'#f5d28a',bg:'#1a1c22'},X(-11),2.2,Z(-D/2+.36),0,g);
 // glass rooms: north (Conference A, war room), south (boardroom, Sebastian's office)
 glassWall(X(-8),Z(-7),X(12),Z(-7),[[4,5.8],[13.6,15]]);glassWall(X(-8),Z(-D/2),X(-8),Z(-7));glassWall(X(2),Z(-D/2),X(2),Z(-7));glassWall(X(12),Z(-D/2),X(12),Z(-7));
 glassWall(X(-8),Z(7),X(21.5),Z(7),[[4.4,6.2],[14,20],[22,23.4]]);glassWall(X(-8),Z(7),X(-8),Z(D/2));glassWall(X(6),Z(7),X(6),Z(D/2));glassWall(X(12),Z(7),X(12),Z(D/2));
 const roomSign=(t,x,z,ry)=>sign3([t],{w:2.2,h:.36,fg:'#fff',bg:'#22262c'},x,2.85,z,ry,g);
 roomSign('CONFERENCE A',X(-3),Z(-6.92),PI);roomSign('WAR ROOM',X(7),Z(-6.92),PI);roomSign('BOARDROOM',X(-1),Z(6.92),0);roomSign('SEBASTIAN ST. JAMES',X(16.7),Z(6.92),0);
 const chair=(x,z,ry)=>{const o=P.chair.scene.clone();o.position.set(x,.15,z);o.rotation.y=ry;o.scale.setScalar(.85);g.add(o);circles.push({x,z,r:.32})};
 const table=(x,z,w,d,col=0xf0ece4)=>{box('gloss',w,.08,d,x,.92,z,col);box('metal',.12,.78,d*.6,x-w/2+.5,.53,z,0x30343a);box('metal',.12,.78,d*.6,x+w/2-.5,.53,z,0x30343a);solid(x-w/2,x+w/2,z-d/2,z+d/2,1)};
 // Conference A
 table(X(-3),Z(-11.2),4.4,1.4);for(let i=-1;i<=1;i++){chair(X(-3+i*1.4),Z(-12.4),0);chair(X(-3+i*1.4),Z(-10),PI)}
 const deck=canvasTex(1024,512,(c,w,h)=>{c.fillStyle='#14161c';c.fillRect(0,0,w,h);c.fillStyle='#f5c451';c.font='700 56px Oswald, Impact';c.fillText('BROOKLYN SHOOT · WEEK 1',40,90);c.fillStyle='#fff';c.font='500 34px Inter';['Locations: the block, the stoop, the corner store','Schedule: 5 days · 31 setups','People: crew of 18 · 4 cast','Risks: weather, permits, noise'].forEach((t,i)=>c.fillText(t,40,170+i*70))});
 const dm=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.6),new THREE.MeshBasicMaterial({map:deck}));dm.position.set(X(-3),2,Z(-D/2+.08));g.add(dm);
 // war room: a schedule board covered in cards
 const board=canvasTex(1024,512,(c,w,h)=>{c.fillStyle='#f7f7f4';c.fillRect(0,0,w,h);c.fillStyle='#222';c.font='700 34px Inter';['MON','TUE','WED','THU','FRI'].forEach((d,i)=>c.fillText(d,30+i*200,46));c.strokeStyle='#bbb';for(let i=1;i<5;i++){c.beginPath();c.moveTo(i*200+10,10);c.lineTo(i*200+10,h-10);c.stroke()}
  const cs=['#ffe066','#9be7ff','#ffb3c7','#b8f2a0','#ffd0a0'];for(let i=0;i<5;i++)for(let k=0;k<4+Math.floor(Math.random()*3);k++){c.fillStyle=cs[(i+k)%5];c.fillRect(30+i*200,70+k*70,160,56);c.fillStyle='#333';c.font='500 18px Inter';c.fillText(['EXT. STOOP','INT. BODEGA','EXT. CORNER','INT. APT','EXT. ROOF','NIGHT SHOOT'][(i*3+k)%6],40+i*200,104+k*70)}});
 const bmesh=new THREE.Mesh(new THREE.PlaneGeometry(6,3),new THREE.MeshStandardMaterial({map:board,roughness:.6}));bmesh.position.set(X(7),1.8,Z(-D/2+.08));g.add(bmesh);
 box('gloss',2.2,1.05,1,X(8),.6,Z(-11),0x30343a);solid(X(6.9),X(9.1),Z(-11.5),Z(-10.5),1.1);
 // boardroom
 table(X(-1),Z(11.2),7,1.8,0x3a2a22);for(let i=-2;i<=2;i++){chair(X(-1+i*1.4),Z(9.8),PI);chair(X(-1+i*1.4),Z(12.6),0)}
 const brd=canvasTex(1024,512,(c,w,h)=>{c.fillStyle='#0d0f14';c.fillRect(0,0,w,h);c.fillStyle='#f5c451';c.font='700 64px Oswald, Impact';c.textAlign='center';c.fillText('PITCH',w/2,200);c.fillStyle='#fff';c.font='500 34px Inter';c.fillText('Logline · Audience · Why now · The ask',w/2,290)});
 const bs=new THREE.Mesh(new THREE.PlaneGeometry(4,2),new THREE.MeshBasicMaterial({map:brd}));bs.position.set(X(-1),2,Z(D/2-.08));bs.rotation.y=PI;g.add(bs);
 // Sebastian's corner office
 {const o=P.desk.scene.clone();o.position.set(X(17.5),.15,Z(12));o.rotation.y=PI;g.add(o);solid(X(16.3),X(18.7),Z(11.4),Z(12.7),1);chair(X(17.5),Z(13.2),PI);chair(X(16.8),Z(10.3),0);chair(X(18.4),Z(10.3),0);
  const s=P.sofa.scene.clone();s.position.set(X(20.6),.15,Z(9.5));s.rotation.y=-PI/2;g.add(s);solid(X(19.8),X(21.2),Z(8.2),Z(10.8),1);const pl=P.plant.scene.clone();pl.position.set(X(13),.15,Z(13.6));g.add(pl)}
 // open-plan desks with monitors, a coffee bar, plants
 for(const z of [-3.6,3.6])for(let x=0;x<=17;x+=4.2){box('gloss',2.8,.06,1.3,X(x),.78,Z(z),0xf2f0ea);box('metal',.06,.7,1.1,X(x-1.3),.43,Z(z),0x30343a);box('metal',.06,.7,1.1,X(x+1.3),.43,Z(z),0x30343a);
  box('metal',.7,.42,.04,X(x-.5),1.12,Z(z+(z<0?-.4:.4)),0x0b0b10);box('glow',.66,.38,.01,X(x-.5),1.12,Z(z+(z<0?-.38:.38)),0x5a7ab0);solid(X(x-1.4),X(x+1.4),Z(z-.65),Z(z+.65),1)}
 box('gloss',5,1,.9,X(-17),.6,Z(D/2-1),0xf4f2ee);box('metal',1.1,.5,.6,X(-18),1.35,Z(D/2-1),0x22262c);solid(X(-19.5),X(-14.5),Z(D/2-1.5),Z(D/2),1);
 for(const [x,z] of [[-20,-12],[20,-12],[-20,5.5]]){const o=P.plant.scene.clone();o.position.set(X(x),.15,Z(z));g.add(o);circles.push({x:X(x),z:Z(z),r:.45})}
 for(const [x,z] of [[-12,0],[0,0],[12,0],[-4,-11],[7,-11],[-1,11],[17,11]])lampSpots.push(new V3(X(x),3.1,Z(z)));
 VENUE.nyoff={workers:[[X(.4),Z(-2.5),PI],[X(8.8),Z(2.5),0],[X(12.6),Z(-2.5),PI],[X(17.2),Z(2.5),0],[X(-12),Z(-6.2),0]]};
 flushTo(g);
 const d=(id,name,x,z,yaw)=>{const m=T4(X(x),Z(z),yaw);const p=new V3(0,0,1.7).applyMatrix4(m);DOORS.NY[id]={x:p.x,z:p.z,yaw,name,m,fz:0,district:false,room:null,label:null}};
 d('stage','Conference Room A (Floor 32)',-3.1,-7.3,PI);d('planner','War room (Floor 32)',6.3,-7.3,PI);d('boardroom','Boardroom (Floor 32)',-2.7,7.3,0);d('f_commissary',"Sebastian's office (Floor 32)",14.7,7.3,0)}

/* the roof garden */
function buildRoof(P){const g=new THREE.Group();scene.add(g);const rz=-HZ,W=38,D=28;const X=x=>NX+x,Z=z=>rz+z;
 box('floorwood',W+1,.3,D+1,NX,0,rz,0x8a6a4c);box('stone',W+3,1.15,.5,NX,.58,Z(-D/2-.25),0x9a958c);box('stone',W+3,1.15,.5,NX,.58,Z(D/2+.25),0x9a958c);box('stone',.5,1.15,D,X(-W/2-.25),.58,rz,0x9a958c);box('stone',.5,1.15,D,X(W/2+.25),.58,rz,0x9a958c);
 box('stone',W+4,40,D+4,NX,-20.1,rz,0x6b6660);
 solid(X(-W/2-1),X(W/2+1),Z(-D/2-1),Z(-D/2),1.2);solid(X(-W/2-1),X(W/2+1),Z(D/2),Z(D/2+1),1.2);solid(X(-W/2-1),X(-W/2),Z(-D/2),Z(D/2),1.2);solid(X(W/2),X(W/2+1),Z(-D/2),Z(D/2),1.2);
 // elevator bulkhead
 box('brick',4,3.6,6,X(-17),1.95,rz,0x8a5a46);box('metal',.1,2.4,1.4,X(-14.98),1.35,rz,0xc9a24a);sign3(['↓ FLOOR 32'],{w:1.4,h:.36,fg:'#1b1404',bg:'#f5c451'},X(-14.92),2.9,rz,PI/2,g);solid(X(-19.2),X(-15),Z(-3),Z(3),4);
 portal({x:X(-14.3),z:rz,r:.85,label:'Elevator down to Floor 32',to:{x:NX-15,z:HZ-11.2,yaw:0},msg:'St. James Pictures · Floor 32'});
 // the open bar
 box('gloss',14,1.15,.9,NX,.72,Z(-11.4),0x1d1a18);box('gold',14.2,.06,1,NX,1.32,Z(-11.4),0xc9a24a);box('inwall',14,2.2,.4,NX,1.25,Z(-13.4),0x2a2420);
 for(let i=0;i<30;i++)box('glow',.11,.32,.11,X(-6.6+(i%15)*.94),1.75+Math.floor(i/15)*.5,Z(-13.15),pick([0xffc070,0x9ad0ff,0xff8aa0,0xfff0c0,0x9aff9a]));solid(X(-7),X(7),Z(-14),Z(-10.9),1.3);
 sign3(['OPEN BAR'],{w:2.6,h:.6,fg:'#ffd27a',bg:'#1a1410',neon:true},NX,2.75,Z(-13.15),0,g);VENUE.nyroof={bar:[NX,Z(-12.6),0]};
 // planters, trees, lounge, heaters, string lights
 const tg=treeGeo(),tm=[];const plant=(x,z,w,d)=>{box('trim',w,.8,d,X(x),.55,Z(z),0x4a3a2e);box('fabric',w-.2,.08,d-.2,X(x),.96,Z(z),0x2f4a24);solid(X(x-w/2),X(x+w/2),Z(z-d/2),Z(z+d/2),1)};
 for(const [x,z,w,d] of [[17,-8,2,8],[17,6,2,10],[0,12.6,12,1.6],[-12,12.6,6,1.6],[12,12.6,6,1.6],[-10,-12.6,5,1.4],[11,-12.6,6,1.4]])plant(x,z,w,d);
 for(const [x,z] of [[17,-10],[17,-6],[17,4],[17,9],[-4,12.6],[4,12.6]])tm.push(new THREE.Matrix4().compose(new V3(X(x),.9,Z(z)),new THREE.Quaternion(),new V3(.6,.55,.6)));
 const ti=new THREE.InstancedMesh(tg.t,new THREE.MeshStandardMaterial({color:0x4a3b2e}),tm.length),ci=new THREE.InstancedMesh(tg.c,new THREE.MeshStandardMaterial({color:0x4f7a3a,flatShading:true}),tm.length);tm.forEach((m,i)=>{ti.setMatrixAt(i,m);ci.setMatrixAt(i,m)});ti.castShadow=ci.castShadow=true;g.add(ti,ci);
 for(const [x,z,ry] of [[-6,9.2,PI],[6,9.2,PI],[13.5,0,-PI/2]]){const s=P.sofa.scene.clone();s.position.set(X(x),.15,Z(z));s.rotation.y=ry;g.add(s);solid(X(x)-1.3,X(x)+1.3,Z(z)-.7,Z(z)+.7,1)}
 const hm=new THREE.MeshStandardMaterial({color:0x331a00,emissive:0xff7a2a,emissiveIntensity:1.4});lampMats.push(hm);
 for(const [x,z] of [[-10,-4],[9,-3],[-2,6]]){box('metal',.14,2.3,.14,X(x),1.3,Z(z),0x8a8f94);box('metal',.9,.08,.9,X(x),2.5,Z(z),0x8a8f94);const h=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.5,10),hm);h.position.set(X(x),2.15,Z(z));g.add(h);circles.push({x:X(x),z:Z(z),r:.35})}
 {const bm=new THREE.MeshStandardMaterial({color:0xfff0d0,emissive:0xffc070,emissiveIntensity:0,roughness:.4});lampMats.push(bm);const pts=[];const wire=new THREE.LineBasicMaterial({color:0x222222});
  const poles=[[-14,-10],[14,-10],[14,10],[-14,10],[0,-10],[0,10]];for(const [x,z] of poles){box('metal',.1,4,.1,X(x),2.1,Z(z),0x222);circles.push({x:X(x),z:Z(z),r:.15})}
  for(const [a,b] of [[0,2],[1,3],[4,5],[0,1],[3,2],[0,5],[1,5],[3,4],[2,4]]){const A=new V3(X(poles[a][0]),4,Z(poles[a][1])),B=new V3(X(poles[b][0]),4,Z(poles[b][1])),seg=[];for(let k=0;k<=16;k++){const t=k/16,p=A.clone().lerp(B,t);p.y-=Math.sin(t*PI)*.8;seg.push(p);if(k%2)pts.push(p.clone().add(new V3(0,-.1,0)))}g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seg),wire))}
  const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.08,8,6),bm,pts.length);pts.forEach((p,i)=>im.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)));g.add(im)}
 const tbl=[[-9,-6],[-4,-2],[3,-6],[8,1],[-8,3],[2,4],[10,-7],[-12,-1],[12,6]];
 for(const [x,z] of tbl){box('metal',.08,1.05,.08,X(x),.68,Z(z),0x222);box('gloss',.9,.05,.9,X(x),1.2,Z(z),0x1a1a1a);box('glow',.07,.1,.07,X(x),1.27,Z(z),0xffc070);circles.push({x:X(x),z:Z(z),r:.45})}
 for(const [x,z] of [[-6,-2],[6,-3],[0,4],[-10,6],[10,4],[0,-6]])lampSpots.push(new V3(X(x),3.6,Z(z)));
 VENUE.nyroof.spots=crowdSpots(tbl.map(([x,z])=>[X(x),Z(z)]));VENUE.nyroof.servers=[[-12,-8],[12,-8],[12,7],[-12,7],[-12,-8]].map(([x,z])=>new V3(X(x),.15,Z(z)));
 // the skyline around the roof, lit at night
 const wt=nightWinTex();wt.wrapS=wt.wrapT=THREE.RepeatWrapping;const sm=[];for(let i=0;i<4;i++){const t=wt.clone();t.needsUpdate=true;t.repeat.set(1+i,2+i);const m=new THREE.MeshStandardMaterial({color:0x5a6270,map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.32,roughness:.7});sm.push(m)}
 const bg=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);for(let i=0;i<110;i++){const a=rnd()*PI*2,r=70+rnd()*260,x=NX+Math.cos(a)*r,z=rz+Math.sin(a)*r;if(Math.abs(x-NX)<26&&Math.abs(z-rz)<20)continue;const h=10+rnd()*(r>120?160:70),w=10+rnd()*18,d=10+rnd()*18;const b=new THREE.Mesh(bg,pick(sm));b.scale.set(w,h+150,d);b.position.set(x,-150,z);g.add(b);
  if(rnd()<.25){const t=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,2.4,12),new THREE.MeshStandardMaterial({color:0x5a4634}));t.position.set(x,h+1.4,z);g.add(t)}}
 {const x=NX+90,z=rz-140;const s=new THREE.Mesh(new THREE.BoxGeometry(22,200,22).translate(0,100,0),sm[2]);s.position.set(x,-150,z);g.add(s);const s2=new THREE.Mesh(new THREE.BoxGeometry(14,30,14).translate(0,15,0),sm[2]);s2.position.set(x,50,z);g.add(s2);
  const sp=new THREE.Mesh(new THREE.ConeGeometry(4,34,8),new THREE.MeshStandardMaterial({color:0xd8dce2,emissive:0xbfd4ff,emissiveIntensity:.6,metalness:.6,roughness:.3}));sp.position.set(x,97,z);g.add(sp)}
 roofSky=sm;
 flushTo(g)}

/* Julia's brownstone apartment */
function buildHome(P){const g=new THREE.Group();scene.add(g);const W=12.4,D=8.4;const X=x=>HX+x;
 box('floorwood',W+1,.3,D+1,HX,0,0,0x9a7350);box('brick',W+1,3.6,.3,HX,1.9,-D/2-.15,0xb06a50);box('inwall',W+1,3.6,.3,HX,1.9,D/2+.15,0xf2ebe2);box('inwall',.3,3.6,D,X(-W/2-.15),1.9,0,0xf2ebe2);box('inwall',.3,3.6,D,X(W/2+.15),1.9,0,0xf2ebe2);box('inwall',W+1,.2,D+1,HX,3.75,0,0xf8f6f2);
 solid(X(-W/2-1),X(W/2+1),-D/2-1,-D/2,4);solid(X(-W/2-1),X(W/2+1),D/2,D/2+1,4);solid(X(-W/2-1),X(-W/2),-D/2,D/2,4);solid(X(W/2),X(W/2+1),-D/2,D/2,4);
 const view=canvasTex(1024,512,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#7fa3cf');gr.addColorStop(1,'#e8dccf');c.fillStyle=gr;c.fillRect(0,0,w,h);for(let x=0;x<w;x+=90){c.fillStyle=['#6e4636','#74503c','#8a4b3a'][x/90%3];c.fillRect(x,h*.35,86,h*.65);c.fillStyle='#2a3038';for(let y=h*.42;y<h;y+=70)for(let k=0;k<3;k++)c.fillRect(x+10+k*26,y,16,40)}c.fillStyle='#3f6a2e';for(let i=0;i<8;i++){c.beginPath();c.arc(Math.random()*w,h*.9,60+Math.random()*40,0,7);c.fill()}});
 for(const z of [-2,1.6]){const pl=new THREE.Mesh(new THREE.PlaneGeometry(1.4,2.2),new THREE.MeshBasicMaterial({map:view}));pl.position.set(X(W/2-.02),1.9,z);pl.rotation.y=-PI/2;g.add(pl);box('trim',.12,2.4,1.6,X(W/2-.05),1.9,z,0xf8f6f2)}
 box('trim',1.3,2.4,.1,X(3),1.35,D/2-.02,0x3a2418);sign3(['↓ THE STOOP'],{w:1.3,h:.3,fg:'#fff',bg:'#3a2418'},X(3),2.8,D/2-.06,PI,g);
 portal({x:X(3),z:D/2-.5,r:.7,label:'Go out to the street',to:{x:NYPTS.stoop[0],z:NYPTS.stoop[1],yaw:PI/2},msg:'Out on the street'});
 box('fabric',2.2,.5,3,X(-4.8),.4,-1.6,0xe8e0f0);box('fabric',2.2,.14,3,X(-4.8),.72,-1.6,0xfafafa);box('trim',2.4,1.2,.12,X(-4.8),1,-3.1,0x5a3e2e);solid(X(-5.9),X(-3.7),-3.2,0,1);
 {const o=P.desk.scene.clone();o.position.set(X(-.5),.15,-3.5);g.add(o);solid(X(-1.6),X(.6),-4.2,-2.9,1);box('metal',.5,.32,.03,X(-.5),1.05,-3.7,0x111);box('glow',.46,.28,.01,X(-.5),1.05,-3.68,0x9ab8ff)}
 {const s=P.sofa.scene.clone();s.position.set(X(3.6),.15,-3.3);g.add(s);solid(X(2.4),X(4.8),-4.1,-2.6,1);const c=P.ctable.scene.clone();c.position.set(X(3.6),.15,-1.6);g.add(c);const p=P.plant.scene.clone();p.position.set(X(5.6),.15,-3.6);g.add(p)}
 for(let s=0;s<4;s++){box('trim',2,.05,.4,X(-W/2+1.3),.4+s*.6,1.5,0x6b4a2f);for(let i=0;i<8;i++)box('trim',.12,.4,.28,X(-W/2+.5+i*.22),.62+s*.6,1.5,pick([0xc0392b,0x2c3e50,0xf1c40f,0x8e44ad,0x16a085]))}solid(X(-W/2),X(-W/2+2.4),1.2,1.8,2.5);
 const art=canvasTex(512,512,(c,w,h)=>{c.fillStyle='#c2185b';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='700 90px Oswald, Impact';c.textAlign='center';c.fillText('TOKYO',w/2,230);c.font='600 50px Inter';c.fillText('2027',w/2,320)});const am=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({map:art}));am.position.set(X(2),2.1,-D/2+.02);g.add(am);
 box('carpet',3.6,.02,2.4,X(1.5),.16,-.4,0xc9a3b8);lampSpots.push(new V3(HX-2,3.2,0),new V3(HX+3,3.2,0));
 box('trim',1.7,.07,.9,X(1.5),.92,-.6,0x8a5f3e);for(const [x,z] of [[-.75,-.36],[.75,-.36],[-.75,.36],[.75,.36]])box('trim',.07,.76,.07,X(1.5+x),.53,-.6+z,0x6b4a2f);box('metal',.42,.02,.3,X(1.55),.965,-.72,0xb9bec6);box('metal',.42,.28,.02,X(1.55),1.1,-.56,0xb9bec6);box('fabric',.22,.012,.3,X(1.05),.962,-.6,0xffffff);box('fabric',.22,.014,.3,X(.95),.972,-.5,0xfff3c4);box('gloss',.09,.1,.09,X(2.1),1,-.7,0xc2185b);solid(X(.65),X(2.35),-1.05,-.15,1);
 {const wd=makeWardrobe();wd.position.set(X(-.8),.15,D/2-.42);wd.rotation.y=PI;g.add(wd);solid(X(-1.95),X(.35),D/2-.8,D/2,2.5)}
 flushTo(g);DOORS.NY.room={x:X(-.5),z:-2.2,yaw:PI,name:'Home (the brownstone)',m:T4(X(-.5),-D/2+.1,0),fz:0,district:true,room:'room',label:null};
 DOORS.NY.room.x=X(-.8);DOORS.NY.room.z=D/2-1.7;DOORS.NY.room.yaw=0;DOORS.NY.room.m=T4(X(-.8),D/2-.42,PI)}

/* the airport, for takeoffs */
function buildAirport(P){airG=new THREE.Group();scene.add(airG);const AX=-3000;
 const gr=new THREE.Mesh(new THREE.PlaneGeometry(2400,1600).rotateX(-PI/2),new THREE.MeshStandardMaterial({color:0x6f7a55,roughness:1}));gr.position.set(AX,-.05,0);gr.receiveShadow=true;airG.add(gr);
 const asph=pbr('asphalt_02',{roughness:1});const rw=new THREE.Mesh(wuv(new THREE.PlaneGeometry(1400,46).rotateX(-PI/2),6),asph);rw.position.set(AX,.01,0);rw.receiveShadow=true;airG.add(rw);
 const tw=new THREE.Mesh(wuv(new THREE.PlaneGeometry(1400,22).rotateX(-PI/2),6),asph);tw.position.set(AX,.01,-110);airG.add(tw);
 const pm=new THREE.MeshStandardMaterial({color:0xf2f2f0,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2});const pg=[];for(let x=-680;x<680;x+=30){const g=new THREE.PlaneGeometry(16,.9).rotateX(-PI/2);g.translate(AX+x,.03,0);pg.push(g)}for(const z of [-21.5,21.5]){const g=new THREE.PlaneGeometry(1380,.6).rotateX(-PI/2);g.translate(AX,.03,z);pg.push(g)}
 for(let i=0;i<8;i++)for(const s of [-1,1]){const g=new THREE.PlaneGeometry(30,1.6).rotateX(-PI/2);g.translate(AX-640,.03,s*(3+i*2.2));pg.push(g)}airG.add(new THREE.Mesh(mergeGeometries(pg),pm));
 const lm=new THREE.MeshBasicMaterial({color:0xfff2c0});nightBasics.push([lm,.6,2.2]);const lg=new THREE.SphereGeometry(.22,6,4),lp=[];for(let x=-680;x<680;x+=24)for(const z of [-23.5,23.5])lp.push([AX+x,.25,z]);const li=new THREE.InstancedMesh(lg,lm,lp.length);lp.forEach(([x,y,z],i)=>li.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,y,z)));airG.add(li);
 building({w:320,d:40,h:22,cx:AX-60,cz:-170,rot:0,glassy:true,shop:false,sign:false,col:0xc9ced4,far:true});sign3(['DEPARTURES'],{w:40,h:5,fg:'#ffffff',bg:'#1f3b5a'},AX-60,26,-149.6,0,airG);
 {const tx=AX+160,tz=-190;addCyl('white_stucco',5,46,0,23,0,new THREE.Matrix4().makeTranslation(tx,0,tz),0xe9e6e0,20);addCyl('glass',8,6,0,49,0,new THREE.Matrix4().makeTranslation(tx,0,tz),0xffffff,20);addCyl('trim',9,1.2,0,52.6,0,new THREE.Matrix4().makeTranslation(tx,0,tz),0x3a4048,20)}
 for(let i=0;i<4;i++)building({w:60,d:40,h:20,cx:AX+320+i*70,cz:-190,rot:0,far:true,shop:false,col:0xb8bcc2});
 for(let i=0;i<4;i++){const p=buildPlane();p.position.set(AX-200+i*55,2.6,-140);p.rotation.y=PI/2;airG.add(p)}
 for(let i=0;i<40;i++){const x=AX+(rnd()-.5)*2000,z=-400-rnd()*300;building({w:30+rnd()*40,h:20+rnd()*60,d:30,cx:x,cz:z,rot:0,far:true,shop:false})}
 flushTo(airG)}

/* ---------- party crowds: guests, small talk, people who won't talk, servers, a bartender, photographers ---------- */
const CROWD={m:[],f:[]},fillers=[],servers=[],photogs=[],officeWorkers=[];let crowdState=null,bartender=null;
const CHAT={LA:[["A casting director","Everyone in here is pretending not to watch the door."],["A screenwriter","I'm only here for the shrimp. Please don't tell my agent."],["An actor","Are you anyone? I'm kidding. Mostly."],["A publicist","Smile. There's a camera on you. There's always a camera on you."],["A composer","I scored a short that played a big festival. Ask me how many people saw it."],["A studio assistant","My boss is somewhere in this room, so I'm hiding by the plants."],["A stylist","That jacket works. Who are you wearing? Never mind, don't tell me."],["A film student","I snuck in with the caterers. Is that bad?"]],
 NY:[["A literary agent","The view's the only thing in this building that isn't on a budget."],["A line producer","A rooftop party in March. Brave."],["An assistant","Do you know which one is the head of development? Me neither."],["A podcaster","We should do an episode together. About what? We'll figure it out."],["A cinematographer","I shot a car commercial on this roof once. Never again."],["A financier's plus-one","I'm just here for the arancini, honestly."],["A playwright","Everyone here is from somewhere else. That's the whole city."],["A gallery owner","You have the look of someone who's about to ask for something. Good."]]};
const SNUB=["They glance at your badge and turn back to their friends.","He holds up one finger, keeps talking on the phone, and walks off.","She gives you a polite smile and goes back to her conversation.","They're mid-story and don't look up.","He checks his watch, says \"Sorry, one second,\" and never comes back."];
const SERVE={LA:["Short rib slider?","Tuna tartare on a spoon?","Champagne? There's sparkling cider too."],NY:["Arancini? They're still hot.","Mini lobster roll?","Something from the bar? It's open all night."]};
let crowdModels=null;
function initCrowd(){crowdModels=true;
 EIGHT.forEach((k,i)=>{for(let p=0;p<3;p++){const o=figure(k,p);(k[0]==='w'?CROWD.f:CROWD.m).push(o)}});for(const l of [CROWD.f,CROWD.m])l.sort((a,b)=>a.userData.pal-b.userData.pal);
 const tray=()=>{const t=new THREE.Group();const d=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.02,20),new THREE.MeshStandardMaterial({color:0xd8d8d8,metalness:.8,roughness:.25}));t.add(d);for(let k=0;k<6;k++){const a=k/6*PI*2;const f=new THREE.Mesh(new THREE.BoxGeometry(.05,.04,.05),new THREE.MeshStandardMaterial({color:pick([0xd9a066,0xf2e2c0,0xc0603a,0x7aa05a])}));f.position.set(Math.cos(a)*.13,.03,Math.sin(a)*.13);t.add(f)}return t};
 for(let i=0;i<3;i++){const o=figure('srv'+(i+1));const s=1/o.scale.x;const t=tray();t.scale.setScalar(s);t.position.set(.3*s,1.3*s,.25*s);o.add(t);servers.push({o,i:0,path:null,k:'server',talked:0})}
 for(let i=0;i<3;i++){const o=figure(['m3','w3','m2'][i],1);const s=1/o.scale.x;const cm=new THREE.Mesh(new THREE.BoxGeometry(.16,.12,.12),new THREE.MeshStandardMaterial({color:0x111}));cm.position.set(0,1.55*s,.18*s);cm.scale.setScalar(s);o.add(cm);
  const fl=new THREE.Sprite(new THREE.SpriteMaterial({color:0xffffff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));fl.scale.setScalar(1.2*s);fl.position.set(0,1.62*s,.3*s);o.add(fl);photogs.push({o,fl,t:rnd()*2})}
 bartender=figure('srv2');
 let wi=0;for(const [x,z,ry] of VENUE.nyoff.workers){const o=figure(EIGHT[(wi*3+2)%8],wi++%3);o.position.set(x,.15,z);o.rotation.y=ry;o.visible=true;officeWorkers.push(o)}}
let crowdNamed=[];
function hideCrowd(){for(const o of [...CROWD.m,...CROWD.f])o.visible=false;crowdNamed.forEach(letGo);crowdNamed=[];for(const s of servers)s.o.visible=false;for(const p of photogs)p.o.visible=false;if(bartender)bartender.visible=false;fillers.length=0;crowdState=null}
function placeCrowd(list){hideCrowd();if(!crowdModels||!list.length)return;const p0=resolveAt(list[0].at,false);const zk=p0?zoneAt(p0.x,p0.z):'nyroof';const V=VENUE[zk];if(!V)return;const city=ZONES[zk].city;
 const spots=shuffle2(V.spots);const mix=l=>[0,1,2].flatMap(p=>shuffle2(l.filter(o=>o.userData.pal===p)));const fm=mix(CROWD.f),ml=mix(CROWD.m);crowdState={key:list.map(m=>m.id).join(','),byId:{},zone:zk};let si=0;
 const take=fem=>(fem?fm.shift()||ml.shift():ml.shift()||fm.shift());
 for(const m of list){const nk=castOf(m.who,m.fem);let o;if(nk[0].length>2){o=figure(...nk);crowdNamed.push(o)}else o=take(m.fem);const s=spots[si++];if(!o||!s)continue;o.position.set(s[0],.15,s[1]);o.rotation.y=s[2];o.visible=true;crowdState.byId[m.id]={o,x:s[0],z:s[1],yaw:s[2]}}
 const chat=shuffle2(CHAT[city]);let ci=0,n=0;while(si<spots.length&&(fm.length||ml.length)){const o=take(n%2===0);const s=spots[si++];o.position.set(s[0],.15,s[1]);o.rotation.y=s[2];o.visible=true;const snub=n%3===2;fillers.push({i:fillers.length,o,x:s[0],z:s[1],yaw:s[2],k:snub?'snub':'chat',line:snub?pick(SNUB):chat[ci++%chat.length],talked:0});n++}
 servers.forEach((s,i)=>{s.path=V.servers;s.i=i;s.o.position.copy(V.servers[i%V.servers.length]);s.o.visible=true;s.o.userData.r.play('walk',0);s.city=city;s.talked=0});
 if(V.bar&&bartender){bartender.position.set(V.bar[0],.15,V.bar[1]);bartender.rotation.y=V.bar[2];bartender.visible=true}
 if(V.photogs)V.photogs.forEach((q,i)=>{const p=photogs[i];if(!p)return;p.o.position.set(q[0],.15,q[1]);p.o.rotation.y=q[2];p.o.visible=true})}
function shuffle2(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
let chatLock=0;
function talkFiller(f){player.yaw=Math.atan2(f.x-player.pos.x,f.z-player.pos.z);const r=f.o.userData.r;
 if(f.k==='server'){say([['Server',pick(SERVE[f.city||cityNow])]]);r.play('agree',.3,true);return}
 if(f.talked){say([['',f.k==='snub'?'They still aren\'t interested.':'You already talked. Keep moving.']]);return}f.talked=1;
 if(f.k==='snub'){say([['',f.line]]);r.play('headShake',.3,true);setTimeout(()=>{r.play('idle',.4);f.o.rotation.y=f.yaw+PI*.6},1600)}else{say([[f.line[0],f.line[1]]]);r.play('agree',.3,true);setTimeout(()=>r.play('idle',.4),2400)}
 chatLock=2.2;player.r.play('agree',.3,true);setTimeout(()=>player.r.play('idle',.4),2000)}
function updateCrowd(dt,t){if(chatLock>0)chatLock-=dt;
 for(const s of servers){if(!s.o.visible||!s.path)continue;const tg=s.path[(s.i+1)%s.path.length];const p=s.o.position;const dx=tg.x-p.x,dz=tg.z-p.z,d=Math.hypot(dx,dz);if(d<.3){s.i=(s.i+1)%s.path.length;continue}
  const near=Math.hypot(player.pos.x-p.x,player.pos.z-p.z)<1.4;if(near){s.o.userData.r.play('idle',.3)}else{s.o.userData.r.play('walk',.3);p.x+=dx/d*1.05*dt;p.z+=dz/d*1.05*dt;s.o.rotation.y=Math.atan2(dx,dz)}}
 for(const p of photogs){if(!p.o.visible)continue;p.t-=dt;if(p.t<0){p.t=.4+Math.random()*2.2;p.fl.material.opacity=1}else p.fl.material.opacity=Math.max(0,p.fl.material.opacity-dt*7)}
 if(!crowdState)return;for(const o of [...CROWD.m,...CROWD.f]){if(!o.visible)continue;if(Math.random()<dt*.06){o.userData.r.play(pick(['agree','headShake']),.4,true);setTimeout(()=>o.userData.r.play('idle',.5),2400)}}}
/* ---------- airliner takeoff and New York camera shots ---------- */
const AX=-3000;
function stepPlane(u,dt){u.s+=dt;u.v=Math.min(82,u.v+dt*(u.s<1?3:9));u.x+=u.v*Math.cos(u.p)*dt;if(u.s>5.4)u.p=Math.min(.2,u.p+dt*.1);u.y+=Math.sin(u.p)*u.v*dt}
function placePlane(){const u=plane.userData;plane.position.set(u.x,u.y,0);plane.rotation.set(0,0,u.p);for(const g of u.gear)g.visible=u.y<22}
function planeStart(o){const u=plane.userData;u.mode='takeoff';u.s=0;u.v=0;u.x=AX-150;u.y=3.5;u.p=0;let k=o.t||0;while(k>0){stepPlane(u,.05);k-=.05}u.last=performance.now();plane.visible=true;placePlane()}
function airShot(n){const st=NYPTS.stoop||[NX-8,40];switch(n){
 case 'takeoff':return{from:wv(AX+40,1.7,46),to:wv(AX+46,1.9,43),look:wv(AX-60,4,0),track:true,p:{a:wv(AX+60,.15,90)},takeoff:{t:0}};
 case 'climb':return{from:wv(AX+380,2.4,-150),to:wv(AX+380,2.8,-146),look:wv(AX+120,30,0),track:true,p:{a:wv(AX+380,.15,-170)},takeoff:{t:8.5}};
 case 'hall':return{from:wv(7,2.6,HZ+3),to:wv(5,2.8,HZ),look:wv(0,2.4,HZ-9),p:{a:wv(1.5,.15,HZ-3),yaw:PI}};case 'roof':return{from:wv(NX+14,2.2,-HZ+9),to:wv(NX+10,2.6,-HZ+6.5),look:wv(NX-2,2,-HZ-4),p:{a:wv(NX+4,.15,-HZ+1),yaw:PI}};
 case 'nyArrive':return{from:wv(NX-22,40,st[1]+62),to:wv(NX-25,5,st[1]+16),look:wv(NX-34,3,st[1]),p:{a:wv(NX-32.4,.15,st[1]+9),b:wv(st[0],.15,st[1]+.4),yaw:PI}}}return null}
function nyShot(n){const tz=DOORS.NY.tower?DOORS.NY.tower.z:-31;switch(n){
 case 'stoop':{const q=NYPTS.stoop;return{from:wv(q[0]+5.6,1.9,q[1]-4.6),to:wv(q[0]+4.2,1.75,q[1]-3.4),look:wv(q[0]-.6,1.45,q[1]+.2),p:{a:wv(q[0]+.1,.15,q[1]),yaw:PI/2+.5}}}
 case 'home':return{from:wv(HX+4.9,2.05,2.7),to:wv(HX+4.1,1.85,1.9),look:wv(HX+1.5,1.15,-.9),p:{a:wv(HX+1.5,.15,-1.5),yaw:.35}};
 case 'window':{const q=NYPTS.stoop;if(!homeGlow){homeGlow=new THREE.Group();const gl=new THREE.Mesh(new THREE.PlaneGeometry(1.42,1.82),new THREE.MeshBasicMaterial({map:canvasTex(128,160,(x,w,h)=>{const g=x.createRadialGradient(40,110,6,64,90,120);g.addColorStop(0,'#ffe6b4');g.addColorStop(.5,'#f0ae5c');g.addColorStop(1,'#9c5a28');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='#5a3018';x.fillRect(0,0,16,h);x.fillRect(w-16,0,16,h);x.fillRect(w/2-3,0,6,h);x.fillRect(0,h/2-3,w,6);x.beginPath();x.moveTo(26,118);x.lineTo(54,118);x.lineTo(48,98);x.lineTo(32,98);x.fillStyle='#fff6dc';x.fill();x.fillStyle='#5a3018';x.fillRect(38,118,4,36)})}));gl.position.set(NX-34.9,6.55,13);gl.rotation.y=PI/2;homeGlow.add(gl);const dk=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.9),new THREE.MeshStandardMaterial({color:0x14181e,roughness:.4}));dk.position.set(NX-34.9,3.15,13);dk.rotation.y=PI/2;homeGlow.add(dk);scene.add(homeGlow)}homeGlow.visible=true;return{from:wv(NX-30.1,5.8,8.5),to:wv(NX-30.9,6.25,9.4),look:wv(NX-35,6.9,13),p:{a:wv(NX+8,-8,-30)}}}
 case 'stage8':return 'stage';case 'commissary':return 'f_commissary';case 'theater':return 'theater';case 'taqueria':return 'f_taqueria';case 'apt':return 'room';case 'cafe':return 'kitchen';case 'agency':return 'agency';case 'gate':return 'tower';case 'boardroom':return 'boardroom';
 case 'backlot':return{from:wv(NX+14,2.2,-HZ+9),to:wv(NX+10,2.6,-HZ+6.5),look:wv(NX-2,2,-HZ-4),p:{a:wv(NX+4,.15,-HZ+1),b:wv(NX+1,.15,-HZ-2),yaw:PI}};
 case 'bench':case 'tower':return{from:wv(NX+15,1.7,-HZ-1),to:wv(NX+15.5,1.9,-HZ-3),look:wv(NX+90,60,-HZ-140),p:{a:wv(NX+17,.15,-HZ-7),yaw:faceYaw(wv(NX+17,0,-HZ-7),wv(NX+90,0,-HZ-140))}};
 case 'blvd':case 'sunset':return{from:wv(NX+16,2.2,30),to:wv(NX+17,3,22),look:wv(NX+25,6,90),p:{a:wv(NX+17.5,.15,12),b:wv(NX+17.5,.15,26),yaw:0}};
 case 'gateOut':return{from:wv(NX+24,1.8,tz+12),to:wv(NX+26,2.6,tz+9),look:wv(NX+36,5,tz),p:{a:wv(NX+32.4,.15,tz),b:wv(NX+31.5,.15,tz+9),yaw:0}};
 case 'lotCrane':return{from:wv(NX-20,48,70),to:wv(NX+4,22,24),look:wv(NX+40,14,tz),p:{a:wv(NX+31.5,.15,4),b:wv(NX+31.5,.15,-10),yaw:PI}};
 case 'sky':return{from:wv(NX+28,1.5,tz+8),to:wv(NX+28,1.7,tz+6),look:wv(NX+50,95,tz),p:{a:wv(NX+31.5,.15,tz+3)}};
 case 'lane':return{from:wv(NX-29,2,46),to:wv(NX-30,2.2,40),look:wv(NX-36,1.6,30),p:{a:wv(NX-31.5,.15,30),yaw:-PI/2}}}return null}
/*NYEND*/


/*V2START*/
/* ---------- outfits: the tank and pants, a red dress and a black dress in the same cut, the graduation gown ---------- */
var JLD=null;let curOutfit='casual',gownPrev='casual';
function paintOutfit(J,k){const {N,base,orig,REG,YM}=J;const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');const id=x.createImageData(N,N),D=id.data;D.set(base);
 const col={dress:[200,24,46],black:[30,28,34],gown:[62,38,27]}[k];const skin=[240,204,178];
 if(col)for(let i=0,n=N*N;i<n;i++){const r=REG[i];if(!r)continue;const o=i*4,l=(orig[o]*.3+orig[o+1]*.59+orig[o+2]*.11)/255;let out=null,s=.6+l*.55;
  if(k==='gown'){if(r===1||r===2||r===3||r===6)out=col}else{if(r===1)out=col;else if(r===2){if(YM[i]<J.cutA){D[o+3]=0;continue}out=col;s=.55+l*.5}else if(r===6){{D[o+3]=0;continue}}else if(r===5){D[o+3]=0;continue}}
  if(out){D[o]=Math.min(255,out[0]*s);D[o+1]=Math.min(255,out[1]*s);D[o+2]=Math.min(255,out[2]*s)}}
 x.putImageData(id,0,0);const t=new THREE.CanvasTexture(c);t.flipY=J.flipY;t.colorSpace=J.cs;t.anisotropy=ANISO;return t}
function setOutfit(k){k=k||'casual';const J=JLD;if(!J)return;if(!J.tex[k])J.tex[k]=paintOutfit(J,k);J.mat.map=J.tex[k];{const at=k==='dress'||k==='black'?.5:0;if(J.mat.alphaTest!==at){J.mat.alphaTest=at;J.mat.needsUpdate=true}}
 const E=J.extra;E.skirt.visible=k==='dress'||k==='black';for(const o of E.legs)o.visible=E.skirt.visible;E.belt.visible=k==='black';if(E.skirt.visible)E.skirt.material.color.copy(k==='dress'?J.red:J.blk);for(const [,o] of E.robe)o.visible=k==='gown';E.cap.visible=k==='gown';curOutfit=k}
function setGown(on){if(on){if(curOutfit!=='gown'){gownPrev=curOutfit;setOutfit('gown')}}else if(curOutfit==='gown')setOutfit(gownPrev||'casual')}
/* a skirt-like shell hung from the hips bone, fitted to the body slice by slice */
/* bare legs and flats, worn only with the dresses: smooth shapes on the thigh, shin and foot bones */
function buildLegs(J){const sk=new THREE.MeshStandardMaterial({color:new THREE.Color('rgb(208,168,144)'),roughness:.62}),sh=new THREE.MeshStandardMaterial({color:0x17131a,roughness:.28}),out=[];const put=(bn,g,m)=>{const o=new THREE.Mesh(g,m);o.name='jl_leg';o.castShadow=o.receiveShadow=true;o.visible=false;o.frustumCulled=false;J.B[bn].add(o);out.push(o)};
 const lathe=p=>new THREE.LatheGeometry(new THREE.SplineCurve(p.map(q=>new THREE.Vector2(q[1],q[0]))).getPoints(28),24);
 for(const sd of ['Left','Right']){const L1=J.B[sd+'Leg'].position.y,L2=J.B[sd+'Foot'].position.y;put(sd+'UpLeg',lathe([[-1,6.2],[4,6.5],[12,6.2],[22,5.35],[L1-5,4.5],[L1-1,4.2],[L1+2,3.2],[L1+3.4,1.2]]),sk);put(sd+'Leg',lathe([[-3.4,1.2],[-2,3.2],[1,4.1],[5,4.1],[12,4.4],[19,4.2],[29,3.3],[L2-7,2.6],[L2-1,2.5],[L2+3,2.7]]),sk);put(sd+'Leg',new THREE.SphereGeometry(4.22,24,16),sk);
  const bi=J.m.skeleton.bones.indexOf(J.B[sd+'Foot']),ti=J.m.skeleton.bones.indexOf(J.B[sd+'ToeBase']),M=new THREE.Matrix4().multiplyMatrices(J.m.skeleton.boneInverses[bi],J.m.bindMatrix),g=J.m.geometry,P=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,bx=new THREE.Box3(),v=new THREE.Vector3();for(let i=0;i<P.count;i++){let w=0;for(let k=0;k<4;k++){const b=si.getComponent(i,k);if(b===bi||b===ti||/Toe/.test((J.m.skeleton.bones[b]||{}).name)&&b>=bi&&b<=ti+1)w+=sw.getComponent(i,k)}if(w>.6)bx.expandByPoint(v.fromBufferAttribute(P,i))}
  const c=bx.getCenter(new THREE.Vector3()),d=bx.getSize(new THREE.Vector3()),el=(x,y,z,ox,oy,oz)=>new THREE.SphereGeometry(1,24,16).scale(x,y,z).translate(c.x+ox,bx.min.y+oy,c.z+oz).applyMatrix4(M),H=d.z;
  put(sd+'Foot',el(H*.165,H*.1,H*.46,0,H*.095,0),sh);put(sd+'Foot',el(H*.15,H*.105,H*.38,0,H*.125,-H*.03),sk);put(sd+'Foot',el(H*.12,H*.2,H*.13,0,H*.2,-H*.27),sk);put(sd+'Foot',el(H*.1,H*.06,H*.11,0,H*.045,-H*.33),sh)}return out}
function hipShell(J,yTop,yBot,flare,mat,name){const {m,hipM,hipDom}=J;const P=m.geometry.attributes.position,v=new THREE.Vector3();const pts=[];
 for(let i=0;i<P.count;i++){if(!hipDom[i])continue;v.fromBufferAttribute(P,i).applyMatrix4(hipM);if(v.y<yBot-2||v.y>yTop+2)continue;pts.push(v.x,v.y,v.z)}
 const NR=26,S=48,rows=[],K=[[9,8.2,-4,10.2],[5,7.5,-4.2,8.9],[0,9.1,-6.3,9.3],[-4,11.4,-8.3,9.7],[-8,13.1,-9.9,9.5],[-12,14.1,-10.7,9.1],[-16,14.4,-10.5,8.7],[-20,14.2,-9.8,8.4],[-30,13.5,-8.7,8]];
 for(let j=0;j<=NR;j++){const y=yTop+(yBot-yTop)*j/NR;let i=0;while(i<K.length-2&&y<K[i+1][0])i++;const A=K[i],B=K[i+1],t=smooth(clamp((y-A[0])/(B[0]-A[0]),0,1),0,1);rows.push({y,X:A[1]+(B[1]-A[1])*t,back:A[2]+(B[2]-A[2])*t,front:A[3]+(B[3]-A[3])*t})}
 const pos=[],idx=[];rows.forEach(r=>{const mid=(r.back+r.front)/2;for(let i=0;i<=S;i++){const a=i/S*PI*2,ca=Math.cos(a);pos.push(r.X*Math.sin(a),r.y,ca>=0?mid-(mid-r.back)*ca:mid-(r.front-mid)*ca)}});
 for(let j=0;j<NR;j++)for(let i=0;i<S;i++){const a=j*(S+1)+i,b=a+S+1;idx.push(a,b,a+1,b,b+1,a+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new THREE.Mesh(g,mat);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.visible=false;mesh.frustumCulled=false;J.B.Hips.add(mesh);J.skirtRig={base:new Float32Array(pos),cur:null,mids:rows.map(r=>(r.back+r.front)/2),NR,S};return mesh}
/* the skirt gives way to her legs: every row is pushed out to wherever a thigh, shin or foot is, then drapes */
const _skV=new THREE.Vector3(),_skI=new THREE.Matrix4();
const _hq=new THREE.Quaternion(),_he=new THREE.Euler(),hairS={x:0,z:0,y:0,t:0,yaw:0};
function updateHair(dt){const J=JLD;if(!J||!J.hairB||!player.obj)return;const c=player.r.cur&&player.r.cur.getClip().name,run=c==='run'&&player.vel>1?1:0,mv=run||(c==='walk'&&player.vel>.4?.35:0);dt=Math.min(dt,.05);
 let dy=player.yaw-hairS.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));hairS.yaw=player.yaw;const a=player.r.cur,T=a?a.getClip().duration:1,ph=a?a.time/T*Math.PI*2:0,k=Math.min(1,dt*9);
 hairS.x+=((run?.2+.07*Math.sin(ph*2-.9):mv?.045+.015*Math.sin(ph*2):0)-hairS.x)*k;hairS.z+=(mv*.09*Math.sin(ph-.5)-clamp(dy/Math.max(dt,.008)*.035,-.16,.16)-hairS.z)*k;
 _he.set(hairS.x,0,hairS.z);J.hairB.quaternion.copy(J.hairQ).multiply(_hq.setFromEuler(_he))}
function updateSkirt(dt){const J=JLD;if(!J||!J.skirtRig)return;const E=J.extra.skirt;if(!E.visible)return;const R=J.skirtRig,{base,mids,NR,S}=R,W=S+1,B=J.B;player.obj.updateMatrixWorld(true);_skI.copy(B.Hips.matrixWorld).invert();const sp=[];
 for(const sd of ['Left','Right']){const j=['UpLeg','Leg','Foot','ToeBase'].map(n=>new THREE.Vector3().setFromMatrixPosition(B[sd+n].matrixWorld).applyMatrix4(_skI));
  for(const [a,b,t0,r0,r1,n] of [[0,1,.2,5.9,4.3,9],[1,2,.04,4,3.9,2]])for(let i=0;i<n;i++){const t=t0+(1-t0)*i/(n-1);_skV.lerpVectors(j[a],j[b],t);sp.push(_skV.x,_skV.y,_skV.z,r0+(r1-r0)*t)}}
 const P=E.geometry.attributes.position,len=R.len||(R.len=new Float32Array(W*(NR+1))),k=1-Math.exp(-22*dt);
 for(let r=0;r<=NR;r++){const mid=mids[r];for(let i=0;i<W;i++){const q=r*W+i,bx=base[q*3],by=base[q*3+1],bz=base[q*3+2]-mid,L0=Math.hypot(bx,bz)||1,dx=bx/L0,dz=bz/L0;let L=L0;
   if(r)for(let s=0;s<sp.length;s+=4){const dy=Math.abs(by-sp[s+1]);if(dy>10)continue;const w=dy<3?1:1-((dy-3)/7)**2,need=sp[s]*dx+(sp[s+2]-mid)*dz+sp[s+3]+1.2;if(need>L0)L=Math.max(L,L0+(need-L0)*w)}
   if(r>1)L=Math.max(L,len[q-W]*.985);len[q]=L;const cx=dx*L,cz=dz*L+mid;P.setXYZ(q,P.getX(q)+(cx-P.getX(q))*k,by,P.getZ(q)+(cz-P.getZ(q))*k)}}
 P.needsUpdate=true;E.geometry.computeVertexNormals()}
/* the graduation robe: yoke to ankle on the chest bone, bell sleeves on the arm bones, a cream stole */
function buildRobe(J){const mat=new THREE.MeshStandardMaterial({color:new THREE.Color('rgb(74,46,32)'),roughness:.82,side:THREE.DoubleSide}),st=new THREE.MeshStandardMaterial({color:new THREE.Color('rgb(226,206,160)'),roughness:.6,side:THREE.DoubleSide}),parts=[];
 const put=(bn,g,m)=>{g.computeVertexNormals();const o=new THREE.Mesh(g,m);o.name='jl_robe';o.castShadow=o.receiveShadow=true;o.visible=false;o.frustumCulled=false;J.B[bn].add(o);parts.push([bn,o])};
 const K=[[-5.6,4.2,-3.4,4.6],[-6.6,8.5,-4.8,6.6],[-8.4,13,-5.8,8.6],[-12,14,-6.8,13.4],[-17,14,-7,16],[-30,15,-8.4,15.6],[-60,20,-9,24],[-119,29,-12,35]],NR=44,S=72,at=y=>{let i=0;while(i<K.length-2&&y<K[i+1][0])i++;const A=K[i],B=K[i+1],t=Math.min(1,Math.max(0,(y-A[0])/(B[0]-A[0])));return[1,2,3].map(c=>A[c]+(B[c]-A[c])*t)};
 const pt=(y,a,off)=>{const [X,b,f]=at(y),mid=(b+f)/2,ca=Math.cos(a),pl=1+.035*Math.min(1,Math.max(0,(-14-y)/30))*Math.cos(a*18);return[(X+off)*Math.sin(a)*pl,y+14.5,mid-1.2+(ca>=0?(f-mid+off):(mid-b+off))*ca*pl]};
 for(const [bn,ya,yb,ex,dy,off] of [['Spine2',-5.6,-38,1.5,0,0],['Hips',-30,-120,1,19.7,.5]]){const pos=[],idx=[];for(let j=0;j<=NR;j++){const t=j/NR,y=ya+(yb-ya)*Math.pow(t,ex);for(let i=0;i<=S;i++){const q=pt(y,i/S*PI*2,off*Math.min(1,t*6)-.5*(1-Math.min(1,t*6))*(dy?1:0));q[1]+=dy;pos.push(...q)}}for(let j=0;j<NR;j++)for(let i=0;i<S;i++){const a=j*(S+1)+i,b=a+S+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);put(bn,g,mat)}
 for(const sd of [-1,1]){const pos=[],idx=[],n=26;for(let j=0;j<=n;j++){const y=-6.1-25*Math.pow(j/n,1.5),X=at(y)[0];for(const e of [3,6.8]){const x=Math.min(X*.94,e+(y>-8?(y+8)*.5:0)),a=Math.asin(Math.min(.97,x/X));pos.push(...pt(y,sd*a,.55))}}for(let j=0;j<n;j++)idx.push(j*2,j*2+2,j*2+1,j*2+1,j*2+2,j*2+3);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);put('Spine2',g,st)}
 for(const sd of ['Left','Right']){put(sd+'Arm',new THREE.CylinderGeometry(5.9,5,29,20,4,true).translate(0,11.5,0),mat);put(sd+'ForeArm',new THREE.CylinderGeometry(9.2,5.8,22,20,4,true).translate(0,8.5,0),mat)}
 return parts}
/* ---------- her phone: she takes it out, then we look through it ---------- */
let phoneM=null;
function phoneArm(k){const J=JLD;if(!J)return;const B=J.B,fw=new V3(Math.sin(player.yaw),0,Math.cos(player.yaw)),rt=new V3(-fw.z,0,fw.x),up=new V3(0,1,0);
 if(!phoneM){phoneM=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(7.6,15.4,.9),new THREE.MeshStandardMaterial({color:0x15131c,roughness:.25,metalness:.5}));const sc=new THREE.Mesh(new THREE.PlaneGeometry(6.8,14.4),new THREE.MeshBasicMaterial({color:0xbfe0ff}));sc.position.z=.5;const ln=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,.5,16).rotateX(PI/2),new THREE.MeshStandardMaterial({color:0x333340,roughness:.2}));ln.position.set(-2,5.4,-.6);phoneM.add(b,sc,ln);scene.add(phoneM)}
 aimBone(B.RightArm,B.RightForeArm,new V3(0,-.55,0).addScaledVector(fw,.8).addScaledVector(rt,.1),k);aimBone(B.RightForeArm,B.RightHand,new V3(0,.78,0).addScaledVector(fw,.5).addScaledVector(rt,-.42),k);
 const h=new V3().setFromMatrixPosition(B.RightHand.matrixWorld);phoneM.visible=!!photoG&&photoG.phase==='out';phoneM.scale.setScalar(.01);phoneM.position.copy(h).addScaledVector(up,.085).addScaledVector(fw,.03).addScaledVector(rt,-.02);phoneM.rotation.set(0,player.yaw+PI,0)}
const PHOTO={brown:{t:()=>wv(NX-34.6,4.8,player.pos.z-9),say:'the brownstone fronts',fov:60},street:{t:()=>wv(NX-25,2.4,player.pos.z-42),say:'the long view down the street',fov:46,stand:()=>[NX-24.6,2]},deli:{t:()=>wv(NX-7,4.1,-65),say:'the deli on the corner',fov:56,stand:()=>[NX-9,-78]},home:{t:()=>wv(NX-35,2.7,NYPTS.stoop[1]),say:'her new front door',fov:44,back:13},marquee:{get side(){return cityNow==='NY'?9:0},t:()=>{const d=DOOR.theater;return L('theater',0,cityNow==='NY'?4.6:4.6,.2)},say:'the marquee',fov:56,back:13,at:'theater'},crew:{t:()=>photoG.mid.clone(),say:'all of them in one frame',fov:46}};
photoOn=()=>!!photoG;
function photo(o){return new Promise(res=>{const D=PHOTO[o.shot];if(!D||photoG||inside)return res(null);const P=photoG={shot:o.shot,D,res,k:0,phase:'out',t:0,yaw:0,pitch:0,hid:[],from:{x:player.pos.x,z:player.pos.z}};
 if(D.stand){const a=D.stand(),q=nearestOpen(a[0],a[1]);player.pos.x=q.x;player.pos.z=q.z}
 if(D.back){const t=D.t(),dx=D.at?Math.sin(DOOR[D.at].yaw):1,dz=D.at?Math.cos(DOOR[D.at].yaw):0,q=nearestOpen(t.x+dx*D.back+dz*(D.side||0),t.z+dz*D.back-dx*(D.side||0));player.pos.x=q.x;player.pos.z=q.z}
 if(o.shot==='crew'){const p=player.pos,n=o.people||[];let best=null;for(let a=0;a<16;a++){const A=a/16*PI*2,ok=[1.2,2.2,3.2,4.2,5].every(r=>canStand(p.x+Math.sin(A)*r,p.z+Math.cos(A)*r))&&[-.9,.9].every(w=>canStand(p.x+Math.sin(A)*4+Math.cos(A)*w,p.z+Math.cos(A)*4-Math.sin(A)*w));if(ok){best=A;break}}const A=best??player.yaw,c=new V3(p.x+Math.sin(A)*4,0,p.z+Math.cos(A)*4);P.mid=wv(c.x,1.35,c.z);
  n.forEach((who,i)=>{const g=figure(...castOf(who));const w=(i-(n.length-1)/2)*.82;g.position.set(c.x+Math.cos(A)*w,.15,c.z-Math.sin(A)*w);g.rotation.y=A+PI;g.visible=true;g.userData.r.play('idle',0);P.hid.push(g)})}
 const t=D.t();player.yaw=Math.atan2(t.x-player.pos.x,t.z-player.pos.z);player.vel=0;P.at={x:player.pos.x,z:player.pos.z};P.ty=player.yaw;P.yaw=player.yaw+(Math.random()<.5?-1:1)*.62;P.pitch=-.12;P.fov0=camera.fov;photoUI(D)})}
function photoUI(D){let el=$('#snap');if(!el){el=document.createElement('div');el.id='snap';document.body.appendChild(el);const st=document.createElement('style');st.textContent='#snap{position:fixed;inset:0;z-index:5;display:none;pointer-events:none}#snap .ph{position:absolute;left:50%;top:50%;transform:translate(-50%,-52%);height:min(66vh,64vw);aspect-ratio:4/3;border-radius:26px;border:10px solid #0c0a12;box-shadow:0 0 0 200vmax rgba(8,6,14,.72),0 20px 60px #000}#snap .ph i{position:absolute;background:#ffffff40}#snap .ph .sq{position:absolute;left:34%;top:28%;width:32%;height:44%;border:2px solid #ffffffb0;border-radius:12px}#snap.ok .sq{border-color:#38d39f;box-shadow:0 0 0 3px #38d39f55}#snap .hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:#000a;border-radius:20px;padding:6px 14px;font-weight:700;white-space:nowrap}#snap .bar2{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;pointer-events:auto;max-width:94vw}#snap .sh{width:66px;height:66px;border-radius:50%;border:5px solid #fff;background:#fff3;flex:0 0 auto}#snap.ok .sh{background:#38d39f}#snap .fl{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .35s}#snap .top{position:absolute;left:50%;top:16px;transform:translateX(-50%);font-weight:700;text-align:center;text-shadow:0 2px 6px #000;width:92vw}';document.head.appendChild(st)}
 el.innerHTML='<div class="ph"><i style="left:33.3%;top:0;bottom:0;width:1px"></i><i style="left:66.6%;top:0;bottom:0;width:1px"></i><i style="top:33.3%;left:0;right:0;height:1px"></i><i style="top:66.6%;left:0;right:0;height:1px"></i><div class="sq"></div><div class="hint"></div></div><div class="top">Frame '+D.say+'</div><div class="bar2"><span class="note">'+(HT.classList.contains('touch')?'Drag to aim':'Drag, or arrow keys, to aim')+'</span><button class="sh" id="shut" aria-label="Take the photo"></button><span class="note">'+(HT.classList.contains('touch')?'Tap the button to shoot':'Space, E or the button to shoot')+'</span></div><div class="fl"></div>';el.className='';el.querySelector('#shut').onclick=()=>photoSnap()}
const _pj=new V3();
function photoAim(){const P=photoG;_pj.copy(P.D.t()).project(camera);const front=_pj.z<1,cr=Math.min(innerHeight*.66,innerWidth*.64),hx=_pj.x*innerWidth/cr/1.333,hy=_pj.y*innerHeight/cr;return{front,x:hx,y:hy+.04,ok:front&&Math.abs(hx)<.36&&Math.abs(hy)<.5}}
function photoCam(dt){const P=photoG;P.t+=dt;player.pos.x=P.at.x;player.pos.z=P.at.z;if(P.phase==='aim'&&(P.aimT=(P.aimT||0)+dt)>14){/* struggling? the phone drifts toward the shot by itself */const q=photoAim(),k=Math.min(1,dt*.8);let d=P.ty-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));if(!q.ok){P.yaw+=d*k;if(Math.abs(d)<.5)P.pitch=clamp(P.pitch+(q.y>0?1:-1)*dt*.25,-.6,1.2)}}const eye=player.pos.clone().add(new V3(Math.sin(P.ty)*.3,1.5,Math.cos(P.ty)*.3));
 if(P.phase==='out'){P.k=smooth(clamp(P.t/.5,0,1),0,1);const a=P.ty+.55,d=camCollide(player.pos.clone().add(new V3(0,1.35,0)),player.pos.clone().add(new V3(Math.sin(a)*2,1.5,Math.cos(a)*2)),2);camera.position.lerp(player.pos.clone().add(new V3(Math.sin(a)*d,1.55,Math.cos(a)*d)),1-Math.exp(-dt*14));camera.lookAt(player.pos.clone().add(new V3(0,1.3,0)));if(P.t>1.5){P.phase='aim';P.t=0;player.obj.visible=false;if(phoneM)phoneM.visible=false;camera.fov=Math.min(96,2*Math.atan(Math.tan(P.D.fov*PI/360)*.66*innerHeight/Math.min(innerHeight*.66,innerWidth*.64))*180/PI);camera.updateProjectionMatrix();$('#snap').style.display='block';$('#hud').style.opacity=0}return}
 const kx=(keys.ArrowLeft||keys.a?1:0)-(keys.ArrowRight||keys.d?1:0)-joy.x,ky=(keys.ArrowUp||keys.w?1:0)-(keys.ArrowDown||keys.s?1:0)-joy.y;if(P.phase==='aim'){P.yaw+=kx*dt*.75;P.pitch=clamp(P.pitch+ky*dt*.6,-.6,.9)}
 const sw=performance.now()/1000,ya=P.yaw+Math.sin(sw*1.3)*.004,pi=P.pitch+Math.sin(sw*1.7)*.004;camera.position.copy(eye);camera.lookAt(eye.clone().add(new V3(Math.sin(ya)*Math.cos(pi),Math.sin(pi),Math.cos(ya)*Math.cos(pi))));camera.updateMatrixWorld();
 const q=photoAim(),el=$('#snap');if(P.phase==='aim'){el.classList.toggle('ok',q.ok);let d=P.ty-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));const h=q.ok?'That\'s the shot. Take it':!q.front||Math.abs(q.x)>=.36?((q.front?q.x<0:d>0)?'◀ Turn left':'Turn right ▶'):q.y>0?'▲ Tilt up':'▼ Tilt down';const he=el.querySelector('.hint');if(he.textContent!==h)he.textContent=h}}
function photoSnap(){const P=photoG;if(!P||P.phase!=='aim')return;const q=photoAim(),el=$('#snap'),fl=el.querySelector('.fl');
 if(!q.ok){const h=el.querySelector('.hint');h.animate&&h.animate([{transform:'translateX(-50%) scale(1.25)'},{transform:'translateX(-50%) scale(1)'}],{duration:260});return}
 P.phase='done';{const t=P.D.t();camera.lookAt(t.x,t.y,t.z);camera.updateMatrixWorld()}composer.render(0);const cv=renderer.domElement,sh=Math.min(innerHeight*.66,innerWidth*.64)*cv.height/innerHeight,sw=sh*4/3,c=document.createElement('canvas');c.width=320;c.height=240;c.getContext('2d').drawImage(cv,cv.width/2-sw/2,cv.height/2-sh*.52,sw,sh,0,0,320,240);{const x=c.getContext('2d'),D=x.getImageData(0,0,320,240).data;let l=0;for(let i=0;i<D.length;i+=64)l+=D[i]*.3+D[i+1]*.59+D[i+2]*.11;l/=D.length/64;const k=Math.min(1.7,Math.max(1,100/l)),q=document.createElement('canvas');q.width=320;q.height=240;q.getContext('2d').drawImage(c,0,0);x.filter='brightness('+k.toFixed(2)+') saturate(1.12)';x.drawImage(q,0,0);x.filter='none'}let img=null;try{img=c.toDataURL('image/jpeg',.72)}catch(e){}
 fl.style.transition='none';fl.style.opacity=1;requestAnimationFrame(()=>{fl.style.transition='';fl.style.opacity=0});
 setTimeout(()=>{el.style.display='none';$('#hud').style.opacity=1;player.obj.visible=true;if(phoneM)phoneM.visible=false;camera.fov=P.fov0;camera.updateProjectionMatrix();P.hid.forEach(letGo);photoG=null;player.pos.x=P.from.x;player.pos.z=P.from.z;cam.yaw=player.yaw+PI;cam.pitch=.2;player.r.play('idle',0);P.res({img})},420)}
/* ---------- São Paulo, California: the pieces of the street party on the backlot ---------- */
let fiesta=null;const FC=[];
function buildFiesta(){const G={},mk=(g,geo,col,x,y,z,o={})=>{const m=new THREE.Mesh(geo,o.mat||new THREE.MeshStandardMaterial({color:col,roughness:.75,...(o.em?{emissive:col,emissiveIntensity:o.em}:{})}));m.position.set(x,y,z);if(o.ry)m.rotation.y=o.ry;if(o.rx)m.rotation.x=o.rx;if(o.rz)m.rotation.z=o.rz;m.castShadow=m.receiveShadow=!o.em;g.add(m);return m};
 const COL=[0xe63946,0xffb703,0x2a9d8f,0x3a86ff,0xff6fb5,0x8ac926],X=-44,g=k=>{const q=new THREE.Group();q.visible=false;scene.add(q);return G[k]=q};
 {const q=g('lights'),sp=new THREE.SphereGeometry(.13,10,8);for(let i=0;i<7;i++){const z=-61-i*4.6;for(let k=0;k<=12;k++){const t=k/12;mk(q,sp,COL[(k+i)%6],X-3.9+7.8*t,4.5-Math.sin(t*PI)*.8,z,{em:1.6})}if(i%2)mk(q,new THREE.OctahedronGeometry(.55).scale(1,1.3,1),COL[i%6],X,3.75,z,{em:.7})}}
 {const q=g('flags'),tr=new THREE.BufferGeometry();tr.setAttribute('position',new THREE.Float32BufferAttribute([-.17,0,0,.17,0,0,.17,-.42,0,0,-.28,0,-.17,-.42,0],3));tr.setIndex([0,3,1,1,3,2,0,4,3]);tr.computeVertexNormals();const ms=COL.map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.9,side:THREE.DoubleSide}));for(let i=0;i<8;i++){const z=-59-i*4.2;for(let k=0;k<=18;k++){const t=k/18;mk(q,tr,0,X-3.9+7.8*t,3.95-Math.sin(t*PI)*.6,z,{mat:ms[(k+i)%6]}).castShadow=false}}}
 {const q=g('food'),x=-41.2,z=-71;mk(q,new THREE.BoxGeometry(1.1,.95,3),0xe9dcc2,x,.62,z);for(let k=0;k<6;k++)mk(q,new THREE.BoxGeometry(1.7,.05,.52),k%2?0xffffff:0xe63946,x-.1,2.55,z-1.3+k*.52,{rz:.14});for(const a of[-1.45,1.45])mk(q,new THREE.CylinderGeometry(.035,.035,2.5,8),0x444444,x-.45,1.3,z+a);
  for(let k=0;k<3;k++){mk(q,new THREE.CylinderGeometry(.24,.2,.24,16),[0x333333,0xb5651d,0x555555][k],x,1.22,z-.9+k*.9);mk(q,new THREE.SphereGeometry(.2,10,6).scale(1,.4,1),[0xd9a441,0x6b3f1d,0xf2d16b][k],x,1.35,z-.9+k*.9)}const sg=signMesh(['PASTEL · CALDO DE CANA'],{w:2.6,h:.5,fg:'#fff3c4',bg:'#1c7c54'});sg.position.set(x-.62,.75,z);sg.rotation.y=-PI/2;q.add(sg);FC.push(['food',{x,z:z-.8,r:.8}],['food',{x,z:z+.8,r:.8}])}
 {const q=g('band'),x=-46.8,z=-77;for(const [a,r,h,c] of[[-1.3,.42,.8,0xe63946],[0,.3,.6,0xf2f2f2],[1.1,.36,.7,0x3a86ff]]){mk(q,new THREE.CylinderGeometry(r,r,h,20),c,x,.75,z+a);mk(q,new THREE.CylinderGeometry(r*1.04,r*1.04,.05,20),0xf6f0e2,x,.75+h/2,z+a)}for(const a of[-2.4,2.3]){mk(q,new THREE.BoxGeometry(.7,1.5,.6),0x17151d,x-.2,.9,z+a);mk(q,new THREE.CylinderGeometry(.22,.22,.05,20),0x3a3846,x+.17,1.15,z+a,{rz:PI/2})}FC.push(['band',{x,z,r:1}],['band',{x,z:z-1.7,r:.7}],['band',{x,z:z+1.7,r:.7}])}
 g('people');return G}
let fiestaKey='',dancers=[];
function setFiesta(ids){const k=ids?ids.join():'';if(k===fiestaKey)return;if(!ids&&!fiesta){return}fiestaKey=k;if(!fiesta)fiesta=buildFiesta();for(const i in fiesta)fiesta[i].visible=!!ids&&ids.includes(i);
 for(const [,c] of FC){const i=circles.indexOf(c);if(i>=0)circles.splice(i,1)}if(ids)for(const [i,c] of FC)if(ids.includes(i))circles.push(c);delete REACH.la;
 dancers.forEach(o=>o.visible=false);dancers=[];if(ids&&ids.includes('people')){const f=CROWD.f.slice(0,6),m=CROWD.m.slice(0,6);[[-45.6,-67,1],[-42.6,-66,-1],[-45.8,-72,1.4],[-43,-75,-1.2],[-45.2,-81,.5],[-42.4,-79.5,-.8],[-44.6,-84.5,0],[-42.8,-85,-.5],[-46,-86,.8],[-41.9,-68.6,-1.6],[-46.9,-74.4,1.6]].forEach(([x,z,y],i)=>{const o=i%2?m.shift():f.shift();if(!o)return;o.position.set(x,.15,z);o.rotation.y=y;o.userData.y0=y;o.visible=true;const r=o.userData.r;r.play(r.acts.dance?'dance':'idle',.2);dancers.push(o)})}}
function updateFiesta(t){if(!dancers.length)return;const on=cityNow==='LA'&&!inside;dancers.forEach((o,i)=>{o.visible=on;if(!o.userData.r.acts.dance){o.rotation.y=o.userData.y0+Math.sin(t*2.4+i)*.5;o.position.y=.15+Math.abs(Math.sin(t*4.8+i))*.05}})}
/* ---------- the cap toss ---------- */
let flyCap=null,tossT=null;
function airCap(o){const J=JLD;if(!J)return;if(!flyCap){flyCap=J.extra.cap.clone();scene.add(flyCap)}flyCap.scale.setScalar(.0125);flyCap.position.copy(o.from);flyCap.rotation.set(.5,.4,.15);flyCap.userData.v=o.v.clone();flyCap.userData.g=o.g;flyCap.visible=true;tossT=o}
const _qa=new THREE.Quaternion(),_qb=new THREE.Quaternion(),_qc=new THREE.Quaternion(),_va=new V3(),_vb=new V3();
function aimBone(b,c,dir,k){if(k<=0||!b||!c)return;b.updateWorldMatrix(true,false);c.updateWorldMatrix(false,false);_va.setFromMatrixPosition(b.matrixWorld);_vb.setFromMatrixPosition(c.matrixWorld).sub(_va).normalize();
 _qa.setFromUnitVectors(_vb,dir.clone().normalize());_qc.identity().slerp(_qa,k);b.getWorldQuaternion(_qb);const wp=new THREE.Quaternion();b.parent.getWorldQuaternion(wp);b.quaternion.copy(wp.invert().multiply(_qc).multiply(_qb));b.updateWorldMatrix(false,true)}
function armUp(k){const J=JLD;if(!J||k<=0)return;const B=J.B,fw=new V3(Math.sin(player.yaw),0,Math.cos(player.yaw));aimBone(B.RightArm,B.RightForeArm,new V3(0,1,0).addScaledVector(fw,.22),k);aimBone(B.RightForeArm,B.RightHand,new V3(0,1,0).addScaledVector(fw,.12),k)}
function updateToss(dt){if(photoG&&photoG.k>0)phoneArm(photoG.k);if(!tossT||!flyCap.visible)return;const u=flyCap.userData;u.v.y-=u.g*dt;flyCap.position.addScaledVector(u.v,dt);flyCap.rotation.x+=1.1*dt;flyCap.rotation.y+=2.6*dt;flyCap.rotation.z+=.35*dt}
function stopToss(){tossT=null;if(flyCap)flyCap.visible=false;const J=JLD;if(J)J.extra.cap.visible=curOutfit==='gown'}
/* ---------- Brown campus for the commencement scene: the green, brick halls, elms, an iron-and-brick gate ---------- */
const CPX=0,CPZ=-3000;let campusG=null;const gradCrowd=[];
function buildCampus(P){const g=new THREE.Group();scene.add(g);campusG=g;const X=x=>CPX+x,Z=z=>CPZ+z;const CB={};const cbx=(k,w,h,d,x,y,z,col)=>{const key=k+col;(CB[key]||(CB[key]={k,col,l:[]})).l.push(new THREE.BoxGeometry(w,h,d).translate(x,y,z))};
 const lawnT=canvasTex(512,512,(c,w,h)=>{c.fillStyle='#4d7834';c.fillRect(0,0,w,h);for(let i=0;i<12000;i++){c.fillStyle=`rgba(${55+Math.random()*55|0},${98+Math.random()*64|0},${28+Math.random()*30|0},.55)`;c.fillRect(Math.random()*w,Math.random()*h,1.4,3)}});lawnT.wrapS=lawnT.wrapT=THREE.RepeatWrapping;lawnT.repeat.set(70,70);
 const lawn=new THREE.Mesh(new THREE.PlaneGeometry(500,500).rotateX(-PI/2),new THREE.MeshStandardMaterial({map:lawnT,roughness:1}));lawn.position.set(X(0),0,Z(0));lawn.receiveShadow=true;g.add(lawn);
 // brick paths across the green
 cbx('stone',3.4,.06,60,X(0),.03,Z(10),0xb7a99a);cbx('stone',70,.06,3,X(0),.03,Z(-6.5),0xb7a99a);cbx('stone',3,.06,40,X(-16),.03,Z(14),0xb7a99a);cbx('stone',3,.06,40,X(16),.03,Z(14),0xb7a99a);
 // the gate: brick piers with stone caps and lanterns, an iron arch, open iron leaves, a brick wall with railings either side
 const brickM=0x8e3f2c,stoneM=0xd9d2c4,iron=0x15161a;
 for(const s of [-1,1]){cbx('brick',1.9,6.6,1.9,X(s*4.6),3.3,Z(-9),brickM);cbx('stone',2.4,.45,2.4,X(s*4.6),6.8,Z(-9),stoneM);cbx('stone',2.1,.35,2.1,X(s*4.6),.18,Z(-9),stoneM);cbx('stone',1.2,.8,1.2,X(s*4.6),7.4,Z(-9),stoneM);
  cbx('metal',.5,.7,.5,X(s*4.6),8.15,Z(-9),iron);cbx('glow',.34,.5,.34,X(s*4.6),8.15,Z(-9),0xffe2a8);
  cbx('brick',24,1.8,.8,X(s*17.6),.9,Z(-9),brickM);cbx('stone',24,.18,1,X(s*17.6),1.89,Z(-9),stoneM);for(let x=6;x<29.5;x+=.32)cbx('metal',.05,1.5,.05,X(s*x),2.7,Z(-9),iron);cbx('metal',24,.06,.06,X(s*17.6),3.42,Z(-9),iron);
  for(const x of [10,16,22,28.6]){cbx('brick',1.2,3.6,1.2,X(s*x),1.8,Z(-9),brickM);cbx('stone',1.5,.3,1.5,X(s*x),3.7,Z(-9),stoneM)}
  // an open gate leaf, swung back toward the green
  const leaf=new THREE.Group();for(let x=.15;x<3.6;x+=.22)leaf.add(new THREE.Mesh(new THREE.BoxGeometry(.05,4.6+Math.sin(x/3.6*PI)*.5,.05),new THREE.MeshStandardMaterial({color:iron,roughness:.4,metalness:.6})).translateX(x).translateY(2.4));
  for(const y of [.4,2.4,4.3])leaf.add(new THREE.Mesh(new THREE.BoxGeometry(3.6,.08,.08),new THREE.MeshStandardMaterial({color:iron,roughness:.4,metalness:.6})).translateX(1.8).translateY(y));
  leaf.position.set(X(s*3.65),0,Z(-9));leaf.rotation.y=s<0?-1.25:PI+1.25;g.add(leaf)}
 {const im=new THREE.MeshStandardMaterial({color:iron,roughness:.35,metalness:.7});const arch=(h0,h1,r)=>{const c=new THREE.QuadraticBezierCurve3(new V3(X(-3.7),h0,Z(-9)),new V3(X(0),h1,Z(-9)),new V3(X(3.7),h0,Z(-9)));g.add(new THREE.Mesh(new THREE.TubeGeometry(c,40,r,8),im))};arch(5.6,9.4,.11);arch(5.1,8.2,.07);arch(5.6,5.6,.07);
  for(let x=-3.4;x<=3.4;x+=.42){const hh=5.6+(1-(x/3.7)**2)*1.75;const b=new THREE.Mesh(new THREE.BoxGeometry(.04,hh-5.6,.04),im);b.position.set(X(x),5.6+(hh-5.6)/2,Z(-9));g.add(b)}
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.7,.07,8,28),im);ring.position.set(X(0),7.1,Z(-9));g.add(ring);const ring2=new THREE.Mesh(new THREE.TorusGeometry(.38,.05,8,20),im);ring2.position.copy(ring.position);g.add(ring2);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.3,14,10),new THREE.MeshStandardMaterial({color:0xfff0c8,emissive:0xffe0a0,emissiveIntensity:.8}));lamp.position.set(X(0),9.85,Z(-9));g.add(lamp)}
 sign3(['COMMENCEMENT','CLASS OF 2028'],{w:4.2,h:1.1,fg:'#fff4d8',bg:'#4e3629'},X(0),4.3,Z(-14),0,g);
 // brick halls around the green, white trim and a cupola on the main one
 const hall=(cx,cz,w,d,h,rot,cup)=>{const r=building({w,d,h,cx,cz,rot,tex:'painted_plaster_wall',col:0x8a3d2c,trim:0xf2efe6,shop:false,sign:false});addBox('brick',w-.02,h-.6,.05,0,(h-.6)/2,r.fz+.01,r.m,0x9a4a34,2.4);
  addBox('trim',3.2,3.4,.5,0,1.7,r.fz+.25,r.m,0xf2efe6);addBox('trim',2,2.7,.12,0,1.35,r.fz+.52,r.m,0x2a1d18);for(let i=0;i<3;i++)addBox('stone',4,.18,.5+i*.4,0,.09+(2-i)*.18,r.fz+.5+i*.2,r.m,0xd9d2c4);
  if(cup){addBox('trim',4,2.2,4,0,h+1.1,0,r.m,0xf2efe6);addCyl('trim',1.5,2.6,0,h+3.5,0,r.m,0xf2efe6,12);const cone=new THREE.ConeGeometry(1.8,2.6,12);cone.translate(0,h+6.1,0);cone.applyMatrix4(r.m);(CB.roof||(CB.roof={k:'trim',col:0x5d6f6a,l:[]})).l.push(cone.toNonIndexed())}return r};
 hall(X(0),Z(-30),34,16,17,0,true);hall(X(-28),Z(6),30,14,15,PI/2,false);hall(X(28),Z(6),30,14,15,-PI/2,false);hall(X(-30),Z(-26),18,14,13,PI/4,false);hall(X(30),Z(-26),18,14,13,-PI/4,false);hall(X(0),Z(46),40,14,15,PI,true);
 for(let i=0;i<30;i++){const a=rnd()*PI*2,r=90+rnd()*120;building({w:16+rnd()*16,h:10+rnd()*14,d:14+rnd()*8,cx:X(Math.cos(a)*r),cz:Z(Math.sin(a)*r),rot:rnd()*PI,far:true,shop:false,col:pick([0x8a3d2c,0x9a5a40,0xd9d2c4,0x7a4a3a])})}
 // big elms around the green
 const tg=treeGeo(),tms=[];for(const [x,z] of [[-12,-2],[12,-2],[-12,16],[12,16],[-12,30],[12,30],[-20,-14],[20,-14],[-6,-15],[6,-15],[-21,22],[21,22],[-7,40],[7,40]])tms.push(new THREE.Matrix4().compose(new V3(X(x),0,Z(z)),new THREE.Quaternion().setFromAxisAngle(UP,rnd()*6),new V3(2.1,2.3+rnd()*.5,2.1)));
 const ti=new THREE.InstancedMesh(tg.t,new THREE.MeshStandardMaterial({color:0x4a3b2e,roughness:.95}),tms.length),ci=new THREE.InstancedMesh(tg.c,new THREE.MeshStandardMaterial({color:0x4f7a34,roughness:.85,flatShading:true}),tms.length);tms.forEach((m,i)=>{ti.setMatrixAt(i,m);ci.setMatrixAt(i,m);ci.setColorAt(i,new THREE.Color().setHSL(.26+rnd()*.04,.45,.26+rnd()*.07))});ti.castShadow=ci.castShadow=true;g.add(ti,ci);
 // rows of white chairs and a few banners
 {const cg=[];for(let r=0;r<6;r++)for(let c=-7;c<=7;c++){if(Math.abs(c)<1)continue;const x=X(c*1.05),z=Z(22+r*1.3);const s=new THREE.BoxGeometry(.5,.05,.48).translate(x,.46,z),b=new THREE.BoxGeometry(.5,.5,.05).translate(x,.72,z+.24),l=new THREE.BoxGeometry(.46,.46,.42).translate(x,.23,z);cg.push(s,b,l)}
  const cm=new THREE.Mesh(mergeGeometries(cg),new THREE.MeshStandardMaterial({color:0xf4f4f0,roughness:.5}));cm.castShadow=true;cm.receiveShadow=true;g.add(cm)}
 for(const s of [-1,1])for(const z of [-2,20]){cbx('metal',.12,5,.12,X(s*10),2.5,Z(z),0x2a2a2e);const b=signMesh(['2028'],{w:.8,h:1.6,fg:'#fff4d8',bg:s<0?'#4e3629':'#a6192e'});b.position.set(X(s*10+s*.5),4,Z(z));b.rotation.y=s<0?PI/2:-PI/2;g.add(b);const b2=b.clone();b2.rotation.y+=PI;b2.position.x+=s*.02;g.add(b2)}
 for(const b of Object.values(CB)){const geo=mergeGeometries(b.l.map(x=>x.index?x.toNonIndexed():x));const mm=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:b.col,roughness:b.k==='metal'?.38:.85,metalness:b.k==='metal'?.65:0,emissive:b.k==='glow'?b.col:0,emissiveIntensity:b.k==='glow'?1.2:0}));mm.castShadow=b.k!=='glow';mm.receiveShadow=true;g.add(mm)}
 flushTo(g);for(let i=colliders.length-1;i>=0;i--){const b=colliders[i];if((b.minZ+b.maxZ)/2<-2000&&Math.abs((b.minX+b.maxX)/2)<1000)colliders.splice(i,1)}}
function initGrads(){if(!JLD)return;[[-3.6,3.4,.5],[3.4,2.8,-.6],[-5.6,6.4,1.2],[5.2,7.4,-1.4],[-6.8,.6,.9],[7,1.4,-.9],[-3.2,-2.4,0],[3.8,-1.8,.2],[2.4,9,-2.6],[6.5,12,-2.2]].forEach(([x,z,ry],i)=>{const o=figure(EIGHT[(i*3+(i>>3))%8],0,true);o.userData.r.play(i%3===0?'agree':'idle',0);o.position.set(CPX+x,0,CPZ+z);o.rotation.y=ry;gradCrowd.push(o)})}
/* ---------- touching down: one runway, dressed for Los Angeles (palms, hills, a low downtown) or New York (the harbour and the tall skyline) ---------- */
const CITYG={};let puffs=[];
function cityBack(ny){const g=new THREE.Group();scene.add(g);const r=(()=>{let a=ny?77:31;return()=>{a=(a*16807)%2147483647;return a/2147483647}})();
 const wt=canvasTex(128,256,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);for(let y=6;y<h;y+=12)for(let x=6;x<w;x+=12){c.fillStyle=Math.random()<.3?'#ffe9b8':'#8f9bb0';c.fillRect(x,y,7,7)}});wt.wrapS=wt.wrapT=THREE.RepeatWrapping;
 const tower=(x,z,w,h,d,col)=>{const ge=new THREE.BoxGeometry(w,h,d).translate(0,h/2,0),uv=ge.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(w/14)),uv.getY(i)*Math.max(1,Math.round(h/30)));const m=new THREE.Mesh(ge,new THREE.MeshStandardMaterial({color:col,map:wt,roughness:.7,fog:false}));m.position.set(AX+x,-1,z);g.add(m);return m};
 const hz=ny?[0x8f9db3,0xa3a9b8,0xb59f94,0x7f90aa,0xc2b3a6]:[0xc0aea6,0xb5b4bd,0xa9a4ae,0xcbb9a8];const solidM=c=>new THREE.MeshStandardMaterial({color:c,roughness:.8,fog:false});
 if(ny){for(let i=0;i<95;i++){const x=-640+i*9.6+(r()-.5)*8,k=Math.exp(-(((x+330)/95)**2))+.8*Math.exp(-(((x+20)/80)**2));tower(x,-520-r()*90,13+r()*15,34+r()*46+k*(60+r()*110),18,hz[Math.floor(r()*5)])}
  // a stepped tower with a mast, and a tall glass spire
  {const x=-300,z=-505,c=0xb9b3ad;tower(x,z,44,96,30,c);tower(x,z,32,150,24,c);tower(x,z,22,190,18,c);const m=new THREE.Mesh(new THREE.CylinderGeometry(1,3.4,46,10),solidM(0xd8d8dc));m.position.set(AX+x,212,z);g.add(m)}
  {const x=-30,z=-500;const m=new THREE.Mesh(new THREE.CylinderGeometry(12,24,205,4,1).rotateY(PI/4),new THREE.MeshStandardMaterial({color:0x8fb0cc,roughness:.15,metalness:.5,fog:false}));m.position.set(AX+x,102,z);g.add(m);const q=new THREE.Mesh(new THREE.CylinderGeometry(.5,1.6,48,8),solidM(0xe6e8ec));q.position.set(AX+x,228,z);g.add(q)}
  const wa=new THREE.Mesh(new THREE.PlaneGeometry(2400,220).rotateX(-PI/2),new THREE.MeshStandardMaterial({color:0x3f6685,roughness:.18,metalness:.35,fog:false}));wa.position.set(AX,.05,-390);g.add(wa)}
 else{const hp=new THREE.PlaneGeometry(2600,10,220,1),p=hp.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0){const x=p.getX(i);p.setY(i,70+42*Math.sin(x*.006+1)+20*Math.sin(x*.019)+8*Math.sin(x*.05))}else p.setY(i,-4);hp.computeVertexNormals();for(const [z,c,s] of [[-760,0xc3a79c,1.25],[-700,0xa98c7c,.8]]){const m=new THREE.Mesh(hp,new THREE.MeshBasicMaterial({color:c,fog:false}));m.position.set(AX+(s>1?300:0),0,z);m.scale.y=s;g.add(m)}
  for(let i=0;i<34;i++){const x=-420+i*11+(r()-.5)*9,k=Math.exp(-(((x+250)/60)**2));tower(x,-560-r()*50,15+r()*12,16+r()*16+k*(45+r()*70),18,hz[Math.floor(r()*4)])}
  const pg=palmGeos(),M=[];for(let i=0;i<46;i++)M.push(new THREE.Matrix4().compose(new V3(AX-330+i*13+(r()-.5)*5,0,-58-r()*24-(i%2)*14),new THREE.Quaternion().setFromAxisAngle(UP,r()*6),new V3(1,1,1).multiplyScalar(1.1+r()*.55)));for(const [q,mt] of [[pg.tg,pg.tm],[pg.fg,pg.fm]]){const im=new THREE.InstancedMesh(q,mt,M.length);M.forEach((m,i)=>im.setMatrixAt(i,m));im.castShadow=true;im.frustumCulled=false;g.add(im)}}
 sign3([ny?'WELCOME TO NEW YORK':'WELCOME TO LOS ANGELES'],{w:62,h:6.4,fg:'#ffffff',bg:ny?'#1f3b5a':'#b5472f'},AX-60,26.4,-148,0,g);return g}
function landOff(){if(Object.values(CITYG).some(g=>g.visible))applyTime(curT);for(const k in CITYG)CITYG[k].visible=false;puffs.forEach(p=>p.visible=false)}
function landPlane(o){const k=o.ny?'ny':'la';if(!CITYG[k])CITYG[k]=cityBack(o.ny);landOff();CITYG[k].visible=true;if(!plane||!plane.userData.gear){if(plane)scene.remove(plane);plane=buildPlane();scene.add(plane)}
 if(!puffs.length)for(let i=0;i<10;i++){const t=canvasTex(64,64,(c,w)=>{const q=c.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'rgba(240,240,244,.8)');q.addColorStop(1,'rgba(240,240,244,0)');c.fillStyle=q;c.fillRect(0,0,w,w)});const p=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));p.visible=false;scene.add(p);puffs.push(p)}
 Object.assign(plane.userData,{mode:'land',last:performance.now(),s:0,x:AX-150,y:14,v:46,pt:.07});plane.visible=true;for(const gg of plane.userData.gear)gg.visible=true;scene.fog.density=.0016;stepLand()}
function stepLand(){const u=plane.userData,now=performance.now();let dt=Math.min(.1,(now-u.last)/1000);u.last=now;while(dt>1e-4){const h=Math.min(.02,dt);dt-=h;u.x+=u.v*h;if(u.y>3.5){const f=clamp((u.y-3.5)/9,.16,1);u.y=Math.max(3.5,u.y-4.6*f*h);u.pt=.06+.05*(1-f);if(u.y<=3.5)puffs.forEach((p,i)=>{p.position.set(u.x-2-(i%5)*1.5,.6,(i<5?-1:1)*3.2);p.visible=true;p.userData.t=0})}else{u.v=Math.max(16,u.v-7*h);u.pt=Math.max(0,u.pt-.07*h)}
  puffs.forEach((p,i)=>{if(!p.visible)return;const t=p.userData.t+=h;p.position.y+=1.1*h;p.position.x+=6*h*(1-i%5*.1);p.scale.setScalar(2+t*5);p.material.opacity=Math.max(0,.85-t*.5);if(t>1.7)p.visible=false})}
 plane.position.set(u.x,u.y,0);plane.rotation.set(0,0,u.pt)}
function campusShot(n){const X=x=>CPX+x,Z=z=>CPZ+z;switch(n){
 case 'grad':return{from:wv(X(-3.6),2,Z(13.2)),to:wv(X(-1.3),1.65,Z(8.1)),look:wv(X(.3),2.5,Z(-4)),p:{a:wv(X(0),0,Z(4)),yaw:.25}};
 case 'capSky':return{from:wv(X(-.4),1.4,Z(6)),to:wv(X(-.4),1.5,Z(5.7)),look:wv(X(2),33.4,Z(-20.5)),p:{a:wv(X(0),0,Z(26)),yaw:PI},air:{from:wv(X(-.45),1.7,Z(3.9)),v:new V3(.08,1.38,-.05),g:.3},planeLine:{a:wv(X(-64),98,Z(-74)),b:wv(X(112),108,Z(-82)),T:10500}};
 case 'landLA':case 'landNY':{const ny=n==='landNY';return{from:wv(AX-4,3,80),to:wv(AX+14,4,72),look:wv(AX-40,21,0),track:'land',land:{ny},p:{a:wv(AX,.15,150)}}}}return null}
function flyLine(o){if(!plane||!plane.userData.gear){if(plane)scene.remove(plane);plane=buildPlane();scene.add(plane)}const u=plane.userData;u.mode='line';u.a=o.a.clone();u.b=o.b.clone();u.t0=performance.now();u.T=o.T||9000;plane.position.copy(u.a);plane.lookAt(u.b);plane.rotateY(-PI/2);plane.rotateX(-.05);for(const gg of u.gear)gg.visible=false;plane.visible=true}
/* ---------- the wardrobe (New York brownstone and the LA apartment) ---------- */
function makeWardrobe(){const g=new THREE.Group();const wood=new THREE.MeshStandardMaterial({color:0x6b4a32,roughness:.55}),dark=new THREE.MeshStandardMaterial({color:0x2a1d16,roughness:.8}),brass=new THREE.MeshStandardMaterial({color:0xc9a95a,metalness:.85,roughness:.3});
 const add=(geo,m,x,y,z,ry=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=o.receiveShadow=true;g.add(o);return o};
 add(new THREE.BoxGeometry(2.2,.08,.7),wood,0,2.36,0);add(new THREE.BoxGeometry(2.2,.12,.7),wood,0,.06,0);add(new THREE.BoxGeometry(.06,2.3,.7),wood,-1.07,1.2,0);add(new THREE.BoxGeometry(.06,2.3,.7),wood,1.07,1.2,0);add(new THREE.BoxGeometry(2.1,2.3,.04),dark,0,1.2,-.33);
 add(new THREE.CylinderGeometry(.02,.02,2.05,8).rotateZ(PI/2),brass,0,2.05,0);
 for(const s of [-1,1]){const d=new THREE.Group();d.position.set(s*1.08,0,.35);d.rotation.y=s*-1.9;g.add(d);const p=new THREE.Mesh(new THREE.BoxGeometry(1.08,2.26,.05),wood);p.position.set(-s*.54,1.2,0);p.castShadow=true;d.add(p);const mr=new THREE.Mesh(new THREE.PlaneGeometry(.8,1.7),new THREE.MeshStandardMaterial({color:0xdfe7ee,metalness:.9,roughness:.08}));mr.position.set(-s*.54,1.25,-.03);mr.rotation.y=PI;d.add(mr)}
 const hang=(x,col,kind)=>{const m=new THREE.MeshStandardMaterial({color:col,roughness:.55,side:THREE.DoubleSide});const h=new THREE.Mesh(new THREE.TorusGeometry(.09,.008,6,12,PI),brass);h.position.set(x,2.0,0);h.rotation.z=0;g.add(h);
  if(kind==='dress'){add(new THREE.BoxGeometry(.34,.42,.1),m,x,1.72,0);add(new THREE.CylinderGeometry(.18,.34,.66,16,1,true),m,x,1.2,0)}else if(kind==='tank'){add(new THREE.BoxGeometry(.32,.5,.08),m,x,1.7,0);add(new THREE.BoxGeometry(.3,.85,.07),new THREE.MeshStandardMaterial({color:0x222634,roughness:.8}),x,1.0,.01)}else{add(new THREE.BoxGeometry(.4,.8,.1),m,x,1.58,0)}};
 hang(-.72,0xc8182e,'dress');hang(-.32,0x1e1c22,'dress');hang(.1,0xf0ece4,'tank');hang(.45,0x8a6a52,'coat');hang(.78,0x4a5a7a,'coat');
 for(const [x,c] of [[-.6,0x141214],[-.2,0xc8182e],[.3,0xf4f4f4]])for(const k of [-1,1])add(new THREE.BoxGeometry(.09,.08,.24),new THREE.MeshStandardMaterial({color:c,roughness:.5}),x+k*.06,.17,.08);
 return g}
/* ---------- bumping into cars and golf carts ---------- */
function vehiclePush(p,r){const zk=zoneAt(p.x,p.z);const list=[];
 if(zk==='la'&&!inside){for(const c of cars)list.push([c.x,c.z,c.g.rotation.y,2.45,1.02,'x']);for(const c of carts)list.push([c.x,c.z,c.g.rotation.y,1.3,.7,'z'])}
 else if(zk==='nyst')for(const c of nyTaxis)list.push([c.g.position.x,c.g.position.z,c.g.rotation.y,2.45,1.02,'x']);
 for(const [cx,cz,ry,hl,hw,ax] of list){const ux=ax==='x'?Math.cos(ry):Math.sin(ry),uz=ax==='x'?-Math.sin(ry):Math.cos(ry);const dx=p.x-cx,dz=p.z-cz;let lx=dx*ux+dz*uz,lz=-dx*uz+dz*ux;
  const ex=hl+r-Math.abs(lx),ez=hw+r-Math.abs(lz);if(ex<=0||ez<=0)continue;if(ex<ez)lx=Math.sign(lx||1)*(hl+r);else lz=Math.sign(lz||1)*(hw+r);p.x=cx+lx*ux-lz*uz;p.z=cz+lx*uz+lz*ux;bumpT=.35}}
let bumpT=0;
function rectPt(R,s){const [x0,x1,z0,z1]=R,a=z1-z0,b=x1-x0;if(s<a)return{x:NX+x1,z:z0+s,hx:0,hz:1};s-=a;if(s<b)return{x:NX+x1-s,z:z1,hx:-1,hz:0};s-=b;if(s<a)return{x:NX+x0,z:z1-s,hx:0,hz:-1};s-=a;return{x:NX+x0+s,z:z0,hx:1,hz:0}}
/*V2END*/

/* ================= main ================= */
let story;
async function main(){
 const J=n=>fetch(`data/${n}.json`).then(r=>r.json());
 const [facts,districts,scenes,events,cutscenes,places,missions,saga]=await Promise.all(['facts','districts','scenes','events','cutscenes','places','missions','saga'].map(J));PLACES=places;MIS=missions;
 try{await Promise.race([Promise.all([document.fonts.load('700 80px Oswald'),document.fonts.load('600 40px Inter')]),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 lights();resize();applyQuality();
 const B64=async n=>{const t=await (await fetch(n+'.txt')).text();return URL.createObjectURL(await (await fetch('data:application/octet-stream;base64,'+t)).blob())};
 const G=async n=>gltfL.loadAsync(await B64(n));const PR=n=>gltfL.loadAsync(`assets/props/${n}/${n}.gltf.json`);
 const [hdr,julia,anims,lamp,plant,bench,hydrant,planter,car,sofa,mirror,chair,desk,ctable]=await Promise.all([B64('assets/sky.hdr').then(u=>hdrL.loadAsync(u)),G('assets/chars/julia.glb'),G('assets/chars/anims.glb'),
  PR('street_lamp_01'),PR('potted_plant_01'),PR('modular_street_seating'),PR('fire_hydrant'),PR('planter_box_01'),PR('covered_car'),PR('sofa_02'),PR('ornate_mirror_01'),PR('modern_arm_chair_01'),PR('metal_office_desk'),PR('modern_coffee_table_01')]);
 skyFrom(hdr);buildCity(districts);
 const P={lamp,plant,bench,hydrant,planter,car,sofa,mirror,chair,desk,ctable};
 await streetProps(P);trafficLights();spawnTraffic();spawnCarts();buildInterior(P);{const wd=makeWardrobe();wd.position.set(-1.35,0,-4.5);(rooms.room||(rooms.room=new THREE.Group())).add(wd)}japanDressing();makeMarker();lampPools();buildVenues(P);
 const keep=anims.animations.filter(a=>['idle','walk','run','agree','headShake'].includes(a.name));
 player.obj=prepChar(julia,1.66);styleJulia(player.obj);scene.add(player.obj);const jc=bakeRetarget(anims.scene,keep,player.obj,n=>n);if(julia.animations[0])jc.dance=julia.animations.find(a=>/samba/i.test(a.name));player.r=rig(player.obj,jc);player.r.play('idle',0);
 CASTCLIPS=jc;spawnNPCs();initCrowd();initGrads();
 story=initStory({facts,districts,scenes,events,cutscenes,places,missions,saga},{
  empire:setEmpire,city:setCity,outfit:setOutfit,enterRoom:id=>enter(id),cityNow:()=>cityNow,
  missions:setGivers,guests:setGuests,marquee:on=>marq.forEach((q,i)=>q.visible=!!on===(i===1)),photo,dirTo,fiesta:setFiesta,film:setFilm,weather:setWeather,waypoint:setWaypoint,say,missionHud:h=>{const el=$('#mis');if(!h){el.style.display='none';el.last='';return}if(el.last===h&&el.style.display==='block')return;el.last=h;el.innerHTML=h.replace(/Q ditch[^<]*/,m=>HT.classList.contains('touch')?'Quit mission':m.replace('Q ditch','Q or tap here to ditch'))+'<i class="hold"><u></u></i>';el.style.display='block'},
  passed:(k,t,h)=>{const el=$('#passed');el.innerHTML=`<small>${k}</small><b>${t}</b><div>${h}</div>`;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(el.t);el.t=setTimeout(()=>el.classList.remove('on'),5200)},
  ping:()=>{const el=$('#mis');el.classList.remove('ping');void el.offsetWidth;el.classList.add('ping')},doorName:id=>DOOR[id]&&DOOR[id].name,
  cutscene,think:t=>think(t),guidance:k=>{if(k){GUIDE=k;try{localStorage.setItem('julia5yr.g',k)}catch(e){}}return GUIDE},
  unstick,getPos:()=>cut?null:inside&&player.saved?{x:player.saved.x,z:player.saved.z}:{x:player.pos.x,z:player.pos.z},
  timeChanged:(f,instant)=>{tgtT=f;if(instant){curT=f;applyTime(f)}},
  react:k=>{if(inside){player.r.play(k==='agree'?'agree':'headShake',.25,true);clearTimeout(react.t);react.t=setTimeout(()=>player.r.play('idle',.4),2400)}},
  uiOpen:o=>{ui=o||!!inside},inside:()=>!!inside,leave:()=>leave(),
  newMonth:async()=>{await fade(true);const d=DOOR.room;player.pos.copy(L('room',0,0.15,4.5));player.yaw=d.yaw;cam.yaw=d.yaw+PI;applyTime(curT=tgtT);if(japanG)japanG.visible=story.japan()},unfade:()=>fade(false),
  cinematic:c=>{cine=c;if(c){if(inside)leave();player.r.play(player.r.acts.dance?'dance':'agree',.5)}},
  clock:()=>clock(curT),quality:k=>{if(k){Q=k;try{localStorage.setItem('julia5yr.q',k)}catch(e){}applyQuality()}return Q},
  setGoal:(id,th,key)=>{goalId=id;goalInfo={id,th,key}},reset:pos=>{inside=null;cine=false;for(const k in rooms)rooms[k].visible=false;roomLight.visible=roomFill.visible=false;
   if(pos){player.pos.set(pos.x,0.15,pos.z)}else{player.pos.copy(L('room',0,0.15,4.5))}player.yaw=PI;cam.yaw=0;shownThoughts.clear();$('#hud').style.opacity=1;if(japanG)japanG.visible=story.japan()}});
 function react(){}
 // title
 curT=tgtT=0.36;applyTime(curT);$('#load').style.display='none';$('#title').style.display='flex';
 const tb=$('#titleBtns');tb.innerHTML=(story.hasSave()?'<button class="b pri" id="tc">Continue</button>':'')+'<button class="b '+(story.hasSave()?'':'pri')+'" id="tn">New game</button>';
 const start=async fn=>{await fade(true);title=false;$('#title').style.display='none';$('#hud').style.display='block';fn();if(japanG)japanG.visible=story.japan();camera.position.copy(player.pos).add(new V3(0,3,5));await new Promise(r=>setTimeout(r,30));if(!cut)await fade(false);canvas.focus()};
 $('#tn').onclick=()=>start(story.newGame);if($('#tc'))$('#tc').onclick=()=>start(story.cont);
 window.__w={player,story,DOOR,SPOTS,enter,leave,cam,cutscene,npcs,THREE,scene,givers,guests,get wp(){return wp},get actor(){return actor},get cut(){return cut},setTime:f=>{curT=tgtT=f;applyTime(f)},get inside(){return inside}};
 let quitT=0; $('#mis').onclick=e=>{if(e.target.tagName==='SMALL'){if(!HT.classList.contains('touch')||Date.now()-quitT<3500){quitT=0;$('#mis').classList.remove('sure');story.ditch()}else{quitT=Date.now();$('#mis').classList.add('sure');setTimeout(()=>$('#mis').classList.remove('sure'),3500)}return}if(HT.classList.contains('mob'))$('#mis').classList.toggle('min')};if(HT.classList.contains('touch'))$('#cutskip').textContent='Skip scene';$('#mis').style.pointerEvents='auto';
 $('#cutskip').onclick=()=>{if(cut){cut.skip=true;cut.next&&cut.next()}};
 buildLOD();slimAll();let paceF=0,lodT=0,slow=0,slowN=0;
 const pace=raw=>{if(document.hidden||raw>.25||title)return;slow+=raw;slowN++;if(slow<2)return;const fps=slowN/slow;slow=slowN=0;if(MOB&&paceF&&fps<paceF*1.08){if(paceF>0){paceF=-1;resK=Math.min(1,resK+.15);renderer.setPixelRatio(baseRatio()*resK);resize()}return}if(fps<(MOB?45:55)&&resK>.6){paceF=fps;resK=Math.max(.6,resK-.15);renderer.setPixelRatio(baseRatio()*resK);resize()}};
 const clk=new THREE.Clock();let miniT=0,poolT=0,saveT=0;
 const FR=(dt,t,rd)=>{
  if(Math.abs(curT-tgtT)>.001){curT=lerp(curT,tgtT,1-Math.exp(-dt*1.2));applyTime(curT)}
  updateCut();updateHair(dt);updatePlayer(dt);updateCamera(dt);updateTraffic(dt,t);updateCarts(dt);updateNPCs(dt);updateTaxis(dt);updateCrowd(dt,t);updateGuests(dt,t);updateFiesta(t);updateMissions(dt,t);updateWeather(dt);{const inC=camera.position.z<-2000;if(campusG)campusG.visible=inC;for(const o of gradCrowd)o.visible=inC}mixers.forEach(m=>{const o=m.getRoot();if(o.visible||o===player.obj)m.update(dt)});updateToss(dt);updateSkirt(dt);
  if(!inside)snapSun(player.pos);
  if(marker){const d=guidePoint(wp||(goalId&&GUIDE==='clear'&&DOOR[goalId]));marker.visible=!!d&&!inside&&!title&&!cut;if(d){marker.position.set(d.x,0,d.z);const dd=Math.hypot(d.x-player.pos.x,d.z-player.pos.z);beam.material.opacity=smooth(dd,4,14)*(.25+.45*(1-(1-curT)*.8));beam.visible=dd>4;marker.userData.d.visible=dd>5.5;marker.userData.d.rotation.y=t*1.5;marker.userData.d.position.y=2.9+Math.sin(t*2)*.12}}
  if(japanG&&japanG.visible){const a=petals.geometry.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)-dt*(.6+(i%5)*.1),x=a.getX(i)+Math.sin(t+i)*dt*.4;if(y<0)y=14;a.setXY(i,x,y)}a.needsUpdate=true;petals.position.set(player.pos.x,0,player.pos.z)}
  if((miniT-=dt)<0){miniT=1/20;if(!title)drawMini();checkThoughts()}if((poolT-=dt)<0){poolT=.1;updatePools()}if((saveT-=dt)<0){saveT=10;if(!title&&story.state())story.save()}
  if(rd)composer.render(dt)};renderer.setAnimationLoop(()=>{const raw=clk.getDelta(),dt=Math.min(.05,raw);pace(raw);if((lodT-=dt)<0){lodT=.2;updateLOD()}const t=clk.elapsedTime;FR(dt,t,true)});
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();try{!title&&story.state()&&story.save()}catch(x){}const d=document.createElement('div');d.id='lost';d.innerHTML='<div><h2>Your phone paused the game</h2><p>Your progress is saved. Open it again to carry on.</p><button class="b pri">Open the game again</button></div>';d.querySelector('button').onclick=()=>location.reload();document.body.appendChild(d)});
addEventListener('pagehide',()=>{try{!title&&story.state()&&story.save()}catch(e){}});
main().catch(e=>{console.error(e);$('#ltxt').textContent='Could not load: '+e.message+'. Run this folder from a web server (see README).'});
