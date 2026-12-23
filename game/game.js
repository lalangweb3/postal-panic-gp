"use strict";
/* ============================================================
   POSTAL PANIC GP — sunset-harbor courier kart racing
   Original game: 3 laps vs 7 rival couriers. Carrying a parcel
   makes your kart heavy; tossing it into the glowing mailbox
   pays points + a boost. Drift to charge a two-stage boost,
   smash ? crates for items, cross the finish line first.
   Modules: trackSpline / harborWorld / kartFactory / driftBoost /
   rivalAI / itemSystem / postalDelivery / audioEngine / hudUI
   ============================================================ */
const $ = id => document.getElementById(id);
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const TAU = Math.PI*2;
function angLerp(a,b,t){let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return a+d*t;}
function fmtTime(s){s=Math.max(0,s);const m=Math.floor(s/60),ss=s-m*60;
  return m+":"+(ss<10?"0":"")+ss.toFixed(2);}
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot")||"";          // grid|race|item|finish (deterministic staging)
const CAM  = params.get("cam")||"";           // side|top (audit cameras)
const TEST = params.get("test")==="1";        // headless autopilot playtest
const AUTO = params.get("auto")==="1"||TEST;
const ERRORS=[]; addEventListener("error",e=>ERRORS.push(String(e.message||e)));

/* ---------------- i18n (EN / ID) ---------------- */
const STR = {
  en:{lap:"LAP",pts:"pts",delivered:"delivered",noItem:"No item<br>hit a ? crate",useItem:"press E!",
    objGrab:"📬 Grab a parcel, toss it into the glowing mailbox!",
    objCarry:"📦 Parcel on board — follow the arrow to the mailbox!",
    objDone:"✅ All 3 parcels delivered — just win the race!",
    tagline:"🏁 Sunset Harbor · 3 laps · 7 rival couriers · 3 parcels to deliver 📦",
    start:"▶ START RACE",again:"↻ RACE AGAIN",resume:"▶ RESUME",restart:"↻ RESTART",menu:"✉ MAIN MENU",
    paused:"PAUSED",go:"GO! GO! GO!",finalLap:"🏁 FINAL SORTIE — parcels pay 450!",lap2:"📬 RUSH HOUR — rivals speed up, parcels pay 375!",nearMiss:"💨 NEAR MISS +25",diff:["🌅 CRUISE","🏆 GRAND PRIX","🔥 TURBO GP"],track:["🌇 SUNSET HARBOUR","🌆 TWILIGHT ROUTE"],assist:["🧭 ASSIST: ON","🧭 ASSIST: OFF"],tagline2:"🏁 Twilight Route · opposite start · 3 laps · 7 rivals · 3 parcels 📦",champ:"Championship",raceNo:"Race",
    parcelGot:"📦 Parcel picked up — heavy but worth it!",
    deliveredToast:"📬 DELIVERED! +{n} pts + BOOST!",
    wrongWay:"⚠ WRONG WAY!",shieldOn:"🫧 Bubble Shield up!",oilHit:"🛢 Oil slick! Spinning!",
    magnetOn:"🧲 Parcel Magnet pulling!",rainOn:"✉ Envelope Rain slows rivals!",
    finish:"FINISH",time:"Time",best:"Best",newBest:"★ NEW BEST TIME! ★",
    controls:"WASD / Arrows drive · SHIFT drift · E item · P pause · M mute · click item slot to use",
    how1:"🚗 <b>WASD / Arrows</b> drive<br><b>SHIFT / SPACE</b> drift → release for <b>boost</b>",
    how2:"📦 Pick up a <b>parcel</b> (heavy!) and drive past the <b>glowing mailbox</b> to toss it in: <b>+points &amp; boost!</b>",
    how3:"🎁 Smash <b>? crates</b> for items — press <b>E</b>: Stamp Boost, Bubble Shield, Oil Slick, Parcel Magnet, Envelope Rain",
    items:{boost:"Stamp Boost",shield:"Bubble Shield",oil:"Oil Slick",magnet:"Parcel Magnet",rain:"Envelope Rain"}},
  id:{lap:"PUTARAN",pts:"poin",delivered:"terkirim",noItem:"Belum ada item<br>tabrak peti ?",
    useItem:"tekan E!",
    objGrab:"📬 Ambil paket, lempar ke kotak pos bercahaya!",
    objCarry:"📦 Paket di kart — ikuti panah ke kotak pos!",
    objDone:"✅ 3 paket terkirim — tinggal menangkan balapan!",
    tagline:"🏁 Pelabuhan Senja · 3 putaran · 7 rival kurir · antar 3 paket 📦",
    start:"▶ MULAI BALAPAN",again:"↻ BALAPAN LAGI",resume:"▶ LANJUT",restart:"↻ ULANGI",menu:"✉ MENU UTAMA",
    paused:"JEDA",go:"JALAN! JALAN! JALAN!",finalLap:"🏁 SORTIE TERAKHIR — paket 450 poin!",lap2:"📬 JAM SIBUK — rival makin cepat, paket 375 poin!",nearMiss:"💨 NYARIS +25",diff:["🌅 SANTAI","🏆 GRAND PRIX","🔥 GP TURBO"],track:["🌇 PELABUHAN SENJA","🌆 RUTE TWILIGHT"],assist:["🧭 BANTUAN: ON","🧭 BANTUAN: OFF"],tagline2:"🏁 Rute Twilight · start berlawanan · 3 putaran · 7 rival · 3 paket 📦",champ:"Kejuaraan",raceNo:"Balapan",
    parcelGot:"📦 Paket diambil — berat tapi berharga!",
    deliveredToast:"📬 TERKIRIM! +{n} poin + BOOST!",
    wrongWay:"⚠ SALAH ARAH!",shieldOn:"🫧 Perisai Gelembung aktif!",oilHit:"🛢 Tumpahan oli! Berputar!",
    magnetOn:"🧲 Magnet Paket menarik!",rainOn:"✉ Hujan Amplop memperlambat rival!",
    finish:"FINIS",time:"Waktu",best:"Terbaik",newBest:"★ REKOR BARU! ★",
    controls:"WASD / Panah jalan · SHIFT drift · E item · P jeda · M bisu · klik slot item",
    how1:"🚗 <b>WASD / Panah</b> jalan<br><b>SHIFT / SPASI</b> drift → lepas untuk <b>boost</b>",
    how2:"📦 Ambil <b>paket</b> (berat!) lalu lewati <b>kotak pos bercahaya</b> untuk melemparnya: <b>+poin &amp; boost!</b>",
    how3:"🎁 Tabrak <b>peti ?</b> untuk item — tekan <b>E</b>: Stamp Boost, Perisai Gelembung, Oli, Magnet Paket, Hujan Amplop",
    items:{boost:"Stamp Boost",shield:"Perisai Gelembung",oil:"Tumpahan Oli",magnet:"Magnet Paket",rain:"Hujan Amplop"}}
};
let LANG = localStorage.getItem("ppgp_lang")||"en";
const T = ()=>STR[LANG];

/* ---------------- renderer / scene ---------------- */
const canvas = $("gl");
const renderer = new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
let pixelCap=Math.min(devicePixelRatio||1,matchMedia("(pointer:coarse)").matches?1.25:1.6);renderer.setPixelRatio(pixelCap);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2a56b, 120, 420);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener("resize",resize); resize();
const bootT=performance.now();
document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="race")togglePause();});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();/* context restored by three.js; keep racing */});

const hemi = new THREE.HemisphereLight(0xffd9a0,0x3a4a7a,0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb36b,1.35);
sun.position.set(-90,70,-60); sun.castShadow=true;
sun.shadow.mapSize.set(matchMedia("(pointer:coarse)").matches?512:1024,matchMedia("(pointer:coarse)").matches?512:1024);
sun.shadow.camera.left=-70;sun.shadow.camera.right=70;sun.shadow.camera.top=70;sun.shadow.camera.bottom=-70;
sun.shadow.camera.far=320; sun.shadow.bias=-0.0006;
scene.add(sun); scene.add(sun.target);

/* ---------------- procedural canvas textures ---------------- */
function canvasTexture(w,h,draw,repeat){
  const c=document.createElement("canvas");c.width=w;c.height=h;
  draw(c.getContext("2d"),w,h);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; if(repeat)t.repeat.set(repeat[0],repeat[1]);
  t.anisotropy=4; t.encoding=THREE.sRGBEncoding; return t;
}
const asphaltTex = canvasTexture(256,256,(g,w,h)=>{
  g.fillStyle="#3d3f4d";g.fillRect(0,0,w,h);
  for(let i=0;i<2600;i++){const v=52+Math.random()*46;
    g.fillStyle=`rgb(${v},${v+2},${v+14})`;g.fillRect(Math.random()*w,Math.random()*h,2,2);}
  g.fillStyle="rgba(255,255,255,.10)";g.fillRect(0,0,w,3);g.fillRect(0,h-3,w,3);
  // center dashes (u = along track)
  g.fillStyle="#ffd166";for(let x=8;x<w;x+=64)g.fillRect(x,h/2-3,34,6);
  g.fillStyle="rgba(0,0,0,.16)";g.fillRect(0,h*0.24,w,10);g.fillRect(0,h*0.72,w,10); // tire polish
});
const concreteTex = canvasTexture(256,256,(g,w,h)=>{
  g.fillStyle="#8a7a68";g.fillRect(0,0,w,h);
  for(let i=0;i<1800;i++){const v=118+Math.random()*40;
    g.fillStyle=`rgb(${v+14},${v},${v-18})`;g.fillRect(Math.random()*w,Math.random()*h,3,3);}
  g.strokeStyle="rgba(60,48,36,.55)";g.lineWidth=3;
  g.strokeRect(0,0,w,h);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
  for(let i=0;i<14;i++){const x=Math.random()*w,y=Math.random()*h,r=14+Math.random()*38;
    const rg=g.createRadialGradient(x,y,2,x,y,r);rg.addColorStop(0,"rgba(70,54,38,.20)");rg.addColorStop(1,"rgba(70,54,38,0)");
    g.fillStyle=rg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();} // oil / wear stains
  g.fillStyle="rgba(255,209,102,.5)";g.fillRect(0,6,w,5); // painted quay line fragment
  g.fillStyle="rgba(248,244,236,.4)";for(let x=10;x<w;x+=42)g.fillRect(x,h-16,24,6);
},[46,46]);
const waterTex = canvasTexture(256,256,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,"#1d5f7a");grad.addColorStop(1,"#123f63");
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let i=0;i<90;i++){g.strokeStyle=`rgba(255,${170+Math.random()*60|0},110,${.12+Math.random()*.3})`;
    g.lineWidth=1+Math.random()*2;const y=Math.random()*h,x=Math.random()*w,l=14+Math.random()*46;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y);g.stroke();}
  for(let i=0;i<60;i++){g.strokeStyle="rgba(190,235,255,.35)";const y=Math.random()*h,x=Math.random()*w;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+10+Math.random()*22,y);g.stroke();}
},[30,30]);
const crateTex = canvasTexture(128,128,(g,w,h)=>{
  g.fillStyle="#ff9f1c";g.fillRect(0,0,w,h);
  g.fillStyle="#ffb84d";g.fillRect(8,8,w-16,h-16);
  g.strokeStyle="#b33a1e";g.lineWidth=7;g.strokeRect(7,7,w-14,h-14);
  g.fillStyle="#7a2d12";g.font="900 74px Trebuchet MS,sans-serif";g.textAlign="center";g.textBaseline="middle";
  g.fillText("?",w/2,h/2+4);
  g.fillStyle="#fff";g.font="900 70px Trebuchet MS,sans-serif";g.fillText("?",w/2-2,h/2);
});
const parcelTex = canvasTexture(128,128,(g,w,h)=>{
  g.fillStyle="#c98d54";g.fillRect(0,0,w,h);
  g.fillStyle="#b57a42";g.fillRect(0,h/2-9,w,18);g.fillRect(w/2-9,0,18,h);
  g.fillStyle="#fff7e6";g.fillRect(w*0.58,h*0.12,42,30);
  g.fillStyle="#b33a1e";g.font="900 15px Trebuchet MS";g.fillText("AIR",w*0.58+6,h*0.12+20);
  g.strokeStyle="rgba(90,55,20,.6)";g.lineWidth=4;g.strokeRect(2,2,w-4,h-4);
});
const bannerTex = canvasTexture(1024,128,(g,w,h)=>{
  g.fillStyle="#2a1454";g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=32){g.fillStyle=(x/32)%2?"#fff":"#16161f";g.fillRect(x,0,32,16);g.fillRect(x+16,h-16,32,16);}
  g.textAlign="center";g.textBaseline="middle";
  g.font="900 62px Trebuchet MS,sans-serif";
  g.fillStyle="#7a2d12";g.fillText("✉ POSTAL PANIC GP 📦",w/2+3,h/2+5);
  g.fillStyle="#ffd166";g.fillText("✉ POSTAL PANIC GP 📦",w/2,h/2);
});
const windowTex = canvasTexture(256,256,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,"#e8c39a");grad.addColorStop(1,"#b97e63");
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let i=0;i<700;i++){g.fillStyle=`rgba(120,70,40,${Math.random()*.12})`;g.fillRect(Math.random()*w,Math.random()*h,3,3);}
  g.fillStyle="rgba(90,50,35,.55)";for(let y=0;y<h;y+=42)g.fillRect(0,y,w,3); // plaster courses
  for(let y=18;y<h-30;y+=52)for(let x=16;x<w-30;x+=52){ // arched lit windows + shutters
    g.fillStyle="#5a3a4a";g.fillRect(x-5,y,6,34);g.fillRect(x+27,y,6,34);
    g.fillStyle="#3a2a4a";g.beginPath();g.arc(x+14,y+8,14,Math.PI,0);g.fillRect(x,y+8,28,26);g.fill();
    g.fillStyle=Math.random()<0.78?"#ffd98a":"#7fb6c9";g.beginPath();g.arc(x+14,y+9,11,Math.PI,0);g.fillRect(x+3,y+9,22,22);g.fill();
    g.fillStyle="rgba(58,42,74,.8)";g.fillRect(x+12,y-2,3,34);g.fillRect(x+2,y+16,24,3);
    g.fillStyle="#8a4a3a";g.fillRect(x-3,y+34,34,5); // sill
  }
  const ao=g.createLinearGradient(0,h-50,0,h);ao.addColorStop(0,"rgba(0,0,0,0)");ao.addColorStop(1,"rgba(40,16,10,.45)");
  g.fillStyle=ao;g.fillRect(0,h-50,w,50);
},[2,1.4]);
// Grayscale corrugated-steel texture: instance/vertex colour tints it, so one
// texture serves every container colour. Ribs + rails + stencil label + fake
// AO at the foot kill the "plain plastic box" read for zero extra triangles.
function makeContainerTex(brand,num,sub){return canvasTexture(512,256,(g,w,h)=>{
  g.fillStyle="#e8e8e8";g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=32){                       // corrugation ribs
    g.fillStyle="#c9c9c9";g.fillRect(x,0,32,h);
    g.fillStyle="#f7f7f7";g.fillRect(x+3,0,9,h);
    g.fillStyle="#ffffff";g.fillRect(x+5,0,3,h);
    g.fillStyle="#9a9a9a";g.fillRect(x+24,0,8,h);
    g.fillStyle="#7c7c7c";g.fillRect(x+30,0,2,h);
  }
  g.fillStyle="rgba(70,70,70,.55)";              // panel seams
  for(let x=128;x<w;x+=128)g.fillRect(x-2,0,4,h);
  const rail=(y,rh,c)=>{g.fillStyle=c;g.fillRect(0,y,w,rh);
    g.fillStyle="rgba(255,255,255,.5)";g.fillRect(0,y,w,3);};
  rail(0,20,"#8f8f8f"); rail(h-26,26,"#747474"); // top/bottom rails
  g.fillStyle="#6e6e6e";g.fillRect(0,0,16,h);g.fillRect(w-16,0,16,h); // corner posts
  g.fillStyle="rgba(255,255,255,.35)";g.fillRect(13,0,3,h);g.fillRect(w-16,0,3,h);
  for(let i=0;i<26;i++){                          // rust / grime streaks
    const x=Math.random()*w,len=30+Math.random()*110;
    g.fillStyle=`rgba(96,58,34,${.05+Math.random()*.13})`;
    g.fillRect(x,20+Math.random()*40,2+Math.random()*4,len);
  }
  // stencil shipping label (white plate survives the colour tint)
  g.fillStyle="rgba(252,250,244,.94)";g.fillRect(56,64,252,104);
  g.strokeStyle="rgba(40,40,50,.8)";g.lineWidth=5;g.strokeRect(56,64,252,104);
  g.fillStyle="#23232e";g.textAlign="left";g.textBaseline="alphabetic";
  g.font="900 40px Trebuchet MS,sans-serif";g.fillText(brand[0],74,110);
  g.fillText(brand[1],74,152);
  g.font="800 19px Trebuchet MS,sans-serif";g.fillStyle="#55555f";
  g.fillText("PPGP-"+num+" · MAX 30480 KG",332,92);
  g.fillText(sub,332,120);
  g.fillText("THIS SIDE UP ↑↑",332,148);
  g.fillStyle="rgba(35,35,46,.85)";g.font="900 54px Trebuchet MS,sans-serif";
  g.fillText(num,404,222);
  const ao=g.createLinearGradient(0,h-74,0,h);   // fake AO grounding the foot
  ao.addColorStop(0,"rgba(0,0,0,0)");ao.addColorStop(1,"rgba(0,0,0,.42)");
  g.fillStyle=ao;g.fillRect(0,h-74,w,74);
});}
const containerTexes=[
  makeContainerTex(["POSTAL","FREIGHT ✉"],"07","SUNSET HARBOR"),
  makeContainerTex(["HARBOUR","EXPRESS ⚓"],"23","PIER 9 · FRAGILE"),
  makeContainerTex(["SUNSET","LOGISTICS ☀"],"41","KEEP DRY ↑↑"),
  makeContainerTex(["MAIL","ROUTE 66 ✉"],"66","PRIORITY POST")];
