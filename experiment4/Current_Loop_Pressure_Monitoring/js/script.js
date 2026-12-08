/* ================= state ================= */
const S={
  mode:'rtd',
  tTrue:25, tProbe:25, filt:10, buf:[], noise:false, tPhase:0,
  prCmd:2.5, prMeas:2.5, hyst:false, hystT:0, fault:0, // 0 none 1 open 2 short
  cond:0, vf:0, vG:0, vRms:0, vPk:0, vOff:null, vBuf:[], vPhase:0, impT:0,
};
const rtdTrace=[], prTrace=[], vibTrace=[];
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ================= three.js ================= */
const canvas=$('canvas3d');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x06141f);
scene.fog=new THREE.Fog(0x06141f,18,42);
const camera=new THREE.PerspectiveCamera(46,2,.1,100);

const orbit={theta:.55,phi:1.1,r:11,target:new THREE.Vector3(0,1.8,0)};
function applyCam(){const t=orbit.target;
  camera.position.set(
    t.x+orbit.r*Math.sin(orbit.phi)*Math.sin(orbit.theta),
    t.y+orbit.r*Math.cos(orbit.phi),
    t.z+orbit.r*Math.sin(orbit.phi)*Math.cos(orbit.theta));
  camera.lookAt(t)}
let drag=false,px=0,py=0,pinch=0;
canvas.addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;
  orbit.theta-=(e.clientX-px)*.008;
  orbit.phi=clamp(orbit.phi-(e.clientY-py)*.006,.35,1.45);
  px=e.clientX;py=e.clientY});
addEventListener('pointerup',()=>drag=false);
canvas.addEventListener('wheel',e=>{e.preventDefault();
  orbit.r=clamp(orbit.r+e.deltaY*.01,5,22)},{passive:false});
canvas.addEventListener('touchstart',e=>{if(e.touches.length===2){drag=false;
  pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)}},{passive:true});
canvas.addEventListener('touchmove',e=>{if(e.touches.length===2){e.preventDefault();
  const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  orbit.r=clamp(orbit.r-(d-pinch)*.02,5,22);pinch=d}},{passive:false});

scene.add(new THREE.AmbientLight(0x33404f,.9));
const key=new THREE.DirectionalLight(0xfff0dd,1.05);
key.position.set(6,10,5);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
key.shadow.camera.left=-10;key.shadow.camera.right=10;
key.shadow.camera.top=10;key.shadow.camera.bottom=-10;scene.add(key);
const fill=new THREE.PointLight(0x5b8cff,.5,30);fill.position.set(-7,6,-4);scene.add(fill);
const spot=new THREE.SpotLight(0xffe2b0,1.1,20,.6,.5);
spot.position.set(0,7.5,1.5);spot.target.position.set(0,1.5,0);scene.add(spot,spot.target);

const M={
  steel:new THREE.MeshStandardMaterial({color:0x8b98a6,metalness:.75,roughness:.35}),
  darkMetal:new THREE.MeshStandardMaterial({color:0x2b333d,metalness:.6,roughness:.5}),
  engine:new THREE.MeshStandardMaterial({color:0x33502f,metalness:.45,roughness:.55}),
  pump:new THREE.MeshStandardMaterial({color:0x27424e,metalness:.5,roughness:.5}),
  pipe:new THREE.MeshStandardMaterial({color:0x51606f,metalness:.7,roughness:.4}),
  wood:new THREE.MeshStandardMaterial({color:0x6b4a2f,roughness:.85}),
  woodTop:new THREE.MeshStandardMaterial({color:0x7d5a3a,roughness:.8}),
  dial:new THREE.MeshStandardMaterial({color:0xe9e4d4,roughness:.9}),
  needle:new THREE.MeshStandardMaterial({color:0xcc2222,roughness:.4}),
  brass:new THREE.MeshStandardMaterial({color:0xc9a24b,metalness:.85,roughness:.3}),
  black:new THREE.MeshStandardMaterial({color:0x14181d,roughness:.6}),
  ledOn:new THREE.MeshBasicMaterial({color:0x5df08d}),
  ledOff:new THREE.MeshBasicMaterial({color:0x1d2a22}),
  ledRed:new THREE.MeshBasicMaterial({color:0xff5a5a}),
  wireR:new THREE.MeshStandardMaterial({color:0xb03030,roughness:.6}),
  wireB:new THREE.MeshStandardMaterial({color:0x2f5fb0,roughness:.6}),
  wireY:new THREE.MeshStandardMaterial({color:0xc9a227,roughness:.6}),
  floor:new THREE.MeshStandardMaterial({color:0x10161d,roughness:.95}),
  coolant:new THREE.MeshStandardMaterial({color:0x2a7ec4,transparent:true,opacity:.85,roughness:.2}),
  probe:new THREE.MeshStandardMaterial({color:0xd8dee6,metalness:.9,roughness:.25}),
};
function mesh(g,m,x=0,y=0,z=0,shadow=true){const o=new THREE.Mesh(g,m);
  o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;return o}

