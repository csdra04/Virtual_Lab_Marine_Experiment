{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NODES={
  atk:{x:120,y:430,n:'Attacker',ip:'.66'},
  sw:{x:500,y:270,n:'Switch',ip:'L2 access'},
  gw:{x:500,y:70,n:'Gateway / DHCP',ip:'.1'},
  dns:{x:830,y:80,n:'DNS server',ip:'.53'},
  web:{x:880,y:270,n:'Web server',ip:'.20'},
  ssh:{x:830,y:450,n:'SSH server',ip:'.22'},
  plc:{x:500,y:470,n:'PLC',ip:'.50'},
  cli:{x:130,y:110,n:'Workstation',ip:'.10'}};
const NARROW={atk:[68,270],sw:[200,270],gw:[200,95],dns:[332,95],web:[332,270],ssh:[332,445],plc:[68,445],cli:[68,95]};
let narrow=false;
const P=k=>narrow?{x:NARROW[k][0],y:NARROW[k][1],n:NODES[k].n,ip:NODES[k].ip}:NODES[k];
let R=1;const rnd=()=>(R=R*16807%2147483647)/2147483647;
const hex=n=>Math.floor(rnd()*n).toString(16).padStart(2,'0');
const mac=()=>[0,0,0,0,0,0].map(()=>hex(256)).join(':');
const ATTACKS=[
 {k:'arp',name:'ARP spoofing',proto:'ARP · layer 2',victims:['cli','gw'],gauge:'Client traffic intercepted',unit:'%',max:100,
  how:'The attacker floods forged ARP replies saying the gateway 192.168.10.1 is at its own MAC. The workstation updates its cache and sends all off-LAN traffic through the attacker (man in the middle).',
  det:'Watch IP-to-MAC bindings (arpwatch): the same IP announced from a new MAC raises <code>changed ethernet address</code>.',
  def:'Dynamic ARP Inspection on the switch drops ARP replies that do not match the DHCP snooping binding table.',
  tick(s,t,blk){const p=[`ARP, Reply 192.168.10.1 is-at 66:66:66:0a:bb:cc, length 28`];if(!blk)s.imp=Math.min(100,s.imp+34);return{p,svc:100-s.imp,ids:t>=1};},
  alert:'ARP: 192.168.10.1 changed ethernet address 00:1a:2b:3c:4d:01 → 66:66:66:0a:bb:cc'},
 {k:'mac',name:'MAC flooding',proto:'Ethernet · layer 2',victims:['sw'],gauge:'CAM table used',unit:'%',max:100,
  how:'Thousands of frames with random source MACs fill the switch CAM table (8,192 entries). Once full, the switch floods unicast frames to every port, so the attacker sees other hosts’ traffic.',
  det:'Count new source MACs per port: more than 50 per second on one access port is never a normal desk.',
  def:'Port security: at most 2 MACs on the port, violation shuts the port (err-disabled).',
  tick(s,t,blk){const p=[0,1,2].map(()=>`${mac()} > ${mac()}, ethertype IPv4, length 60`);p.push(`... ${blk?'port Gi0/7 err-disabled':'+1,800 frames with random source MAC'}`);if(!blk)s.imp=Math.min(100,s.imp+22);return{p,svc:s.imp>=100?40:100,ids:t>=1};},
  alert:'Switch Gi0/7: 1,800 new source MACs in 1 s (threshold 50)'},
 {k:'dhcp',name:'DHCP starvation',proto:'DHCP · UDP 67/68',victims:['gw'],gauge:'Lease pool used',unit:'%',max:100,
  how:'The attacker sends DHCPDISCOVER from hundreds of fake client MACs and claims every address in the 200-lease pool. New devices get nothing, or an offer from the attacker’s rogue DHCP server with itself as gateway.',
  det:'DISCOVER rate per port, and a client hardware address (chaddr) that differs from the frame’s source MAC.',
  def:'DHCP snooping: rate-limit untrusted ports to 5 packets/s and drop server replies from untrusted ports.',
  tick(s,t,blk){const p=[0,1].map(()=>`0.0.0.0.68 > 255.255.255.255.67: BOOTP/DHCP, Request from ${mac()}, DISCOVER`);if(!blk)s.imp=Math.min(100,s.imp+18);const svc=s.imp>=100?0:100;if(s.imp>=100&&!blk)p.push('192.168.10.66.67 > 255.255.255.255.68: DHCP OFFER, yiaddr .201, router 192.168.10.66 (rogue)');return{p,svc,ids:t>=1};},
  alert:'DHCP snooping: 45 DISCOVER/s on Gi0/7, chaddr ≠ source MAC'},
 {k:'dns',name:'DNS spoofing',proto:'DNS · UDP 53',victims:['cli','dns'],gauge:'Lookups poisoned',unit:'%',max:100,
  how:'The attacker sniffs the workstation’s query for intranet.lab and races a forged answer pointing to 192.168.10.66, arriving before the real DNS server replies. The browser then loads the attacker’s fake page.',
  det:'Two answers for the same query ID with different addresses (DNS answer mismatch) seen within milliseconds.',
  def:'DNSSEC validation on the resolver: the forged answer has no valid signature and is discarded.',
  tick(s,t,blk){const id=(4096+Math.floor(rnd()*60000)).toString(16);const p=[`192.168.10.66.53 > 192.168.10.10.51234: ${id} 1/0/0 A 192.168.10.66 (forged)`];s.q=(s.q||0)+1;if(!blk&&rnd()<.9)s.bad=(s.bad||0)+1;s.imp=Math.round(100*(s.bad||0)/s.q);return{p,svc:100-s.imp,ids:t>=1,legit:`192.168.10.53.53 > 192.168.10.10.51234: ${id} 1/0/0 A 192.168.10.20`};},
  alert:'DNS: two answers for ID with different A records (192.168.10.20 vs 192.168.10.66)'},
 {k:'icmp',name:'ICMP flood',proto:'ICMP · layer 3',victims:['web'],gauge:'Server link utilisation',unit:'%',max:100,
  how:'The attacker sends echo requests as fast as the link allows (ping -f with 1,400-byte payloads). The 100 Mbit/s server link saturates and real users see huge delay and loss.',
  det:'ICMP rate per source above 1,000 packets/s.',
  def:'Router ACL rate-limits ICMP to 100 packets/s per source and drops the rest.',
  tick(s,t,blk){const p=[`192.168.10.66 > 192.168.10.20: ICMP echo request, id 77, seq ${t*900}, length 1408`,'... 9,000 pkt/s'];s.imp=blk?3:Math.min(100,s.imp+35);return{p,svc:blk?100:Math.max(5,100-s.imp*0.95),ids:t>=1};},
  alert:'ICMP flood: 9,000 echo req/s from 192.168.10.66 (threshold 1,000)'},
 {k:'syn',name:'TCP SYN flood',proto:'TCP · port 80',victims:['web'],gauge:'SYN backlog used',unit:'%',max:100,
  how:'The attacker sends SYNs from spoofed source addresses and never completes the handshake. The server’s 256-slot half-open backlog fills, so genuine clients cannot connect.',
  det:'Half-open connections above 80% of the backlog, and SYN to SYN-ACK ratio far from 1:1.',
  def:'SYN cookies: the server encodes state in the SYN-ACK sequence number and keeps no backlog entry.',
  tick(s,t,blk){const src=()=>`${10+Math.floor(rnd()*200)}.${Math.floor(rnd()*255)}.${Math.floor(rnd()*255)}.${Math.floor(rnd()*255)}`;const p=[0,1].map(()=>`${src()}.${1024+Math.floor(rnd()*60000)} > 192.168.10.20.80: Flags [S], seq ${Math.floor(rnd()*4e9)}, length 0`);s.imp=blk?2:Math.min(100,s.imp+45);return{p,svc:blk?100:(s.imp>=100?4:100-s.imp/2),ids:t>=1};},
  alert:'web: 256/256 half-open connections, SYN:SYN-ACK 40:1'},
 {k:'rst',name:'TCP RST injection',proto:'TCP · session',victims:['cli','web'],gauge:'Sessions reset',unit:'',max:10,
  how:'The attacker forges TCP RST segments with sequence numbers guessed inside the receive window of the workstation’s download. The connection drops, the client reconnects, and the transfer never finishes.',
  det:'RST whose TTL or source MAC does not match the established session (the real peer sits behind the gateway).',
  def:'RFC 5961 challenge ACK: an in-window RST that is not an exact sequence match is answered with an ACK, not accepted.',
  tick(s,t,blk){const p=[`192.168.10.20.80 > 192.168.10.10.49822: Flags [R], seq ${2.1e9+Math.floor(rnd()*65535)}, ttl 128 (expected 63)`];if(blk)p.push('192.168.10.10.49822 > 192.168.10.20.80: Flags [.], challenge ACK');else if(t%3===0)s.imp=Math.min(10,s.imp+1);return{p,svc:blk?100:(t%3===0?0:60),ids:t>=1};},
  alert:'TCP: RST for 10.10:49822 with TTL 128, session TTL 63'},
 {k:'slow',name:'HTTP Slowloris',proto:'HTTP · port 80',victims:['web'],gauge:'Worker slots used',unit:'%',max:100,
  how:'The attacker opens many connections and sends one partial header line every 10 s, never finishing the request. Each connection holds one of the server’s 150 workers, and once all are busy real visitors wait forever.',
  det:'More than 20 concurrent incomplete requests from one IP, or requests whose headers take longer than 20 s.',
  def:'Header read timeout of 20 s (mod_reqtimeout) and a limit of 10 connections per IP.',
  tick(s,t,blk){const p=[`192.168.10.66.${40000+t} > 192.168.10.20.80: HTTP: GET /?${t} HTTP/1.1 (headers incomplete)`,`192.168.10.66 > 192.168.10.20.80: "X-a: ${Math.floor(rnd()*5000)}"`];s.imp=blk?Math.min(7,s.imp+3):Math.min(100,s.imp+15);return{p,svc:s.imp>=100?0:100,ids:t>=2};},
  alert:'web: 38 incomplete requests from 192.168.10.66 older than 20 s'},
 {k:'ssh',name:'SSH brute force',proto:'SSH · port 22',victims:['ssh'],gauge:'Password guesses',unit:'',max:240,
  how:'The attacker tries a wordlist of common passwords against the admin account, about 8 guesses a second. A weak password (summer2024, guess 137) falls within seconds and gives the attacker a shell.',
  det:'More than 5 failed logins from one source in 60 s (fail2ban, auth.log).',
  def:'fail2ban bans the source after 5 failures; key-only login stops password guessing entirely.',
  tick(s,t,blk){const p=[];const n=blk?(s.imp<5?5-s.imp:0):8;for(let i=0;i<Math.min(n,2);i++)p.push(`sshd: Failed password for admin from 192.168.10.66 port ${50000+s.imp+i}`);if(blk&&s.imp>=5)p.push('fail2ban: Ban 192.168.10.66 (sshd)');s.imp+=n;if(!blk&&s.imp>=137&&!s.own){s.own=1;p.push('sshd: Accepted password for admin from 192.168.10.66 port 50137');}return{p,svc:s.own?0:100,ids:t>=1};},
  alert:'sshd: 8 failed logins for admin from 192.168.10.66 in 1 s'},
 {k:'modbus',name:'Modbus write',proto:'Modbus/TCP · port 502',victims:['plc'],gauge:'Pump setpoint',unit:' rpm',max:3600,
  how:'Modbus/TCP has no authentication. Any host that reaches port 502 can send function 06 (write single register) and change the pump speed setpoint from 1,200 to 3,600 rpm; the PLC obeys.',
  det:'A write function code (05, 06, 15, 16) from a host that is not the engineering workstation 192.168.10.10.',
  def:'Industrial firewall with an allowlist: only 192.168.10.10 may write, and only to registers 40001–40010.',
  tick(s,t,blk){if(!s.imp)s.imp=1200;const p=[`192.168.10.66.4410 > 192.168.10.50.502: Modbus tid ${t} unit 1 fc 06 write reg 40001 = 0x0e10 (3600)`];if(!blk)s.imp=Math.min(3600,s.imp+600);return{p,svc:blk?100:Math.max(0,100-(s.imp-1200)/24),ids:t>=1};},
  alert:'Modbus: fc 06 write to 40001 from 192.168.10.66 (not allowlisted)'}
];
const LEGIT=['192.168.10.10.51234 > 192.168.10.53.53: A? intranet.lab','192.168.10.10.49822 > 192.168.10.20.80: Flags [P.], HTTP GET /report.pdf','192.168.10.10.502 > 192.168.10.50.502: Modbus fc 03 read 40001 x2','192.168.10.10.55002 > 192.168.10.22.22: SSH keepalive'];
let sel=ATTACKS.findIndex(a=>a.k===document.body.dataset.attack),mode='none',run=null,results=[],queue=[];
const T_START=3,T_END=28,T_TOTAL=34;
const linkKey=(a,b)=>'l-'+a;
// topology
function drawTopo(){
  const a=run?ATTACKS[run.i]:ATTACKS[sel];const hot=run&&run.t>=T_START&&run.t<T_END;
  narrow=$('topo').clientWidth<600;$('topoSvg').setAttribute('viewBox',narrow?'0 0 400 490':'0 0 1000 520');
  let h='';for(const k in NODES){if(k==='sw')continue;const n=P(k),sw=P('sw');const isHot=hot&&(k==='atk'||a.victims.includes(k));h+=`<line class="link${isHot?' hot':''}" x1="${sw.x}" y1="${sw.y}" x2="${n.x}" y2="${n.y}"/>`;}
  h+='<g id="pk"></g>';
  for(const k in NODES){const n=P(k);const cls=k==='atk'?'attacker':(a.victims.includes(k)&&run?'victim':'');const w=narrow?124:(k==='gw'?190:150);h+=`<g class="node ${cls}" transform="translate(${n.x-w/2},${n.y-26})"><rect width="${w}" height="52" rx="3"/><text class="nt" x="${w/2}" y="24" text-anchor="middle">${narrow&&k==='gw'?'Gateway':n.n}</text><text class="ip" x="${w/2}" y="42" text-anchor="middle" style="${k==='atk'?'fill:#fff;stroke:none':''}">${k==='sw'?n.ip:'192.168.10'+n.ip}</text></g>`;}
  $('topoSvg').innerHTML=h;
}
// packets animation
let dots=[];const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function spawn(from,to,atk,drop){dots.push({from,to,p:0,atk,drop});}
function anim(){const g=document.getElementById('pk');if(g){let h='';dots=dots.filter(d=>d.p<1);for(const d of dots){d.p+=.035;const A=P(d.from),S=P('sw'),B=P(d.to);let x,y;const lim=d.drop?.5:1;if(d.p>lim){d.p=1;continue;}if(d.p<.5){const q=d.p*2;x=A.x+(S.x-A.x)*q;y=A.y+(S.y-A.y)*q;}else{const q=(d.p-.5)*2;x=S.x+(B.x-S.x)*q;y=S.y+(B.y-S.y)*q;}h+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${d.atk?7:5}" fill="var(${d.atk?'--atk':'--ok'})"/>`;}g.innerHTML=h;}requestAnimationFrame(anim);}
if(!reduce)requestAnimationFrame(anim);
// list
function drawList(){return;$('atkList').innerHTML=ATTACKS.map((a,i)=>{const last=[...results].reverse().find(r=>r.i===i);return`<li><button aria-pressed="${i===sel}" data-i="${i}"><span class="n">${i+1}</span><span><span class="nm">${a.name}</span><br><span class="pr">${a.proto}</span></span><span class="st">${last?last.outcome:''}</span></button></li>`}).join('');}
function drawInfo(){const a=ATTACKS[sel];$('info').innerHTML=`<section><h3>How it works</h3><p>${a.how}</p></section><section><h3>How to detect it</h3><p>${a.det}</p></section><section><h3>How to prevent it</h3><p>${a.def}</p></section>`;$('atkTitle').textContent='Lab network';$('atkProto').textContent=a.proto;$('gLbl').textContent=a.gauge;}
function fmt(a,v){return a.unit==='%'?Math.round(v)+'%':Math.round(v).toLocaleString()+(a.unit||'');}
function drawSpark(){const s=$('spark');const W=s.clientWidth,H=s.clientHeight;if(!W)return;const pts=run?run.svc:(results.length?results[results.length-1].svc:[]);const x=t=>14+(W-28)*t/(T_TOTAL-1),y=v=>H-12-(H-24)*v/100;let h=`<rect x="${x(T_START)}" y="6" width="${x(T_END)-x(T_START)}" height="${H-12}" fill="color-mix(in srgb,var(--atk) 10%,transparent)"/><text x="${x(T_START)+6}" y="22" style="font:13px Inter;fill:var(--atk)">attack window</text>`;if(pts.length>1)h+=`<polyline fill="none" stroke="var(--ok)" stroke-width="2.5" points="${pts.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ')}"/>`;if(pts.length)h+=`<text x="${W-14}" y="22" text-anchor="end" style="font:13px Inter;fill:var(--mut)">legit service ${Math.round(pts[pts.length-1])}%</text>`;s.innerHTML=h;}
const ro=new ResizeObserver(drawSpark);ro.observe($('spark'));
let lastNarrow=null;const ro2=new ResizeObserver(()=>{const n=$('topo').clientWidth<600;if(n!==lastNarrow){lastNarrow=n;drawTopo();}});ro2.observe($('topo'));
let logLines=[];
function log(cls,txt,t){const ts=`00:00:${String(t).padStart(2,'0')}.${String(Math.floor(rnd()*1000)).padStart(3,'0')}`;logLines.push(`<span class="${cls}">${ts} ${esc(txt)}</span>`);if(logLines.length>250)logLines=logLines.slice(-250);}
function flushLog(){const el=$('log');el.innerHTML=logLines.join('\n');el.scrollTop=el.scrollHeight;}
function alertAdd(txt,blk,t){const ul=$('alerts');if(ul.querySelector('.empty'))ul.innerHTML='';const li=document.createElement('li');if(blk)li.className='blk';li.innerHTML=`<b>${blk?'Blocked':'Alert'}</b> t+${t}s · `;li.appendChild(document.createTextNode(txt));ul.prepend(li);$('alertCount').textContent=ul.children.length;}
function gauges(){const a=ATTACKS[run.i];$('gVal').textContent=fmt(a,run.s.imp||0);$('gBar').style.width=Math.min(100,100*(run.s.imp||0)/a.max)+'%';const sv=run.svc.length?run.svc[run.svc.length-1]:100;$('sVal').textContent=Math.round(sv)+'%';$('sBar').style.width=sv+'%';$('pVal').textContent=run.sent.toLocaleString();$('pSub').textContent=`sent / dropped ${run.drop.toLocaleString()}`;$('iVal').textContent=mode==='none'?'off':(run.det!=null?'alert':'quiet');$('iSub').textContent=mode==='none'?'no monitoring':(run.det!=null?`first alert at t+${run.det}s`:'no alerts');const ph=$('phase');const on=run.t>=T_START&&run.t<T_END;ph.textContent=run.t<T_START?'Baseline':on?'Attack running':'Recovery';ph.classList.toggle('on',on);}
function start(i){sel=i;R=1234+i*77;run={i,t:0,s:{imp:0},svc:[],sent:0,drop:0,det:null,peak:0};logLines=[`<span class="l">--- run ${results.length+1}: ${esc(ATTACKS[i].name)}, defence ${mode} ---</span>`];drawList();drawInfo();drawTopo();setBusy(true);run.timer=setInterval(step,260);}
function step(){const a=ATTACKS[run.i],t=run.t;const blk=mode==='prevent';log('l',LEGIT[t%LEGIT.length],t);spawn('cli',['dns','web','plc','ssh'][t%4],false);let svc=100;
  if(t>=T_START&&t<T_END){const r=a.tick(run.s,t-T_START,blk);for(const line of r.p){log(blk?'d':'a',line,t);}const n=r.p.length;run.sent+=n*(a.k==='icmp'?4500:a.k==='mac'?600:1);if(blk)run.drop=run.sent;const tg=a.victims.find(v=>v!=='sw')||'sw';spawn('atk',tg,true,blk);if(r.legit)log('l',r.legit,t);svc=r.svc;
    if(mode!=='none'&&r.ids&&run.det==null){run.det=t-T_START;alertAdd(a.alert,blk,run.det);}
    run.peak=Math.max(run.peak,run.s.imp||0);}
  else if(t>=T_END){svc=Math.min(100,(run.svc[run.svc.length-1]??100)+(a.k==='ssh'&&run.s.own?0:35));}
  run.svc.push(Math.max(0,Math.min(100,svc)));if(t===T_START||t===T_END)drawTopo();gauges();flushLog();drawSpark();run.t++;if(run.t>=T_TOTAL)finish();}
function finish(){clearInterval(run.timer);const a=ATTACKS[run.i];const peak=run.peak;const minS=Math.min(...run.svc);const hurt=peak>({modbus:1200,ssh:136,rst:0}[a.k]??10);let outcome=mode==='prevent'?'Blocked':run.det!=null?'Detected':'Compromised';if(mode==='prevent'&&hurt)outcome='Partial';
  results.push({i:run.i,name:a.name,mode,peak:fmt(a,peak),minS:Math.round(minS)+'%',det:run.det==null?'not detected':`t+${run.det}s`,outcome,svc:run.svc.slice()});run=null;drawRes();drawList();drawTopo();$('phase').textContent='Finished';$('phase').classList.remove('on');setBusy(false);if(queue.length){setMode(queue.shift());start(sel);}}
function setBusy(b){$('runBtn').disabled=b;$('allBtn').disabled=b;$('stopBtn').disabled=!b;}
const MODE_TXT0=0;const MODE_TXT={none:'None',ids:'IDS only',prevent:'IDS + prevent'};
function drawRes(){$('runCount').textContent=results.length+(results.length===1?' run':' runs');if(!results.length){$('resBody').innerHTML='<tr><td colspan="7" class="empty">Run an attack to record a result. Try each one at all three defence levels and compare.</td></tr>';return;}$('resBody').innerHTML=results.map((r,n)=>`<tr><td class="num">${n+1}</td><td>${esc(r.name)}</td><td>${MODE_TXT[r.mode]}</td><td class="num">${esc(r.peak)}</td><td class="num">${r.minS}</td><td>${r.det}</td><td class="v-${r.outcome[0].toLowerCase()==='c'?'c':r.outcome==='Blocked'?'b':'d'}">${r.outcome}</td></tr>`).join('');}

$('mode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||run)return;mode=b.dataset.m;for(const x of $('mode').children)x.setAttribute('aria-pressed',x===b);});
$('runBtn').onclick=()=>{queue=[];start(sel);};
const MODES=['none','ids','prevent'];function setMode(m){mode=m;for(const x of $('mode').children)x.setAttribute('aria-pressed',x.dataset.m===m);}
$('allBtn').onclick=()=>{queue=['ids','prevent'];setMode('none');start(sel);};
$('stopBtn').onclick=()=>{if(!run)return;queue=[];clearInterval(run.timer);run=null;setBusy(false);$('phase').textContent='Stopped';$('phase').classList.remove('on');drawTopo();};
$('clearBtn').onclick=()=>{results=[];drawRes();drawList();drawSpark();};
$('copyBtn').onclick=async()=>{const rows=[['run','attack','defence','peak_impact','lowest_service','detected_at','outcome'],...results.map((r,n)=>[n+1,r.name,MODE_TXT[r.mode],r.peak,r.minS,r.det,r.outcome])];const csv=rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');try{await navigator.clipboard.writeText(csv);$('copyBtn').textContent='Copied';}catch(e){$('copyBtn').textContent='Copy failed';}setTimeout(()=>$('copyBtn').textContent='Copy CSV',1600);};
drawList();drawInfo();drawTopo();drawRes();
log('l','Lab LAN 192.168.10.0/24 idle. Choose a defence level, then press Run attack.',0);flushLog();
}