const containerTex=containerTexes[0];
const barrelTex = canvasTexture(128,128,(g,w,h)=>{
  g.fillStyle="#ededed";g.fillRect(0,0,w,h);
  for(const y of[16,56,96]){                     // rolled ribs
    g.fillStyle="#a9a9a9";g.fillRect(0,y,w,9);
    g.fillStyle="#ffffff";g.fillRect(0,y,w,3);
    g.fillStyle="#7e7e7e";g.fillRect(0,y+7,w,2);
  }
  g.fillStyle="rgba(40,40,50,.75)";g.font="900 21px Trebuchet MS,sans-serif";
  g.textAlign="center";g.fillText("✉ OIL",32,50);g.fillText("✉ OIL",96,90);
  const ao=g.createLinearGradient(0,h-34,0,h);
  ao.addColorStop(0,"rgba(0,0,0,0)");ao.addColorStop(1,"rgba(0,0,0,.4)");
  g.fillStyle=ao;g.fillRect(0,h-34,w,34);
});
const tyreTex = canvasTexture(128,128,(g,w,h)=>{
  // three stacked tyres: light bands, dark grooves, tread ticks (tint = paint)
  g.fillStyle="#e9e9e9";g.fillRect(0,0,w,h);
  for(let b=0;b<3;b++){
    const y=b*43;
    g.fillStyle=b%2?"#dcdcdc":"#f2f2f2";g.fillRect(0,y,w,38);
    g.fillStyle="rgba(30,30,40,.55)";
    for(let x=(b%2)*8;x<w;x+=16)g.fillRect(x,y+8,5,22);   // tread blocks
    g.fillStyle="#4a4a55";g.fillRect(0,y+38,w,5);          // groove shadow
    g.fillStyle="rgba(255,255,255,.6)";g.fillRect(0,y,w,3);
  }
});
// soft radial contact shadow (blob) — grounds actors without shadow-map cost
const blobTex = canvasTexture(128,128,(g,w,h)=>{
  const r=g.createRadialGradient(64,64,4,64,64,62);
  r.addColorStop(0,"rgba(10,6,24,.62)");r.addColorStop(.55,"rgba(10,6,24,.38)");
  r.addColorStop(1,"rgba(10,6,24,0)");
  g.fillStyle=r;g.fillRect(0,0,w,h);
});
const blobMat = new THREE.MeshBasicMaterial({map:blobTex,transparent:true,
  depthWrite:false,opacity:.9});
function blobPlane(w,d){
  const geo=new THREE.PlaneGeometry(w,d); geo.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(geo,blobMat); m.renderOrder=1; return m;
}
const skyTex = canvasTexture(128,512,(g,w,h)=>{
  // layered sunset: deep violet zenith -> magenta -> coral -> molten gold horizon
  // sphere UV: canvas middle = horizon, so gold must sit at 0.5
  const grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,"#23206e");grad.addColorStop(.16,"#5a3291");
  grad.addColorStop(.30,"#a0448f");grad.addColorStop(.40,"#e2607a");
  grad.addColorStop(.46,"#ff8a5c");grad.addColorStop(.50,"#ffc46b");
  grad.addColorStop(.53,"#ff9a5c");grad.addColorStop(.62,"#8a4a6e");
  grad.addColorStop(1,"#2b2a6e");
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  // thin stratocumulus bands catching the last light
  for(let i=0;i<26;i++){
    const y=h*(0.18+Math.random()*0.34), len=w*(0.35+Math.random()*0.65);
    const x=Math.random()*w-len/2;
    g.fillStyle=i%3?"rgba(255,183,165,.20)":"rgba(255,217,168,.30)";
    g.beginPath();g.ellipse(x+len/2,y,len/2,2.5+Math.random()*4.5,0,0,TAU);g.fill();
  }
  // early stars in the violet upper sky
  for(let i=0;i<70;i++){
    const y=Math.random()*h*0.3;
    g.fillStyle=`rgba(255,255,255,${0.25+Math.random()*0.6})`;
    g.fillRect(Math.random()*w,y,1.6,1.6);
  }
});
const glowTex = canvasTexture(128,128,(g,w,h)=>{
  const r=g.createRadialGradient(64,64,2,64,64,62);
  r.addColorStop(0,"rgba(255,240,200,1)");r.addColorStop(.35,"rgba(255,190,90,.55)");r.addColorStop(1,"rgba(255,160,60,0)");
  g.fillStyle=r;g.fillRect(0,0,w,h);
});
function nameSprite(text,color){
  const c=document.createElement("canvas");c.width=256;c.height=64;const g=c.getContext("2d");
  g.font="900 34px Trebuchet MS,sans-serif";g.textAlign="center";g.textBaseline="middle";
  g.lineWidth=8;g.strokeStyle="rgba(16,8,36,.9)";g.strokeText(text,128,32);
  g.fillStyle=color;g.fillText(text,128,32);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));
  s.scale.set(4.5,1.12,1);return s;
}

/* ---------------- geometry merge helper (vertex colours) ---------------- */
function mergedMesh(parts,material){
  // parts: {geo, x,y,z, rx,ry,rz, sx,sy,sz, color}
  let total=0; const prepared=[];
  for(const p of parts){
    let geo=p.geo.index?p.geo.toNonIndexed():p.geo;
    const m=new THREE.Matrix4();
    const e=new THREE.Euler(p.rx||0,p.ry||0,p.rz||0);
    m.compose(new THREE.Vector3(p.x||0,p.y||0,p.z||0),
      new THREE.Quaternion().setFromEuler(e),
      new THREE.Vector3(p.sx==null?1:p.sx,p.sy==null?1:p.sy,p.sz==null?1:p.sz));
    geo.applyMatrix4(m);
    const n=geo.attributes.position.count; total+=n;
    prepared.push({geo,n,color:new THREE.Color(p.color==null?0xffffff:p.color).convertSRGBToLinear()});
  }
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),col=new Float32Array(total*3);
  const uv=new Float32Array(total*2);
  let off=0;
  for(const {geo,n,color} of prepared){
    pos.set(geo.attributes.position.array,off*3);
    nor.set(geo.attributes.normal.array,off*3);
    if(geo.attributes.uv)uv.set(geo.attributes.uv.array,off*2);
    for(let i=0;i<n;i++){col[(off+i)*3]=color.r;col[(off+i)*3+1]=color.g;col[(off+i)*3+2]=color.b;}
    off+=n;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.BufferAttribute(pos,3));
  g.setAttribute("normal",new THREE.BufferAttribute(nor,3));
  g.setAttribute("color",new THREE.BufferAttribute(col,3));
  g.setAttribute("uv",new THREE.BufferAttribute(uv,2));
  const mesh=new THREE.Mesh(g,material||new THREE.MeshLambertMaterial({vertexColors:true}));
  return mesh;
}
const BOX=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const CYL=(rt,rb,h,s)=>new THREE.CylinderGeometry(rt,rb,h,s||10);
const SPH=(r,w,h)=>new THREE.SphereGeometry(r,w||12,h||9);
const CONE=(r,h,s)=>new THREE.ConeGeometry(r,h,s||10);

/* ---------------- trackSpline: harbor loop ---------------- */
const TRACK_SCALE = 1.22; // longer lap: a race should breathe, not blink
const TRACK_POINTS = [
  [0,-86],[34,-84],[62,-70],[76,-44],[72,-16],[84,8],[78,38],[56,58],
  [30,52],[12,66],[-6,88],[-34,92],[-58,78],[-66,50],[-52,28],[-70,6],
  [-82,-22],[-74,-52],[-48,-74],[-24,-80]
].map(p=>new THREE.Vector3(p[0]*TRACK_SCALE,0,p[1]*TRACK_SCALE));
const spline = new THREE.CatmullRomCurve3(TRACK_POINTS,true,"catmullrom",0.55);
const SAMPLES = 720;
const splinePts = spline.getSpacedPoints(SAMPLES);       // SAMPLES+1, last == first
const TRACK_LEN = spline.getLength();
const ROAD_HALF = 7.2;
const splineTan = [], splineSide = [];
for(let i=0;i<=SAMPLES;i++){
  const a=splinePts[(i-1+SAMPLES)%SAMPLES], b=splinePts[(i+1)%SAMPLES];
  const t=new THREE.Vector3().subVectors(b,a).setY(0).normalize();
  splineTan.push(t); splineSide.push(new THREE.Vector3(-t.z,0,t.x));
}
function trackPoint(s,lateral,out){
  // s in metres along track (wraps), lateral offset from centre line
  const u=((s%TRACK_LEN)+TRACK_LEN)%TRACK_LEN/TRACK_LEN*SAMPLES;
  const i=Math.floor(u)%SAMPLES, f=u-Math.floor(u);
  const p0=splinePts[i],p1=splinePts[i+1],s0=splineSide[i],s1=splineSide[i+1];
  out.set(lerp(p0.x,p1.x,f)+lerp(s0.x,s1.x,f)*lateral, 0,
          lerp(p0.z,p1.z,f)+lerp(s0.z,s1.z,f)*lateral);
  return out;
}
function trackHeading(s){
  const u=((s%TRACK_LEN)+TRACK_LEN)%TRACK_LEN/TRACK_LEN*SAMPLES;
  const i=Math.floor(u)%SAMPLES;
  const t=splineTan[i]; return Math.atan2(t.x,t.z);
}
// nearest progress for a world position, searched near a hint index
function nearestS(pos,hintIdx){
  let best=1e9,bestI=hintIdx;
  for(let k=-46;k<=46;k++){
    const i=((hintIdx+k)%SAMPLES+SAMPLES)%SAMPLES;
    const p=splinePts[i],dx=pos.x-p.x,dz=pos.z-p.z,d=dx*dx+dz*dz;
    if(d<best){best=d;bestI=i;}
  }
  const p=splinePts[bestI],side=splineSide[bestI];
  const lateral=(pos.x-p.x)*side.x+(pos.z-p.z)*side.z;
  return {s:bestI/SAMPLES*TRACK_LEN, idx:bestI, lateral, dist:Math.sqrt(best)};
}