/* floor + bench */
scene.add(mesh(new THREE.PlaneGeometry(60,60),M.floor,0,0,0,false).rotateX(-Math.PI/2));
const bench=new THREE.Group();
bench.add(mesh(new THREE.BoxGeometry(14,.28,5.4),M.woodTop,0,1.1,0));
[[-6.5,-2.3],[6.5,-2.3],[-6.5,2.3],[6.5,2.3]].forEach(([x,z])=>
  bench.add(mesh(new THREE.BoxGeometry(.28,1.1,.28),M.darkMetal,x,.55,z)));
bench.add(mesh(new THREE.BoxGeometry(13.4,.14,4.8),M.wood,0,.5,0));
scene.add(bench);
scene.add(mesh(new THREE.BoxGeometry(14,2.2,.18),M.darkMetal,0,2.4,-2.6));

/* ---------- Station A: engine block + coolant pipe + RTD (left) ---------- */
const rtdSt=new THREE.Group(); rtdSt.position.set(-4.6,1.24,0.2); scene.add(rtdSt);
/* engine block */
const engBlock=new THREE.Group(); rtdSt.add(engBlock);
engBlock.add(mesh(new THREE.BoxGeometry(2.2,1.5,1.5),M.engine,0,.75,0));
engBlock.add(mesh(new THREE.BoxGeometry(2.3,.25,1.6),M.darkMetal,0,1.62,0));
for(let i=0;i<4;i++)
  engBlock.add(mesh(new THREE.CylinderGeometry(.14,.14,.3,14),M.steel,-.75+i*.5,1.85,0));
/* coolant pipe out of engine */
const pipe=mesh(new THREE.CylinderGeometry(.16,.16,2.6,18),M.pipe,1.9,1.1,0);
pipe.rotation.z=Math.PI/2; rtdSt.add(pipe);
rtdSt.add(mesh(new THREE.TorusGeometry(.16,.07,10,20),M.pipe,3.15,1.1,0).rotateY(Math.PI/2));
const pipeUp=mesh(new THREE.CylinderGeometry(.16,.16,1,18),M.pipe,3.15,.65,0);rtdSt.add(pipeUp);
/* sight-glass with coolant colour */
const sight=mesh(new THREE.CylinderGeometry(.19,.19,.5,18),M.coolant,1.2,1.1,0);
sight.rotation.z=Math.PI/2; rtdSt.add(sight);
/* RTD probe screwed into pipe (thermowell) */
const rtdProbe=new THREE.Group(); rtdProbe.position.set(2.3,1.28,0); rtdSt.add(rtdProbe);
rtdProbe.add(mesh(new THREE.CylinderGeometry(.09,.09,.28,10),M.brass,0,.1,0));
rtdProbe.add(mesh(new THREE.CylinderGeometry(.05,.05,.6,10),M.probe,0,.5,0));
rtdProbe.add(mesh(new THREE.BoxGeometry(.3,.24,.3),M.black,0,.9,0));
const rtdLed=mesh(new THREE.SphereGeometry(.04,8,8),M.ledOn,0,1.06,.1,false);rtdProbe.add(rtdLed);
/* heat shimmer glow under engine */
const heatGlow=new THREE.PointLight(0xff5522,0,6);heatGlow.position.set(-4.6,2.2,.2);scene.add(heatGlow);