/* ---------------- harborWorld: sky, ground, road, props ---------------- */
const world = new THREE.Group(); scene.add(world);
{ // sky dome + low sun disc + clouds
  const sky=new THREE.Mesh(new THREE.SphereGeometry(430,12,8),
    new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,fog:false}));
  sky.position.y=10; world.add(sky);
  // low sun: crisp disc nested in a wide halo, sitting on the horizon
  const sunHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,
    opacity:.85,fog:false,depthWrite:false,depthTest:false}));
  sunHalo.position.set(-305,44,-215); sunHalo.scale.set(300,300,1); world.add(sunHalo);
  const sunDisc=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,
    color:0xfff3d6,fog:false,depthWrite:false,depthTest:false}));
  sunDisc.position.set(-305,44,-215); sunDisc.scale.set(96,96,1); world.add(sunDisc);
  const sunCore=new THREE.Mesh(new THREE.CircleGeometry(21,28),
    new THREE.MeshBasicMaterial({color:0xfff0c4,fog:false,depthTest:false}));
  sunCore.position.set(-302,44,-213); sunCore.lookAt(0,30,0); sunCore.renderOrder=-1; world.add(sunCore);
  // clouds: overlapping flattened puffs so each bank reads as one mass
  const cloudParts=[];
  for(let i=0;i<7;i++){
    const a=i/7*TAU+0.4, r=290+((i*37)%80), y=58+((i*23)%52);
    const cx=Math.cos(a)*r, cz=Math.sin(a)*r;
    const puffs=3+(i%3);
    for(let j=0;j<puffs;j++){
      const t=j/(puffs-1)-0.5;
      cloudParts.push({geo:SPH(1,6,3),
        x:cx+t*46+((j*13)%7)-3, y:y+Math.sin((t+0.5)*Math.PI)*5-(j%2)*2.2,
        z:cz+((j*17)%11)-5, sx:14-Math.abs(t)*6, sy:6.2-Math.abs(t)*2.2, sz:8.5,
        color:j%2?0xffa98f:0xffc9a3});
    }
    // shadowed underbelly puff
    cloudParts.push({geo:SPH(1,6,3),x:cx,y:y-3.6,z:cz,sx:19,sy:3.4,sz:8.5,color:0xc96f8a});
  }
  const clouds=mergedMesh(cloudParts,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,opacity:.94}));
  world.add(clouds);
}
{ // water + quay concrete island
  const water=new THREE.Mesh(new THREE.PlaneGeometry(860,860),
    new THREE.MeshLambertMaterial({map:waterTex}));
  water.rotation.x=-Math.PI/2; water.position.y=-1.6; world.add(water);
  world.userData.water=water;
  const quay=new THREE.Mesh(new THREE.CylinderGeometry(138,146,3.2,24),
    new THREE.MeshLambertMaterial({map:concreteTex}));
  quay.position.y=-1.62; quay.receiveShadow=true; world.add(quay);
  const grassTex=canvasTexture(256,256,(g,w,h)=>{
    g.fillStyle="#3f7d4c";g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=32){g.fillStyle=(x/32)%2?"rgba(255,255,220,.07)":"rgba(0,40,16,.09)";g.fillRect(x,0,32,h);} // mowing stripes
    for(let i=0;i<3200;i++){const v=86+Math.random()*70;
      g.fillStyle=`rgb(${v*0.45|0},${v+30},${v*0.55|0})`;
      g.fillRect(Math.random()*w,Math.random()*h,2,5);}
    for(let i=0;i<22;i++){g.fillStyle=i%2?"rgba(24,74,38,.35)":"rgba(140,190,90,.28)";
      g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,18+Math.random()*30,10+Math.random()*16,Math.random()*3,0,TAU);g.fill();}
    for(let i=0;i<26;i++){g.fillStyle=["#ffd166","#ff8fab","#ffffff"][i%3];
      g.beginPath();g.arc(Math.random()*w,Math.random()*h,2.6,0,TAU);g.fill();}
  },[18,18]);
  const grass=new THREE.Mesh(new THREE.CylinderGeometry(46,50,0.5,22),
    new THREE.MeshLambertMaterial({map:grassTex}));
  grass.position.set(-2,0.02,2); grass.receiveShadow=true; world.add(grass);
}
function ribbonGeometry(inner,outer,y,uvScale){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=SAMPLES;i+=4){
    const p=splinePts[i%SAMPLES],sd=splineSide[i%SAMPLES];
    pos.push(p.x+sd.x*inner,y,p.z+sd.z*inner, p.x+sd.x*outer,y,p.z+sd.z*outer);
    const u=i/SAMPLES*TRACK_LEN/uvScale; uv.push(u,0,u,1);
    if(i>0){const a=(i/4-1)*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
{ // road + red/white kerbs + start line + start gantry banner
  const road=new THREE.Mesh(ribbonGeometry(-ROAD_HALF,ROAD_HALF,0.06,9),
    new THREE.MeshLambertMaterial({map:asphaltTex}));
  road.receiveShadow=true; world.add(road);
  const kerbTex=canvasTexture(64,16,(g,w,h)=>{g.fillStyle="#e63946";g.fillRect(0,0,w/2,h);
    g.fillStyle="#f8f4ec";g.fillRect(w/2,0,w/2,h);});
  const kerbMat=new THREE.MeshLambertMaterial({map:kerbTex});
  const k1=new THREE.Mesh(ribbonGeometry(ROAD_HALF,ROAD_HALF+1.1,0.05,3.2),kerbMat);
  const k2=new THREE.Mesh(ribbonGeometry(-ROAD_HALF-1.1,-ROAD_HALF,0.05,3.2),kerbMat);
  k1.receiveShadow=k2.receiveShadow=true; world.add(k1,k2);
  const checkTex=canvasTexture(128,32,(g,w,h)=>{for(let y=0;y<4;y++)for(let x=0;x<16;x++){
    g.fillStyle=(x+y)%2?"#14141c":"#ffffff";g.fillRect(x*8,y*8,8,8);}});
  const startP=new THREE.Vector3(); trackPoint(0,0,startP);
  const startLine=new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF*2,2.6),
    new THREE.MeshBasicMaterial({map:checkTex}));
  startLine.rotation.x=-Math.PI/2; startLine.rotation.z=-trackHeading(0);
  startLine.position.set(startP.x,0.1,startP.z); world.add(startLine); world.userData.startLine=startLine;
  const h0=trackHeading(0), sd=splineSide[0];
  const poleL=new THREE.Vector3(),poleR=new THREE.Vector3();
  trackPoint(0,ROAD_HALF+1.6,poleL); trackPoint(0,-ROAD_HALF-1.6,poleR);
  const gantry=mergedMesh([
    {geo:CYL(.32,.4,9.5,8),x:poleL.x,y:4.75,z:poleL.z,color:0x2a9d8f},
    {geo:CYL(.32,.4,9.5,8),x:poleR.x,y:4.75,z:poleR.z,color:0x2a9d8f},
    {geo:SPH(.75,10,8),x:poleL.x,y:9.9,z:poleL.z,color:0xffd166},
    {geo:SPH(.75,10,8),x:poleR.x,y:9.9,z:poleR.z,color:0xffd166},
    {geo:BOX(1.4,1.4,1.4),x:poleL.x,y:.7,z:poleL.z,color:0xe63946},
    {geo:BOX(1.4,1.4,1.4),x:poleR.x,y:.7,z:poleR.z,color:0xe63946},
  ]);
  gantry.castShadow=false; world.add(gantry);
  const banner=new THREE.Mesh(new THREE.PlaneGeometry((ROAD_HALF+1.6)*2,2.1),
    new THREE.MeshBasicMaterial({map:bannerTex,side:THREE.DoubleSide}));
  banner.position.set(startP.x,8.2,startP.z); banner.rotation.y=h0+Math.PI;
  world.add(banner); world.userData.banner=banner;
}
let _seed=20261223;function srand(){_seed|=0;_seed=_seed+0x6D2B79F5|0;let t=Math.imul(_seed^_seed>>>15,1|_seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}
function scatterOutside(count,minLat,maxLat,seedFn){
  const out=[];let guard=0;
  while(out.length<count&&guard++<count*40){
    const s=srand()*TRACK_LEN, side=srand()<0.5?-1:1;
    const lat=side*(minLat+srand()*(maxLat-minLat));
    const p=new THREE.Vector3(); trackPoint(s,lat,p);
    if(Math.hypot(p.x,p.z)>128) continue;
    // keep clear of every other part of the loop
    let ok=true;
    for(let i=0;i<SAMPLES;i+=10){const q=splinePts[i];
      if((p.x-q.x)**2+(p.z-q.z)**2<(ROAD_HALF+5.6)**2){ok=false;break;}}
    if(ok&&(!seedFn||seedFn(p))) out.push(p);
  }
  return out;
}
const dummy=new THREE.Object3D();
function instanced(geo,mat,places,placeFn,shadow){
  const m=new THREE.InstancedMesh(geo,mat,places.length);
  places.forEach((p,i)=>{placeFn(p,i);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
    if(p.color!=null)m.setColorAt(i,new THREE.Color(p.color).convertSRGBToLinear());});
  if(shadow){m.castShadow=true;m.receiveShadow=true;}
  world.add(m); return m;
}
{ // shipping containers (instanced, rainbow stacks) + crates + tyre stacks
  const spots=scatterOutside(52,ROAD_HALF+8,ROAD_HALF+28);
  const palette=[0xe63946,0x2a9d8f,0xf4a261,0x4361ee,0x9b5de5,0x00b4d8,0xf15bb5,0x80b918];
  const places=[],groundPlaces=[];
  spots.forEach((p,i)=>{const stack=1+(i%3===0?1:0)+(i%7===0?1:0);
    const ry=Math.round(((i*0.7)%Math.PI)/(Math.PI/4))*(Math.PI/4); // quay-grid alignment, not random scatter
    for(let k=0;k<stack;k++)places.push({x:p.x,y:1.3+k*2.62,z:p.z,ry,
      color:palette[(i+k*3)%palette.length],v:(i+k)%4});
    groundPlaces.push({x:p.x,z:p.z,ry});});
  for(let v=0;v<4;v++)instanced(BOX(6.2,2.6,2.5),
    new THREE.MeshLambertMaterial({map:containerTexes[v]}),places.filter(p=>p.v===v),(p)=>{
    dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.ry,0);dummy.scale.set(1,1,1);},false);
  // soft blob under each stack foot: containers sit ON the quay, not over it
  const blobGeo=new THREE.PlaneGeometry(7.6,3.9); blobGeo.rotateX(-Math.PI/2);
  instanced(blobGeo,blobMat,groundPlaces,(p)=>{
    dummy.position.set(p.x,0.04,p.z);dummy.rotation.set(0,p.ry,0);dummy.scale.set(1,1,1);},false);
  const crateSpots=scatterOutside(34,ROAD_HALF+2.6,ROAD_HALF+9);
  instanced(BOX(1.25,1.25,1.25),new THREE.MeshLambertMaterial({map:parcelTex}),
    crateSpots.map(p=>({x:p.x,z:p.z})),(p,i)=>{
      dummy.position.set(p.x,0.63,p.z);dummy.rotation.set(0,i*1.3,0);dummy.scale.set(1,1,1);},false);
  const tyrePlaces=[];
  for(let i=0;i<SAMPLES;i+=48){for(const side of[-1,1]){
    const p=new THREE.Vector3();trackPoint(i/SAMPLES*TRACK_LEN,side*(ROAD_HALF+1.9),p);
    tyrePlaces.push({x:p.x,z:p.z,color:side>0?0xe63946:0xf8f4ec});}}
  instanced(CYL(0.85,0.85,1.15,6),new THREE.MeshLambertMaterial({map:tyreTex}),tyrePlaces,(p)=>{
    dummy.position.set(p.x,0.58,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);},false);
}
{ // harbour cranes (merged), lighthouse, cargo ship, skyline, palms, lamps
  const craneParts=[],craneLoads=[];
  const craneAt=(x,z,ry,col)=>{
    const put=(geo,lx,ly,lz,rz)=>{const c=Math.cos(ry),s=Math.sin(ry);
      craneParts.push({geo,x:x+lx*c+lz*s,y:ly,z:z-lx*s+lz*c,ry,rz:rz||0,color:col});};
    put(BOX(1.3,17,1.3),-3.4,8.5,0); put(BOX(1.3,17,1.3),3.4,8.5,0);
    put(BOX(2.2,1.6,2.6),-3.4,0.8,0); put(BOX(2.2,1.6,2.6),3.4,0.8,0); // rail bogies
    for(let k=0;k<4;k++){put(BOX(8.2,0.55,0.55),0,3.4+k*4.1,0);        // lattice rungs
      put(BOX(0.4,5.4,0.4),0,5.4+k*4.1,0,k%2?0.72:-0.72);}             // diagonal braces
    put(BOX(9.5,1.4,1.7),0,17.2,0); put(BOX(21,1.0,1.0),4.5,19.7,0,0.16);
    put(BOX(21,0.35,0.35),4.5,20.9,0,0.16);                              // jib top chord
    for(let k=0;k<5;k++)put(BOX(0.3,1.5,0.3),-3+k*4.4,20.15+k*0.7,0);
    put(BOX(2.6,2.4,2.6),-4.8,15.2,0);                                   // counterweight house
    put(BOX(2.0,1.9,2.0),5.2,16.1,0);                                    // operator cab
    put(BOX(1.7,0.9,0.15),5.2,16.4,1.02);                                // cab glass band (dark via col below)
    put(BOX(1.5,0.8,1.5),12.6,18.6,0);                                   // trolley
    put(CYL(.07,.07,8.4,5),12.2,14.4,0); put(CYL(.07,.07,8.4,5),13.0,14.4,0); // twin hoist cables
    put(BOX(3.7,0.35,2.3),12.6,10.75,0);                                 // spreader on the load
    craneLoads.push({geo:BOX(3.4,1.8,2),x:x+12.6*Math.cos(ry),y:9.6,z:z-12.6*Math.sin(ry),ry,color:0xf4a261});
  };
  craneAt(-118,-40,0.7,0xe76f51); craneAt(116,34,-2.2,0x2a9d8f); craneAt(-38,126,2.9,0xf4a261);
  const cranes=mergedMesh(craneParts); cranes.castShadow=false; world.add(cranes);
  const loads=mergedMesh(craneLoads,new THREE.MeshLambertMaterial({map:containerTex,vertexColors:true}));
  loads.castShadow=false; world.add(loads);

  const lhParts=[];
  for(let i=0;i<5;i++) lhParts.push({geo:CYL(2.5-i*0.24,2.75-i*0.24,3.4,10),
    x:112,y:1.7+i*3.4,z:-86,color:i%2?0xf8f4ec:0xe63946});
  lhParts.push({geo:CYL(1.7,1.7,2.2,9),x:112,y:19.4,z:-86,color:0x2b2d42});
  lhParts.push({geo:CONE(2.2,2.4,9),x:112,y:21.7,z:-86,color:0xe63946});
  lhParts.push({geo:SPH(1.15,8,6),x:112,y:19.4,z:-86,color:0xffe9a8});
  const lighthouse=mergedMesh(lhParts); lighthouse.castShadow=false; world.add(lighthouse);
  const beamPivot=new THREE.Group(); beamPivot.position.set(112,19.4,-86);
  const beam=new THREE.Mesh(new THREE.ConeGeometry(6.5,58,10,1,true),
    new THREE.MeshBasicMaterial({color:0xffe9a8,transparent:true,opacity:0.13,
      blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  beam.rotation.z=Math.PI/2; beam.position.x=29; // apex at the lamp, opening outward
  beamPivot.add(beam); world.add(beamPivot); world.userData.beam=beamPivot;

  const shipParts=[
    {geo:BOX(46,5,10),x:-138,y:0.6,z:52,ry:0.5,color:0x264653},
    {geo:CYL(5.1,2.2,11,3),x:-138+27*Math.cos(.5),y:0.7,z:52-27*Math.sin(.5),ry:0.5+Math.PI,rz:Math.PI/2,color:0x264653}, // tapered bow
    {geo:BOX(44,1.4,10.6),x:-138,y:3.6,z:52,ry:0.5,color:0xe76f51},
    {geo:BOX(46,0.5,0.4),x:-138+5.2*Math.sin(.5),y:4.6,z:52+5.2*Math.cos(.5),ry:0.5,color:0xf8f4ec}, // bulwark rails
    {geo:BOX(46,0.5,0.4),x:-138-5.2*Math.sin(.5),y:4.6,z:52-5.2*Math.cos(.5),ry:0.5,color:0xf8f4ec},
    {geo:BOX(8,9,8),x:-156,y:8,z:42,ry:0.5,color:0xf8f4ec},
    {geo:BOX(8.4,1.6,8.4),x:-156,y:11.4,z:42,ry:0.5,color:0x1b2a4a},     // bridge window band
    {geo:BOX(6,2.2,6),x:-156,y:13.2,z:42,ry:0.5,color:0xf8f4ec},
    {geo:CYL(.9,1.1,6,10),x:-158,y:14.5,z:40,color:0x2b2d42},
    {geo:SPH(1,9,7),x:-150,y:6.4,z:47.5,sx:2.6,sy:0.85,sz:0.9,ry:0.5,color:0xff7b1c}, // lifeboat
    {geo:CYL(.16,.16,7,6),x:-146,y:8.5,z:48,color:0x8a5a3b},            // fore mast
    {geo:SPH(.5,8,6),x:-146,y:12.1,z:48,color:0xffe9a8},                 // masthead lamp
  ];
  const shipBoxes=[];
  for(let i=0;i<9;i++){const lx=-18+i*4.6;
    shipBoxes.push({geo:BOX(4.2,2.6,8.6),x:-138+lx*Math.cos(.5),y:5.6+(i%2)*2.6,
      z:52-lx*Math.sin(.5),ry:0.5,color:[0xe63946,0x2a9d8f,0xf4a261,0x4361ee][i%4]});}
  world.add(mergedMesh(shipParts));
  world.add(mergedMesh(shipBoxes,new THREE.MeshLambertMaterial({map:containerTex,vertexColors:true})));

  const cityParts=[],citySpots=scatterOutside(13,ROAD_HALF+44,ROAD_HALF+64,
    p=>Math.hypot(p.x,p.z)>112);
  const roofParts=[];
  citySpots.forEach((p,i)=>{const hgt=5.5+(i*5)%7,wd=7+(i%4)*1.8,ry=Math.round(i*0.9/(Math.PI/4))*(Math.PI/4);
    cityParts.push({geo:BOX(wd,hgt,7),x:p.x,y:hgt/2,z:p.z,ry,
      color:[0xffffff,0xf6d8b8,0xd8e6f0,0xf2c9c9][i%4]});
    roofParts.push({geo:CYL(0.01,5.4,2.4,4),x:p.x,y:hgt+1.15,z:p.z,ry:ry+Math.PI/4,
      sx:wd/7.6,sz:0.95,color:i%2?0xb33a1e:0x8a4a6e});});                 // pitched warehouse roofs
  const city=mergedMesh(cityParts,new THREE.MeshLambertMaterial({map:windowTex,vertexColors:true}));
  city.castShadow=false; world.add(city);
  const roofs=mergedMesh(roofParts); roofs.castShadow=false; world.add(roofs);

  const palmParts=[],palmSpots=scatterOutside(11,ROAD_HALF+4.5,ROAD_HALF+13);
  palmSpots.forEach((p,i)=>{
    const lean=(i%3-1)*0.16;
    for(let k=0;k<3;k++)palmParts.push({geo:CYL(.2-k*.03,.3-k*.03,1.9,5),
      x:p.x+lean*k*k*0.55,y:0.95+k*1.75,z:p.z,rz:-lean*(0.4+k*0.35),color:k%2?0x7a4e30:0x8a5a3b}); // curved segmented trunk
    const tx=p.x+lean*2.2;
    for(let j=0;j<3;j++)palmParts.push({geo:SPH(.3,7,5),x:tx+Math.cos(j*2.1+i)*.42,y:5.35,z:p.z+Math.sin(j*2.1+i)*.42,color:0x6b4423}); // coconuts
    for(let j=0;j<8;j++){const a=j/8*TAU+i;
      palmParts.push({geo:CONE(0.55,4.1,5),x:tx+Math.cos(a)*1.7,y:5.85-Math.abs(Math.sin(a))*0.15,z:p.z+Math.sin(a)*1.7,
        rx:Math.sin(a)*1.25,rz:-Math.cos(a)*1.25,sx:0.55,color:j%2?0x2d9d5f:0x37b24d});} // flattened drooping fronds
  });
  const palms=mergedMesh(palmParts); palms.castShadow=false; world.add(palms);

  const lampPlaces=[];
  for(let i=0;i<SAMPLES;i+=72){const side=(i/72)%2?1:-1;
    const p=new THREE.Vector3();trackPoint(i/SAMPLES*TRACK_LEN,side*(ROAD_HALF+2.4),p);
    lampPlaces.push({x:p.x,z:p.z});}
  instanced(CYL(.13,.18,5.6,5),new THREE.MeshLambertMaterial({color:0x2b2d42}),lampPlaces,(p)=>{
    dummy.position.set(p.x,2.8,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);},false);
  instanced(SPH(.42,5,4),new THREE.MeshBasicMaterial({color:0xffd98a}),lampPlaces,(p)=>{
    dummy.position.set(p.x,5.85,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);},false);
  // festoon string lights over the start straight + market corner
  const bulbPlaces=[];
  for(const sC of[6,TRACK_LEN*0.52]){
    for(let k=0;k<15;k++){const lat=lerp(-ROAD_HALF-1,ROAD_HALF+1,k/14);
      const p=new THREE.Vector3();trackPoint(sC,lat,p);
      bulbPlaces.push({x:p.x,y:6.4-Math.sin(k/14*Math.PI)*1.1,z:p.z,
        color:[0xffd166,0xff8fab,0x7bf1d3,0x90e0ff][k%4]});}
  }
  instanced(SPH(.3,4,3),new THREE.MeshBasicMaterial({color:0xffffff}),bulbPlaces,(p)=>{
    dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);},false);
}

{ // quay edge bollards with rope swags + painted delivery zones
  const bolPlaces=[];
  for(let i=0;i<26;i++){const a=i/26*TAU;bolPlaces.push({x:Math.cos(a)*130,z:Math.sin(a)*130});}
  instanced(CYL(.34,.44,1.05,6),new THREE.MeshLambertMaterial({color:0x2b2d42}),bolPlaces,(p)=>{
    dummy.position.set(p.x,0.53,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);},false);
  instanced(SPH(.4,6,4),new THREE.MeshLambertMaterial({color:0xffd166}),bolPlaces,(p)=>{
    dummy.position.set(p.x,1.12,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,0.7,1);},false);
}
{ // dock dressing: oil barrels, wooden crate stacks, signal-flag bunting, gulls
  const barrelSpots=scatterOutside(20,ROAD_HALF+3.4,ROAD_HALF+10);
  const barrelPlaces=[];
  barrelSpots.forEach((p,i)=>{
    const n=1+(i%3===0?2:(i%2));
    for(let k=0;k<n;k++)barrelPlaces.push({
      x:p.x+Math.cos(i*2.4+k*2.1)*0.75, z:p.z+Math.sin(i*2.4+k*2.1)*0.75,
      color:[0xe63946,0x2a9d8f,0xf4a261,0x4361ee,0xf8f4ec][(i+k)%5]});
  });
  instanced(CYL(0.42,0.42,1.05,6),new THREE.MeshLambertMaterial({map:barrelTex}),
    barrelPlaces,(p)=>{dummy.position.set(p.x,0.53,p.z);
      dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);},false);
  const woodTex=canvasTexture(128,128,(g,w,h)=>{
    g.fillStyle="#a97c50";g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=26){g.fillStyle=y%52?"#9a6f45":"#b8895c";g.fillRect(0,y,w,24);}
    g.strokeStyle="rgba(80,50,20,.75)";g.lineWidth=6;g.strokeRect(3,3,w-6,h-6);
    g.beginPath();g.moveTo(0,0);g.lineTo(w,h);g.moveTo(w,0);g.lineTo(0,h);g.stroke();
  });
  const stackSpots=scatterOutside(22,ROAD_HALF+3.6,ROAD_HALF+11);
  const stackPlaces=[];
  stackSpots.forEach((p,i)=>{
    stackPlaces.push({x:p.x,y:0.7,z:p.z,ry:i*1.1,s:1.4});
    if(i%2===0)stackPlaces.push({x:p.x+0.9,y:0.55,z:p.z+0.4,ry:i*2.3,s:1.1});
    if(i%3===0)stackPlaces.push({x:p.x,y:2.0,z:p.z,ry:i*1.1+0.4,s:1.15});
  });
  instanced(BOX(1,1,1),new THREE.MeshLambertMaterial({map:woodTex}),stackPlaces,(p)=>{
    dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.ry,0);
    dummy.scale.set(p.s,p.s,p.s);},false);
  // signal flags strung between poles along three quay stretches
  const flagParts=[];
  const flagCols=[0xe63946,0xffd166,0x2a9d8f,0x4361ee,0xf15bb5,0xf8f4ec];
  for(const sC of[TRACK_LEN*0.22,TRACK_LEN*0.55,TRACK_LEN*0.8]){
    const a=new THREE.Vector3(),b=new THREE.Vector3();
    trackPoint(sC-16,ROAD_HALF+3.2,a);trackPoint(sC+16,ROAD_HALF+3.2,b);
    for(const p of[a,b])flagParts.push({geo:CYL(.09,.13,6.4,7),
      x:p.x,y:3.2,z:p.z,color:0x5a4230});
    for(let k=0;k<13;k++){
      const t=(k+0.5)/13;
      const x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t);
      const y=6.25-Math.sin(t*Math.PI)*1.15;
      flagParts.push({geo:CONE(0.42,1.05,3),x,y:y-0.5,z,rx:Math.PI,
        ry:Math.atan2(b.x-a.x,b.z-a.z),color:flagCols[k%flagCols.length]});
    }
  }
  const flags=mergedMesh(flagParts,new THREE.MeshBasicMaterial({vertexColors:true}));
  world.add(flags);
  // seagulls circling the harbour, wings flapping (animated in frame loop)
  const gulls=[];
  for(let i=0;i<6;i++){
    const gull=mergedMesh([
      {geo:SPH(0.32,6,4),x:0,y:0,z:0,sx:0.8,sy:0.7,sz:1.7,color:0xf8f4ec},
      {geo:SPH(0.2,6,5),x:0,y:0.14,z:0.55,color:0xffffff},
      {geo:CONE(0.09,0.42,6),x:0,y:0.12,z:0.85,rx:Math.PI/2,color:0xff9f1c},
      {geo:BOX(0.16,0.05,0.5),x:0,y:0.02,z:-0.62,color:0xd9dee8},
    ]);
    const wingL=mergedMesh([{geo:BOX(1.5,0.05,0.46),x:-0.8,y:0,z:0,color:0xf2f0ea}]);
    const wingR=mergedMesh([{geo:BOX(1.5,0.05,0.46),x:0.8,y:0,z:0,color:0xf2f0ea}]);
    const grp=new THREE.Group(); grp.add(gull,wingL,wingR);
    grp.userData={wingL,wingR,r:34+i*11,h:17+(i%4)*4.5,
      speed:0.1+(i%3)*0.028,phase:i*1.37,cx:(i%2?26:-30),cz:(i%3-1)*34};
    world.add(grp); gulls.push(grp);
  }
  world.userData.gulls=gulls;
}