/* ---------- Station B: ballast pump + gauge + transducer (center) ---------- */
const prSt=new THREE.Group(); prSt.position.set(0.4,1.24,0.2); scene.add(prSt);
prSt.add(mesh(new THREE.CylinderGeometry(.55,.55,.9,24),M.pump,0,.45,0));
prSt.add(mesh(new THREE.CylinderGeometry(.35,.35,.6,20),M.darkMetal,-.7,.45,0).rotateZ(Math.PI/2));
prSt.add(mesh(new THREE.BoxGeometry(1.6,.16,1.1),M.steel,0,.08,0));
/* discharge pipe up */
const dpipe=mesh(new THREE.CylinderGeometry(.13,.13,1.4,16),M.pipe,0,1.6,0);prSt.add(dpipe);
prSt.add(mesh(new THREE.TorusGeometry(.13,.06,10,20),M.pipe,0,2.3,0));
/* analog pressure gauge */
const gauge=new THREE.Group(); gauge.position.set(.75,2.3,0); prSt.add(gauge);
gauge.add(mesh(new THREE.CylinderGeometry(.45,.45,.16,28),M.darkMetal).rotateX(Math.PI/2));
gauge.add(mesh(new THREE.CylinderGeometry(.38,.38,.05,28),M.dial,0,0,.08).rotateX(Math.PI/2));
for(let i=0;i<=10;i++){const a=(-.75-i*.15)*Math.PI;
  gauge.add(mesh(new THREE.BoxGeometry(.02,.07,.02),M.black,
    Math.cos(a)*.31,Math.sin(a)*.31,.12,false).rotateZ(a+Math.PI/2))}
const gNeedle=new THREE.Group(); gNeedle.position.set(0,0,.13); gauge.add(gNeedle);
gNeedle.add(mesh(new THREE.BoxGeometry(.035,.3,.02),M.needle,0,.13,0,false));
gNeedle.add(mesh(new THREE.CylinderGeometry(.05,.05,.05,14),M.brass).rotateX(Math.PI/2));
/* transducer on tee */
const xdcr=new THREE.Group(); xdcr.position.set(-.55,2.3,0); prSt.add(xdcr);
xdcr.add(mesh(new THREE.CylinderGeometry(.11,.11,.35,12),M.steel).rotateZ(Math.PI/2));
xdcr.add(mesh(new THREE.CylinderGeometry(.17,.17,.5,14),M.black,-.4,0,0).rotateZ(Math.PI/2));
const xdcrLed=mesh(new THREE.SphereGeometry(.04,8,8),M.ledOn,-.62,.1,0,false);xdcr.add(xdcrLed);

/* ---------- Station C: engine bearing + accelerometer (right) ---------- */
const vibSt=new THREE.Group(); vibSt.position.set(4.7,1.24,0.2); scene.add(vibSt);
const vibBody=new THREE.Group(); vibSt.add(vibBody);
vibBody.add(mesh(new THREE.BoxGeometry(1.9,1.2,1.3),M.engine,0,.6,0));
/* bearing pedestal + shaft */
vibBody.add(mesh(new THREE.BoxGeometry(.5,.55,.8),M.pump,1.15,.35,0));
vibBody.add(mesh(new THREE.TorusGeometry(.17,.08,10,22),M.steel,1.15,.75,0).rotateY(Math.PI/2));
const vShaft=mesh(new THREE.CylinderGeometry(.08,.08,1.6,12),M.steel,1.5,.75,0);
vShaft.rotation.z=Math.PI/2; vibBody.add(vShaft);
const flyw=mesh(new THREE.CylinderGeometry(.4,.4,.12,26),M.darkMetal,2.1,.75,0);
flyw.rotation.z=Math.PI/2; vibBody.add(flyw);
const flySpokes=new THREE.Group();flySpokes.position.set(2.1,.75,0);vibBody.add(flySpokes);
for(let i=0;i<4;i++){const s=mesh(new THREE.BoxGeometry(.03,.6,.05),M.steel,0,0,0,false);
  s.rotation.x=i*Math.PI/4;flySpokes.add(s)}
/* accelerometer puck on bearing housing */
const accel=new THREE.Group(); accel.position.set(1.15,1.0,0); vibBody.add(accel);
accel.add(mesh(new THREE.CylinderGeometry(.13,.15,.18,14),M.black,0,.09,0));
accel.add(mesh(new THREE.CylinderGeometry(.04,.04,.1,8),M.brass,0,.23,0));
const accLed=mesh(new THREE.SphereGeometry(.035,8,8),M.ledOn,.1,.14,.08,false);accel.add(accLed);
/* alarm beacon */
const beacon=mesh(new THREE.CylinderGeometry(.1,.13,.22,12),
  new THREE.MeshStandardMaterial({color:0x661111,emissive:0x000000,roughness:.4}),-.6,1.35,0);
vibSt.add(beacon);
const beaconLight=new THREE.PointLight(0xff3333,0,5);beaconLight.position.set(4.1,2.8,.2);scene.add(beaconLight);

/* ---------- shared: Arduino DAQ board on bench ---------- */
const ard=new THREE.Group(); ard.position.set(0,1.42,1.8); scene.add(ard);
ard.add(mesh(new THREE.BoxGeometry(1.3,.07,.85),new THREE.MeshStandardMaterial({color:0x0e6b8c,roughness:.7})));
ard.add(mesh(new THREE.BoxGeometry(.34,.09,.34),M.black,-.25,.07,0,false));
const ardLed=mesh(new THREE.SphereGeometry(.035,8,8),M.ledOn,.4,.09,.22,false);ard.add(ardLed);
/* signal wires: each station → arduino, plugged into its own board terminal */
const TERM={
  rtd:  new THREE.Vector3(-.45,1.47,1.55),
  press:new THREE.Vector3(  0, 1.47,1.55),
  vib:  new THREE.Vector3( .45,1.47,1.55),
};
Object.values(TERM).forEach(t=>{
  scene.add(mesh(new THREE.BoxGeometry(.14,.09,.14),M.black,t.x,1.46,t.z,false));
});
function sigWire(from,to,sagY,mat){
  const c=new THREE.CatmullRomCurve3([
    from,
    new THREE.Vector3((from.x+to.x)/2,sagY,(from.z+to.z)/2+.3),
    new THREE.Vector3(to.x,to.y+.3,to.z-.18),
    to]);
  scene.add(mesh(new THREE.TubeGeometry(c,48,.02,8),mat,0,0,0,false))}
sigWire(new THREE.Vector3(-2.3,3.42,.2), TERM.rtd,  2.1,M.wireY); // RTD probe head
sigWire(new THREE.Vector3(-.8,3.54,.2),  TERM.press,2.3,M.wireR); // transducer cable gland
sigWire(new THREE.Vector3(5.85,2.5,.2),  TERM.vib,  1.9,M.wireB); // accelerometer connector

const FOCUS={
  rtd:{t:new THREE.Vector3(-3.3,2.0,.2),r:8.5},
  press:{t:new THREE.Vector3(0.4,2.4,.2),r:8},
  vib:{t:new THREE.Vector3(5.4,1.9,.2),r:8},
};