/* ---------------- kartFactory: courier karts ---------------- */
function buildKart(bodyColor,accent,hatColor){
  const g=new THREE.Group();
  g.rotation.order="YXZ"; // yaw first, then lean/pitch in kart space
  const body=mergedMesh([
    {geo:BOX(1.32,0.36,2.72),x:0,y:0.4,z:0,color:bodyColor},                   // chassis (longer, lower)
    {geo:SPH(1,8,5),x:0,y:0.5,z:0.12,sx:0.66,sy:0.3,sz:1.46,color:bodyColor},  // tapered body shell
    {geo:SPH(1,8,5),x:0,y:0.46,z:1.42,sx:0.52,sy:0.24,sz:0.62,color:accent},   // pointed nose
    {geo:BOX(1.02,0.26,1.0),x:0,y:0.46,z:1.38,rx:0.26,color:accent},           // nose cone
    {geo:BOX(0.34,0.07,0.98),x:0,y:0.7,z:1.3,rx:0.22,color:0xf8f4ec},          // nose racing stripe
    {geo:BOX(1.78,0.11,0.46),x:0,y:0.28,z:1.74,color:accent},                  // front wing / splitter
    {geo:BOX(0.08,0.34,0.52),x:-0.85,y:0.44,z:1.62,color:bodyColor},           // front wing endplates
    {geo:BOX(0.08,0.34,0.52),x:0.85,y:0.44,z:1.62,color:bodyColor},
    {geo:BOX(1.62,0.1,0.4),x:0,y:1.04,z:-1.34,rx:-0.14,color:accent},          // rear wing (raked)
    {geo:BOX(0.08,0.44,0.56),x:-0.78,y:1.0,z:-1.28,color:bodyColor},           // rear wing endplates
    {geo:BOX(0.08,0.44,0.56),x:0.78,y:1.0,z:-1.28,color:bodyColor},
    {geo:BOX(0.14,0.5,0.3),x:-0.55,y:0.76,z:-1.28,color:0x2b2d42},
    {geo:BOX(0.14,0.5,0.3),x:0.55,y:0.76,z:-1.28,color:0x2b2d42},
    {geo:BOX(0.28,0.26,1.24),x:-0.8,y:0.38,z:-0.08,color:accent},              // side pods
    {geo:BOX(0.28,0.26,1.24),x:0.8,y:0.38,z:-0.08,color:accent},
    {geo:BOX(0.07,0.17,1.95),x:-0.77,y:0.3,z:0,color:0xf8f4ec},                // side skirt stripes
    {geo:BOX(0.07,0.17,1.95),x:0.77,y:0.3,z:0,color:0xf8f4ec},
    {geo:BOX(0.36,0.1,0.92),x:-0.88,y:0.8,z:1.02,rx:-0.1,color:accent},       // front fenders (slim)
    {geo:BOX(0.36,0.1,0.92),x:0.88,y:0.8,z:1.02,rx:-0.1,color:accent},
    {geo:BOX(0.42,0.12,1.08),x:-0.9,y:0.94,z:-0.94,rx:0.08,color:bodyColor},   // rear fenders
    {geo:BOX(0.42,0.12,1.08),x:0.9,y:0.94,z:-0.94,rx:0.08,color:bodyColor},
    {geo:BOX(0.98,0.2,0.32),x:0,y:0.8,z:0.44,color:0x2b2d42},                  // dash cowl
    {geo:BOX(0.95,0.75,0.28),x:0,y:0.85,z:-0.62,rx:-0.18,color:0x2b2d42},      // seat back
    {geo:CYL(0.06,0.06,0.95,6),x:-0.44,y:1.18,z:-0.8,color:0x2b2d42},         // roll bar legs
    {geo:CYL(0.06,0.06,0.95,6),x:0.44,y:1.18,z:-0.8,color:0x2b2d42},
    {geo:CYL(0.06,0.06,0.94,6),x:0,y:1.66,z:-0.8,rz:Math.PI/2,color:0x2b2d42}, // roll bar top
    {geo:CYL(0.27,0.34,0.66,8),x:0,y:0.92,z:-0.3,rx:0.14,color:bodyColor},     // driver torso, leaned in
    {geo:SPH(0.31,9,7),x:0,y:1.48,z:-0.28,color:0xf2c49b},                    // head (lower seat)
    {geo:SPH(0.37,8,5),x:0,y:1.56,z:-0.34,sy:0.84,color:hatColor},           // helmet shell
    {geo:BOX(0.17,0.08,0.66),x:0,y:1.86,z:-0.34,color:accent},                 // helmet stripe
        {geo:BOX(0.54,0.15,0.1),x:0,y:1.5,z:0.0,rx:0.12,color:0x1b2a4a},           // goggle visor
    {geo:SPH(0.14,7,5),x:-0.28,y:1.05,z:0.44,color:0xf8f4ec},                 // gloves on the wheel
    {geo:SPH(0.14,7,5),x:0.28,y:1.05,z:0.44,color:0xf8f4ec},
    {geo:BOX(1.1,0.16,0.1),x:0,y:0.52,z:-1.34,color:0xff2244},                // tail-light strip
    {geo:BOX(0.56,0.36,0.14),x:0,y:0.99,z:0.04,rx:0.14,color:0xf8f4ec},        // chest bib
    {geo:CYL(0.11,0.13,0.78,7),x:-0.44,y:1.02,z:0.16,rx:1.05,rz:0.35,color:bodyColor}, // arms
    {geo:CYL(0.11,0.13,0.78,7),x:0.44,y:1.02,z:0.16,rx:1.05,rz:-0.35,color:bodyColor},
    {geo:CYL(0.28,0.28,0.08,10),x:0,y:0.92,z:0.54,rx:1.15,color:0x2b2d42},     // steering wheel
    {geo:CYL(0.045,0.045,0.5,5),x:0,y:0.78,z:0.62,rx:1.15,color:0x2b2d42},     // steering column
    {geo:BOX(0.34,0.14,0.5),x:-0.3,y:0.52,z:0.72,rx:-0.2,color:0x2b2d42},      // driver boots
    {geo:BOX(0.34,0.14,0.5),x:0.3,y:0.52,z:0.72,rx:-0.2,color:0x2b2d42},
    {geo:BOX(0.5,0.34,0.12),x:0,y:1.22,z:-0.72,rx:-0.18,color:accent},         // headrest pad
    {geo:BOX(1.2,0.07,0.3),x:0,y:0.16,z:-1.42,color:0x2b2d42},                 // rear diffuser
    {geo:BOX(0.3,0.05,0.05),x:-0.6,y:1.04,z:0.4,color:0x2b2d42},               // mirror stalks
    {geo:BOX(0.3,0.05,0.05),x:0.6,y:1.04,z:0.4,color:0x2b2d42},
    {geo:BOX(0.24,0.16,0.06),x:-0.78,y:1.1,z:0.4,color:0x2b2d42},              // mirrors
    {geo:BOX(0.24,0.16,0.06),x:0.78,y:1.1,z:0.4,color:0x2b2d42},
    {geo:BOX(0.9,0.5,0.55),x:0,y:0.72,z:-1.05,color:0x8a5a3b},                 // rear delivery crate
    {geo:BOX(0.64,0.46,0.06),x:0,y:0.7,z:-1.37,color:0xf8f4ec},                // rear number plate
    {geo:BOX(0.64,0.12,0.07),x:0,y:0.84,z:-1.37,color:accent},                 // plate stripe
    {geo:CYL(0.09,0.11,0.5,7),x:-0.5,y:0.5,z:-1.42,rx:1.35,color:0xb8c0cc},    // exhausts
    {geo:CYL(0.09,0.11,0.5,7),x:0.5,y:0.5,z:-1.42,rx:1.35,color:0xb8c0cc},
    {geo:SPH(0.13,7,5),x:-0.52,y:0.62,z:1.72,color:0xfff3b0},                   // headlights
    {geo:SPH(0.13,7,5),x:0.52,y:0.62,z:1.72,color:0xfff3b0},
  ]);
  body.castShadow=true; g.add(body);
  const wheelGeo=(()=>{ // one axle = two wheels + hub caps, merged
    const parts=[];
    for(const sx of[-0.88,0.88]){
      parts.push({geo:CYL(0.42,0.42,0.34,7),x:sx,y:0,z:0,rz:Math.PI/2,color:0x1e1e28});
      parts.push({geo:CYL(0.19,0.19,0.38,6),x:sx,y:0,z:0,rz:Math.PI/2,color:accent});
    }
    return mergedMesh(parts);
  })();
  const axleF=wheelGeo, axleR=wheelGeo.clone();
  axleF.position.set(0,0.37,1.02); axleF.scale.set(0.96,0.88,0.88); // small front wheels
  axleR.position.set(0,0.48,-0.94); axleR.scale.set(1.05,1.14,1.14); // big rear wheels
  axleF.castShadow=axleR.castShadow=true;
  g.add(axleF,axleR);
  const parcel=new THREE.Mesh(BOX(0.78,0.62,0.6),
    new THREE.MeshLambertMaterial({map:parcelTex}));
  parcel.position.set(0,1.28,-1.05); parcel.rotation.y=0.16; parcel.castShadow=true;
  parcel.visible=false; g.add(parcel);
  const bubble=new THREE.Mesh(SPH(1.55,12,9),
    new THREE.MeshBasicMaterial({color:0x90e0ff,transparent:true,opacity:0.3,
      blending:THREE.AdditiveBlending,depthWrite:false}));
  bubble.position.y=0.85; bubble.visible=false; g.add(bubble);
  // soft blob contact shadow: separate scene mesh so kart lean never clips it
  const blob=blobPlane(3.0,4.2); blob.position.y=0.09; scene.add(blob);
  const scarf=mergedMesh([{geo:BOX(0.5,0.11,0.85),x:0,y:0,z:-0.42,color:accent},
    {geo:BOX(0.5,0.11,0.3),x:0,y:-0.08,z:-0.95,rx:0.5,color:0xf8f4ec}]);
  scarf.position.set(0,1.32,-0.6); g.add(scarf);
  g.userData={body,axleF,axleR,parcel,bubble,blob,scarf};
  return g;
}

const RIVALS=[
  {name:"YOU",   body:0xff5964,accent:0xffd166,hat:0x2a9d8f,skill:1.00},
  {name:"MIRA",  body:0x4361ee,accent:0x90e0ff,hat:0xffd166,skill:0.908},
  {name:"OTTO",  body:0x80b918,accent:0xf8f4ec,hat:0xe63946,skill:0.892},
  {name:"SUKI",  body:0xf15bb5,accent:0xffe5ec,hat:0x4361ee,skill:0.87},
  {name:"BRUNO", body:0x9b5de5,accent:0xffd166,hat:0x2b2d42,skill:0.855},
  {name:"LENA",  body:0x00b4d8,accent:0xff9f1c,hat:0xf15bb5,skill:0.84},
  {name:"KOFI",  body:0xf4a261,accent:0x264653,hat:0x80b918,skill:0.825},
  {name:"PIP",   body:0x2a9d8f,accent:0xf15bb5,hat:0xffd166,skill:0.81},
];
const racers=RIVALS.map((def,i)=>{
  const mesh=buildKart(def.body,def.accent,def.hat);
  scene.add(mesh);
  const tag=nameSprite(def.name,"#"+new THREE.Color(def.accent).getHexString());
  tag.position.y=3.1; mesh.add(tag);
  return {def,mesh,isPlayer:i===0,pos:new THREE.Vector3(),heading:0,speed:0,
    s:0,idx:0,lateral:0,lap:1,progress:0,finished:false,finishTime:0,
    drift:0,driftCharge:0,boostT:0,spinT:0,shieldT:0,slowT:0,item:null,
    carrying:false,wobble:Math.random()*TAU,aiLat:(i%3-1)*2.6,aiPhase:Math.random()*TAU};
});
const player=racers[0];