/* ================= simulation ================= */
let adcRaw=102, tCalc=0, tFil=0, noiseWin=[];
function stepRTD(dt){
  // first-order probe with tau=15s (sim accelerated? keep real but trace window long)
  const tau=15;
  S.tProbe+=(S.tTrue-S.tProbe)*dt/tau*6;   // ×6 accelerated so students see it
  // sensor voltage 0-4V over 0-100C, plus noise
  let v=S.tProbe/100*4;
  if(S.noise){S.tPhase+=dt*2*Math.PI*50;
    v+=Math.sin(S.tPhase)*0.06+(Math.random()-.5)*.04}
  else v+=(Math.random()-.5)*.006;
  adcRaw=clamp(Math.round(v/5*1023)+102-Math.round(0/1),0,1023);
  // per document: 0C→102 counts baseline offset built into divider
  adcRaw=clamp(Math.round(102+S.tProbe/100*614+(v-S.tProbe/100*4)/5*1023),0,1023);
  const volt=adcRaw/1023*5;
  tCalc=(adcRaw-102)/614*100;
  // moving average
  S.buf.push(tCalc); while(S.buf.length>S.filt)S.buf.shift();
  tFil=S.buf.reduce((a,b)=>a+b,0)/S.buf.length;
  noiseWin.push(tCalc); if(noiseWin.length>90)noiseWin.shift();
  rtdTrace.push([S.tTrue,tCalc,tFil]); if(rtdTrace.length>260)rtdTrace.shift();
}
let hDir=1;
function stepPress(dt){
  if(S.hyst){S.hystT+=dt;
    const p=S.hystT*1.4;
    S.prCmd = p<10? p : clamp(20-p,0,10);
    if(p>=20){S.hyst=false;$('bHyst').classList.remove('on')}
    hDir=p<10?1:-1;
    $('sPr').value=S.prCmd.toFixed(1);fillR($('sPr'));$('oPr').textContent=S.prCmd.toFixed(1)+' bar';
  }
  // first-order 80ms + hysteresis band 0.1 bar
  const target=S.prCmd + hDir*0.05;
  S.prMeas+=(target-S.prMeas)*dt/0.08;
  prTrace.push([S.prCmd,S.prMeas]); if(prTrace.length>260)prTrace.shift();
}
function stepVib(dt){
  S.vPhase+=dt;
  let g=(Math.random()-.5)*1.6;                       // normal random <2g rms-ish
  if(S.cond>=1){S.impT+=dt;
    if(S.impT>.5){S.impT=0;S.imp=1}
    if(S.imp>0){g+=Math.sin(S.imp*40)*6.5*Math.exp(-S.imp*9)*(S.cond===2?1.5:1);
      S.imp+=dt}}
  if(S.cond===2)g+=(Math.random()-.5)*5;
  if(S.vf>0){const att=1/Math.sqrt(1+Math.pow(S.vf/1000,4)); // anti-alias 1kHz
    g+=2*att*Math.sin(S.vPhase*2*Math.PI*Math.min(S.vf,120))} // visual freq capped
  g=clamp(g,-10,10);
  S.vG=g;
  S.vBuf.push(g); if(S.vBuf.length>100)S.vBuf.shift();
  S.vRms=Math.sqrt(S.vBuf.reduce((a,b)=>a+b*b,0)/S.vBuf.length);
  S.vPk=Math.max(S.vPk,Math.abs(g));
  vibTrace.push(g); if(vibTrace.length>320)vibTrace.shift();
}

/* ================= scopes ================= */
function fitScope(c){const r=c.getBoundingClientRect();
  if(c.width!==r.width*2){c.width=r.width*2;c.height=220}}
function grid(x){x.strokeStyle='rgba(11,31,42,.15)';x.lineWidth=1;x.beginPath();
  for(let i=1;i<6;i++){x.moveTo(0,i*220/6);x.lineTo(x.canvas.width,i*220/6)}
  for(let i=1;i<10;i++){x.moveTo(i*x.canvas.width/10,0);x.lineTo(i*x.canvas.width/10,220)}
  x.stroke()}
function line(x,data,idx,color,scale,off){
  x.strokeStyle=color;x.lineWidth=2;x.beginPath();
  const n=data.length,W=x.canvas.width;
  for(let i=0;i<n;i++){
    const v=idx==null?data[i]:data[i][idx];
    const y=220-(v*scale+off);
    i?x.lineTo(i/(n-1)*W,y):x.moveTo(0,y)}
  x.stroke()}
function drawRtd(){const c=$('scopeRtd');fitScope(c);const x=c.getContext('2d');
  x.clearRect(0,0,c.width,220);grid(x);
  if(rtdTrace.length>1){line(x,rtdTrace,0,'#b4441f',1.9,15);
    line(x,rtdTrace,1,'#1d7a94',1.9,15);line(x,rtdTrace,2,'#1f7a4d',1.9,15)}}
function drawPr(){const c=$('scopePr');fitScope(c);const x=c.getContext('2d');
  x.clearRect(0,0,c.width,220);grid(x);
  if(prTrace.length>1){line(x,prTrace,0,'#b4441f',19,15);line(x,prTrace,1,'#1f7a4d',19,15)}}
function drawVib(){const c=$('scopeVib');fitScope(c);const x=c.getContext('2d');
  x.clearRect(0,0,c.width,220);grid(x);
  // alarm lines ±8g
  x.strokeStyle='#b4441f';x.setLineDash([8,8]);x.lineWidth=1.5;
  [8,-8].forEach(v=>{const y=110-v*10;x.beginPath();x.moveTo(0,y);x.lineTo(c.width,y);x.stroke()});
  x.setLineDash([]);
  if(vibTrace.length>1)line(x,vibTrace,null,'#1f7a4d',10,110);}

/* ================= UI ================= */
function fillR(el){el.style.setProperty('--fill',((el.value-el.min)/(el.max-el.min)*100)+'%')}
document.querySelectorAll('input[type=range]').forEach(r=>{fillR(r);
  r.addEventListener('input',()=>fillR(r))});

document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{
  document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.pane').forEach(x=>x.classList.remove('active'));
  t.classList.add('active');$('pane-'+t.dataset.pane).classList.add('active');
  S.mode=t.dataset.pane;
  $('hudSub').textContent=({
    rtd:'RTD Pt100 — main-engine cooling-water temperature',
    press:'4–20 mA loop — ballast pump discharge pressure',
    vib:'Accelerometer ±10 g — main-bearing condition monitoring'})[S.mode];
});

/* RTD */
$('sTemp').oninput=e=>{S.tTrue=+e.target.value;$('oTemp').textContent=S.tTrue+' °C'};
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{
  S.tTrue=+b.dataset.t;$('sTemp').value=S.tTrue;fillR($('sTemp'));
  $('oTemp').textContent=S.tTrue+' °C'});
$('bStep').onclick=()=>{S.tTrue=50;S.tProbe=50;$('sTemp').value=50;fillR($('sTemp'));
  $('oTemp').textContent='50 °C';
  setTimeout(()=>{S.tTrue=75;$('sTemp').value=75;fillR($('sTemp'));
    $('oTemp').textContent='75 °C'},700)};
document.querySelectorAll('#segFilt button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('#segFilt button').forEach(x=>x.classList.remove('active'));
  b.classList.add('active');S.filt=+b.dataset.f;S.buf=[]});
$('bNoise').onclick=()=>{S.noise=!S.noise;$('bNoise').classList.toggle('on',S.noise);
  $('bNoise').textContent=S.noise?'50 Hz noise ON':'Inject 50 Hz mains noise'};
const calPts=[];
$('bCal').onclick=()=>{
  calPts.push({t:S.tTrue,adc:adcRaw,calc:tFil});
  const tb=$('calBody');
  tb.innerHTML=calPts.map(p=>`<tr><td>${p.t}</td><td>${p.adc}</td><td>${p.calc.toFixed(1)}</td><td>${(p.calc-p.t>=0?'+':'')+(p.calc-p.t).toFixed(1)}</td></tr>`).join('');
  if(calPts.length>=2){ // least squares T = a*V + b, V = adc/1023*5
    const xs=calPts.map(p=>p.adc/1023*5),ys=calPts.map(p=>p.t),n=xs.length;
    const sx=xs.reduce((a,b)=>a+b),sy=ys.reduce((a,b)=>a+b),
      sxy=xs.reduce((a,x,i)=>a+x*ys[i],0),sxx=xs.reduce((a,x)=>a+x*x,0);
    const a=(n*sxy-sx*sy)/(n*sxx-sx*sx),b2=(sy-a*sx)/n;
    $('calFit').innerHTML=`Fit: <b>T = ${a.toFixed(2)}·V ${b2>=0?'+':'−'} ${Math.abs(b2).toFixed(2)}</b> °C (least squares, ${n} pts)`;
  }};
$('bCalClr').onclick=()=>{calPts.length=0;$('calBody').innerHTML='';
  $('calFit').textContent='Fit: record ≥ 2 points → T = a·V + b'};