/* ---------------- particles: sparks, boost trail, confetti ---------------- */
function makeParticles(count,size,color,additive){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(count*3),3));
  geo.setAttribute("color",new THREE.BufferAttribute(new Float32Array(count*3),3));
  const mat=new THREE.PointsMaterial({size,vertexColors:true,transparent:true,opacity:0.95,
    map:glowTex,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
  const pts=new THREE.Points(geo,mat); pts.frustumCulled=false; scene.add(pts);
  return {pts,count,head:0,life:new Float32Array(count),vel:new Float32Array(count*3),
    grav:0,drag:1};
}
const sparks=makeParticles(420,0.52,0xffd166,true);
const trail=makeParticles(520,0.62,0xff9f1c,true);
const confetti=makeParticles(900,0.85,0xffffff,false);
confetti.grav=-6.5; confetti.drag=0.985;
for(const sys of[sparks,trail,confetti]){
  const p=sys.pts.geometry.attributes.position.array;
  for(let i=0;i<sys.count;i++)p[i*3+1]=-50;
}
const _c=new THREE.Color();
function emit(sys,x,y,z,vx,vy,vz,life,colorHex){
  const i=sys.head; sys.head=(sys.head+1)%sys.count;
  const p=sys.pts.geometry.attributes.position.array;
  const c=sys.pts.geometry.attributes.color.array;
  p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z;
  sys.vel[i*3]=vx;sys.vel[i*3+1]=vy;sys.vel[i*3+2]=vz;
  sys.life[i]=life; _c.setHex(colorHex);
  c[i*3]=_c.r;c[i*3+1]=_c.g;c[i*3+2]=_c.b;
}
function updateParticles(sys,dt){
  const p=sys.pts.geometry.attributes.position.array;
  for(let i=0;i<sys.count;i++){
    if(sys.life[i]<=0)continue;
    sys.life[i]-=dt;
    if(sys.life[i]<=0){p[i*3+1]=-50;continue;}
    sys.vel[i*3+1]+=sys.grav*dt;
    sys.vel[i*3]*=sys.drag;sys.vel[i*3+2]*=sys.drag;
    p[i*3]+=sys.vel[i*3]*dt;p[i*3+1]+=sys.vel[i*3+1]*dt;p[i*3+2]+=sys.vel[i*3+2]*dt;
    if(p[i*3+1]<0.12&&sys.grav<0){p[i*3+1]=0.12;sys.vel[i*3+1]*=-0.35;}
  }
  sys.pts.geometry.attributes.position.needsUpdate=true;
  sys.pts.geometry.attributes.color.needsUpdate=true;
}
function confettiBurst(x,y,z,n){
  const cols=[0xffd166,0xff5964,0x7bf1d3,0x90e0ff,0xf15bb5,0xffffff];
  for(let i=0;i<n;i++){
    const a=Math.random()*TAU,r=2+Math.random()*7;
    emit(confetti,x,y,z,Math.cos(a)*r,7+Math.random()*8,Math.sin(a)*r,
      2.2+Math.random()*1.6,cols[i%cols.length]);
  }
}

/* ---------------- itemSystem props: ? crates, oil, parcels, mailbox ---------------- */
const ITEM_DEFS={
  boost:{icon:"🚀",color:0xff9f1c},shield:{icon:"🫧",color:0x90e0ff},
  oil:{icon:"🛢",color:0x3a3a4a},magnet:{icon:"🧲",color:0xe63946},
  rain:{icon:"✉",color:0xfff3b0}
};
const ITEM_KEYS=Object.keys(ITEM_DEFS);
const itemRows=[0.16,0.42,0.66,0.88].map(f=>f*TRACK_LEN);
const itemBoxes=[];
{
  const geo=BOX(1.15,1.15,1.15);
  const mat=new THREE.MeshLambertMaterial({map:crateTex,emissive:0x663300});
  const inst=new THREE.InstancedMesh(geo,mat,itemRows.length*4);
  inst.castShadow=true; scene.add(inst);
  itemRows.forEach(sC=>{[-4.6,-1.6,1.6,4.6].forEach(lat=>{
    const p=new THREE.Vector3();trackPoint(sC,lat,p);
    itemBoxes.push({pos:p,s:sC,lat,active:true,respawn:0,phase:Math.random()*TAU});
  });});
  itemBoxes.inst=inst;
}
const oilSlicks=[];
{
  const inst=new THREE.InstancedMesh(new THREE.CircleGeometry(1.7,18),
    new THREE.MeshBasicMaterial({color:0x14141f,transparent:true,opacity:0.82}),24);
  inst.rotation.x=0; scene.add(inst); oilSlicks.inst=inst;
  for(let i=0;i<24;i++)oilSlicks.push({pos:new THREE.Vector3(0,-10,0),active:false,life:0,owner:-1});
}
let oilHead=0;
function dropOil(pos,ownerIdx){
  const o=oilSlicks[oilHead]; oilHead=(oilHead+1)%oilSlicks.length;
  o.pos.copy(pos);o.pos.y=0.12;o.active=true;o.life=26;o.owner=ownerIdx;
}
/* postalDelivery props */
const parcelPickup={pos:new THREE.Vector3(),s:0,active:false,mesh:null,ring:null};
{
  parcelPickup.mesh=new THREE.Mesh(BOX(1.05,0.85,0.85),
    new THREE.MeshLambertMaterial({map:parcelTex,emissive:0x442200}));
  parcelPickup.mesh.castShadow=true; scene.add(parcelPickup.mesh);
  parcelPickup.ring=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.1,6,20),
    new THREE.MeshBasicMaterial({color:0xffd166}));
  parcelPickup.ring.rotation.x=Math.PI/2; scene.add(parcelPickup.ring);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,depthWrite:false}));
  glow.scale.set(5,5,1); parcelPickup.mesh.add(glow);
}
const mailbox={pos:new THREE.Vector3(),s:0,lat:0,group:null,arrow:null,ring:null,light:null};
{
  const g=new THREE.Group();
  const bodyMesh=mergedMesh([
    {geo:BOX(0.28,1.5,0.28),x:0,y:0.75,z:0,color:0x2b2d42},
    {geo:BOX(1.5,1.15,1.0),x:0,y:2.05,z:0,color:0xe63946},
    {geo:CYL(0.75,0.75,1.0,14),x:0,y:2.62,z:0,rx:Math.PI/2,color:0xc1121f},
    {geo:BOX(1.1,0.16,0.08),x:0,y:2.32,z:0.53,color:0x2b2d42},       // letter slot
    {geo:BOX(0.12,0.85,0.12),x:0.86,y:2.5,z:0,color:0xffd166},       // flag pole
    {geo:BOX(0.55,0.34,0.06),x:1.12,y:2.78,z:0,color:0xffd166},      // flag
    {geo:BOX(1.7,0.22,1.3),x:0,y:0.11,z:0,color:0xf4a261},
  ]);
  bodyMesh.castShadow=true; g.add(bodyMesh);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,
    opacity:0.9,depthWrite:false}));
  glow.scale.set(7.5,7.5,1); glow.position.y=2.1; g.add(glow);
  const mblob=blobPlane(3.4,3.4); mblob.position.y=0.05; g.add(mblob);
  mailbox.light=new THREE.PointLight(0xffc46b,1.5,26); mailbox.light.position.y=3; g.add(mailbox.light);
  scene.add(g); mailbox.group=g;
  mailbox.arrow=mergedMesh([
    {geo:CONE(0.85,1.7,4),x:0,y:0,z:0,rx:Math.PI,color:0xffd166},
    {geo:BOX(0.55,0.9,0.55),x:0,y:1.25,z:0,color:0xff9f1c},
  ],new THREE.MeshBasicMaterial({vertexColors:true}));
  scene.add(mailbox.arrow);
  mailbox.ring=new THREE.Mesh(new THREE.TorusGeometry(3.1,0.14,6,24),
    new THREE.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:0.9}));
  mailbox.ring.rotation.x=Math.PI/2; scene.add(mailbox.ring);
}

/* ---------------- audioEngine: procedural WebAudio ---------------- */
const audio={ctx:null,master:null,engineOsc:null,engineGain:null,muted:false,bgmTimer:0,step:0,analyser:null,
  volume:clamp(parseFloat(localStorage.getItem("ppgp_vol")||"0.8"),0,1)};
function audioInit(){
  if(audio.ctx){if(audio.ctx.state==="suspended")audio.ctx.resume();return;}
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    audio.ctx=ctx;
    audio.master=ctx.createGain(); audio.master.gain.value=audio.muted?0:0.55*audio.volume;
    const comp=ctx.createDynamicsCompressor(); // loudnorm-style glue: no clipping stack-ups
    comp.threshold.value=-16;comp.ratio.value=6;comp.attack.value=0.004;comp.release.value=0.18;
    audio.analyser=ctx.createAnalyser();audio.analyser.fftSize=256;
    audio.master.connect(comp);comp.connect(audio.analyser);audio.analyser.connect(ctx.destination);
    // engine: two detuned saws through a lowpass, pitch follows RPM
    audio.engineOsc=ctx.createOscillator(); audio.engineOsc.type="triangle"; // softer than raw saw
    const osc2=ctx.createOscillator(); osc2.type="sine"; // sub sine, no square buzz
    const filt=ctx.createBiquadFilter(); filt.type="lowpass"; filt.frequency.value=520;
    audio.engineGain=ctx.createGain(); audio.engineGain.gain.value=0;
    audio.engineOsc.connect(filt); osc2.connect(filt);
    filt.connect(audio.engineGain); audio.engineGain.connect(audio.master);
    audio.engineOsc.start(); osc2.start(); audio.engineOsc2=osc2;
    // harbor ambience: filtered noise swell (waves)
    const len=ctx.sampleRate*2, buf=ctx.createBuffer(1,len,ctx.sampleRate);
    const d=buf.getChannelData(0); let last=0;
    for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+0.03*w)/1.03;d[i]=last*3.2;}
    const noise=ctx.createBufferSource(); noise.buffer=buf; noise.loop=true;
    const nf=ctx.createBiquadFilter(); nf.type="lowpass"; nf.frequency.value=420;
    const ng=ctx.createGain(); ng.gain.value=0.16;
    const lfo=ctx.createOscillator(); lfo.frequency.value=0.09;
    const lfoG=ctx.createGain(); lfoG.gain.value=0.09;
    lfo.connect(lfoG); lfoG.connect(ng.gain);
    noise.connect(nf); nf.connect(ng); ng.connect(audio.master);
    noise.start(); lfo.start();
  }catch(e){/* audio unavailable: game stays silent */}
}
function beep(freq,dur,type,vol,slideTo,delay){
  if(!audio.ctx)return; const ctx=audio.ctx,t=ctx.currentTime+(delay||0);
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||"sine"; o.frequency.setValueAtTime(freq*(0.985+Math.random()*0.03),t); // human pitch variation
  if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,t+dur);
  g.gain.setValueAtTime(vol||0.22,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g);g.connect(audio.master);o.start(t);o.stop(t+dur+0.02);
}
function noiseBurst(dur,vol,freq){
  if(!audio.ctx)return; const ctx=audio.ctx;
  const len=ctx.sampleRate*dur,buf=ctx.createBuffer(1,len,ctx.sampleRate);
  const d=buf.getChannelData(0); for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=ctx.createBufferSource();src.buffer=buf;
  const f=ctx.createBiquadFilter();f.type="bandpass";f.frequency.value=freq||1200;
  const g=ctx.createGain();g.gain.value=vol;
  src.connect(f);f.connect(g);g.connect(audio.master);src.start();
}
const sfx={
  count:()=>beep(440,0.16,"square",0.18),
  go:()=>{beep(880,0.5,"square",0.22);beep(1320,0.5,"sine",0.16,null,0.02);},
  pickup:()=>{beep(880,0.1,"sine",0.22);beep(1318,0.16,"sine",0.22,null,0.08);},
  parcel:()=>{beep(659,0.1,"triangle",0.26);beep(988,0.18,"triangle",0.26,null,0.09);},
  deliver:()=>{[523,659,784,1046].forEach((f,i)=>beep(f,0.22,"triangle",0.26,null,i*0.09));noiseBurst(0.3,0.1,2400);},
  boost:()=>noiseBurst(0.55,0.3,700),
  drift:()=>noiseBurst(0.16,0.07,2100),
  bump:()=>{beep(120,0.14,"sine",0.3,60);noiseBurst(0.1,0.16,300);},
  spin:()=>beep(700,0.55,"sawtooth",0.14,140),
  shield:()=>beep(520,0.3,"sine",0.2,1040),
  item:()=>{beep(1046,0.09,"square",0.14);beep(1568,0.14,"square",0.14,null,0.07);},
  fanfare:()=>{[523,523,523,659,784,1046,784,1046].forEach((f,i)=>
    beep(f,i===7?0.7:0.2,"triangle",0.28,null,i*0.17));},
  gull:()=>beep(1500+Math.random()*500,0.22,"sine",0.05,900),
};
// cheerful harbour BGM: I–V–vi–IV pluck loop + soft bass, scheduled per step
const BGM_CHORDS=[[261.6,329.6,392],[196,246.9,293.7],[220,261.6,329.6],[174.6,220,261.6]];
function audioUpdate(dt,speedNorm,racing){
  if(!audio.ctx)return;
  const rpm=racing?0.25+Math.abs(speedNorm)*0.75:0.12;
  const f=55+rpm*165;
  audio.engineOsc.frequency.setTargetAtTime(f,audio.ctx.currentTime,0.05);
  audio.engineOsc2.frequency.setTargetAtTime(f*0.5+2,audio.ctx.currentTime,0.05);
  audio.engineGain.gain.setTargetAtTime(racing?0.038:0.014,audio.ctx.currentTime,0.1);
  if(racing||state==="menu"){
    audio.bgmTimer-=dt;
    if(audio.bgmTimer<=0){
      audio.bgmTimer=state==="menu"?0.42:(player.lap>=3?0.198:player.lap===2?0.218:0.235); // tempo escalation
      const bar=Math.floor(audio.step/8)%4, chord=BGM_CHORDS[bar];
      const note=chord[audio.step%3]*(audio.step%8>=6?2:1);
      beep(note,0.24,"triangle",state==="menu"?0.04:0.06);
      if(racing&&player.lap>=2&&audio.step%4===2)beep(note*1.5,0.16,"sine",0.04); // harmony layer joins lap 2+
      if(audio.step%8===0)beep(chord[0]/2,0.9,"sine",0.1);
      if(racing&&audio.step%8===4)noiseBurst(0.05,0.035,5200); // shaker tick on the off-beat
      if(audio.step%16===12&&Math.random()<0.5)sfx.gull();
      audio.step++;
    }
  }
}
function setMuted(m){audio.muted=m;
  if(audio.master)audio.master.gain.value=m?0:0.55*audio.volume;
  $("btnMute").textContent=m?"🔇 M":"🔊 M";
  $("btnMute2").textContent=m?"🔇 Sound: OFF":"🔊 Sound: ON";}

/* ---------------- input ---------------- */
const keys={};
addEventListener("keydown",e=>{
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();
  keys[e.code]=true; audioInit();
  if(e.code==="KeyP"||e.code==="Escape")togglePause();
  if(e.code==="KeyM")setMuted(!audio.muted);
  if((e.code==="KeyE"||e.code==="KeyF")&&state==="race")useItem(player);
  if(e.code==="Enter"&&state==="menu")startRace();
});
addEventListener("keyup",e=>keys[e.code]=false);
const touch={gas:0,brake:0,left:0,right:0,drift:0};
if(matchMedia("(pointer:coarse)").matches)document.body.classList.add("touch");
function bindTouch(id,prop){
  const el=$(id);
  const on=e=>{e.preventDefault();touch[prop]=1;audioInit();};
  const off=e=>{e.preventDefault();touch[prop]=0;};
  el.addEventListener("pointerdown",on);el.addEventListener("pointerup",off);
  el.addEventListener("pointerleave",off);el.addEventListener("pointercancel",off);
}
bindTouch("tGas","gas");bindTouch("tBrake","brake");bindTouch("tLeft","left");
bindTouch("tRight","right");bindTouch("tDrift","drift");
$("tItem").addEventListener("pointerdown",e=>{e.preventDefault();audioInit();
  if(state==="race")useItem(player);});
function readInput(){
  const brake=(keys.KeyS||keys.ArrowDown||touch.brake)?1:0;
  let gas=(keys.KeyW||keys.ArrowUp||touch.gas)?1:0;
  let steer=((keys.KeyA||keys.ArrowLeft||touch.left)?1:0)-((keys.KeyD||keys.ArrowRight||touch.right)?1:0);
  if(assist&&state==="race"){
    if(document.body.classList.contains("touch")&&!brake)gas=1; // touch auto-gas: thumbs steer/drift
    if(steer===0&&Math.abs(player.lateral)<ROAD_HALF+1&&player.speed>6){
      const want=trackHeading(player.s+20);
      const diff=((want-player.heading+Math.PI*3)%TAU)-Math.PI;
      steer=clamp(diff*1.1,-0.5,0.5); // gentle racing-line assist, never overrides player
    }
  }
  return {gas,brake,steer,
    drift:(keys.ShiftLeft||keys.ShiftRight||keys.Space||touch.drift)?1:0};
}

/* ---------------- game state ---------------- */
let state="menu";           // menu | countdown | race | paused | finish
let raceTime=0,countT=0,score=0,delivered=0,shake=0,slowmo=1;
let magnetT=0,rainT=0,toastT=0,bannerT=0,menuOrbit=0;
let bestTime=parseFloat(localStorage.getItem("ppgp_best")||"0")||0;
let difficulty=clamp(parseInt(localStorage.getItem("ppgp_diff")||"1"),0,2);
let champPts=parseInt(localStorage.getItem("ppgp_champ")||"0")||0;
let champRaces=parseInt(localStorage.getItem("ppgp_races")||"0")||0;
let nearMissCd=0;
const DIFF_RIVAL=[0.93,0.985,1.05],DIFF_SCORE=[1,1.25,1.6];
let trackMode=params.get("track")==="1"?1:(SHOT?0:clamp(parseInt(localStorage.getItem("ppgp_track")||"0"),0,1));
let assist=localStorage.getItem("ppgp_assist")!=="0"; // steering assist + touch auto-gas
const startS=()=>trackMode?TRACK_LEN*0.5:0; // Twilight Route: start/finish opposite harbour
const TOTAL_LAPS=3, TOP_SPEED=31.5;
function gridSlot(i){ // two columns behind the start line
  const row=Math.floor(i/2), col=i%2;
  return {s:-7-row*5.2, lat:col?3.1:-3.1};
}
const GRID_ORDER=[5,0,1,2,3,4,6,7]; // player starts 6th: work to do, win in reach
function placeOnGrid(){
  racers.forEach((r,i)=>{
    const slot=gridSlot(GRID_ORDER[i]), absS=startS()+slot.s;
    trackPoint(absS,slot.lat,r.pos);
    r.heading=trackHeading(absS); r.speed=0; r.s=((absS%TRACK_LEN)+TRACK_LEN)%TRACK_LEN;
    r.idx=Math.round(r.s/TRACK_LEN*SAMPLES)%SAMPLES; r.lateral=slot.lat;
    r.lap=1;r.progress=slot.s-(i===0?0.3:0);r.finished=false;r.item=null;r.carrying=false;
    r.boostT=0;r.spinT=0;r.shieldT=0;r.slowT=0;r.drift=0;r.driftCharge=0;
    syncKartMesh(r,0);
  });
}
function syncKartMesh(r,dt){
  r.mesh.position.copy(r.pos);
  const blob=r.mesh.userData.blob;
  if(blob){blob.position.set(r.pos.x,0.09,r.pos.z);blob.rotation.y=r.heading;}
  r.mesh.rotation.y=r.heading;
  const lean=clamp(-(r.steerVis||0)*clamp(Math.abs(r.speed)/TOP_SPEED,0,1),-1,1)*0.14
             -(r.drift||0)*0.35;
  r.mesh.rotation.z=lerp(r.mesh.rotation.z,lean,dt?1-Math.exp(-10*dt):1);
  r.mesh.rotation.x=clamp((r.accelVis||0)*-0.012,-0.06,0.08);
  const sc=r.mesh.userData.scarf; // scarf flutters harder with speed, streams in boost
  if(sc){const sp=clamp(Math.abs(r.speed)/TOP_SPEED,0,1.3);
    sc.rotation.x=-0.25-sp*0.55+Math.sin(performance.now()*0.012+r.wobble)*0.16*(0.3+sp);
    sc.rotation.y=Math.sin(performance.now()*0.009+r.wobble*2)*0.22*sp;}
  const squash=r.boostT>0?1.06:1; // stretch under boost, settle back
  r.mesh.scale.set(2-squash>1?1:1,1,squash);
  const spin=r.speed*dt/0.42;
  r.mesh.userData.axleF.rotation.x+=spin;
  r.mesh.userData.axleR.rotation.x+=spin;
  r.mesh.userData.parcel.visible=r.carrying;
  r.mesh.userData.bubble.visible=r.shieldT>0;
  if(r.shieldT>0){const s=1+Math.sin(performance.now()*0.008)*0.05;
    r.mesh.userData.bubble.scale.set(s,s,s);}
}
function spawnParcelForLap(lap){
  // always ahead of the player so a delivery is reachable this lap
  parcelPickup.s=player.s+TRACK_LEN*0.30;
  trackPoint(parcelPickup.s,(lap===2?-3.4:3.2)*(trackMode?-1:1),parcelPickup.pos);
  parcelPickup.pos.y=0.85; parcelPickup.active=delivered<3&&!player.carrying;
  parcelPickup.mesh.visible=parcelPickup.ring.visible=parcelPickup.active;
  parcelPickup.mesh.position.copy(parcelPickup.pos);
  parcelPickup.ring.position.set(parcelPickup.pos.x,0.16,parcelPickup.pos.z);
}
function moveMailbox(lap){
  mailbox.s=player.s+TRACK_LEN*0.68; mailbox.lat=(lap%2?1:-1)*(trackMode?-1:1)*(ROAD_HALF+2.6);
  trackPoint(mailbox.s,mailbox.lat,mailbox.pos);
  mailbox.group.position.copy(mailbox.pos);
  mailbox.group.rotation.y=trackHeading(mailbox.s)+(mailbox.lat>0?Math.PI:0);
  mailbox.ring.position.set(mailbox.pos.x,0.16,mailbox.pos.z);
  mailbox.arrow.position.set(mailbox.pos.x,6.4,mailbox.pos.z);
}
function resetRace(){
  raceTime=0;score=0;delivered=0;magnetT=0;rainT=0;shake=0;nearMissCd=0;
  if(trackMode){scene.fog.color.setHex(0xc96a7a);hemi.intensity=0.74;sun.color.setHex(0xff8f6b);}
  else{scene.fog.color.setHex(0xf2a56b);hemi.intensity=0.85;sun.color.setHex(0xffb36b);}
  {const p=new THREE.Vector3();trackPoint(startS(),0,p);
   const sl=world.userData.startLine;
   sl.position.set(p.x,0.1,p.z);sl.rotation.z=-trackHeading(startS());}
  oilSlicks.forEach(o=>{o.active=false;o.pos.y=-10;});
  itemBoxes.forEach(b=>{b.active=true;b.respawn=0;});
  placeOnGrid(); spawnParcelForLap(1); moveMailbox(1);
  updateItemHUD(); updateObjective();
}

/* ---------------- driftBoost + player physics ---------------- */
function updatePlayer(dt,input){
  const r=player;
  const offTrack=Math.abs(r.lateral)>ROAD_HALF+0.4;
  let top=TOP_SPEED*(r.carrying?0.93:1)*(offTrack?0.52:1);
  if(r.boostT>0)top+=13;
  if(r.slowT>0)top*=0.55;
  const prevSpeed=r.speed;
  if(r.spinT>0){
    r.spinT-=dt; r.heading+=9.5*dt; r.speed=lerp(r.speed,2,1-Math.exp(-2.4*dt));
    if(Math.random()<0.5)emit(sparks,r.pos.x,0.5,r.pos.z,
      (Math.random()-0.5)*5,2.5,(Math.random()-0.5)*5,0.5,0xffe9a8);
  }else{
    const accel=input.gas?17.5:(input.brake?(r.speed>1?-26:-9):-3.2);
    r.speed+=accel*dt*(r.carrying&&input.gas?0.88:1);
    r.speed-=r.speed*(offTrack?0.55:0.16)*dt;               // drag
    if(r.boostT>0)r.speed+=26*dt;
    r.speed=clamp(r.speed,-9,top+ (r.boostT>0?4:0));
    if(!input.gas&&!input.brake&&Math.abs(r.speed)<0.4)r.speed=0;
    // steering: sharper at speed, drift widens the arc and charges boost
    const speedFac=clamp(Math.abs(r.speed)/9,0,1)*(1-clamp(Math.abs(r.speed)/TOP_SPEED,0,1)*0.32);
    const wantDrift=input.drift&&Math.abs(r.speed)>11&&input.steer!==0;
    if(wantDrift&&r.drift===0)r.drift=input.steer;          // lock drift direction
    if(!input.drift||Math.abs(r.speed)<8){
      if(r.drift!==0){                                       // release: fire charged boost
        if(r.driftCharge>1.5){r.boostT=Math.max(r.boostT,1.5);score+=40;showToast("🔥🔥 MEGA DRIFT BOOST +40");}
        else if(r.driftCharge>0.65){r.boostT=Math.max(r.boostT,0.85);score+=20;showToast("🔥 DRIFT BOOST +20");}
        if(r.driftCharge>0.65)sfx.boost();
      }
      r.drift=0;r.driftCharge=0;
    }
    if(r.drift!==0){
      r.driftCharge+=dt;
      r.heading+=r.drift*1.62*speedFac*dt*Math.sign(r.speed||1);
      r.speed-=3.4*dt;
      const stage=r.driftCharge>1.5?0x7bf1d3:(r.driftCharge>0.65?0xff9f1c:0x90e0ff);
      for(const sx of[-0.88,0.88]){
        const bx=r.pos.x-Math.sin(r.heading)*0.92+Math.cos(r.heading)*sx;
        const bz=r.pos.z-Math.cos(r.heading)*0.92-Math.sin(r.heading)*sx;
        emit(sparks,bx,0.3,bz,-Math.sin(r.heading)*3+(Math.random()-0.5)*3,
          1.6+Math.random()*2,-Math.cos(r.heading)*3+(Math.random()-0.5)*3,0.42,stage);
      }
      if(Math.random()<0.35)sfx.drift();
    }else{
      r.steerSmooth=lerp(r.steerSmooth||0,input.steer,1-Math.exp(-(AUTO?40:11)*dt)); // smooth digital touch/keys, not analog autopilot
      r.heading+=r.steerSmooth*1.85*speedFac*dt*Math.sign(r.speed||1);
    }
    r.steerVis=input.steer;
  }
  r.boostT=Math.max(0,r.boostT-dt);
  r.shieldT=Math.max(0,r.shieldT-dt);
  r.slowT=Math.max(0,r.slowT-dt);
  const moveHeading=r.heading-(r.drift!==0?r.drift*0.42:0); // kart slides sideways in drift
  r.pos.x+=Math.sin(moveHeading)*r.speed*dt;
  r.pos.z+=Math.cos(moveHeading)*r.speed*dt;
  r.accelVis=(r.speed-prevSpeed)/Math.max(dt,0.001);
  // harbour edge: soft wall bounce keeps karts on the quay
  const rad=Math.hypot(r.pos.x,r.pos.z);
  if(rad>132){r.pos.multiplyScalar(132/rad);r.speed*=0.55;shake=Math.max(shake,0.25);sfx.bump();}
  if(r.boostT>0)emitBoostTrail(r);
  if(offTrack&&Math.abs(r.speed)>8&&Math.random()<0.6)
    emit(sparks,r.pos.x,0.3,r.pos.z,(Math.random()-0.5)*4,2,(Math.random()-0.5)*4,0.5,0xc9a877);
  updateProgress(r,dt);
}
function emitBoostTrail(r){
  for(let i=0;i<3;i++){
    const bx=r.pos.x-Math.sin(r.heading)*1.7+(Math.random()-0.5)*0.8;
    const bz=r.pos.z-Math.cos(r.heading)*1.7+(Math.random()-0.5)*0.8;
    emit(trail,bx,0.55,bz,-Math.sin(r.heading)*7,0.6,-Math.cos(r.heading)*7,
      0.5,[0xff9f1c,0xffd166,0xff5964][i%3]);
  }
}
/* lap / checkpoint progress from spline position (anti-shortcut) */
function updateProgress(r,dt){
  const near=nearestS(r.pos,r.idx);
  let ds=near.s-r.s;
  if(ds>TRACK_LEN/2)ds-=TRACK_LEN;
  if(ds<-TRACK_LEN/2)ds+=TRACK_LEN;
  // only accept plausible movement; teleporting across the infield earns nothing
  if(Math.abs(ds)<Math.max(4,Math.abs(r.speed)*dt*2.2)){
    r.progress+=ds;
    const rel=v=>((v-startS())%TRACK_LEN+TRACK_LEN)%TRACK_LEN;
    if(rel(r.s)>TRACK_LEN*0.82&&rel(near.s)<TRACK_LEN*0.18&&ds>0){ // crossed start line
      r.lap++;
      if(r.isPlayer)onPlayerLap(r.lap);
    }
    if(rel(r.s)<TRACK_LEN*0.18&&rel(near.s)>TRACK_LEN*0.82&&ds<0)r.lap=Math.max(1,r.lap-1);
  }
  r.s=near.s;r.idx=near.idx;r.lateral=near.lateral;
  if(!r.finished&&r.lap>TOTAL_LAPS){
    r.finished=true;r.finishTime=raceTime;
    if(r.isPlayer)finishRace();
  }
}
function onPlayerLap(lap){
  if(lap===2){showBanner(T().lap2);sfx.pickup();
    scene.fog.color.setHex(0xe88a5c);}                    // dusk deepens: Rush Hour
  if(lap===TOTAL_LAPS){showBanner(T().finalLap);sfx.pickup();
    scene.fog.color.setHex(0xc96a7a);hemi.intensity=0.72;} // Final Sortie twilight
  if(lap<=TOTAL_LAPS){
    if(delivered<3&&!player.carrying&&!parcelPickup.active){
      spawnParcelForLap(lap);moveMailbox(lap);
    }
    score+=100;
  }
}

/* ---------------- rivalAI: spline followers with rubber-banding ---------------- */
function updateRival(r,dt){
  if(r.finished){r.speed=lerp(r.speed,10,dt); }
  const gap=player.progress-r.progress;                     // + = rival behind player
  // asymmetric rubber-band: leaders ease off more than trailers speed up,
  // so a clean-driving player can genuinely cross the line first
  const band=gap>0?clamp(gap*0.0002,0,0.02):clamp(gap*0.0007,-0.105,0); // leaders ease off more
  let top=TOP_SPEED*(r.def.skill-0.015)*(1+band)*DIFF_RIVAL[difficulty]*(1+Math.max(0,player.lap-1)*0.01); // lap escalation
  if(r.boostT>0)top+=12;
  if(r.slowT>0)top*=0.5;
  if(rainT>0)top*=0.78;
  if(r.spinT>0){r.spinT-=dt;r.heading+=9*dt;r.speed=lerp(r.speed,2,1-Math.exp(-2.4*dt));}
  else{
    r.speed=lerp(r.speed,top,1-Math.exp(-(r.speed<top?0.55:1.6)*dt));
    // racing line: swing wide before corners, tuck in after; avoid the player a little
    r.aiPhase+=dt*0.22;
    let lat=Math.sin(r.aiPhase+r.def.skill*9)*3.4;
    const aheadS=r.s+16;
    const curve=Math.abs(((trackHeading(aheadS)-trackHeading(r.s)+Math.PI*3)%TAU)-Math.PI);
    lat+=clamp(curve*7,0,3.2)*(trackHeading(aheadS)>trackHeading(r.s)?-1:1)*0.4;
    const dx=player.pos.x-r.pos.x,dz=player.pos.z-r.pos.z;
    if(dx*dx+dz*dz<30)lat+= (r.lateral>player.lateral?2.2:-2.2);
    r.aiLat=lerp(r.aiLat,clamp(lat,-ROAD_HALF+1.4,ROAD_HALF-1.4),1-Math.exp(-1.4*dt));
    const target=new THREE.Vector3();
    trackPoint(r.s+11+r.speed*0.35,r.aiLat,target);
    const want=Math.atan2(target.x-r.pos.x,target.z-r.pos.z);
    r.heading=angLerp(r.heading,want,1-Math.exp(-3.4*dt));
    r.steerVis=clamp(((want-r.heading+Math.PI*3)%TAU)-Math.PI,-1,1);
    // rivals grab and use items too (but hoard them longer than the player)
    if(!r.item&&Math.random()<dt*0.028)r.item=ITEM_KEYS[Math.random()*ITEM_KEYS.length|0];
    if(r.item&&Math.random()<dt*0.06)useItem(r);
    if(Math.random()<dt*0.008)r.boostT=Math.max(r.boostT,0.7);  // occasional drift boost
  }
  r.boostT=Math.max(0,r.boostT-dt);r.shieldT=Math.max(0,r.shieldT-dt);r.slowT=Math.max(0,r.slowT-dt);
  r.pos.x+=Math.sin(r.heading)*r.speed*dt;
  r.pos.z+=Math.cos(r.heading)*r.speed*dt;
  if(r.boostT>0)emitBoostTrail(r);
  updateProgress(r,dt);
}
/* kart-vs-kart soft collision */
function kartCollisions(){
  nearMissCd=Math.max(0,nearMissCd-1/60);
  if(state==="race"&&nearMissCd<=0&&Math.abs(player.speed)>24){
    for(const o of racers.slice(1)){
      const dx=o.pos.x-player.pos.x,dz=o.pos.z-player.pos.z,d2=dx*dx+dz*dz;
      const ahead=dx*Math.sin(player.heading)+dz*Math.cos(player.heading);
      if(d2>5.3&&d2<13&&ahead>0){nearMissCd=2.5;score+=25;
        showToast(T().nearMiss);sfx.pickup();
        for(let k=0;k<10;k++)emit(sparks,player.pos.x,0.8,player.pos.z,
          (Math.random()-0.5)*7,2.6,(Math.random()-0.5)*7,0.45,0x7bf1d3);
        break;}
    }
  }
  for(let i=0;i<racers.length;i++)for(let j=i+1;j<racers.length;j++){
    const a=racers[i],b=racers[j];
    const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d2=dx*dx+dz*dz;
    if(d2>5.3||d2<0.0001)continue;
    const d=Math.sqrt(d2),push=(2.3-d)/2,nx=dx/d,nz=dz/d;
    a.pos.x-=nx*push;a.pos.z-=nz*push;b.pos.x+=nx*push;b.pos.z+=nz*push;
    const rel=(a.speed-b.speed);
    a.speed-=rel*0.22;b.speed+=rel*0.22;
    if(a.isPlayer||b.isPlayer){shake=Math.max(shake,0.32);sfx.bump();
      for(let k=0;k<8;k++)emit(sparks,(a.pos.x+b.pos.x)/2,0.7,(a.pos.z+b.pos.z)/2,
        (Math.random()-0.5)*6,2.4,(Math.random()-0.5)*6,0.4,0xffd166);}
  }
}