/* Pressure */
$('sPr').oninput=e=>{const v=+e.target.value;hDir=v>S.prCmd?1:-1;S.prCmd=v;
  $('oPr').textContent=v.toFixed(1)+' bar';S.hyst=false;$('bHyst').classList.remove('on')};
$('bHyst').onclick=()=>{S.hyst=true;S.hystT=0;$('bHyst').classList.add('on')};
$('bPStep').onclick=()=>{S.prCmd=5;S.prMeas=5;$('sPr').value=5;fillR($('sPr'));
  $('oPr').textContent='5.0 bar';hDir=1;
  setTimeout(()=>{S.prCmd=7;$('sPr').value=7;fillR($('sPr'));$('oPr').textContent='7.0 bar'},600)};
$('bOpen').onclick=()=>{S.fault=1;$('bOpen').classList.add('on');$('bShort').classList.remove('on')};
$('bShort').onclick=()=>{S.fault=2;$('bShort').classList.add('on');$('bOpen').classList.remove('on')};
$('bClear').onclick=()=>{S.fault=0;$('bOpen').classList.remove('on');$('bShort').classList.remove('on')};

/* Vibration */
document.querySelectorAll('#segCond button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('#segCond button').forEach(x=>x.classList.remove('active'));
  b.classList.add('active');S.cond=+b.dataset.c;S.imp=0;S.impT=0});
$('sVf').oninput=e=>{S.vf=+e.target.value;$('oVf').textContent=S.vf?S.vf+' Hz':'off';
  $('vF').innerHTML=S.vf+'<span class="unit"> Hz</span>'};
$('bZeroCal').onclick=()=>{ // avg of buffer voltage
  const avgG=S.vBuf.length?S.vBuf.reduce((a,b)=>a+b)/S.vBuf.length:0;
  const vMeas=2.5+avgG*.1;
  S.vOff=vMeas-2.5;
  $('vOff').innerHTML=(S.vOff>=0?'+':'')+S.vOff.toFixed(3)+'<span class="unit"> V</span>'};
$('bPkReset').onclick=()=>{S.vPk=0};

/* ================= main loop ================= */
let last=performance.now(),uiT=0,shakeT=0;
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;
  if(canvas.width!==w*renderer.getPixelRatio()){
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}}
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  resize();
  stepRTD(dt);stepPress(dt);stepVib(dt);

  /* --- drive 3D --- */
  // coolant colour: blue→red with temperature
  const t01=clamp(S.tProbe/100,0,1);
  M.coolant.color.setRGB(.16+t01*.75,.5-t01*.28,.77-t01*.6);
  heatGlow.intensity=t01*1.1;
  rtdLed.material=(Math.floor(now/500)%2)?M.ledOn:M.ledOff;
  // pressure gauge needle: 0 bar at -135°, 10 bar at +135°
  gNeedle.rotation.z=(0.75-(S.prMeas/10)*1.5)*Math.PI - Math.PI/2 + Math.PI*0.0;
  gNeedle.rotation.z=(0.75*Math.PI)-(S.prMeas/10)*1.5*Math.PI;
  // pump wobble with pressure
  dpipe.position.x=Math.sin(now*.02)*.004*S.prMeas;
  xdcrLed.material=S.fault?M.ledRed:M.ledOn;
  // vibration station shake
  shakeT+=dt;
  const amp=clamp(S.vRms/10,0,1)*.05+(S.cond===2?.02:0);
  vibBody.position.y=Math.sin(shakeT*55)*amp;
  vibBody.position.x=Math.sin(shakeT*41)*amp*.6;
  flySpokes.rotation.x+=dt*9;flyw.rotation.x+=dt*9;
  accLed.material=(S.vRms>5||S.vPk>8)?M.ledRed:M.ledOn;
  const alarmOn=(S.vPk>8)&&(Math.floor(now/280)%2===0);
  beacon.material.emissive.setHex(alarmOn?0xff2222:0x000000);
  beaconLight.intensity=alarmOn?2.4:0;
  ardLed.material=(Math.floor(now/300)%2)?M.ledOn:M.ledOff;

  const f=FOCUS[S.mode];
  orbit.target.lerp(f.t,dt*2.2);
  orbit.r+=(f.r-orbit.r)*dt*1.2*(drag?0:1);
  applyCam();
  renderer.render(scene,camera);

  /* --- UI --- */
  uiT+=dt;
  if(uiT>.066){uiT=0;
    // RTD
    $('rAdc').textContent=adcRaw;
    $('rVolt').innerHTML=(adcRaw/1023*5).toFixed(2)+'<span class="unit"> V</span>';
    $('rRawT').innerHTML=tCalc.toFixed(1)+'<span class="unit"> °C</span>';
    $('rFilT').innerHTML=tFil.toFixed(1)+'<span class="unit"> °C</span>';
    $('rRes').innerHTML=(100*(1+.00385*S.tProbe)).toFixed(1)+'<span class="unit"> Ω</span>';
    const npp=noiseWin.length?Math.max(...noiseWin)-Math.min(...noiseWin):0;
    $('rNoise').innerHTML=npp.toFixed(2)+'<span class="unit"> °C</span>';
    // Pressure
    let mA=4+S.prMeas/10*16;
    if(S.fault===1)mA=2.1+Math.random()*.4;
    if(S.fault===2)mA=22.5+Math.random()*.5;
    const bv=mA/1000*250, padc=clamp(Math.round(bv/5*1023),0,1023);
    $('pmA').innerHTML=mA.toFixed(2)+'<span class="unit"> mA</span>';
    $('pV').innerHTML=bv.toFixed(2)+'<span class="unit"> V</span>';
    $('pAdc').textContent=padc;
    const pa=$('pAlarm');
    if(mA<3.5){pa.textContent='⚠ ERROR: OPEN CIRCUIT — SENSOR/WIRING FAULT';pa.className='alarmbar alarm';
      $('pBar').innerHTML='−1.0<span class="unit"> bar</span>';$('pBar').className='val red'}
    else if(mA>21){pa.textContent='⚠ ERROR: SHORT CIRCUIT — LOOP OVERCURRENT';pa.className='alarmbar alarm';
      $('pBar').innerHTML='−1.0<span class="unit"> bar</span>';$('pBar').className='val red'}
    else{pa.textContent='LOOP OK — 4–20 mA HEALTHY';pa.className='alarmbar';
      $('pBar').innerHTML=S.prMeas.toFixed(2)+'<span class="unit"> bar</span>';$('pBar').className='val'}
    // Vibration
    $('vG').innerHTML=S.vG.toFixed(2)+'<span class="unit"> g</span>';
    $('vRms').innerHTML=S.vRms.toFixed(2)+'<span class="unit"> g</span>';
    $('vRms').className='val '+(S.vRms>5?'red':'');
    $('vPk').innerHTML=S.vPk.toFixed(2)+'<span class="unit"> g</span>';
    $('vV').innerHTML=(2.5+S.vG*.1).toFixed(3)+'<span class="unit"> V</span>';
    const va=$('vAlarm');
    if(S.vPk>8){va.textContent='🔴 ALARM: BEARING SPALL DETECTED — |peak| > 8 g';va.className='alarmbar alarm'}
    else if(S.vRms>5){va.textContent='⚠ WARNING: HIGH VIBRATION LEVEL — RMS > 5 g';va.className='alarmbar warn'}
    else{va.textContent='BEARING NORMAL — RMS < 2 g';va.className='alarmbar'}
    // lamp
    const lamp=$('sysLamp');
    const anyAlarm=(S.mode==='press'&&S.fault)||(S.mode==='vib'&&(S.vPk>8||S.vRms>5));
    lamp.className='lamp-dot '+(anyAlarm?'alarm':'on');
    $('lampTxt').textContent=anyAlarm?'FAULT ACTIVE — CHECK ALARM PANEL':'LOOP HEALTHY · ADC 10-BIT';

    if(S.mode==='rtd')drawRtd();
    if(S.mode==='press')drawPr();
    if(S.mode==='vib')drawVib();
  }
}
applyCam();
requestAnimationFrame(animate);