/* ---------------- itemSystem ---------------- */
function giveItem(r){
  const pos=rankOf(r);
  // trailing racers draw stronger items, leaders draw defensive ones
  const pool=pos<=2?["oil","shield","boost"]:pos<=5?ITEM_KEYS:["boost","magnet","rain","boost"];
  r.item=pool[Math.random()*pool.length|0];
  if(r.isPlayer){updateItemHUD();sfx.item();showToast(ITEM_DEFS[r.item].icon+" "+T().items[r.item]+" — "+T().useItem);}
}
function useItem(r){
  if(!r.item||state!=="race")return;
  const item=r.item;r.item=null;
  if(item==="boost"){r.boostT=Math.max(r.boostT,1.7);
    if(r.isPlayer){sfx.boost();shake=Math.max(shake,0.2);showToast("🚀 "+T().items.boost+"!");}}
  else if(item==="shield"){r.shieldT=9;
    if(r.isPlayer){sfx.shield();showToast(T().shieldOn);}}
  else if(item==="oil"){
    const back=new THREE.Vector3(r.pos.x-Math.sin(r.heading)*2.6,0.12,
      r.pos.z-Math.cos(r.heading)*2.6);
    dropOil(back,racers.indexOf(r));
    if(r.isPlayer)showToast("🛢 "+T().items.oil+"!");
  }
  else if(item==="magnet"){
    if(r.isPlayer){magnetT=7;showToast(T().magnetOn);sfx.shield();}
    else r.boostT=Math.max(r.boostT,1.1);
  }
  else if(item==="rain"){
    if(r.isPlayer){rainT=5.5;showToast(T().rainOn);showBanner("✉ ENVELOPE RAIN! ✉");
      racers.slice(1).forEach(o=>{if(o.shieldT<=0)o.slowT=Math.max(o.slowT,3.2);});
      for(let i=0;i<60;i++){const o=racers[1+(i%7)];
        emit(confetti,o.pos.x+(Math.random()-0.5)*7,7+Math.random()*4,o.pos.z+(Math.random()-0.5)*7,
          0,-3.5,0,1.7,0xfff3b0);}
      sfx.deliver();
    }else if(player.shieldT<=0&&rankOf(player)<rankOf(r)){
      player.slowT=Math.max(player.slowT,2.4);showToast("✉ "+r.def.name+" — "+T().items.rain+"!");
    }
  }
  if(r.isPlayer)updateItemHUD();
}
function updatePickups(dt){
  for(const b of itemBoxes){
    if(!b.active){b.respawn-=dt;if(b.respawn<=0)b.active=true;continue;}
    for(const r of racers){
      if(r.item)continue;
      const dx=r.pos.x-b.pos.x,dz=r.pos.z-b.pos.z;
      if(dx*dx+dz*dz<4.4){b.active=false;b.respawn=7;giveItem(r);
        for(let i=0;i<12;i++)emit(sparks,b.pos.x,1.2,b.pos.z,
          (Math.random()-0.5)*6,3.4,(Math.random()-0.5)*6,0.55,0xffd166);
        break;}
    }
  }
  for(const o of oilSlicks){
    if(!o.active)continue;
    o.life-=dt;if(o.life<=0){o.active=false;o.pos.y=-10;continue;}
    racers.forEach((r,i)=>{
      if(i===o.owner||r.spinT>0||Math.abs(r.speed)<7)return;
      const dx=r.pos.x-o.pos.x,dz=r.pos.z-o.pos.z;
      if(dx*dx+dz*dz<3.6){
        if(r.shieldT>0){r.shieldT=0;if(r.isPlayer)showToast("🫧 Shield blocked the oil!");}
        else{r.spinT=1.15;r.speed*=0.35;
          if(r.isPlayer){showToast(T().oilHit);sfx.spin();shake=Math.max(shake,0.4);}}
        o.active=false;o.pos.y=-10;
      }
    });
  }
}

/* ---------------- postalDelivery: parcel pickup + mailbox toss ---------------- */
function updatePostal(dt){
  const t=performance.now()*0.001;
  if(parcelPickup.active){
    parcelPickup.mesh.rotation.y+=dt*1.8;
    parcelPickup.mesh.position.y=0.85+Math.sin(t*3)*0.16;
    parcelPickup.ring.scale.setScalar(1+Math.sin(t*4)*0.12);
    let grabR=3.4;
    if(magnetT>0){ // magnet drags the parcel toward the kart
      const dx=player.pos.x-parcelPickup.pos.x,dz=player.pos.z-parcelPickup.pos.z;
      const d=Math.hypot(dx,dz);
      if(d<26&&d>0.1){parcelPickup.pos.x+=dx/d*dt*13;parcelPickup.pos.z+=dz/d*dt*13;
        parcelPickup.mesh.position.x=parcelPickup.pos.x;
        parcelPickup.mesh.position.z=parcelPickup.pos.z;
        parcelPickup.ring.position.x=parcelPickup.pos.x;
        parcelPickup.ring.position.z=parcelPickup.pos.z;}
      grabR=4.2;
    }
    const dx=player.pos.x-parcelPickup.pos.x,dz=player.pos.z-parcelPickup.pos.z;
    if(dx*dx+dz*dz<grabR*grabR&&!player.carrying){
      player.carrying=true;parcelPickup.active=false;
      parcelPickup.mesh.visible=false;parcelPickup.ring.visible=false;
      score+=50;showToast(T().parcelGot);sfx.parcel();updateObjective();
      for(let i=0;i<16;i++)emit(sparks,player.pos.x,1.4,player.pos.z,
        (Math.random()-0.5)*6,3.6,(Math.random()-0.5)*6,0.6,0xffd166);
    }
  }
  mailbox.arrow.position.y=6.2+Math.sin(t*3.4)*0.55;
  mailbox.arrow.rotation.y+=dt*2.2;
  mailbox.ring.scale.setScalar(1+Math.sin(t*4.4)*0.1);
  mailbox.group.visible=mailbox.ring.visible=mailbox.arrow.visible=delivered<3;
  if(player.carrying&&delivered<3){
    const dx=player.pos.x-mailbox.pos.x,dz=player.pos.z-mailbox.pos.z;
    if(dx*dx+dz*dz<46){ // toss the parcel into the mailbox while passing
      player.carrying=false;delivered++;
      const pay=[300,375,450][clamp(player.lap,1,3)-1];score+=pay; // later laps pay more
      player.boostT=Math.max(player.boostT,1.4);
      showToast(T().deliveredToast.replace("{n}",pay));sfx.deliver();shake=Math.max(shake,0.18);
      confettiBurst(mailbox.pos.x,3.4,mailbox.pos.z,90);
      updateObjective();
      if(delivered<3){spawnParcelForLap(player.lap);moveMailbox(player.lap+1);}
    }
  }
}
function rankOf(r){
  return 1+racers.filter(o=>o!==r&&o.progress>r.progress).length;
}

/* ---------------- hudUI ---------------- */
const ORD=["1st","2nd","3rd","4th","5th","6th","7th","8th"];
function showBanner(txt){$("banner").textContent=txt;bannerT=2.1;}
function showToast(txt){const el=$("toast");el.textContent=txt;el.style.opacity=1;toastT=2.4;}
function updateObjective(){
  $("objective").textContent=delivered>=3?T().objDone:(player.carrying?T().objCarry:T().objGrab);
}
function updateItemHUD(){
  if(player.item){$("itemIcon").textContent=ITEM_DEFS[player.item].icon;
    $("itemName").innerHTML=T().items[player.item]+"<br>"+T().useItem;}
  else{$("itemIcon").textContent="?";$("itemName").innerHTML=T().noItem;}
}
function applyLang(){
  const t=T();
  $("tagline").textContent=trackMode?t.tagline2:t.tagline;
  $("how1").innerHTML=t.how1;$("how2").innerHTML=t.how2;$("how3").innerHTML=t.how3;
  $("btnStart").textContent=t.start;$("btnAgain").textContent=t.again;
  $("btnResume").textContent=t.resume;$("btnRestart").textContent=t.restart;
  $("btnQuit").textContent=t.menu;$("btnQuit2").textContent=t.menu;
  $("controlsBar").textContent=t.controls;
  $("btnLang2").textContent=LANG==="en"?"🌐 Bahasa Indonesia":"🌐 English";
  updateItemHUD();updateObjective();
  $("btnDiff").textContent=T().diff[difficulty];
  $("btnTrack").textContent=T().track[trackMode];
  $("btnAssist").textContent=T().assist[assist?0:1];
  $("volSlider").value=audio.volume;
}
const mapCtx=$("minimap").getContext("2d");
function drawMinimap(){
  const g=mapCtx,W=300,H=236;g.clearRect(0,0,W,H);
  const px=x=>(x+132)/264*W, pz=z=>(z+132)/264*H;
  g.beginPath();
  for(let i=0;i<=SAMPLES;i+=12){const p=splinePts[i%SAMPLES];
    i===0?g.moveTo(px(p.x),pz(p.z)):g.lineTo(px(p.x),pz(p.z));}
  g.closePath();
  g.strokeStyle="rgba(255,209,102,.95)";g.lineWidth=13;g.lineJoin="round";g.stroke();
  g.strokeStyle="#3d3f4d";g.lineWidth=9;g.stroke();
  if(delivered<3){g.fillStyle="#ffd166";g.beginPath();
    g.arc(px(mailbox.pos.x),pz(mailbox.pos.z),8,0,TAU);g.fill();
    g.fillStyle="#7a2d12";g.font="900 11px sans-serif";g.textAlign="center";
    g.fillText("✉",px(mailbox.pos.x),pz(mailbox.pos.z)+4);}
  if(parcelPickup.active){g.fillStyle="#ff9f1c";g.beginPath();
    g.arc(px(parcelPickup.pos.x),pz(parcelPickup.pos.z),6,0,TAU);g.fill();}
  for(const r of racers){
    g.beginPath();g.arc(px(r.pos.x),pz(r.pos.z),r.isPlayer?8:6,0,TAU);
    g.fillStyle="#"+new THREE.Color(r.def.body).getHexString();g.fill();
    g.lineWidth=2.5;g.strokeStyle=r.isPlayer?"#fff":"rgba(0,0,0,.5)";g.stroke();
  }
}
let hudTick=0;
function updateHUD(dt){
  hudTick+=dt; if(hudTick<0.05&&state==="race")return; hudTick=0;
  $("lapText").textContent=T().lap+" "+clamp(player.lap,1,TOTAL_LAPS)+"/"+TOTAL_LAPS;
  $("timeText").textContent="⏱ "+fmtTime(raceTime);
  $("bestText").textContent=bestTime?"★ "+T().best+" "+fmtTime(bestTime):"";
  $("posText").textContent=ORD[rankOf(player)-1]+" / 8";
  $("scoreText").textContent="★ "+score+" "+T().pts;
  $("parcelText").textContent="📦 "+delivered+"/3 "+T().delivered+(player.carrying?" · 🎒":"");
  $("speedText").innerHTML=Math.round(Math.abs(player.speed)*3.6)+" <small>km/h</small>";
  $("boostFill").style.width=(player.drift!==0?clamp(player.driftCharge/1.5,0,1)*100
    :(player.boostT>0?100:0))+"%";
  drawMinimap();
  const hd=((player.heading-trackHeading(player.s)+Math.PI*3)%TAU)-Math.PI;
  if(state==="race"&&Math.abs(hd)>2.4&&Math.abs(player.speed)>6)showToast(T().wrongWay);
  $("controlsBar").style.opacity=(state==="race"&&raceTime>7)?0:1; // declutter after learning
}

/* ---------------- camera ---------------- */
const camPos=new THREE.Vector3(0,26,60),camLook=new THREE.Vector3();
function updateCamera(dt){
  if(CAM==="top"){
    camera.position.set(player.pos.x,95,player.pos.z+0.01);
    camera.lookAt(player.pos.x,0,player.pos.z);return;
  }
  if(CAM==="side"){
    const side=new THREE.Vector3(Math.cos(player.heading),0,-Math.sin(player.heading));
    camera.position.copy(player.pos).addScaledVector(side,26).add(new THREE.Vector3(0,5.5,0));
    camera.lookAt(player.pos.x,1.6,player.pos.z);return;
  }
  if(state==="menu"){
    menuOrbit+=dt*0.07;
    const c=new THREE.Vector3();trackPoint(2,0,c);
    camera.position.set(c.x+Math.cos(menuOrbit)*34,13+Math.sin(menuOrbit*0.7)*3,c.z+Math.sin(menuOrbit)*34);
    camera.lookAt(c.x,2,c.z);return;
  }
  const back=11.5+Math.abs(player.speed)*0.09;
  const want=new THREE.Vector3(
    player.pos.x-Math.sin(player.heading)*back,
    5.4+Math.abs(player.speed)*0.03,
    player.pos.z-Math.cos(player.heading)*back);
  camPos.lerp(want,1-Math.exp(-(state==="countdown"?2.2:5.2)*dt));
  camera.position.copy(camPos);
  if(shake>0){camera.position.x+=(Math.random()-0.5)*shake;
    camera.position.y+=(Math.random()-0.5)*shake*0.7;shake=Math.max(0,shake-dt*1.6);}
  camLook.set(player.pos.x+Math.sin(player.heading)*9,1.7,
              player.pos.z+Math.cos(player.heading)*9);
  camera.lookAt(camLook);
  camera.fov=lerp(camera.fov,player.boostT>0?70:62,1-Math.exp(-4*dt));
  camera.updateProjectionMatrix();
  sun.position.set(player.pos.x-90,70,player.pos.z-60);
  sun.target.position.copy(player.pos);
}

/* ---------------- race flow ---------------- */
function startRace(){
  audioInit();resetRace();
  document.body.classList.remove("inmenu");
  $("menu").classList.add("hidden");$("finishMenu").classList.add("hidden");
  $("pauseMenu").classList.add("hidden");$("countdown").classList.remove("hidden");
  state="countdown";countT=3.6;
  // snap camera behind the player on the grid
  camPos.set(player.pos.x-Math.sin(player.heading)*13,6,
             player.pos.z-Math.cos(player.heading)*13);
  showBanner("");
}
function finishRace(){
  state="finish";
  const pos=rankOf(player);
  const posBonus=[1000,700,500,350,250,180,120,80][pos-1];
  score=Math.round((score+posBonus+delivered*150)*DIFF_SCORE[difficulty]);
  champPts+=score;champRaces++;
  localStorage.setItem("ppgp_champ",String(champPts));localStorage.setItem("ppgp_races",String(champRaces));
  let newBest=false;
  if(!bestTime||raceTime<bestTime){bestTime=raceTime;newBest=true;
    localStorage.setItem("ppgp_best",String(bestTime));}
  $("finishTitle").textContent=(pos===1?"🏆 ":"🏁 ")+T().finish+" "+ORD[pos-1]+"!";
  $("finishStats").innerHTML=
    "⏱ "+T().time+" <b>"+fmtTime(raceTime)+"</b>"+(newBest?"<br>"+T().newBest:"")+
    "<br>📦 "+delivered+"/3 "+T().delivered+
    "<br>★ "+score+" "+T().pts+" · "+T().diff[difficulty]+" · "+T().track[trackMode]+"<br>🏅 "+T().best+" "+fmtTime(bestTime)+"<br>🏆 "+T().champ+": "+champPts+" ("+T().raceNo+" "+champRaces+")";
  $("finishMenu").classList.remove("hidden");
  sfx.fanfare();
  confettiBurst(player.pos.x,6,player.pos.z,260);
  updateHUD(1);
}
function togglePause(){
  if(state==="race"){state="paused";$("pauseMenu").classList.remove("hidden");}
  else if(state==="paused"){state="race";$("pauseMenu").classList.add("hidden");audioInit();}
}
function toMenu(){
  state="menu";resetRace();
  document.body.classList.add("inmenu");
  $("pauseMenu").classList.add("hidden");$("finishMenu").classList.add("hidden");
  $("countdown").classList.add("hidden");$("menu").classList.remove("hidden");
  showBanner("");
}
$("btnStart").onclick=startRace;
$("btnAgain").onclick=startRace;
$("btnResume").onclick=togglePause;
$("btnRestart").onclick=startRace;
$("btnQuit").onclick=toMenu;
$("btnQuit2").onclick=toMenu;
$("btnPause").onclick=()=>{audioInit();togglePause();};
$("btnMute").onclick=()=>{audioInit();setMuted(!audio.muted);};
$("btnMute2").onclick=()=>{audioInit();setMuted(!audio.muted);};
$("btnDiff").onclick=()=>{difficulty=(difficulty+1)%3;localStorage.setItem("ppgp_diff",String(difficulty));
  $("btnDiff").textContent=T().diff[difficulty];audioInit();sfx.item();};
$("btnTrack").onclick=()=>{trackMode=trackMode?0:1;localStorage.setItem("ppgp_track",String(trackMode));
  resetRace();applyLang();audioInit();sfx.item();};
$("btnAssist").onclick=()=>{assist=!assist;localStorage.setItem("ppgp_assist",assist?"1":"0");
  applyLang();audioInit();sfx.item();};
$("volSlider").addEventListener("input",e=>{audio.volume=parseFloat(e.target.value);
  localStorage.setItem("ppgp_vol",String(audio.volume));audioInit();
  if(audio.master&&!audio.muted)audio.master.gain.value=0.55*audio.volume;});
const flipLang=()=>{LANG=LANG==="en"?"id":"en";localStorage.setItem("ppgp_lang",LANG);applyLang();};
$("btnLang").onclick=flipLang; $("btnLang2").onclick=flipLang;
$("btnFull").onclick=async()=>{
  try{
    if(document.fullscreenElement){await document.exitFullscreen();}
    else{await document.documentElement.requestFullscreen();
      if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock("landscape").catch(()=>{});}
  }catch(e){/* fullscreen/orientation unsupported: game continues windowed */}
};
$("itemSlot").parentElement.style.pointerEvents="auto";
$("itemSlot").style.cursor="pointer";
$("itemSlot").onclick=()=>{audioInit();if(state==="race")useItem(player);};
canvas.addEventListener("pointerdown",()=>audioInit());

/* ---------------- autopilot (playtest / demo) ---------------- */
function autopilotInput(){
  // steer toward a point ahead on the racing line; detour for parcel/mailbox
  let targetS=player.s+13+Math.abs(player.speed)*0.4, lat=0;
  if(parcelPickup.active&&!player.carrying){
    const ds=((parcelPickup.s-player.s)%TRACK_LEN+TRACK_LEN)%TRACK_LEN;
    if(ds<70){targetS=player.s+Math.max(8,ds);lat=parcelPickup.pos.distanceTo(player.pos)<40?
      nearestS(parcelPickup.pos,player.idx).lateral:0;}
  }
  const target=new THREE.Vector3();trackPoint(targetS,lat,target);
  if(player.carrying&&delivered<3){
    const dx=mailbox.pos.x-player.pos.x,dz=mailbox.pos.z-player.pos.z;
    if(dx*dx+dz*dz<1600)target.copy(mailbox.pos);
  }
  const want=Math.atan2(target.x-player.pos.x,target.z-player.pos.z);
  let diff=((want-player.heading+Math.PI*3)%TAU)-Math.PI;
  const curve=Math.abs(((trackHeading(player.s+34)-trackHeading(player.s)+Math.PI*3)%TAU)-Math.PI);
  return {gas:1,brake:curve>1.3&&player.speed>26?1:0,
    steer:clamp(diff*2.6,-1,1),drift:Math.abs(diff)>0.42&&player.speed>16?1:0};
}

/* ---------------- per-frame simulation ---------------- */
function simulate(dt){
  if(state==="countdown"){
    const before=Math.ceil(countT);
    countT-=dt;
    const after=Math.ceil(countT);
    if(after!==before&&after>0&&after<=3){sfx.count();}
    [0,1,2].forEach(i=>{
      const lamp=$("lamp"+i);
      lamp.className="lamp"+(countT<=0?" green":(countT<3-i?" red":""));
    });
    showBanner(countT>0?String(clamp(Math.ceil(countT),1,3)):"");
    bannerT=0.2;
    racers.forEach(r=>{r.mesh.userData.axleF.rotation.x+=dt*2;});
    if(countT<=0){
      state="race";$("countdown").classList.add("hidden");
      showBanner(T().go);sfx.go();
      racers.forEach(r=>r.speed=6);           // launch off the grid
      player.boostT=0.7;                      // good-start bonus
    }
    return;
  }
  if(state!=="race"&&state!=="finish")return;
  if(state==="race")raceTime+=dt;
  magnetT=Math.max(0,magnetT-dt);rainT=Math.max(0,rainT-dt);
  const input=state==="race"?(AUTO?autopilotInput():readInput())
                            :autopilotInput();
  if(AUTO&&state==="race"&&player.item&&Math.random()<dt*0.25)useItem(player);
  updatePlayer(dt,input);
  racers.slice(1).forEach(r=>updateRival(r,dt));
  kartCollisions();
  updatePickups(dt);
  updatePostal(dt);
  racers.forEach(r=>syncKartMesh(r,dt));
}
function syncInstances(t){
  itemBoxes.forEach((b,i)=>{
    dummy.position.copy(b.pos);
    dummy.position.y=b.active?1.25+Math.sin(t*2.6+b.phase)*0.22:-20;
    dummy.rotation.set(0,t*1.9+b.phase,0);
    const s=b.active?1:0.001;dummy.scale.set(s,s,s);
    dummy.updateMatrix();itemBoxes.inst.setMatrixAt(i,dummy.matrix);
  });
  itemBoxes.inst.instanceMatrix.needsUpdate=true;
  oilSlicks.forEach((o,i)=>{
    dummy.position.copy(o.pos);
    dummy.rotation.set(-Math.PI/2,0,i*1.7);
    const s=o.active?1:0.001;dummy.scale.set(s,s,s);
    dummy.updateMatrix();oilSlicks.inst.setMatrixAt(i,dummy.matrix);
  });
  oilSlicks.inst.instanceMatrix.needsUpdate=true;
}

/* ---------------- deterministic screenshot staging ---------------- */
function stageShot(kind){
  bestTime=76.4;champPts=0;champRaces=0;
  resetRace();
  $("menu").classList.add("hidden");
  const put=(r,s,lat,speed)=>{trackPoint(s,lat,r.pos);r.heading=trackHeading(s);
    r.speed=speed;r.s=((s%TRACK_LEN)+TRACK_LEN)%TRACK_LEN;
    r.idx=Math.round(r.s/TRACK_LEN*SAMPLES)%SAMPLES;r.lateral=lat;
    r.progress=s;syncKartMesh(r,0);};
  if(kind==="grid"){
    state="countdown";countT=2.4;
    $("countdown").classList.remove("hidden");
    [0,1,2].forEach(i=>$("lamp"+i).className="lamp"+(i<2?" red":""));
    showBanner("2");bannerT=99;
    camPos.set(player.pos.x-Math.sin(player.heading)*15,7.5,
               player.pos.z-Math.cos(player.heading)*15);
    camera.position.copy(camPos);
    camera.lookAt(player.pos.x+Math.sin(player.heading)*16,2.2,
                  player.pos.z+Math.cos(player.heading)*16);
    confettiBurst(player.pos.x,7,player.pos.z,120);
  }else if(kind==="race"){
    state="race";raceTime=47.82;score=1240;delivered=1;
    player.lap=2;player.carrying=true;player.item="boost";player.boostT=1.2;
    const s0=TRACK_LEN*0.335;
    put(player,s0,-1.4,31);
    put(racers[1],s0+17,2.2,29);put(racers[2],s0+9,-3.6,28);
    put(racers[3],s0-12,2.8,27);put(racers[4],s0+30,-1,28);
    put(racers[5],s0-24,-2.6,26);put(racers[6],s0+44,3,27);put(racers[7],s0-38,1.2,25);
    player.progress=s0+TRACK_LEN;racers[1].progress=s0+17+TRACK_LEN;
    racers[2].progress=s0+9+TRACK_LEN;
    const behind=[-12,-24,-38,-52,-66];
    for(let i=3;i<8;i++)racers[i].progress=s0+behind[i-3]+TRACK_LEN;
    spawnParcelForLap(2);parcelPickup.active=false;
    parcelPickup.mesh.visible=false;parcelPickup.ring.visible=false;
    moveMailbox(2);updateItemHUD();updateObjective();
    rainT=4;showBanner("✉ ENVELOPE RAIN! ✉");bannerT=99;
    for(let i=0;i<90;i++){const o=racers[1+(i%7)];
      emit(confetti,o.pos.x+(Math.random()-0.5)*9,2+Math.random()*8,
        o.pos.z+(Math.random()-0.5)*9,0,-4.2,0,2.4,i%2?0xfff3b0:0xffffff);}
    for(let i=0;i<26;i++)emitBoostTrail(player);
    camPos.set(player.pos.x-Math.sin(player.heading)*12.5,5.6,
               player.pos.z-Math.cos(player.heading)*12.5);
  }else if(kind==="item"){
    state="race";raceTime=24.18;score=640;delivered=0;
    player.lap=1;player.carrying=true;player.item="shield";
    const s0=itemRows[1]-15;
    put(player,s0,0.8,27);
    player.drift=1;player.driftCharge=1.8;player.heading+=0.34;
    put(racers[1],s0+13,-3,26);put(racers[2],s0-15,3.2,25);
    put(racers[3],s0+27,1.6,26);put(racers[4],s0-30,-2,24);
    put(racers[5],s0+42,-3.4,25);put(racers[6],s0-46,2,23);put(racers[7],s0+58,0,24);
    mailbox.s=itemRows[1]+21;mailbox.lat=ROAD_HALF+2.6;
    trackPoint(mailbox.s,mailbox.lat,mailbox.pos);
    mailbox.group.position.copy(mailbox.pos);
    mailbox.group.rotation.y=trackHeading(mailbox.s)+Math.PI;
    mailbox.ring.position.set(mailbox.pos.x,0.16,mailbox.pos.z);
    mailbox.arrow.position.set(mailbox.pos.x,6.6,mailbox.pos.z);
    spawnParcelForLap(1);parcelPickup.active=false;
    parcelPickup.mesh.visible=false;parcelPickup.ring.visible=false;
    updateItemHUD();updateObjective();
    showToast("🔥 DRIFT BOOST CHARGED!");toastT=99;
    for(let i=0;i<40;i++)emit(sparks,
      player.pos.x-Math.sin(player.heading)*1+(Math.random()-0.5)*2,0.35,
      player.pos.z-Math.cos(player.heading)*1+(Math.random()-0.5)*2,
      -Math.sin(player.heading)*4,2+Math.random()*2.4,-Math.cos(player.heading)*4,
      0.8,[0x7bf1d3,0xffd166,0xff9f1c][i%3]);
    camPos.set(player.pos.x-Math.sin(player.heading)*12,5.2,
               player.pos.z-Math.cos(player.heading)*12);
  }else if(kind==="finish"){
    state="race";raceTime=78.36;score=2130;delivered=3;
    player.lap=3;player.carrying=false;
    put(player,-3,-3.6,29);
    put(racers[1],-26,2.6,27);put(racers[2],-34,-3,26);put(racers[3],-44,1.4,25);
    put(racers[4],-55,-1.8,24);put(racers[5],-66,3.2,23);
    put(racers[6],-78,-2.6,22);put(racers[7],-90,0.6,21);
    player.progress=TRACK_LEN*3-4;
    for(let i=1;i<8;i++)racers[i].progress=TRACK_LEN*3-4-i*9;
    parcelPickup.active=false;parcelPickup.mesh.visible=false;parcelPickup.ring.visible=false;
    updateObjective();
    camPos.set(player.pos.x-Math.sin(player.heading)*13,6,
               player.pos.z-Math.cos(player.heading)*13);
    shotLookLat=9.5; // frame the kart clear of the results panel
    finishRace();
    for(let i=0;i<5;i++)confettiBurst(player.pos.x+(i-2)*4,7,player.pos.z+(i%2)*4,110);
  }
  updateHUD(1);drawMinimap();
}

/* ---------------- main loop ---------------- */
let lastT=performance.now(),simTime=0,shotLookLat=0,fpsEMA=60,fpsTick=0;
function frame(now){
  requestAnimationFrame(frame);
  let dt=Math.min(0.05,(now-lastT)/1000);lastT=now;
  if(state!=="paused"){
    simTime+=dt;
    if(SHOT){ // staged scenes: gentle idle motion only, keep composition
      racers.forEach(r=>syncKartMesh(r,dt));
      updateParticles(sparks,dt);updateParticles(trail,dt);updateParticles(confetti,dt);
      mailbox.arrow.rotation.y+=dt*2.2;
      mailbox.arrow.position.y=6.2+Math.sin(simTime*3.4)*0.55;
      if(player.boostT>0)emitBoostTrail(player);
    }else{
      simulate(dt);
      updateParticles(sparks,dt);updateParticles(trail,dt);updateParticles(confetti,dt);
    }
    world.userData.water.material.map.offset.set(simTime*0.006,simTime*0.004);
    world.userData.beam.rotation.y=simTime*0.5;
    if(world.userData.gulls)for(const grp of world.userData.gulls){
      const u=grp.userData,a=simTime*u.speed+u.phase;
      grp.position.set(u.cx+Math.cos(a)*u.r,u.h+Math.sin(simTime*0.9+u.phase)*1.6,
        u.cz+Math.sin(a)*u.r);
      grp.rotation.y=-a;
      const flap=Math.sin(simTime*7+u.phase*3)*0.55;
      u.wingL.rotation.z=flap;u.wingR.rotation.z=-flap;
    }
    if(rainT>0&&state==="race"){ // Envelope Rain: a visible blizzard over rivals
      for(let i=0;i<12;i++){
        const o=racers[1+((Math.random()*7)|0)];
        emit(confetti,o.pos.x+(Math.random()-0.5)*9,8+Math.random()*4,
          o.pos.z+(Math.random()-0.5)*9,(Math.random()-0.5)*2,-4.2,
          (Math.random()-0.5)*2,1.9,Math.random()<0.6?0xfff3b0:0xffffff);
      }
    }
    if(world.userData.banner)world.userData.banner.rotation.x=Math.sin(simTime*1.6)*0.045;
    syncInstances(simTime);
    if(bannerT>0){bannerT-=dt;if(bannerT<=0)$("banner").textContent="";}
    if(toastT>0){toastT-=dt;if(toastT<=0)$("toast").style.opacity=0;}
    updateCamera(SHOT?0.016:dt);
    if(SHOT&&CAM==="")camera.position.copy(camPos),
      camera.lookAt(player.pos.x+Math.sin(player.heading)*10+Math.cos(player.heading)*shotLookLat,1.8,
                    player.pos.z+Math.cos(player.heading)*10-Math.sin(player.heading)*shotLookLat);
    updateHUD(dt);
    audioUpdate(dt,player.speed/TOP_SPEED,state==="race");
  }
  renderer.render(scene,camera);
  fpsEMA=fpsEMA*0.95+(dt>0?1/Math.max(dt,0.001):60)*0.05;
  if(++fpsTick>110){fpsTick=0; // adaptive quality: react in ~2s, protect weak phones
    if(fpsEMA<50&&pixelCap>0.75){pixelCap=Math.max(0.75,pixelCap-0.25);renderer.setPixelRatio(pixelCap);resize();}
    if(fpsEMA<34&&sun.castShadow)sun.castShadow=false; // blob shadows remain
    else if(fpsEMA>57&&pixelCap<Math.min(devicePixelRatio||1,1.6)){pixelCap+=0.15;renderer.setPixelRatio(pixelCap);resize();}}
  window.__ppgp={state,errors:ERRORS,rank:rankOf(player),lap:player.lap,
    delivered,score,raceTime,pos:player.pos.toArray(),fps:Math.round(fpsEMA),
    pixelRatio:pixelCap,bootMs:Math.round(performance.now()-bootT),
    difficulty,trackMode,assist,champPts,champRaces,
    audio:{on:!!audio.ctx,muted:audio.muted,volume:audio.volume},
    tris:renderer.info.render.triangles,calls:renderer.info.render.calls};
}

/* ---------------- boot ---------------- */
resetRace();
applyLang();
document.body.classList.add("inmenu");
if(SHOT){document.body.classList.remove("inmenu");stageShot(SHOT);}
else if(AUTO&&!TEST)startRace();
requestAnimationFrame(frame);

if(TEST){
  // headless playtest: fast-forward a full autopilot race in fixed steps
  startRace();state="race";$("countdown").classList.add("hidden");
  racers.forEach(r=>r.speed=8);
  let steps=0,driftSeen=0,itemSeen=0,maxSpeed=0;
  const dt=1/30;
  while(state==="race"&&steps<30*420){
    simulate(dt);steps++;
    if(player.drift!==0)driftSeen++;
    if(player.item)itemSeen++;
    maxSpeed=Math.max(maxSpeed,player.speed);
    if(steps%10===0)racers.forEach(r=>syncKartMesh(r,dt));
  }
  syncInstances(simTime);updateCamera(0.016);updateHUD(1);
  renderer.render(scene,camera);
  // HUD overlap audit on the live layout
  const ids=["hudLap","hudPos","objective","topBtns","hudMap","hudSpeed","controlsBar"];
  const boxes=ids.map(id=>{const el=$(id),r=el.getBoundingClientRect();
    return {id,x:r.x,y:r.y,w:r.width,h:r.height,
      vis:getComputedStyle(el).display!=="none"&&r.width>0};}).filter(b=>b.vis);
  let overlap=0;const pairs=[];
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const a=boxes[i],b=boxes[j];
    const ox=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
    const oy=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
    if(ox*oy>0){overlap+=ox*oy;pairs.push(a.id+"x"+b.id+":"+Math.round(ox*oy));}
  }
  audioInit();sfx.deliver();sfx.fanfare();
  const pauseBefore=state;state="race";togglePause();const pauseWorks=state==="paused";
  togglePause();const resumeWorks=state==="race";state=pauseBefore;
  localStorage.setItem("ppgp_selftest","ok");
  const saveWorks=localStorage.getItem("ppgp_selftest")==="ok"&&champRaces>0;
  const out={finished:state==="finish",state,steps,raceTime:+raceTime.toFixed(2),
    pauseWorks,resumeWorks,saveWorks,difficulty,trackMode,assist,champPts,champRaces,
    audioOn:!!audio.ctx,audioState:audio.ctx?audio.ctx.state:"none",
    rank:rankOf(player),lap:player.lap,delivered,score,
    driftFrames:driftSeen,itemFrames:itemSeen,maxSpeed:+maxSpeed.toFixed(1),
    tris:renderer.info.render.triangles,calls:renderer.info.render.calls,
    overlapPx:Math.round(overlap),overlapPairs:pairs,errors:ERRORS,
    viewport:[innerWidth,innerHeight]};
  const el=$("testout");el.classList.remove("hidden");
  el.textContent="TESTOUT "+JSON.stringify(out);
  window.__testout=out;
  setTimeout(()=>{try{const buf=new Uint8Array(audio.analyser.frequencyBinCount);
    audio.analyser.getByteTimeDomainData(buf);
    let sum=0;for(const v of buf)sum+=(v-128)*(v-128);
    out.audioRMS=+Math.sqrt(sum/buf.length).toFixed(2);
    out.audioState=audio.ctx.state;}catch(e){out.audioRMS=-1;}
    el.textContent="TESTOUT "+JSON.stringify(out);},600);
}
