// Story engine: state, scenes, the eight applications' mini-games, month end, endings and printout.
// All plan facts live in data/*.json; this file only applies them.
const $=s=>document.querySelector(s);
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const KEY='julia5yr.3d.v1';
const STATS={energy:'Energy',mood:'Mood',social:'Social',reel:'Reel',hustle:'Hustle',msense:'Money sense',kind:'Kind',loyal:'Loyal',incl:'Inclusive'};
const TEN=['reel','hustle','msense'];

export function initStory(data,H){
const {facts:F,districts:D,scenes:S,events:EV,cutscenes:CUT,places:PL}=data;const MI=data.missions||{story:{},jobs:[],pts:{}};const SG=data.saga;
let st=null,lockModal=false;

/* ---------- state ---------- */
const fresh=()=>({v:1,m:0,blocks:4,max:4,energy:70,mood:55,social:60,money:SG.start||0,ledger:[['June 2027','Starting savings',SG.start||0]],reel:3,hustle:2,msense:2,kind:80,loyal:80,incl:80,f:{},done:{},opt:0,job:null,accepted:null,offer:null,log:[],over:false,choices:{},pos:null,v:4,track:null,ep:0,epDone:false,rep:10,co:null,city:'LA',team:0,paths:{A:0,B:0,C:0},lessons:[]});
const save=()=>{try{if(st&&SG)st.epId=EP().id;{const p=H.getPos();if(p)st.pos=p}localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
const label=m=>MONTHS[(11+m)%12]+' '+(2026+Math.floor((11+m)/12));
const japan=()=>st.m>=2&&st.m<=5;
const grad=()=>st.m>=17;
const SEASONS=[[0,'Call Sheet','Winter 2026–27'],[2,'Tokyo','Spring 2027'],[6,'The Internship','Summer 2027'],[9,'Return Offer','Fall 2027'],[12,'Pick a City','Winter 2027–28'],[15,'Senior Spring','Spring 2028'],[17,'Day One','Summer 2028'],[20,'Ninety Days','Fall 2028'],[23,'Finale','Winter 2028']];
const chapter=()=>{const e=EP();return`Season ${e.season} · ${SG.seasons[e.season-1].name}`};
/* career ladder on the lot (game framing) */
const JOBT={A:'Development assistant',B:'Production coordinator',C:'Marketing coordinator',brand:'Brand content producer'};
function rank(){return{tier:(st.ep||0)+1,t:fillT(st.rankT||EP().rank,{fsRank:fsRank()})}}
function rankOld(){if(st.job)return{tier:4,t:JOBT[st.job.path]||st.job.title};
 if(st.f.intern&&st.m>=6)return st.m<9?{tier:3,t:'Summer intern · production office'}:{tier:3,t:'Office PA · production office'};
 if(st.choices.shoot||st.choices.conflict||st.choices.delegate||st.choices.feedback)return{tier:2,t:'Key PA · Stage 8'};
 return{tier:1,t:'Set PA · Stage 8'}}
const phase=()=>st.m<=18?'Late contraction, policy support starting':'Early recovery (predicted)';
const money=n=>(n<0?'-$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US');
const cityOf=()=>(st.job&&st.job.city)||st.f.city||'NY';
const dist=id=>D.find(x=>x.id===id);

function cond(c){let neg=c[0]==='!';if(neg)c=c.slice(1);let v;
 if(c==='job')v=!!st.job;else if(c==='grad')v=grad();else if(c==='japan')v=japan();
 else if(c.startsWith('f:'))v=!!st.f[c.slice(2)];else v=true;return neg?!v:v}
const periodKey=s=>s.once==='month'?'m'+st.m:s.once==='quarter'?'q'+Math.floor(st.m/3):'ever';
function avail(s){if(s.from!=null&&st.m<s.from)return false;if(s.to!=null&&st.m>s.to)return false;
 if(s.req&&!s.req.every(cond))return false;if(s.once&&st.done[s.id]===periodKey(s))return false;return true}
const clamp=(k,v)=>TEN.includes(k)?Math.max(0,Math.min(10,v)):Math.max(0,Math.min(100,v));
function apply(c){const d=[];const e=c.eff||{};
 for(const k in e){if(k==='money'){st.money+=e[k];d.push(['Money',e[k],1])}else{const b=st[k];st[k]=clamp(k,st[k]+e[k]);if(st[k]!==b)d.push([STATS[k],st[k]-b])}}
 for(const k in c.set||{})st.f[k]=c.set[k];
 for(const k in c.inc||{})st.f[k]=(st.f[k]||0)+c.inc[k];
 if(c.cost){st.blocks-=c.cost;H.timeChanged(st.blocks/st.max)}
 if(c.offer)takeOffer(c.offer,true);
 const sum=d.reduce((a,x)=>a+(x[2]?Math.sign(x[1]):x[1]),0);H.react(sum>=0?'agree':'no');
 return d}
const chips=d=>d.filter(([n])=>!Object.values(STATS).includes(n)).map(([n,v,isM])=>v===0?`<span class="chip up">${n}</span>`:`<span class="chip ${v>0?'up':'dn'}">${n} ${v>0?'+':''}${isM?money(v):v}</span>`).join('');
function costTxt(c){const p=[];if(c.cost)p.push(`${c.cost} time block`);const e=c.eff||{};for(const k in e)p.push(k==='money'?`Money ${e[k]>0?'+':''}${money(e[k])}`:`${STATS[k]} ${e[k]>0?'+':''}${e[k]}`);return p.join(' · ')||'Free'}
function msg(t){st.log.push(`${label(st.m)}: ${t}`)}

/* ---------- cutscenes ---------- */
function fillT(t,v){return t.replace(/\{(\w+)\}/g,(_,k)=>v[k]??'')}
function playCut(id,extra={}){const c=CUT[id];if(!c)return Promise.resolve();
 const v={...tv(),rank:rank().t,city:cityOf()==='NY'?'New York':'Los Angeles',savings:money(st.money),target:money(F.target[cityOf()]),path:F.paths[st.f.path||'A'].name,...extra};
 const shots=c.shots.map(sh=>({...sh,subs:sh.subs.filter(x=>!x[2]||x[2].every(cond)).map(x=>[fillT(x[0],v),fillT(x[1],v)])})).filter(sh=>sh.subs.length);
 return H.cutscene({card:c.card,time:c.time,shots})}
async function checkRank(){}

/* ---------- offers and jobs ---------- */
function makeOffer(src){const p=st.f.path||'A',city=st.f.backupLA?'LA':(st.f.city||'NY');
 if(p==='B')return{title:'Production coordinator on an indie feature',path:'B',city,salary:44000,src};
 if(p==='C')return{title:'Marketing and social coordinator at a film distributor',path:'C',city,salary:50000,src};
 return{title:src==='return'?'Return offer: current programming assistant':'Development assistant at a streamer',path:'A',city,salary:50000,src}}
function takeOffer(o){if(st.m<17){st.accepted=o;st.f.accepted=1;msg(`Accepted: ${o.title}. It starts after graduation in May 2028.`)}else startJob(o)}
function startJob(o){st.job=o;st.f.accepted=0;const mc=F.moveCost[o.city];st.money-=mc;
 msg(`started ${o.title} in ${o.city==='NY'?'New York':'Los Angeles'} at ${money(o.salary)}. Move-in costs ${money(mc)}.`)}

/* ---------- panels ---------- */
const modalOpen=()=>$('#modal').style.display==='flex';
function modal(html,{lock=false,side=false}={}){$('#panel').innerHTML=html;const m=$('#modal');m.style.display='flex';m.classList.toggle('side',side);lockModal=lock;$('#panel').scrollTop=0;const b=$('#panel button');b&&b.focus({preventScroll:true});H.uiOpen(true)}
function closeModal(){$('#modal').style.display='none';hud();save();H.uiOpen(false)}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&!lockModal&&!H.inside())closeModal()});
addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#phone').style.display==='block')return phone(false);if(modalOpen()&&!lockModal){H.inside()?H.leave():closeModal()}}});
const btn=(t,id,cls='',dis)=>`<button class="b ${cls}" id="${id}" ${dis?'disabled':''}>${t}</button>`;
const on=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=fn};
function toast(t){const el=$('#toast');el.innerHTML=t;el.style.opacity=1;clearTimeout(toast.t);toast.t=setTimeout(()=>el.style.opacity=0,3200)}

/* ---------- district menus (inside a building) ---------- */
let here=null;
function openDistrict(id){here=id;if(wardrobeWait&&id==='room')return wardrobe();const d=dist(id);const ms=stepScene(id);if(ms){missionScene=ms.id;return runScene(ms)}
 if(id==='stage'&&japan()){modal(`<span class="tag">${d.app}</span><h2>${d.name}</h2><p>The student film group is on pause while you are in Japan (game assumes Feb to May 2027).</p>${btn('Leave','bk','ghost')}`,{side:true});on('bk',H.leave);return}
 const list=S.filter(s=>s.d===id&&avail(s));
 modal(`<span class="tag">${d.app}</span><span class="tag v">Plan § ${d.sec}</span><h2>${d.name}</h2><p class="note">${d.sub}. ${st.blocks} time block${st.blocks===1?'':'s'} left in ${label(st.m)}.</p>
  <div class="choices">${list.map((s,i)=>btn(s.title,'s'+i)).join('')||'<p class="note">Nothing new here this month.</p>'}${btn('Leave','bk','ghost')}</div>`,{side:true});
 list.forEach((s,i)=>on('s'+i,()=>runScene(s)));on('bk',H.leave)}
function back(){typeof here==='string'?openDistrict(here):here&&here.place?openPlace(here.place,here.spot):closeModal()}
function openPlace(name,spot){const P=spot?PL.spots[name]:PL.places[name];if(!P)return;here={place:name,spot:!!spot};
 if(P.reflect)return reflect();
 const list=P.acts.map((a,i)=>({...a,id:'p_'+name+'_'+i})).filter(a=>!a.once||st.done[a.id]!==periodKey(a));
 modal(`<span class="tag">${P.area}</span><span class="tag v">Everyday life</span><h2>${spot?P.name:titleCase(name)}</h2><p class="note">${P.sub} ${st.blocks} time block${st.blocks===1?'':'s'} left in ${label(st.m)}.</p>
  <div class="choices">${list.map((a,i)=>btn(`${a.t}<small>${costTxt(a)}</small>`,'a'+i,'',(a.cost||0)>st.blocks)).join('')||'<p class="note">Nothing new here this month.</p>'}${btn(spot?'Done':'Leave','bk','ghost')}</div><p class="note">Everyday activities: effects and prices are invented for play.</p>`,{side:!spot});
 list.forEach((a,i)=>on('a'+i,()=>{if(a.once)st.done[a.id]=periodKey(a);const dd=apply(a);msg(a.t);result(a.t,a.r,dd)}));on('bk',()=>{here=null;spot?closeModal():H.leave()})}
const titleCase=n=>n.toLowerCase().replace(/(^|\s)\w/g,c=>c.toUpperCase());
async function reflect(){here=null;const k='reflect';if(st.done[k]==='m'+st.m){toast('You already sat with your thoughts this month.');return}
 st.done[k]='m'+st.m;const p=F.paths[st.f.path||'A'],tgt=F.target[cityOf()],L=[];
 L.push(['Julia (thinking)','Producer or development executive. Stories from Brazil, Japan and Mexico, on real screens.']);
 L.push(['Julia (thinking)',`Right now the main bet is ${p.name.replace(/^[ABC]\. /,'')}. ${p.fit}.`]);
 L.push(['Julia (thinking)',st.money>=tgt?`Savings ${money(st.money)}. The move-in target is covered.`:`Savings ${money(st.money)} of ${money(tgt)} for the move. ${st.money<0?'Below zero. Something has to change.':'Keep going.'}`]);
 if(grad()&&!st.job)L.push(['Julia (thinking)',`OPT clock: ${st.opt} of 90 days. The next step is the only step.`]);
 else if(!st.f.oge)L.push(['Julia (thinking)','I still haven\'t confirmed my OPT date with the international office. Authorization first.']);
 else L.push(['Julia (thinking)',`Next: ${p.step.charAt(0).toLowerCase()+p.step.slice(1)}.`]);
 L.push(['Julia (thinking)',`Kind ${st.kind}, loyal ${st.loyal}, inclusive ${st.incl}. Still me.`]);
 await H.cutscene({card:null,shots:[{shot:'bench',subs:L}]});const d=apply({eff:{mood:4}});save();hud();toast('A quiet minute. '+chips(d))}
let missionScene=null,sceneOK=false;
function runScene(s){if(s.widget)return W_[s.widget](s);const d=dist(s.d);const free=missionScene===s.id;
 modal(`<span class="tag">${d.app}</span><h2>${s.title}</h2><p>${s.text}</p><div class="choices">${s.choices.map((c,i)=>btn(`${c.t}<small>${costTxt(free?{...c,cost:0}:c)}</small>`,'c'+i,'',!free&&c.cost>st.blocks)).join('')}${btn('Back','bk','ghost')}</div>${st.blocks<1?'<p class="note">No time blocks left. End the month from your phone or the button.</p>':''}`,{side:true});
 s.choices.forEach((c,i)=>on('c'+i,()=>{if(s.once)st.done[s.id]=periodKey(s);st.choices[s.id]=c.t;const dd=apply(free?{...c,cost:0}:c);result(s.title,c.r,dd)}));on('bk',back)}
function result(title,text,d,extra=''){if(missionScene&&curStep()&&curStep().scene===missionScene)sceneOK=true;modal(`<h2>${title}</h2><p>${text||''}</p><div>${chips(d)}</div>${extra}<div class="choices">${btn('Continue','ok','pri')}</div>`,{side:!!here&&!(here.spot)});on('ok',()=>{if(sceneOK){sceneOK=false;missionScene=null;closeModal();H.leave();const s=curStep();if(s&&s.say)H.say(s.say);H.ping();setStep(act.step+1)}else back()});save();hud()}
function finish(s,c,text,extra){if(s.once)st.done[s.id]=periodKey(s);const d=apply(missionScene===s.id?{...c,cost:0}:c);result(s.title,text,d,extra)}

/* ---------- widgets ---------- */
const W_={};
W_.quiz=s=>{const Q=[
 ['A free Saturday. You…',[['Lock in at the library or a cafe for hours',{msense:1,energy:-5},'Discipline'],['Say yes to every plan people invite you to',{social:10,energy:-10},'People pleasing'],['Edit your short film',{reel:1},'Creativity']]],
 ['Buying a new coat.',[['Wait until 100% sure (and maybe splurge later)',{mood:-5},'Overthinking'],['Set a deadline and a "good enough" rule, decide in 48 hours',{msense:1,mood:5},'Decision rule'],['Buy three right now',{money:-150},'Splurge']]],
 ['Classmates post "just started my company."',[['Compare and spiral',{mood:-10},'Comparison'],['Check your own milestones instead',{mood:5},'Own timeline']]],
 ['On set you are happiest when…',[['Organizing the crew and solving problems',{hustle:1},'Path A hint'],['Directing the scene',{reel:1},'Path B hint'],['Making content about how it got made',{social:5},'Path C hint']]],
 ['Risk.',[['I usually go on the safer side',{msense:1},'Safety'],['Take creative risk, tread lightly on spending',{reel:1,msense:1},'Smart risk']]]];
 let i=0,acc={},picks=[];
 const show=()=>{if(i<Q.length){const [q,a]=Q[i];modal(`<span class="tag">Mindset</span><h2>Mirror check ${i+1}/5</h2><p>${q}</p><div class="choices">${a.map((x,j)=>btn(x[0],'a'+j)).join('')}</div>`,{side:true,lock:true});
   a.forEach((x,j)=>on('a'+j,()=>{for(const k in x[1])acc[k]=(acc[k]||0)+x[1][k];picks.push(x[2]);i++;show()}))}
  else{st.f.quizPicks=picks.join(', ');lockModal=false;
   const bars=F.mbti.map(([n,v])=>`<tr><td>${n}</td><td style="width:55%"><div class="bar"><i style="width:${v}%"></i></div></td><td>${v}</td></tr>`).join('');
   finish(s,{eff:acc,set:{quiz:1}},'The mirror reads you back.',`<p><b>INFJ</b> on a 0 to 100 scale. Only Feeling and Judging are moderate; she is close to the middle on the other two: values-driven and organized, comfortable in quiet and social settings.</p><table>${bars}</table>
   <p class="note">Plan traits: discipline, independence, passion, creativity and ambition read as strengths; risk-taking is mixed. Watch-outs: overthinking, comparison, self-doubt. Your picks: ${picks.join(', ')}.</p>`)}};show()};

W_.values=s=>{const v=[['Kind','Will I treat people well here, and will they treat me well?',st.kind],['Loyal','Will I be proud of how I got this, and can I stay loyal to the people who helped me?',st.loyal],['Inclusive','Does this put more cultures and voices on screen, or at least not fewer?',st.incl]];
 const txt=`My fixed values are kindness, loyalty and inclusivity. Where I flex is perspective: I adjust to the situation, but I do not change my values to fit a job. Before I say yes to a job, program or person I ask three questions: ${v.map(x=>x[1]).join(' ')} A "no" is a reason to stop and decide deliberately. I use the 24-hour rule for new commitments and I write my answer before important meetings.`;
 st.f.vtext=txt;finish(s,{cost:1,eff:{mood:5},set:{vstate:1}},'Your one-page values statement:',`<p style="background:rgba(255,255,255,.06);border-radius:10px;padding:12px">${txt}</p><table>${v.map(x=>`<tr><td><b>${x[0]}</b></td><td>${x[2]}/100</td></tr>`).join('')}</table>`)};

W_.pitch=s=>{const vis=[[F.vision,1],['Become a famous director by 25, whatever it takes.',0],['Earn the highest salary possible, in any industry.',0]].sort(()=>Math.random()-.5);
 modal(`<span class="tag">Vision and strategy</span><h2>Step 1 · Which vision is hers?</h2><div class="choices">${vis.map((v,i)=>btn(v[0],'v'+i)).join('')}${btn('Back','bk','ghost')}</div>`,{side:true});on('bk',back);
 vis.forEach((v,i)=>on('v'+i,()=>{const ok=v[1];
  modal(`<span class="tag">Vision and strategy</span><h2>Step 2 · Pick the main path</h2><p class="note">${ok?'Right: that is the vision from the interviews.':'Not quite: her vision is about multicultural stories, family and enough money to travel.'}</p>
   ${st.f.pathScore?`<p class="note">Scorecard so far: A ${st.f.pathScore.A||0} · B ${st.f.pathScore.B||0} · C ${st.f.pathScore.C||0}</p>`:''}
   <div class="choices">${Object.entries(F.paths).map(([k,p])=>btn(`${p.name}<small>Fit: ${p.fit}. Pay: ${p.pay}. Risk: ${p.risk}.</small>`,'p'+k)).join('')}</div>`,{side:true});
  ['A','B','C'].forEach(k=>on('p'+k,()=>{
   const sw=[['S','Organizer who became Head of Production at BMP'],['O','Paid summer 2027 internships are open now'],['O','Demand for multicultural and international content'],['W','Overthinking and slow decisions'],['T','Studio consolidation and layoffs']];
   modal(`<span class="tag">Vision and strategy</span><h2>Step 3 · Justify it with one SWOT card</h2><p class="note">Position: Speculative (high opportunity, high threat). Worth pursuing, with protection.</p><div class="choices">${sw.map((x,i)=>btn(`${x[0]} · ${x[1]}`,'w'+i)).join('')}</div>`,{side:true});
   sw.forEach((x,i)=>on('w'+i,()=>{const good='SO'.includes(x[0]);st.f.path=k;st.f.pitched=1;st.f.justify=`${x[0]}: ${x[1]}`;
    finish(s,{cost:1,eff:good?{hustle:1,mood:5}:{mood:-3}},good?`You pitch path ${k} as the main path and keep the other two as low-cost experiments. The room nods.`:`A ${x[0]==='W'?'weakness':'threat'} is a reason for protection, not a reason to pick. WT strategy: keep three months saved and keep paths B and C alive. You still pitch path ${k}.`,
    `<p class="note">The plan's recommendation: A as main path; B and C as cheap experiments; decide the weighting after summer 2027.</p>`)}))}))}))};

W_.budget=s=>{const first=!st.f.budgetDone;
 modal(`<span class="tag">Measurement and management</span><h2>Budget</h2><p class="note">Numbers from the plan's workbook (2026 tax rules as a proxy). Year one starts from your savings and includes move-in costs.</p>
 <div class="row"><label>City <select id="bc"><option value="NY">New York</option><option value="LA">Los Angeles</option></select></label>
 <label>Salary <select id="bs"><option>44000</option><option selected>50000</option><option>58000</option></select></label>
 <label>Rent <select id="br"></select></label>
 <label>Housing <select id="bh"><option value="room">Room in a shared apartment</option><option value="apt">Apartment alone</option></select></label>
 <label><input type="checkbox" id="bd" checked> Driving lessons in year one ($700)</label></div>
 <p><label>Savings at move-in: <b id="bvl"></b><br><input type="range" id="bv" min="0" max="8000" step="50" style="width:100%"></label></p>
 <div id="bo"></div><div class="choices">${btn(first?'Lock in these decisions (1 time block)':'Lock in these decisions','lk','pri',first&&st.blocks<1)}${btn('Back','bk','ghost')}</div>`,{side:true});
 const c=$('#bc'),r=$('#br'),sv=$('#bv');sv.value=Math.max(0,st.money);if(st.f.city)c.value=st.f.city;
 const fillR=()=>{r.innerHTML=F.rents[c.value].map(([n,v])=>`<option value="${v}">${n} ($${v})</option>`).join('')};
 const calc=()=>{const city=c.value,sal=$('#bs').value,rent=+r.value,avg=F.rents[city][0][1];
  let bal=F.yearOne[city][sal]+13*(avg-rent)+(+sv.value)+($('#bd').checked?0:F.drive);const apt=$('#bh').value==='apt';if(apt)bal-=12000;
  const sur=F.surplus[city][sal]+(avg-rent)-(apt?1000:0);$('#bvl').textContent=money(+sv.value);
  $('#bo').innerHTML=`<p>Monthly surplus <span class="big">${money(sur)}</span><br>Year-one balance <span class="big" style="color:${bal<0?'var(--bad)':'var(--ok)'}">${money(bal)}</span></p>
  <p class="note">Net pay per month at $50,000: NY ${money(F.net.NY)}, LA ${money(F.net.LA)}. Move-in savings needed: NY ${money(F.target.NY)}, LA ${money(F.target.LA)}. Three-month cushion (NY): ${money(F.cushion)}, about 22 months at $367. ${apt?'Apartment alone is not in the plan; the game assumes $1,000 more rent a month (invented number).':'The plan: rent a room, not an apartment, in year one.'}</p>`;return{city,sal,rent,apt,bal}};
 fillR();calc();c.onchange=()=>{fillR();calc()};['bs','br','bh','bd'].forEach(id=>$('#'+id).onchange=calc);sv.oninput=calc;
 on('bk',back);
 on('lk',()=>{const o=calc();st.f.city=o.city;st.f.housing=o.apt?'apartment':'room';st.f.budgetDone=1;st.f.budgetLine=`${o.city==='NY'?'New York':'Los Angeles'}, $${(+o.sal).toLocaleString()}, rent $${o.rent}, ${o.apt?'apartment':'room'}; year-one balance ${money(o.bal)}`;
  finish(s,{cost:first?1:0,eff:first?{msense:2}:{}},`Locked: ${st.f.budgetLine}.`,'<p class="note">You can come back and change it until you move.</p>')})};

W_.cycle=s=>{const stages=['Displacement: streaming changed how TV is made and sold','Boom and euphoria: heavy spending, wide hiring','Profit-taking and distress: cuts, 2023 strikes','Panic and contraction: layoffs, mergers, fewer shows','Recovery (predicted): fewer, larger companies; jobs return to people with proven skills'];
 const cur=st.m<=18?3:4;
 finish(s,{cost:1,eff:{msense:1},set:{cycleRead:1}},`Ticker: ${phase()}.`,`<table>${stages.map((x,i)=>`<tr><td>${i===cur?'<b style="color:var(--gold)">▶ '+x+'</b>':x}</td></tr>`).join('')}</table><p class="note">Stage labels are the plan's judgment, not data. Prediction: 2027 is the hardest year for paid roles; 2029–2031 recovers gradually, likely in lower-budget, international and multicultural content.</p>`)};

W_.resume=s=>{const R=F.resume.map((x,i)=>[...x,i]).sort(()=>Math.random()-.5);const sel=new Set();
 const draw=()=>{modal(`<span class="tag">Marketing</span><h2>Resume workshop</h2><p>Pick the four bullets that sell "organizer and multicultural storyteller who can make things happen." Results beat adjectives.</p><div class="q">${R.map(x=>`<button class="${sel.has(x[2])?'sel':''}" id="r${x[2]}">${x[0]}</button>`).join('')}</div>
  <div class="choices">${btn(`Print the one-pager (${sel.size}/4)`,'go','pri',sel.size!==4||st.blocks<1)}${btn('Back','bk','ghost')}</div>`,{side:true});
  R.forEach(x=>on('r'+x[2],()=>{sel.has(x[2])?sel.delete(x[2]):sel.size<4&&sel.add(x[2]);draw()}));on('bk',back);
  on('go',()=>{const picked=[...sel].map(i=>F.resume[i]);const sc=picked.filter(x=>x[1]).length;st.f.resumeScore=sc;st.f.bullets=picked.map(x=>x[0]);
   finish(s,{cost:1,eff:{hustle:sc>=4?2:1,mood:sc>=4?5:0},set:{resume:1}},sc===4?'All four are results. This resume gets read.':`${sc} of 4 are results. Vague bullets like "hard worker" get skipped by recruiters.`,`<ul>${picked.map(x=>`<li>${x[0]}</li>`).join('')}</ul>`)})};draw()};

W_.programs=s=>{const season=st.m<=5;const chip={fits:'Fits',ask:'Ask first',no:'Not eligible'};
 modal(`<span class="tag">Marketing</span><h2>Programs and contacts</h2><p class="note">Eligibility from each program's published rules for F-1 students, checked Dec. 11, 2026. Rule one: authorization first. ${season?'Internship season: applying costs 1 time block.':'Summer 2027 internship applications are closed in the game.'}</p>
 <table>${F.programs.map((p,i)=>`<tr><td><b>${p.n}</b><br><span class="note">${p.why}. ${p.c}</span></td><td style="width:110px"><span class="tag ${p.s==='fits'?'g':p.s==='no'?'':'v'}">${chip[p.s]}</span>${st.f['ap'+i]?'<br>Applied':season?btn('Apply','ap'+i,'',st.blocks<1):''}</td></tr>`).join('')}</table>
 <div class="choices">${btn('Back','bk','ghost')}</div>`,{side:true});
 on('bk',back);
 F.programs.forEach((p,i)=>on('ap'+i,()=>{const no=p.s==='no';const c={cost:1,set:{['ap'+i]:1},eff:no?{mood:-5}:{hustle:1,energy:-5},inc:no?{}:{apps:1}};
  finish(s,c,no?`${p.n}: the posting rules you out. That block is gone. Authorization first.`:`Applied to ${p.n}.${p.s==='ask'?' You email the recruiter with your OPT dates.':''}${!st.f.oge?' Note: you have not confirmed your OPT approval date yet.':''}`)}))};

W_.covey=s=>{const T=F.covey.map((x,i)=>[...x,i]),pick={};
 const draw=()=>{modal(`<span class="tag">Task prioritization</span><h2>Covey matrix</h2><p class="note">Dec 2026 to May 2027. Q1 do now · Q2 schedule · Q3 limit or delegate · Q4 drop.</p>
  ${T.map(t=>`<div><b>${t[0]}</b><div class="q">${[1,2,3,4].map(q=>`<button id="t${t[2]}_${q}" class="${pick[t[2]]===q?'sel':''}">Q${q}</button>`).join('')}</div></div>`).join('')}
  <div class="choices">${btn(`Set next month's time (${Object.keys(pick).length}/${T.length})`,'go','pri',Object.keys(pick).length<T.length||st.blocks<1)}${btn('Back','bk','ghost')}</div>`,{side:true});
  T.forEach(t=>[1,2,3,4].forEach(q=>on(`t${t[2]}_${q}`,()=>{pick[t[2]]=q;const y=$('#panel').scrollTop;draw();$('#panel').scrollTop=y})));on('bk',back);
  on('go',()=>{const sc=T.filter(t=>pick[t[2]]===t[1]).length;st.f.coveyScore=`${sc}/${T.length}`;st.f.bonus=sc>=8?1:0;
   finish(s,{cost:1,eff:{msense:1,mood:sc>=8?5:0}},`${sc} of ${T.length} match the plan's matrix. ${sc>=8?'Next month you get an extra time block.':'Close. Q2 is where relationships and rest live; she tends to postpone them.'}`,`<p class="note">Plan answer: Q1 applications, Japan paperwork, semester work. Q2 resume, networking, Japanese. Q3 reactive messages, extra commitments. Q4 LinkedIn comparison, late-night scrolling.</p>`)})};draw()};

W_.review=s=>{const sc=st.f.pathScore||{A:0,B:0,C:0};
 modal(`<span class="tag">Task prioritization</span><h2>Quarterly review</h2><p>Which path gave you the most energy and looked most promising this quarter? A path that scores highest two quarters in a row becomes the main path.</p>
 <div class="choices">${['A','B','C'].map(k=>btn(`${F.paths[k].name}<small>Score so far: ${sc[k]||0}</small>`,'r'+k)).join('')}${btn('Back','bk','ghost')}</div>`,{side:true});
 on('bk',back);
 ['A','B','C'].forEach(k=>on('r'+k,()=>{sc[k]=(sc[k]||0)+1;st.f.pathScore=sc;const last=st.f.lastTop;st.f.lastTop=k;
  let t=`Scored. Savings ${money(st.money)}; OPT days used ${grad()?st.opt:0}.`;if(last===k&&st.f.path!==k){st.f.path=k;t+=` Path ${k} won two quarters in a row: it is now your main path.`}
  finish(s,{eff:{mood:3}},t)}))};

/* ---------- three seasons: episodes, choices, the company ---------- */
const ALLEPS=SG.episodes,cnt=t=>ALLEPS.filter(e=>(!e.on||e.on.includes(t))&&e.path!=='indie').length;
const eps=()=>ALLEPS.filter(e=>(!e.on||e.on.includes(st&&st.track))&&(!e.path||e.path===(st&&st.path))&&(!e.needPath||(st&&st.path))&&(!e.need||ok(e.need))),epNo=(i=st.ep||0)=>{const L=eps(),e=L[Math.min(i,L.length-1)];return L.filter((x,k)=>x.season===e.season&&k<=i).length},EP=()=>{const L=eps();return L[Math.min(st.ep||0,L.length-1)]},seasonOf=()=>EP().season;
const epTotal=()=>!st||!st.track?Math.max(cnt('FB'),cnt('FS'),cnt('S')):st.track==='F'?Math.max(cnt('FB'),cnt('FS')):cnt(st.track);
const DIV={},DK=[];const coLevels=()=>0;
const ok=c=>{if(!c)return true;if(c.includes('&'))return c.split('&').every(ok);const n=c[0]==='!',k=n?c.slice(1):c;const v=k==='broke'?st.money<3631:!!(st.f&&st.f[k]);return n?!v:v};
const routeName=()=>st.path?SG.paths[st.path]:SG.routes[st.track]||'Route decided by the coffee run';
const goalNow=()=>EP().season>3?SG.goal4:SG.goal,goalBy=()=>EP().season>3?'Season 5':'Season 3';
/* season 4: the three partners she recruited, her mentor, and {words} filled into any mission text */
const crewIds=()=>{const c=(st.crew||[]).slice(0,3);for(const k of ['c1','c2','c3','c4','c5'])if(c.length<3&&!c.includes(k))c.push(k);return c};
const crew=()=>crewIds().map(id=>({id,...SG.parties.crew[id]}));
const bianca=()=>st.track==='FB';
const fillDeep=x=>typeof x==='string'?fillT(x,tv()):Array.isArray(x)?x.map(fillDeep):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,fillDeep(v)])):x;
function setMood(e=EP()){if(H.marquee)H.marquee(e.id==='s5_prem');if(H.fiesta)H.fiesta(e.id==='s5_fiesta'&&st.dress&&st.dress.length?st.dress:null);H.weather&&H.weather(e.weather||null);if(e.tod!=null)H.timeChanged(e.tod)}
const fsRank=()=>st.f.buzzOK?'Assistant production coordinator · New York':'Set PA · New York';
function bank(label,amt){st.money+=amt;st.ledger=st.ledger||[];st.ledger.push([EP().date,label,amt])}
function pushEmpire(){H.city&&H.city(st.city==='NY'?'NY':'LA')}
function lessonCard(l){return l?`<div class="lesson"><span>Industry notebook · ${l[0]}</span>${l[1]}</div>`:''}
const execLine=()=>{const r=st.f.execMoney||0;return r>=20000?'Both money execs first, then the job. You walked out with $20,000 and an offer. Perfect order.':r>0?`You got ${money(r)} before the job exec found you. Not bad.`:'You went straight to the job exec. A job, but no extra money tonight.'};
const tv=()=>({coffeeLine:coffeeLine(),coffeeReply:coffeeReply(),company:'the group',city:st.city==='NY'?'New York':'Los Angeles',rank:rank().t,savings:money(st.money),execLine:execLine(),fsRank:fsRank(),raised:money(st.f.raised||0),...words(),...words5()});
function words5(){const p=prog(),c=crowd();return{progShort:p?p.short.replace(/^the /,'The '):'',libr:st.city==='NY'?'the public library':'the quiet room at the talent agency',letterQ:p&&st.f.adm?'Go, wait a year, or turn it down?':'What goes on the card?',seatsLA:c.la,whoLA:c.laWho}}
function words(){const c=crew();return{p1:c[0].name,p2:c[1].name,p3:c[2].name,mentor:bianca()?'Bianca Duval':'Sebastian St. James',mentorFirst:bianca()?'Bianca':'Sebastian',mentorCo:bianca()?"Bianca's company":"Sebastian's company"}}

async function epFinale(){const e=EP();const c=(e.cuts||[]).find(x=>ok(x.if))||e.cut;
 if(c)await H.cutscene({card:null,time:e.time,shots:[{...c,subs:c.subs.map(x=>[fillT(x[0],tv()),fillT(x[1],tv())])}]});choiceModal(e)}
function choiceModal(e){showTracker();const c=e.season>3?fillDeep(e.choice):e.choice;const L=c.opts.map((o,i)=>[o,i]).filter(([o])=>ok(o.if));
 const tags=o=>[o.tag||'',o.money?`${o.money>0?'+':'−'}${money(Math.abs(o.money)).replace('-','')}`:''].filter(Boolean).map(t=>`<em>${t}</em>`).join('');
 modal(`<span class="tag">Season ${e.season} · Episode ${epNo()}</span><span class="tag v">${L.length>1?'Your call':'Next'}</span><h2>${c.q}</h2>
  <div class="choices cyoa">${L.map(([o,i])=>btn(`<b>${o.t}</b><small>${o.d}</small><span class="tg">${tags(o)}</span>`,'o'+i)).join('')}</div>
  <p class="note">Choices and every dollar amount are invented for play, except plan figures marked as such.</p>`,{lock:true});
 L.forEach(([o,i])=>on('o'+i,()=>{lockModal=false;pickChoice(e,o,i)}))}
function pickChoice(e,o,i){st.finale=false;st.choices[e.id]=i;if(o.flag)st.f[o.flag]=1;
 const d=apply({eff:{...(o.eff||{})}});
 if(o.money){bank(o.bank||o.t,o.money);d.push([o.bank||'Savings',o.money,1])}
 if(o.rep){st.rep=Math.max(0,Math.min(100,(st.rep||0)+o.rep));d.push(['Reputation',o.rep])}
 if(o.path)st.path=o.path;for(const [l,a] of o.extra||[]){bank(l,a);d.push([l,a,1])}
 if(o.team){st.team=(st.team||0)+o.team;d.push(['Partners',o.team])}
 if(o.path)d.push([SG.paths[o.path],0]);
 if(o.route){st.track=o.route;d.push([o.tag||SG.routes[o.route],0])}
 if(o.city){st.city=o.city;d.push([`Moved to ${o.city==='NY'?'New York':'Los Angeles'}`,0])}
 const pr=o.promo||e.promo;if(pr){st.rankT=pr;d.push([`New badge: ${pr}`,0])}
 if(e.lesson&&!st.lessons.some(l=>l[0]===e.lesson[0]))st.lessons.push(e.lesson);
 msg(`${e.title}: ${o.t}`);st.epDone=true;save();hud();
 const last=e.final||(e.choice&&e.choice.final),endS=!last&&eps()[st.ep+1]&&eps()[st.ep+1].season!==e.season;
 modal(`<span class="tag g">Episode ${epNo()} complete</span><h2>${o.t}</h2><p>${o.r}</p>${e.id==='n4_fork'&&st.f.wrote?`<p><i>${st.f.wrote===o.path?'It is the answer you wrote down.':st.f.late?'It is not what you wrote down. The clock got there first. You keep the paper.':'It is not what you wrote down. You keep the paper anyway.'}</i></p>`:''}<div>${chips(d)}</div>${lessonCard(e.lesson)}
  <p class="note">${last?'That was the last mission.':'The next mission starts right away. You can still roam between steps.'}</p>
  <div class="choices">${btn(last?'See your ending':endS?`End of Season ${e.season}`:'Continue','ok','pri')}</div>`,{lock:true});
 on('ok',()=>{lockModal=false;if(last)ending();else{closeModal();advance()}});H.react('agree')}

function askAdvance(){if(H.inside())H.leave(true);if(st.over)return ending();if(st.epDone)return advance();
 const sm=storyMission();modal(`<h2>Not yet</h2><p>Finish <b>${EP().title}</b> to move the story forward. ${act?'It is active now.':'It is waiting for you.'}</p>
  <div class="choices">${act?'':btn(sm&&sm.giver!=='self'?`Mark ${sm.who} on the map`:'Start it now','go','pri')}${btn('Keep exploring','bk','ghost')}</div>`);
 on('go',()=>{closeModal();if(sm.giver==='self')startMission(sm);else{H.waypoint({at:sm.giver,label:'Talk to '+sm.who,scene:true,giver:true});toast(`Marked: ${sm.who}`)}});on('bk',closeModal)}
let advancing=false;
async function advance(){if(advancing||!st.epDone||st.over)return;while(eps()[st.ep+1]&&st.choices[eps()[st.ep+1].id]!=null)st.ep++;const n=eps()[st.ep+1];if(!n)return ending();advancing=true;
 try{if(H.inside())H.leave(true);const prevS=seasonOf();st.ep++;st.epDone=false;st.m=EP().m;st.max=4;st.blocks=4;st.energy=clamp('energy',st.energy+25);
  if(EP().city)st.city=EP().city;
  if(act&&act.kind==='job'){act=null;st.act=null;H.waypoint(null);showTracker()}const want=st.city==='NY'?'NY':'LA',fly=H.cityNow&&H.cityNow()!==want;save();await H.newMonth();pushEmpire();
  const s=seasonOf(),s2=s!==prevS&&s===2;setMood();const op=EP().open&&{time:EP().open.time,shots:fillDeep(EP().open.shots)};if(s!==prevS&&s===5){await playCut('s4_end',tv());await new Promise(r=>season4Card(r))}if(s!==prevS&&s===4){const E=SG.endings[st.track]||SG.endings.S;await playCut(E.cut,tv());await new Promise(r=>seasonCard(r))}if(fly&&!s2)await H.cutscene(flightCut(want));if(s!==prevS){if(s===2)await H.cutscene(endOne());await playCut(s===2?(st.track==='FB'?'s2_la':'s2_ny'):s===5?'s5_open':s===4?'s4_open':'s3_bk',tv())}else if(!fly)await H.cutscene({card:[`Episode ${epNo()} · ${EP().title}`,EP().date],time:op?op.time:undefined,shots:op?op.shots:[]});else if(op)await H.cutscene({card:null,...op});if(H.unfade)await H.unfade();
  hud();refreshMissions();toast(`${EP().date} · ${chapter()}`);setTimeout(()=>{autoStory();if(!act){const sm=storyMission();if(sm&&sm.giver!=='self')H.think(`${sm.who} wants to see me. ${sm.title}.`)}},1200);save()}finally{advancing=false}}

function seasonCard(cb){const g=SG.goal,hit=st.money>=g;modal(`<span class="tag g">Season 3 complete</span><span class="tag v">${SG.routes[st.track]}</span><h2>Quarterly review</h2>
  <table><tr><td>Savings</td><td><b>${money(st.money)}</b> of the ${money(g)} goal <b style="color:var(${hit?'--ok':'--warn,#f5c451'})">${hit?'· reached':'· not yet'}</b></td></tr><tr><td>Partners</td><td>${crew().map(c=>c.name).join(', ')}</td></tr><tr><td>Reputation</td><td>${st.rep}/100</td></tr></table>
  <h3 style="margin-top:12px">Season 4 · The Fork (2030)</h3><p>The new goal is <b>${money(SG.goal4)} in savings by the end of Season 5</b>, and one film made. A film's budget is never counted as savings.</p><p class="note">Every dollar amount here is a game number.</p><div class="choices">${btn('Start Season 4','go','pri')}</div>`,{lock:true});
 on('go',()=>{lockModal=false;closeModal();cb()})}
/* commencement, then the plane lands where she chose */
function endOne(){const c=JSON.parse(JSON.stringify(CUT.s1_end)),la=st.track==='FB';c.shots.push(la?{shot:'landLA',subs:[['','June 2028. Los Angeles.'],['Julia (thinking)','Wheels down. Back where this started.']]}:{shot:'landNY',subs:[['','June 2028. New York.'],['Julia (thinking)','Wheels down. Home, for now.']]});return c}
function flightCut(to){const ny=to==='NY';if(EP().fly)return{card:[ny?'Los Angeles → New York':'New York → Los Angeles',`Episode ${epNo()} · ${EP().title} · ${EP().date}`],time:.42,shots:[{shot:'takeoff',subs:[['',EP().fly[0]],['Julia (thinking)',EP().fly[1]]]}]};if(EP().season>3)return{card:[ny?'Los Angeles → New York':'New York → Los Angeles',`Episode ${epNo()} · ${EP().title} · ${EP().date}`],time:ny?.02:.42,shots:[{shot:'takeoff',subs:[['',ny?'The red-eye back to New York. Half the seats are empty.':'A morning flight to Los Angeles.'],['Julia (thinking)',ny?'One box in the next seat. I put the seatbelt on it.':'The last time I worked on this lot, I had a walkie and a list.']]},ny?{shot:'nyArrive',subs:[['','Brooklyn, in the snow.']]}:{shot:'lotCrane',subs:[['','The Palmview lot. Same gate. Different badge.']]}]};return{card:[ny?'Los Angeles → New York':'New York → Los Angeles',`Episode ${epNo()} · ${EP().title} · ${EP().date}`],time:.42,shots:[{shot:'takeoff',subs:[['',ny?'A morning flight to New York.':'A morning flight back to Los Angeles.'],['Julia (thinking)',ny?'Everything I need fits in two bags. The rest I can figure out there.':'Back to the lot. Same plan, new title.'],['','Five hours, one window seat.']]},ny?{shot:'nyArrive',subs:[['','Brooklyn. A brownstone on a tree-lined block.'],['Julia (thinking)','Home for now. The office is the glass tower around the corner.']]}:{shot:'lotCrane',subs:[['','Los Angeles. The Palmview lot.']]}]}}
async function ending(){if(st.path)return ending5();const E=SG.endings[st.track]||SG.endings.S;if(!st.endCut){st.over=true;st.endCut=1;save();await playCut(E.cut,tv())}st.over=true;act=null;st.act=null;H.waypoint(null);H.guests&&H.guests(null);showTracker();save();
 const goal=SG.goal,hit=st.money>=goal;
 modal(`<span class="tag g">Ending · ${routeName()}</span><h2>${E.title}</h2>
  <p>Julia runs her own venture out of Brooklyn with a mastermind group of ${(st.team||3)+1}, and works between New York and Los Angeles.</p>
  <table><tr><td>Savings</td><td><b>${money(st.money)}</b> of the ${money(goal)} goal <b style="color:var(${hit?'--ok':'--warn,#f5c451'})">${hit?'· reached':'· not yet'}</b></td></tr><tr><td>Reputation</td><td>${st.rep}/100</td></tr>
  <tr><td>Compass</td><td>kind ${st.kind} · loyal ${st.loyal} · inclusive ${st.incl}</td></tr><tr><td>Five-year plan</td><td>Carry one project from idea to screen: <b style="color:var(--ok)">done</b></td></tr></table>
  <h3 style="margin-top:12px">Money</h3><table>${(st.ledger||[]).map(r=>`<tr><td class="note">${r[0]}</td><td>${r[1]}</td><td style="text-align:right">${r[2]<0?'−':'+'}${money(Math.abs(r[2]))}</td></tr>`).join('')}</table>
  <h3 style="margin-top:12px">Your choices</h3><ol class="steps">${eps().map(e=>st.choices[e.id]!=null?`<li><b>${e.title}:</b> ${e.choice.opts[st.choices[e.id]].t}</li>`:'').join('')}</ol>
  <p class="note">Julia's career story and everyone in it are fictional; dollar amounts are invented for play except the New York move cost from her plan. Not legal advice. Confirm OPT and H-1B rules with Brown's international office.</p>
  <div class="choices">${btn('Plan printout','pp','gold')}${btn('Play again','ng','pri')}</div>`,{lock:true});
 on('pp',printout);on('ng',()=>{lockModal=false;newGame();closeModal()})}

function season4Card(cb){const E=SG.endings4[st.path],g=SG.goal4,N=x=>fillT(x,tv());const film=st.path==='indie'?'Shot. The edit is half done and the film is still hers.':'Not yet. The script is in the box, and the box is in Brooklyn.';
 modal(`<span class="tag g">Season 4 complete</span><span class="tag v">${routeName()}</span><h2>${E.title}</h2><p>${E.text}</p><table><tr><td>Savings</td><td><b>${money(st.money)}</b> of the ${money(g)} goal</td></tr><tr><td>One film made</td><td>${film}</td></tr><tr><td>Her company's petition</td><td>${st.f.filed?'Filed in 2030':'Still in the drawer'}</td></tr><tr><td>Master's program</td><td>${prog()?'Applied to '+prog().short+'. They answer in spring.':'No application this year'}</td></tr>${st.f.learned?`<tr><td>One thing she learned</td><td>${st.f.learned}</td></tr>`:''}</table>
  <h3 style="margin-top:12px">Season 5 · Greenlight (2031)</h3><p>Finish the film. Reach <b>${money(g)} in savings</b>. Then decide what the next five years are for.</p><p class="note">Every dollar amount here is a game number.</p><div class="choices">${btn('Start Season 5','go','pri')}</div>`,{lock:true});on('go',()=>{lockModal=false;closeModal();cb()})}
function companyApp(){const goal=goalNow(),pct=Math.min(100,st.money/goal*100);
 modal(`<span class="tag g">Savings</span><span class="tag v">${routeName()}</span><h2>${money(st.money)} <span class="note">of ${money(goal)} by the end of ${goalBy()}</span></h2>${st.film?`<p>Film budget, kept apart from savings: <b>${money(st.film)}</b></p>`:''}
  <div class="bar" style="height:10px;margin:8px 0 14px"><i style="width:${pct}%"></i></div>
  <table>${(st.ledger||[]).map(r=>`<tr><td class="note">${r[0]}</td><td>${r[1]}</td><td style="text-align:right">${r[2]<0?'−':'+'}${money(Math.abs(r[2]))}</td></tr>`).join('')}</table>
  <p class="note">Amounts are invented for play, except the New York move cost from Julia's plan.</p>
  <h3>Industry notebook</h3>${st.lessons.length?st.lessons.map(lessonCard).join(''):'<p class="note">Lessons appear here as you play.</p>'}${btn('Close','bk','ghost')}`);on('bk',closeModal)}

/* ---------- ending + printout ---------- */
function season(){if(st.f.safeJob&&st.job&&st.job.path==='brand')return['Season of the Gilded Contract','Good money, and a compass that keeps asking questions.'];
 if(st.f.backupEU&&!st.job)return['Season of the Wider Map','The clock ran short here, so the story moves between countries, as she always has.'];
 if(st.job&&st.f.backupLA)return['Season of the West Coast Turn','Los Angeles, where the scripted jobs are. Time to drive.'];
 if(st.job&&st.job.path==='A')return['Season of the Green Light','Development desk, notes, tracking boards, and a slate of stories waiting.'];
 if(st.job&&st.job.path==='B')return['Season of the Indie Crew','Long days, small budgets, a community of filmmakers being built.'];
 if(st.job&&st.job.path==='C')return['Season of the Story Feed','Showing audiences how films get made, one post at a time.'];
 return['Season of the Open Question','No job yet, but every experiment left evidence. The playbook still works.']}
function auth(){if(st.job)return st.f.askedSponsor?'Employed on post-completion OPT; employer plans to register her in the March H-1B lottery (Level I = 1 entry; reaching Level II doubles it).':'Employed on post-completion OPT; sponsorship not yet confirmed.';
 if(grad())return`Post-completion OPT: ${st.opt} of 90 unemployment days used.${st.f.backupEU?" Exploring Europe with Brown's international office.":''}`;return'Student (F-1); pre-completion OPT '+(st.f.oge?'date confirmed':'date not confirmed')}
function plan(){const [sn,sd]=season(),p=F.paths[st.f.path||'A'],ps=st.f.pathScore||{};
 return{sn,sd,rows:[
  ['Mindset','2. Mindset',`INFJ (I 9, N 22, F 50, J 41). Mirror picks: ${st.f.quizPicks||'not done'}.`],
  ['Values and ethics','3. Values and ethics',`${st.f.vstate?'Statement written.':'Statement not written.'} Compass: kind ${st.kind}, loyal ${st.loyal}, inclusive ${st.incl}.`],
  ['Vision and strategy','4. Vision and strategy',`Main path ${p.name}. Justified by ${st.f.justify||'not yet pitched'}.`],
  ['Measurement and management','5. Measurement and management',`${st.f.budgetLine||'Budget not run'}. Savings now ${money(st.money)} vs ${money(F.target[cityOf()])} move-in target.`],
  ['Milestones and cycles','6. Milestones and cycles',`Cycle: ${phase()}. ${auth()}`],
  ['Marketing','7. Marketing',`Resume: ${st.f.resume?`${st.f.resumeScore}/4 results bullets`:'not revised'}. Internship applications: ${st.f.apps||0}. ${st.f.sony?'Followed up with the Sony alumna.':''}`],
  ['Management and leadership','8. Management and leadership',`Conflict style chosen: ${({civil:'upfront and civil',please:'people-pleasing',avoid:'avoid'})[st.f.lead]||'not tested'}. ${st.f.delegated?'Delegated call sheets.':''}`],
  ['Task prioritization','9. Task prioritization',`Covey match: ${st.f.coveyScore||'not sorted'}. Path scorecard: A ${ps.A||0}, B ${ps.B||0}, C ${ps.C||0}.`]],
  score:`Compass ${Math.round((st.kind+st.loyal+st.incl)/3)}/100 · Savings ${money(st.money)} of ${money(goalNow())} · Network ${st.hustle}/10 · Reel ${st.reel}/10`,
  job:`${rank().t} · ${routeName()}`}}
function planText(){const P=plan();return`JULIA'S FIVE-YEAR PLAN: GAME PRINTOUT (${EP().date})\n${P.sn}. ${P.sd}\nVision: ${F.vision}\nJob: ${P.job}\n${P.score}\n\n${P.rows.map(r=>`${r[0]} (plan section ${r[1]}): ${r[2]}`).join('\n')}\n\nGame odds and some prices are invented for play. Not legal advice. Confirm OPT and H-1B rules with Brown's international office.`}
function planHTML(){const P=plan();return`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Julia's plan printout</title><style>body{font:14px/1.45 Georgia,serif;max-width:720px;margin:24px auto;color:#1c1030}h1{font-size:24px;margin:0}td{border-bottom:1px solid #ccc;padding:6px;vertical-align:top}table{border-collapse:collapse;width:100%}</style></head><body><h1>Julia's five-year plan: game printout</h1><p><b>${P.sn}.</b> ${P.sd}<br>As of ${EP().date}. Job: ${P.job}. ${P.score}</p><p><i>${F.vision}</i></p><table>${P.rows.map(r=>`<tr><td><b>${r[0]}</b><br><small>Plan section ${r[1]}</small></td><td>${r[2]}</td></tr>`).join('')}</table><p><small>Game odds and some prices are invented for play. Not legal advice. Confirm OPT and H-1B rules with Brown's international office.</small></p></body></html>`}
function printout(){const P=plan();
 modal(`<span class="tag g">Attachment page</span><h2>Plan printout</h2><p><b>${P.sn}.</b> ${P.sd}</p><p class="note">${P.job} · ${P.score}</p><table>${P.rows.map(r=>`<tr><td><b>${r[0]}</b><br><span class="note">§ ${r[1]}</span></td><td>${r[2]}</td></tr>`).join('')}</table>
 <div class="choices">${btn('Copy as text','cp','gold')}${btn('Open printable page','op')}${btn('Close','bk','ghost')}</div><p class="note" id="cpm"></p>`);
 on('cp',async()=>{const t=planText();try{await navigator.clipboard.writeText(t);$('#cpm').textContent='Copied. Paste it into the plan doc.'}catch(e){$('#cpm').innerHTML=`<textarea style="width:100%;height:160px;background:#111;color:#eee">${t}</textarea>Select all and copy.`}});
 on('op',()=>{const u=URL.createObjectURL(new Blob([planHTML()],{type:'text/html'}));const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();$('#cpm').textContent='If no tab opened, use Copy as text instead.'});
 on('bk',st.over?ending:closeModal)}
/* ---------- phone ---------- */
const APPS=[['Missions','#f5c451','★',missionsApp],['Savings','#38d39f','$',companyApp],['Post','#ff3d8b','✦',postApp],['Photos','#3a86ff','▣',photosApp],['Notes','#ffb020','✎',notes],['Plan','#ff3d8b','P',printout],['Guide','#8b5cf6','§',mapping],['Log','#38d39f','≡',storyLog],['Credits','#4aa3ff','i',credits],["I'm stuck",'#2fb7c9','⤴',unstick],['Settings','#666','⚙',settings],['New game','#ff5a6e','↺',confirmNew]];
function phone(open=$('#phone').style.display!=='block'){const p=$('#phone');if(!open){p.style.display='none';H.uiOpen(modalOpen());return}
 p.innerHTML=`<div class="clock">${H.clock()}</div><div class="dt">${label(st.m)} · ${chapter()}</div>
 <div class="apps">${APPS.map((a,i)=>`<button class="app" id="ap_${i}"><i style="background:${a[1]}">${a[2]}</i>${a[0]}</button>`).join('')}</div>
 <p class="note" style="margin-top:18px">Savings ${money(st.money)} · Compass ${Math.round((st.kind+st.loyal+st.incl)/3)}</p>`;
 p.style.display='block';H.uiOpen(true);APPS.forEach((a,i)=>on('ap_'+i,()=>{phone(false);a[3]()}))}
$('#phoneBtn').onclick=()=>phone();$('#endBtn').onclick=askAdvance;
function unstick(){toast(H.unstick()?'Back in the open.':'Nothing is in the way here.')}
function notes(){const [,gt,th]=goal();const e=EP();
 modal(`<span class="tag g">Notes</span><h2>On my mind</h2><p><i>${th||gt}</i></p>
 <h3 style="margin-top:14px">Badge</h3><p>${rank().t}</p>
 <h3 style="margin-top:14px">Seasons</h3><table>${SG.seasons.map(x=>`<tr><td style="color:${x.n===e.season?'var(--gold)':x.n<e.season?'var(--ok)':'var(--dim)'}">${x.n<e.season?'✓':x.n===e.season?'●':'○'}</td><td>Season ${x.n} · ${x.name}</td><td class="note">${x.when}</td></tr>`).join('')}</table>
 <h3 style="margin-top:14px">Episodes</h3><table>${eps().map((x,i,L)=>`${!i||L[i-1].season!==x.season?`<tr><td colspan="3"><b>Season ${x.season}</b></td></tr>`:''}<tr><td style="color:${i===st.ep?'var(--gold)':i<st.ep||(i===st.ep&&st.epDone)?'var(--ok)':'var(--dim)'}">${i<st.ep||(i===st.ep&&st.epDone)?'✓':i===st.ep?'●':'○'}</td><td>${x.date}</td><td>${epNo(i)}. ${x.title}${st.choices[x.id]!=null?` <span class="note">· ${fillT(x.choice.opts[st.choices[x.id]].t,tv())}</span>`:''}</td></tr>`).join('')}</table>
 <p class="note">Route: ${routeName()}.</p>${btn('Close','bk','ghost')}`);on('bk',closeModal)}
function mapping(){modal(`<h2>How the game maps to the plan</h2><table><tr><th>Place</th><th>Application</th><th>Plan section</th></tr>${D.map(d=>`<tr><td>${d.name}</td><td>${d.app}</td><td>${d.sec}</td></tr>`).join('')}<tr><td>The studio lot</td><td>Career ladder: Set PA, Key PA, intern, founder (game framing)</td><td>4. Vision; 8. Leadership</td></tr><tr><td>Episode choices</td><td>The compass, the seven rules, paths A, B and C</td><td>Playbook; 3; 4</td></tr><tr><td>Company app</td><td>Divisions map to paths A, B and C; payouts follow the Kindleberger cycle</td><td>4. Vision (Porter); 6. Cycles</td></tr><tr><td>The New York call</td><td>City choice, rule 5 cushion, budget mini-game</td><td>5. Measurement; 4. Vision</td></tr><tr><td>Everyday places</td><td>Energy, mood, social, money (invented effects)</td><td>2. Mindset; 5. Measurement</td></tr><tr><td>Seasons</td><td>The plan's 2027 to 2031 timeline. Five seasons, to September 2031</td><td>6. Milestones and cycles</td></tr></table><p class="note">The written plan is what gets graded. This game is a companion that makes it easy to follow.</p>${btn('Close','bk','ghost')}`);on('bk',closeModal)}
function storyLog(){modal(`<h2>Story log</h2>${st.log.length?'<ul>'+st.log.map(x=>`<li>${x}</li>`).join('')+'</ul>':'<p>Nothing yet.</p>'}${btn('Close','bk','ghost')}`);on('bk',closeModal)}
function credits(){modal(`<h2>Credits and sources</h2><p>This is a game version of Julia, based on <i>Julia's Five-Year Plan</i>; her career story here is invented for play. Made with Claude.</p>
 <p class="note">Plan sources include: USCIS Policy Manual (practical training); Federal Register, weighted H-1B selection (Dec. 29, 2025); University of Houston on OPT unemployment; Television Academy Foundation FAQ; Tribeca careers FAQ; NYICFF internships; Film Independent Project Involve FAQ; Paramount internships; SpareRoom rents; USDA food plans; MTA fares; FARE Act; KFF health premiums; New York Paid Family Leave 2026 rates.</p>
 <p class="note">3D assets: textures, sky and props from Poly Haven (CC0). Characters and animations from Adobe Mixamo, via the three.js and Babylon.js example libraries; Ready Player Me avatar via Babylon.js assets (CC BY 4.0). Engine: three.js (MIT).</p>
 <p><b>Game odds, event effects and some prices are invented for play and labeled where they appear.</b> Not legal advice. Confirm OPT and H-1B rules with Brown's international office.</p><p class="note">Master's program facts come from the schools' own pages (USC School of Cinematic Arts, Columbia School of the Arts, AFI Conservatory, NYU Stern and Tisch, UCLA TFT), read December 2026. Dates change: confirm with each school. Julia's admission is invented.</p>${btn('Close','bk','ghost')}`);on('bk',closeModal)}
function settings(){const q=H.quality(),g=H.guidance();modal(`<h2>Settings</h2><p>Graphics quality</p><div class="choices">${['high','medium','low'].map(k=>btn(k[0].toUpperCase()+k.slice(1)+(q===k?' · current':''),'q_'+k,q===k?'pri':'')).join('')}</div>
 <p style="margin-top:14px">Guidance</p><div class="choices">${btn('Subtle: Julia thinks out loud near places that matter'+(g==='subtle'?' · current':''),'g_subtle',g==='subtle'?'pri':'')}${btn('Clear: objective banner and marker'+(g==='clear'?' · current':''),'g_clear',g==='clear'?'pri':'')}${btn('Close','bk','ghost')}</div>`);
 ['subtle','clear'].forEach(k=>on('g_'+k,()=>{H.guidance(k);hud();settings()}));
 ['high','medium','low'].forEach(k=>on('q_'+k,()=>{H.quality(k);settings()}));on('bk',closeModal)}
function confirmNew(){modal(`<h2>Start over?</h2><p>This erases the save in this browser.</p><div class="choices">${btn('Yes, new game','y','pri')}${btn('No','n','ghost')}</div>`);on('y',()=>{newGame();closeModal()});on('n',closeModal)}

/* ---------- HUD ---------- */
/* ---------- missions: accept from a giver, ditch any time (Q), resume from the phone ---------- */
let act=null,misTick=null,party=null;
const MP=()=>{st.mis=st.mis||{jobs:{},passed:{},ditched:{}};return st.mis};
function storyMission(){if(!st||st.over||st.epDone||st.finale)return null;const e=EP();return{...(e.season>3?{...e,brief:fillDeep(e.brief),steps:fillDeep(e.steps)}:e),kind:'story'}}
function jobsNow(){return[];if(!st||party)return[];const J=MI.jobs.filter(j=>j.id!=='coffee'),n=J.length,o=[];for(let i=0;i<3;i++)o.push(J[((st.ep||0)*3+i*3)%n]);return[...new Set(o)].filter(j=>MP().jobs[j.id]!==st.ep).map(j=>({...j,kind:'job'}))}
function findMission(id){const sm=storyMission();if(sm&&sm.id===id)return sm;const j=MI.jobs.find(x=>x.id===id);return j?{...j,kind:'job'}:null}
function availMissions(){const L=[];const sm=storyMission();if(sm&&!(act&&act.id===sm.id))L.push(sm);for(const j of jobsNow())if(!(act&&act.id===j.id))L.push(j);return L}
function refreshMissions(){if(!st)return;H.missions(availMissions().filter(m=>m.giver!=='self').map(m=>({id:m.id,at:m.giver,who:m.who,kind:m.kind,title:m.title})))}
const curStep=()=>act&&act.m.steps[act.step];
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const wayTo=q=>{const d=H.dirTo&&H.dirTo(q);return d&&d.m>5?` <span class="way">${d.a} ${d.m} m${d.via?' to the door':''}</span>`:''};
function trackerHTML(){const s=curStep();if(!s)return null;let t='';
 if(party&&party.task)t=taskLine();else if(act.hours)t=hoursLine();
 else if(party&&party.kind==='buzz')t=`<em>${money(party.raised)} of ${money(SG.parties.buzz.goal)} · ${mmss(party.ends-Date.now())} left${party.boost?' · post live +10%':''}</em>`;
 else if(party&&party.kind==='execs')t=`<em>Talked to ${Object.keys(party.talked).length} of 3 · ${money(party.raised)} so far</em>`;
 else if(party&&party.kind==='master')t=`<em>Partners ${party.recruits.length} of ${SG.parties.master.need} · ${party.guests.length-party.recruits.length-Object.keys(party.gone).length} still to meet</em>`;
 else if(act.deadline){const left=act.deadline-Date.now();t=act.m.failRestart||s.soft||act.m.steps.some(x=>x.soft)?(left>0?`<em>${mmss(left)} left</em>`:'<em>Time is up. Keep going.</em>'):left>0?`<em>${mmss(left)} for a tip</em>`:'<em>no tip, still worth finishing</em>'}
 return`<span class="${act.kind}">${act.kind==='story'?'★ Mission':'$ Lot job'}</span><b>${act.m.title}</b><div>${s.text}</div>${s.at&&!party?wayTo({}):''}${coffeeText()}${t}${act.m.note?`<p class="note">${act.m.note}</p>`:''}<small>Q ditch · free roam any time</small>`}
/* ---------- the coffee run: pick the right drinks ---------- */
const DRINKS={oat:'Oat latte',ioat:'Iced oat latte',ocap:'Oat cappuccino',whole:'Whole-milk latte',alm:'Almond latte',cb:'Cold brew',cbc:'Cold brew with cream',drip:'Black drip coffee',amer:'Americano',iamer:'Iced americano',matcha:'Matcha latte',chai:'Chai latte'};
const CREW=[['Camera','oat'],['Camera','ocap'],['Sound','iamer'],['Grip','cb'],['Grip','drip'],['Gaffer','cbc'],['Director','matcha'],['Script supervisor','chai'],['Hair and makeup','alm'],['Art department','whole'],['Camera','ioat'],['Sound','amer']];
function newOrder(){const pool=shuffle(CREW.slice());const pickd=[];const used=new Set();for(const c of pool){if(used.has(c[1])||used.has(c[0]))continue;used.add(c[1]);used.add(c[0]);pickd.push(c);if(pickd.length===4)break}
 const items={},who=[];let n=0;pickd.forEach(([w,d],i)=>{const k=i===0?2:1;items[d]=(items[d]||0)+k;n+=k;who.push([w,d,k])});if(n<5){items[pickd[1][1]]++;who[1][2]++}return{items,who}}
function orderLines(o){return o.who.map(([w,d,k])=>`${w}: ${k>1?k+' × ':''}${DRINKS[d]}`)}
function coffeeText(){const c=act&&act.cof;if(!c)return'';const lines=orderLines(c.order).map(t=>'<li>'+t+'</li>').join('');
 return `<ul class="ord">${lines}<li>Producer: decaf oat latte, no foam${c.carry?' ✓':''}</li></ul>`}
let wardrobeWait=false;
const OUTFITS=[['dress','Red dress','Short and fitted, in red, with black flats.'],['black','Black dress','Short and fitted, in black, with a thin gold belt.'],['casual','Tank top and pants','What she wore all day.']];
function wardrobe(){modal(`<span class="tag">Wardrobe</span><h2>What to wear tonight?</h2><p class="note">Pick an outfit. She changes before heading out.</p><div class="choices">${OUTFITS.map(o=>btn(o[1]+' <small>'+o[2]+'</small>','w_'+o[0],o[0]==='dress'?'pri':'')).join('')}</div>`,{lock:true});
 OUTFITS.forEach(o=>on('w_'+o[0],async()=>{lockModal=false;closeModal();st.outfit=o[0];if(H.outfit)H.outfit(o[0]);save();H.say([["Julia (thinking)",o[0]==='casual'?"Comfortable. Let's go.":"That's the one. Let's go."]]);
  const wasIn=H.inside&&H.inside();wardrobeWait=false;if(wasIn)await H.leave();setStep(act.step+1)}))}
function runPick(s){const c=act.cof;
 if(s.pick==='wardrobe'){if(st.city!=='NY'&&H.enterRoom&&!(H.inside&&H.inside())){wardrobeWait=true;H.enterRoom('room');return}return wardrobe()}
 if(PICKS[s.pick])return PICKS[s.pick](s);
 if(s.pick==='craft'){const want=c.order.items,need=Object.values(want).reduce((a,b)=>a+b,0),cnt={};Object.keys(DRINKS).forEach(k=>cnt[k]=0);const keys=shuffle(Object.keys(DRINKS));let tried=false;
  const draw=()=>{const tot=Object.values(cnt).reduce((a,b)=>a+b,0),off=[];for(const k of keys){const w=want[k]||0,g=cnt[k];if(w>g)off.push(`Still need ${w-g} × ${DRINKS[k]}`);if(g>w)off.push(`Put back ${g-w} × ${DRINKS[k]}${w?'':' (nobody ordered it)'}`)}
   modal(`<span class="tag">Craft services</span><span class="tag v"><span id="cofT">${mmss(act.deadline-Date.now())}</span> left</span><h2>Pick out the crew's order</h2>
    <ul class="ord chk">${c.order.who.map(([w,d,k])=>`<li class="${cnt[d]===k?'ok':''}">${cnt[d]===k?'✓':'○'} ${w}: <b>${k} × ${DRINKS[d]}</b></li>`).join('')}</ul>
    <p class="note">The producer's decaf is not on this table. You get it next, at the Commissary.</p>
    <div class="picker">${keys.map(k=>`<div class="pk${cnt[k]?' on':''}"><span>${DRINKS[k]}</span><button class="b sm" id="m_${k}" aria-label="Put back one ${DRINKS[k]}" ${cnt[k]?'':'disabled'}>−</button><b>${cnt[k]}</b><button class="b sm" id="p_${k}" aria-label="Take one ${DRINKS[k]}" ${tot>=need?'disabled':''}>+</button></div>`).join('')}</div>
    <p class="note">In the carrier: ${tot} of ${need}.</p>${tried&&off.length?`<div class="offl"><b>Not quite yet</b>${off.map(x=>'<div>'+x+'</div>').join('')}</div>`:''}${btn(off.length?'Check the carrier':'All correct. Head to the Commissary','pd','pri',!tot)}`,{lock:true});
   keys.forEach(k=>{on('p_'+k,()=>{cnt[k]++;draw()});on('m_'+k,()=>{cnt[k]=Math.max(0,cnt[k]-1);draw()})});
   on('pd',()=>{if(off.length){tried=true;return draw()}lockModal=false;c.crew={};for(const k in cnt)if(cnt[k])c.crew[k]=cnt[k];closeModal();H.say([["Julia (thinking)","Crew order packed. Now the producer's drink."]]);setStep(act.step+1)})};
  draw();return}
 if(s.pick==='barista'){modal(`<span class="tag">The Commissary</span><span class="tag v">${mmss(act.deadline-Date.now())} left</span><h2>"We just ran out of oat milk."</h2><p class="line"><b>Barista</b> There's a fresh carton in the back. Give me twenty seconds to find it. Or I can make it with almond right now.</p>
   <div class="choices cyoa">${btn('<b>"I\'ll wait for the oat."</b><small>Costs twenty seconds off the clock.</small>','bw')}${btn('<b>"Make it with almond. I\'ll tell her."</b><small>Saves the time.</small>','bt')}${btn('<b>"Make it with almond. She won\'t notice."</b><small>Saves the time.</small>','bh')}</div>`,{lock:true});
  const build=(milk,no)=>{modal(`<span class="tag">The Commissary</span><span class="tag v">${mmss(act.deadline-Date.now())} left</span><h2>"How does she take it?"</h2><p class="line"><b>Barista</b> ${milk==='oat'?'Got the oat.':'Almond it is.'} Tell me exactly how she takes it.</p><ul class="ord chk"><li>○ On your list: <b>decaf, no foam</b></li></ul>${no?'<div class="offl"><b>Check your list</b><div>"You sure? That\'s not what it says on your phone."</div></div>':''}
    <div class="choices cyoa">${shuffle([['Decaf, no foam','ok'],['Decaf, extra foam','foam'],['Regular, no foam','caf'],['Half-caf, light foam','half']]).map(([t,k])=>btn('<b>'+t+'</b>','bb_'+k)).join('')}</div>`,{lock:true});
   ['ok','foam','caf','half'].forEach(k=>on('bb_'+k,()=>{if(k!=='ok')return build(milk,1);lockModal=false;c.carry={milk,build:k};closeModal();setStep(act.step+1)}))};
  on('bw',()=>{act.deadline-=20000;c.told=0;H.say([["Barista","Found it. Twenty seconds, like I said."]]);build('oat')});on('bt',()=>{c.told=1;build('almond')});on('bh',()=>{c.told=0;c.hid=1;build('almond')});return}
 if(s.pick==='deliver'){const miss=[];const want=c.order.items,got=c.crew||{};
  for(const k of new Set([...Object.keys(want),...Object.keys(got)])){const w=want[k]||0,g=got[k]||0;if(w>g)miss.push(`${w-g} × ${DRINKS[k]} missing`);if(g>w)miss.push(`${g-w} × ${DRINKS[k]} nobody ordered`)}
  const b=c.carry||{};if(b.build!=='ok')miss.push(`The producer's drink was made ${{foam:'with extra foam',caf:'with regular coffee, not decaf',half:'half-caf with foam'}[b.build]||'wrong'}`);
  if(miss.length){H.say([["1st AD",b.build!=='ok'&&miss.length===1?"That one isn't the producer's. Go back to the Commissary.":"This isn't the list. Go back to the table and swap them, you still have time."]]);act.deadline=Date.now()+act.m.steps[0].timer*1000;return setStep(b.build!=='ok'&&miss.length===1?1:0)}
  st.f.coffeeAlm=b.milk==='almond'?1:0;st.f.coffeeHid=c.hid?1:0;H.say([["1st AD","Every drink, exactly right. Thank you."]]);setStep(act.step+1);return}}
const coffeeLine=()=>st.f.coffeeHid?"And the decaf, no foam, is for the producer.":st.f.coffeeAlm?"They were out of oat, so it's almond. I didn't want you to find out by tasting it.":"And the decaf oat latte, no foam, is for the producer.";
const coffeeReply=()=>st.f.coffeeHid?"This is almond. Next time, tell me before I taste it. Everything else is perfect.":st.f.coffeeAlm?"Almond's fine. Telling me first is rarer than oat milk.":"That's mine. Nobody ever gets my order right.";
function showTracker(){H.missionHud(act?trackerHTML():null)}
function tick(){if(!act)return;{const T=document.getElementById('cofT');if(T&&act.deadline)T.textContent=mmss(act.deadline-Date.now())}if(party&&party.ending)return;
 if(party&&party.kind==='buzz'&&Date.now()>party.ends)return endParty(false);
 if(act.m.failRestart&&act.deadline&&Date.now()>act.deadline)return failRestart();
 if(act.hours&&!st.f.late&&Date.now()>act.deadline){st.f.late=1;save();toast("Forty-eight hours are up. The investor couldn't wait.")}
 if(party&&party.task)taskTick();if(act)showTracker()}
function failRestart(why,miss){const m=act.m,ord=act.cof&&act.cof.order,more=(act.more||0)+30;act=null;st.act=null;H.waypoint(null);showTracker();H.react('headShake');
 modal(why==='wrong'?`<span class="tag">Mission failed</span><h2>Wrong order</h2><p class="line"><b>1st AD</b> This isn't what we asked for.</p><ul class="ord">${miss.map(x=>'<li>'+x+'</li>').join('')}</ul><p>The crew sends a new order. Start again from craft services, and read the list twice.</p><div class="choices">${btn('Try again','ag','pri')}</div>`:`<span class="tag">Mission failed</span><h2>Too late</h2><p>The crew reset for the next take without their coffee. The order is the same, so you know it now. The clock starts over with thirty more seconds.</p><div class="choices">${btn('Try again','ag','pri')}</div>`,{lock:true});
 on('ag',()=>{lockModal=false;closeModal();startMission(m,true);act.more=more;act.deadline+=more*1000;if(ord&&act.cof)act.cof.order=ord;showTracker();save()})}
function startMission(m,quiet){if(!quiet&&st.outfit&&st.outfit!=='casual'){st.outfit='casual';if(H.outfit)H.outfit('casual')}act={id:m.id,kind:m.kind,m,step:0};st.act={id:m.id,step:0};if(m.order){act.cof=st.act.cof={order:newOrder()};if(quiet)setTimeout(()=>H.say([["1st AD","The order's on your phone. Clock's running."]]),300)}delete MP().ditched[m.id];if(!quiet&&m.brief)H.say(m.brief);msg(`Started: ${m.title}`);setStep(0);clearInterval(misTick);misTick=setInterval(tick,500);refreshMissions()}
function setStep(i){while(act.m.steps[i]&&act.m.steps[i].if&&!ok(act.m.steps[i].if))i++;act.step=i;st.act.step=i;if(act.hours)st.act.left=act.deadline-Date.now();const s=act.m.steps[i];if(!s)return passMission();
 if(s.timer)act.deadline=Date.now()+s.timer*1000;
 if(s.party){H.waypoint(null);startParty(s.party);showTracker();save();return}
 if(s.post){H.waypoint(null);showTracker();H.think('Phone › Post. Something short, with a face in it.');save();return}
 H.waypoint({at:s.at,hold:s.hold||0,scene:!!s.scene,label:s.text});showTracker();save()}
function arrive(){const s=curStep();if(!s||s.scene)return;if(s.say)H.say(s.say);H.ping();if(s.cut){const m=act;H.cutscene(s.cut).then(()=>{if(act===m)setStep(act.step+1)});return}if(s.pitch)return runPitch(s.pitch===true?'pitch':s.pitch);if(s.pick)return runPick(s);setStep(act.step+1)}
function stepScene(id){const s=curStep();return s&&typeof s.scene==='string'&&s.at===id?S.find(x=>x.id===s.scene):null}
function passMission(){const m=act.m;let d=[];
 if(m.kind==='story'){if(m.steps.some(x=>x.soft))st.f.ovation=act.deadline&&Date.now()<=act.deadline?1:0;
  st.finale=true;msg(`Mission passed: ${m.title}`);act=null;st.act=null;clearInterval(misTick);H.waypoint(null);showTracker();refreshMissions();H.passed('Mission passed',m.title,'');save();setTimeout(epFinale,1600);return}
 if(m.kind==='job'){const tip=m.tip&&act.deadline&&Date.now()<=act.deadline?m.tip:0;const eff={...(m.eff||{})};const pay=(m.pay||0)+tip;d=apply({eff,cost:Math.min(1,st.blocks)});if(pay){bank(`Lot job: ${m.title}`,pay);d.push(['Savings',pay,1])}MP().jobs[m.id]=st.ep;if(tip)d.push(['Fast-delivery tip included',0,1])}
 MP().passed[m.id]=(MP().passed[m.id]||0)+1;msg(`Mission passed: ${m.title}`);act=null;st.act=null;clearInterval(misTick);H.waypoint(null);showTracker();
 H.passed('Job done',m.title,chips(d)+'<div class="note">Lot pay and effects are invented for play.</div>');
 if(m.outro)setTimeout(()=>H.think(m.outro),2600);refreshMissions();hud();save();setTimeout(autoStory,7000)}
function ditch(){if(!act)return false;const m=act.m;if(party){party=null;H.guests(null)}MP().ditched[m.id]=st.ep;msg(`Ditched: ${m.title}`);act=null;st.act=null;clearInterval(misTick);H.waypoint(null);showTracker();refreshMissions();save();
 toast(`Ditched ${m.title} · free roam. ${m.giver==='self'?'Restart it from Phone › Missions.':'Talk to '+m.who+' to pick it back up.'}`);return true}
function autoStory(){if(!st||act||st.over||modalOpen())return;const sm=storyMission();if(!sm)return;if(sm.giver==='self'){if(MP().ditched[sm.id]!==st.ep)startMission(sm)}else H.waypoint({at:sm.giver,label:'Talk to '+sm.who,scene:true,giver:true})}

/* ---------- season 4: filming, errands, backers, the shoot day, and the desk scenes ---------- */
const nm=g=>{const w=(g.who||g.name||'').replace(/^the /,'').replace(/^your /,'');return w.charAt(0).toUpperCase()+w.slice(1)};
const line=([sp,tx])=>`<p class="line">${sp?`<b>${sp.replace(' (thinking)','')}</b> `:''}${/thinking/.test(sp)?`<i>${tx}</i>`:tx}</p>`;
const hoursLine=()=>{if(st.f.late)return'<em>The forty-eight hours are up</em>';const l=Math.max(0,act.deadline-Date.now());return`<em>${Math.ceil(l/(act.total||300000)*48)} hours left · ${mmss(l)}</em>`};
function taskLine(){const P=SG.parties[party.kind],n=party.got,f=party.mode==='backers'?`${money(n*P.amt)} of ${money(P.goal)} film budget`:party.mode==='film'?`${P.label} ${Object.keys(party.talked).length} of ${party.guests.length} · caught ${n}`:`${P.label} ${n} of ${party.need}`;
 const left=party.guests.filter(g=>!party.talked[g.id]).map(g=>g.short&&party.mode==='fix'?g.title+': '+whereIs(g).replace(/,.*| of the block/g,'')+(party.helping[g.id]?` (${party.helping[g.id]} is on it)`:wayTo({id:g.id})):party.mode==='film'||party.mode==='talk'?g.crowd?`${nm(g)}: somewhere in this crowd`:`${nm(g)}: ${whereIs(g)}${wayTo({id:g.id})}`:party.mode==='dress'?`${g.title}${wayTo({id:g.id})}`:'').filter(Boolean);
 return`${left.length?`<ul class="ord pl">${left.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}<em>${f}${party.ends?` · ${P.days?`${Math.max(0,Math.ceil((party.ends-Date.now())/(P.time*1000)*P.days))} of ${P.days} days left`:mmss(party.ends-Date.now())+' left'}`:''}</em>${act.hours?hoursLine():''}`}
const PTN={scout1:'north end of the block, by the brownstones',lane:'the street out front',scout2:'middle of the block',scout3:'south corner, by the deli',subway:'north corner, by the subway'};
const whereIs=g=>g.at.startsWith('pt:')?PTN[g.at.slice(3)]||'the block':placeName(g.at).replace(/ \(.*\)/,'').replace("Sebastian's office","his office, Floor 32");
function startTask(kind,P){const C=crew();let gs;
 if(P.mode==='film')gs=C.map(c=>({...c,who:c.name,verb:'Film '+c.name}));
 else gs=fillDeep(P.guests).map(g=>{if(P.mode==='dress')return{...g,noBody:true,verb:'Dress '+g.who};if(g.crowd)return{...g,at:P.at};if(g.crew!=null){const c=C[g.crew];return{...g,who:c.name,fem:c.fem,at:c.at}}if(g.mentor)return bianca()?{...g,who:'Bianca Duval',at:'theater',fem:true}:{...g,who:'Sebastian St. James',at:'f_commissary'};return g.call?{...g,verb:'Call '+g.who}:g});
 party={kind,task:true,mode:P.mode,guests:gs,talked:{},gone:{},got:0,need:P.need||gs.length,helping:{},knows:{}};
 if(P.night!=null)H.timeChanged(P.night);if(P.weather&&H.weather)H.weather(P.weather);
 if(P.hours&&!act.hours){st.f.late=0;act.hours=P.hours;act.total=P.time*1000;act.deadline=Date.now()+act.total;st.act.left=act.total}else if(P.time&&!P.hours)party.ends=Date.now()+P.time*1000;
 if(P.mode==='fix')for(const [cid,pid] of Object.entries(act.send||{})){const c=C.find(x=>x.id===cid);if(!c||!pid)continue;party.helping[pid]=c.name;const me=party;setTimeout(()=>{if(party!==me||me.ending||me.talked[pid])return;delete me.helping[pid];
   if(c.skill===pid){H.say([[c.name,{location:"Landlord's fine. We have the steps, and he's keeping the deposit for Thursday.",rain:"Cart's under a tent. Rain looks incredible, by the way.",actor:"New pages. We start on everyone else, and our lead walks into the scene when the train gets here.",lunch:"Thirty sandwiches, labeled. Nobody is mad at you."}[pid]]]);solve(pid)}else{H.say([[c.name,"I tried. This one isn't my thing. You'd better come."]]);showTracker()}},(c.skill===pid?22000:28000))}
 if(P.mode==='dress'){st.dress=[];H.fiesta([])}
 H.say(fillDeep(P.start));H.guests(guestList());showTracker()}
function solve(id){if(!party||party.talked[id])return;party.talked[id]=1;party.got++;H.guests(guestList());showTracker();if(party.got>=party.need)setTimeout(()=>endTask(true),700)}
function taskTick(){if(!party||party.ending)return;if(party.ends&&Date.now()>party.ends)return endTask(false);if(act.hours&&st.f.late&&party.kind==='fork')endTask(false);if(party&&party.mode==='dress')H.timeChanged(.24+.4*Math.max(0,party.ends-Date.now())/(SG.parties[party.kind].time*1000))}
function endTask(win){if(!party||party.ending)return;party.ending=1;const me=party,P=SG.parties[me.kind];stopFilm();
 if(P.flag)st.f[P.flag]=win?1:0;if(me.mode==='film')st.f.filmed=me.got;
 if(me.mode==='backers'){for(const g of me.guests)st.f[g.id]=me.talked[g.id]===2?1:0;st.film=P.goal}
 H.passed(win?P.win:P.lose,act.m.title,me.mode==='backers'?`<span class="chip up">Film budget ${money(P.goal)}</span>`:`${P.label} ${me.got} of ${me.need}`);
 party=null;H.guests(null);if(P.weather)H.weather(EP().weather||null);if(P.night==null&&EP().tod==null)H.timeChanged(1);if(modalOpen()){lockModal=false;closeModal()}setStep(act.step+1)}
/* filming: one recording each. Wait through the ordinary beats, then press record while the moment is happening. */
let filmTok=0;function stopFilm(){filmTok++;H.film&&H.film(null);const m=$('#modal');m&&m.classList.remove('film')}
function filmGuest(g){const tok=++filmTok;let phase='beat',done=false;H.film&&H.film(g.id);
 modal(`<span class="tag">Recording ${g.name}</span><span class="tag v" id="fl">One take</span><p class="rec" id="fb">${g.beats[0]}</p><p class="note">You get one recording. Wait for the moment, then press record.</p><div class="choices">${btn('● Record','rec','pri')}${btn('Come back later','bk','ghost')}</div>`,{lock:true});$('#modal').classList.add('film');
 const live=()=>tok===filmTok&&!done&&party,set=(t,c)=>{const e=$('#fb');if(e){e.textContent=t;e.className='rec '+(c||'')}};
 const fin=hit=>{done=true;stopFilm();if(!party)return;party.talked[g.id]=1;if(hit)party.got++;H.guests(guestList());H.react(hit?'agree':'headShake');
  const all=party.guests.every(x=>party.talked[x.id]);modal(`<h2>${hit?'Got it':'Missed it'}</h2><p>${hit?g.cap:`You have a nice clip of ${g.name} almost doing it. ${g.moment}`}</p><p class="note">Caught ${party.got} of ${party.guests.length}.</p>${btn(all?'That was the afternoon':'On to the next one','bk','pri')}`,{lock:true});
  on('bk',()=>{lockModal=false;closeModal();if(all&&party)endTask(party.got===party.guests.length)});showTracker()};
 on('rec',()=>{if(done)return;fin(phase==='moment')});on('bk',()=>{if(done)return;done=true;stopFilm();lockModal=false;closeModal()});
 const beats=shuffle(g.beats),n=2+Math.floor(Math.random()*3);let i=0;set(beats[0]);
 const step=()=>{if(!live())return;i++;if(i<n){set(beats[i%beats.length]);return setTimeout(step,2100)}
  phase='tell';set(g.tell,'tell');setTimeout(()=>{if(!live())return;phase='moment';set(g.moment,'moment');H.film&&H.film(g.id,true);setTimeout(()=>{if(live())fin(false)},3000)},1500)};setTimeout(step,2100)}
function taskTalk(g,P){if(party.ending||party.talked[g.id])return;const G=g.id;
 if(party.mode==='film')return filmGuest(g);
 if(party.mode==='dress'){const L=shuffle(g.opts.map((o,i)=>[o,i]));const draw=note=>{if(!party)return;modal(`<span class="tag">${g.title}</span><span class="tag v">${mmss(party.ends-Date.now())} of sun</span><h2>What goes here?</h2><p class="line"><b>The script</b> ${g.clue}</p>${note?`<div class="offl">${note}</div>`:''}<div class="choices cyoa">${L.filter(([,i])=>!(party.tried||{})[G+i]).map(([o,i])=>btn(`<b>${o[0]}</b>`,'dr'+i)).join('')}</div>`);L.forEach(([o,i])=>on('dr'+i,()=>{if(!party)return;H.react(o[1]?'agree':'headShake');if(!o[1]){party.tried=party.tried||{};party.tried[G+i]=1;return draw(o[2])}closeModal();st.dress=[...(st.dress||[]).filter(x=>x!==G),G];H.fiesta(st.dress);H.say([['',o[2]]]);solve(G)}))};return draw()}
 if(party.mode==='talk'){const fin=()=>solve(G);const head=`<span class="tag">${act.m.title}</span><h2>${nm(g)}</h2>${g.lines.map(line).join('')}`;
  if(!g.opts){modal(`${head}${btn(g.btn||'Thanks','bk','pri')}`,{lock:true});on('bk',()=>{lockModal=false;closeModal();fin()});return}
  modal(`${head}<div class="choices cyoa">${g.opts.map((o,i)=>btn(`<b>${o[0]}</b>`,'ta'+i)).join('')}</div>`,{lock:true});
  g.opts.forEach((o,i)=>on('ta'+i,()=>{modal(`<h2>${nm(g)}</h2><p>${o[1]}</p>${btn('Keep moving','bk','pri')}`,{lock:true});on('bk',()=>{lockModal=false;closeModal();fin()})}));return}
 if(party.mode==='backers'){const ASK=[['What would make you walk away from this?',1],['Did you like the script?',0,"\"Loved it,\" they say, which is not an answer to anything."],['Can you move quickly?',0,"\"Very.\" They still haven't told you what they want."]];
  const draw=note=>{const k=party.knows[G];modal(`<span class="tag">Rooftop dinner</span><span class="tag v">${money(party.got*P.amt)} of ${money(P.goal)}</span><h2>${nm(g)}</h2>${line([nm(g),k?g.cond:g.hook])}${note?`<p>${note}</p>`:''}
   <div class="choices cyoa">${k?btn(`<b>Shake on it</b><small>${money(P.amt)} for the film. ${g.short}</small>`,'sk','pri')+btn('<b>"Let me finish my lap of the room."</b><small>You can come back.</small>','bk'):ASK.map((a,i)=>[a,i]).filter(([,i])=>i===0||!(party.asked||{})[G+i]).map(([a,i])=>btn(`<b>${a[0]}</b>`,'as'+i)).join('')+btn('Not now','bk','ghost')}</div><p class="note">${k?'This is the condition. It is the price.':"Don't shake on anything until you know what it costs."}</p>`);
   on('bk',closeModal);if(k)on('sk',()=>{closeModal();party.talked[G]=2;party.got++;H.react('agree');H.guests(guestList());showTracker();H.say([[J4,party.got<party.need?`One. ${g.short} One more to go.`:"That's the film. Now we have to make it."]]);if(party.got>=party.need)setTimeout(()=>endTask(true),2600)});
   else ASK.forEach((a,i)=>on('as'+i,()=>{party.asked=party.asked||{};if(a[1]){party.knows[G]=1;draw()}else{party.asked[G+i]=1;draw(a[2])}}))};return draw()}
 if(party.mode==='fix'){const tried=party.tried=party.tried||{};const draw=note=>{if(!party||party.talked[G])return;const L=shuffle(g.opts.map((o,i)=>[o,i]).filter(([,i])=>!tried[G+i]));
  modal(`<span class="tag">${g.title}</span><span class="tag v">${mmss(party.ends-Date.now())} left</span><h2>${nm(g)}</h2>${g.lines.map(line).join('')}${note?`<p>${note}</p>`:''}<div class="choices cyoa">${L.map(([o,i])=>btn(`<b>${o[0]}</b>`,'fx'+i)).join('')}</div><p class="note">A wrong answer costs fifteen seconds.</p>`);
  L.forEach(([o,i])=>on('fx'+i,()=>{H.react(o[1]?'agree':'headShake');if(o[1]){closeModal();H.say([['',o[2]]]);solve(G)}else{tried[G+i]=1;party.ends-=15000;draw(o[2]);showTracker()}}))};return draw()}}
const J4='Julia (thinking)';
/* scenes at a desk or a door */
const PICKS={
 write(){modal(`<span class="tag">Your notebook</span><h2>Write your answer down</h2>${line([J4,"Before the calls. Before anybody can be charming at me."])}<div class="choices cyoa">${btn('<b>"I want the studio job."</b>','wr_studio')}${btn('<b>"I want to make our film."</b>','wr_indie')}${btn("<b>\"I don't know yet, and I'm allowed not to.\"</b>",'wr_none')}</div><p class="note">This does not lock anything in. You choose on the phone.</p>`,{lock:true});
  ['studio','indie','none'].forEach(k=>on('wr_'+k,()=>{st.f.wrote=k;lockModal=false;closeModal();H.say([[J4,"Folded twice, in my pocket. Now I can pick up the phone."]]);setStep(act.step+1)}))},
 scripts(){const P=SG.parties.scripts;const seen={};const list=n=>{modal(`<span class="tag">${P.tag}</span><h2>${P.q}</h2><p class="line">${P.note}</p>${n?`<p>${n}</p>`:''}<div class="choices scr">${P.list.map((x,i)=>btn(`${x[0]} <small>${x.length-1} reader${x.length>2?'s':''} passed${seen[i]?' · read':''}</small>`,'sc'+i)).join('')}</div>`,{lock:true});P.list.forEach((x,i)=>on('sc'+i,()=>open(i)))};
  const open=i=>{seen[i]=1;const x=P.list[i];modal(`<span class="tag">Reader notes</span><h2>${x[0]}</h2>${x.slice(1).map(t=>line(['',t])).join('')}<div class="choices">${btn('Read this one tonight','sy','pri')}${btn('Back to the stack','sb','ghost')}</div>`,{lock:true});on('sb',()=>list());
   on('sy',()=>{if(i!==P.right){H.react('headShake');return list(P.no)}H.react('agree');modal(`<span class="tag g">The one</span><h2>${x[0]}</h2><p>${P.ok}</p>${btn('Take it to Corinne','bk','pri')}`,{lock:true});on('bk',()=>{lockModal=false;closeModal();setStep(act.step+1)})})};list()},
 send(){const C=crew(),PR=SG.parties.dayone.guests,A={};const draw=()=>{const n=Object.keys(A).length;modal(`<span class="tag">Day one</span><span class="tag v">Sent ${n} of 2</span><h2>Who goes where?</h2><p>Four problems around the block. Two partners can go. One stays with the camera. You take whatever is left.</p><ul class="ord pl">${PR.map(p=>`<li>${p.short}</li>`).join('')}</ul>
   ${C.map(c=>`<div class="snd"><b>${c.name}</b><span>${c.good}</span><div>${PR.map(p=>{const on=A[c.id]===p.id,taken=Object.values(A).includes(p.id)&&!on;return`<button class="b sm${on?' pri':''}" id="sd_${c.id}_${p.id}" ${taken||(n>=2&&!A[c.id])?'disabled':''}>${p.title}</button>`}).join('')}</div></div>`).join('')}
   <div class="choices">${btn(n?'Go':'Do it all yourself','sdgo','pri')}</div><p class="note">The right person fixes it in about twenty seconds. The wrong person calls you.</p>`,{lock:true});
   C.forEach(c=>PR.forEach(p=>on(`sd_${c.id}_${p.id}`,()=>{if(A[c.id]===p.id)delete A[c.id];else A[c.id]=p.id;draw()})));on('sdgo',()=>{act.send=st.act.send=A;lockModal=false;closeModal();setStep(act.step+1)})};draw()},
 evening(){const N=x=>fillT(x,tv()),Q=[['One thing I learned',"What goes in the notebook?",["A yes is not money until it clears.","The people are the part you keep.","I can be scared and still send the email."],(t)=>st.f.learned=t],
   ['One thank-you',"Who gets it tonight?",st.path==='studio'?["The guard at the Palmview gate.","The new PA, who sent a nice goodbye.","{p1}, {p2} and {p3}."]:["The deli owner, for thirty sandwiches.","{p1}, {p2} and {p3}.","My brother, who picked up on the first ring."],(t)=>st.f.thanked=N(t)],
   ['Two applications · 1 of 2',"Where first?",["A producing lab for international films.","A small festival that needs a programmer.","A grant for films not in English."],()=>{}],
   ['Two applications · 2 of 2',"And one more.",["A public-television fellowship.","A company that makes films with first-time directors.","A teaching job, Saturdays, with teenagers and cameras."],()=>{}]];let i=0;
  const ask=()=>{const q=Q[i];modal(`<span class="tag">${q[0]}</span><span class="tag v">${i+1} of ${Q.length}</span><h2>${q[1]}</h2><div class="choices cyoa">${q[2].map((t,k)=>btn(`<b>${N(t)}</b>`,'ev'+k)).join('')}</div>`,{lock:true});q[2].forEach((t,k)=>on('ev'+k,()=>{q[3](t);i++;if(i<Q.length)return ask();lockModal=false;closeModal();setStep(act.step+1)}))};ask()}};
function postSeries(){modal(`<span class="tag">Post</span><h2>Post the first episode</h2><div class="choices cyoa">${[["People who make movies. Today: us.",'genz'],["{p1}, {p2} and {p3}. One afternoon. No do-overs.",'crew'],["Nobody in this video is famous. Yet.",'bts']].map(([t,k])=>btn(`<b>${fillT(t,tv())}</b>`,'po_'+k)).join('')}</div>${btn('Close','bk','ghost')}`);
 ['genz','crew','bts'].forEach(k=>on('po_'+k,()=>{const n=st.f.filmed||0;modal(`<span class="tag">Posted</span><h2>Episode one is live</h2><p>${n>=3?'Two hundred thousand views by Sunday. The comments are mostly people tagging the friend who does this job.':n?'Nine thousand views by Sunday. The good parts are really good. People ask what happened to the rest.':'Two thousand views by Sunday. People like the faces. They are not sure what they watched.'}</p><p class="note">Views are invented for play.</p>${btn('Continue','ok','pri')}`);on('ok',()=>{closeModal();setStep(act.step+1)})}));on('bk',closeModal)}

/* ---------- hands-on scenes: the phone camera, card puzzles, timing, the petition, applications, the street party, her side of the table ---------- */
const next=()=>{lockModal=false;if(modalOpen())closeModal();setStep(act.step+1)};
const G_=s=>fillDeep(SG.parties[s.game]);
/* camera roll: kept apart from the save so the save stays small */
const PK=KEY+'.pics';let pics=null;const roll=()=>{if(!pics){try{pics=JSON.parse(localStorage.getItem(PK))||[]}catch(e){pics=[]}}return pics};
function keepPic(cap,img){if(!img)return;const R=roll();R.push({cap,img,d:EP().date});while(R.length>18)R.shift();try{localStorage.setItem(PK,JSON.stringify(R))}catch(e){}}
function photosApp(){const R=roll();modal(`<h2>Photos</h2>${R.length?`<div class="roll">${R.slice().reverse().map(p=>`<figure><img src="${p.img}" alt="${p.cap}"><figcaption>${p.cap}<small>${p.d}</small></figcaption></figure>`).join('')}</div>`:'<p>Nothing yet. Pictures you take in missions land here.</p>'}${btn('Close','bk','ghost')}`);on('bk',closeModal)}
const winCard=(w,label='Continue')=>{H.react('agree');modal(`<h2>${w[0]}</h2><p>${w[1]}</p>${btn(label,'bk','pri')}`,{lock:true});on('bk',next)};
/* press while the line is inside the bright part. A miss slows it down and widens the part, so it can always be done */
function syncGame(P,done){let i=0,miss=0,raf=0;const round=note=>{const q=P.rounds[i],w=.04*Math.min(3,miss),a=q.z[0]-w,b=q.z[1]+w,T=2600+500*Math.min(4,miss),t0=performance.now();
  modal(`<span class="tag">${P.tag}</span><span class="tag v">${i+1} of ${P.rounds.length}${P.light?` · light for ${Math.max(0,P.light-miss)} more`:''}</span><h2>${P.title}</h2><p class="note">${P.note}</p><p class="line">${q.say}</p>${note?`<div class="offl">${note}</div>`:''}<canvas id="syn" width="1000" height="150"></canvas>${btn(P.btn,'sy_go','pri')}`,{lock:true});
  const c=$('#syn'),x=c.getContext('2d'),H0=Array.from({length:100},(_,k)=>{const f=k/100;return f>a&&f<b?.45+Math.random()*.55:.06+Math.random()*.1});let f=0;cancelAnimationFrame(raf);
  const tm=setInterval(()=>{if(!c.isConnected){clearInterval(tm);return}f=((performance.now()-t0)%T)/T;c.dataset.hot=f>a+.02&&f<b-.02?1:0;x.clearRect(0,0,1000,150);x.fillStyle='#f5c45126';x.fillRect(a*1000,0,(b-a)*1000,150);for(let k=0;k<100;k++){const h=H0[k]*130;x.fillStyle=k/100>a&&k/100<b?'#f5c451':'#ffffff55';x.fillRect(k*10+2,75-h/2,6,h)}x.fillStyle='#fff';x.fillRect(f*1000-2,0,4,150)},16);
  on('sy_go',()=>{const g=((performance.now()-t0)%T)/T;clearInterval(tm);if(g>=a-.015&&g<=b+.015||(!P.light&&miss>=6)){H.react('agree');i++;if(i<P.rounds.length)return round();return done(miss)}miss++;H.react('headShake');if(P.light&&miss>=P.light)return done(miss);round(g<a?'Too soon. Again, a little slower.':'Too late. Again, a little slower.')})};round()}
Object.assign(PICKS,{
 async photo(s){const m=act,i=act.step,r=await H.photo({shot:s.shot,people:s.shot==='crew'?crew().map(c=>c.name):null});if(act!==m||act.step!==i)return;if(!r)return next();
  modal(`<span class="tag">Camera roll</span><h2>${s.cap}</h2>${r.img?`<div class="pol"><img src="${r.img}" alt="${s.cap}"></div>`:''}<div class="choices">${btn('Keep it','ph_ok','pri')}${btn('Take another one','ph_re','ghost')}</div>`,{lock:true});on('ph_ok',()=>{keepPic(s.cap,r.img);next()});on('ph_re',()=>{lockModal=false;closeModal();PICKS.photo(s)})},
 cards(s){const P=G_(s),A=P.slots.map(()=>null);const shots=s.game==='schedule'?roll().slice(-3):[];const draw=(bad)=>{const left=P.items.filter(x=>!A.includes(x.id));modal(`<span class="tag">${P.tag}</span><h2>${P.title}</h2><p class="note">${P.note}</p>${shots.length?`<div class="pins">${shots.map(p=>`<img src="${p.img}" alt="${p.cap}">`).join('')}</div>`:''}
   <div class="slots">${P.slots.map((t,k)=>{const x=P.items.find(q=>q.id===A[k]);return`<button class="slot${x?' on':''}" id="cs_${k}" ${x?'':'disabled'}><span>${t}</span>${x?`<b>${x.t}</b><small>Tap to take back</small>`:'<em>empty</em>'}</button>`}).join('')}</div>${bad?`<div class="offl"><b>Not quite yet</b><div>${bad}</div></div>`:''}
   <div class="choices cyoa">${left.map(x=>btn(`<b>${x.t}</b><small>${x.d}</small>`,'ci_'+x.id)).join('')}${left.length?'':btn('Check it','cck','pri')}</div>`,{lock:true});
   left.forEach(x=>on('ci_'+x.id,()=>{A[A.indexOf(null)]=x.id;draw()}));P.slots.forEach((_,k)=>on('cs_'+k,()=>{A[k]=null;draw()}));
   on('cck',()=>{const at=id=>A.indexOf(id);const r=P.rules.find(r=>r[0]==='at'?at(r[1])!==r[2]:r[0]==='not'?at(r[1])===r[2]:at(r[1])>at(r[2]));if(r){H.react('headShake');return draw(r[3])}winCard(P.ok)})};draw()},
 lineup(s){const P=G_(s),S=new Set();const draw=bad=>{const L=P.items.filter(x=>S.has(x.id)),min=L.reduce((a,x)=>a+x.min,0);modal(`<span class="tag">${P.tag}</span><span class="tag v">${min} of ${P.max} min</span><h2>${P.title}</h2><p class="line"><b>Bianca</b> ${P.note.replace("Bianca's rules: ",'')}</p>${bad?`<div class="offl"><b>Bianca would say</b><div>${bad}</div></div>`:''}
   <div class="choices cyoa two">${P.items.map(x=>btn(`<b>${S.has(x.id)?'✓ ':''}${x.t}</b><small>${x.c} · ${x.min} min<br>${x.d}</small>`,'lu_'+x.id,S.has(x.id)?'sel':'')).join('')}</div>${btn(`Lock the night (${S.size} of ${P.need})`,'lck','pri',S.size!==P.need)}`,{lock:true});
   P.items.forEach(x=>on('lu_'+x.id,()=>{if(S.has(x.id))S.delete(x.id);else if(S.size<P.need)S.add(x.id);draw()}));
   on('lck',()=>{let b=null;if(new Set(L.map(x=>x.c)).size<P.need)b='"Two from the same place. Three countries, please."';else if(min>P.max)b=`"That runs ${min} minutes. People have babysitters."`;else if(!S.has(P.quiet))b='"What do we open with? One of these has no dialogue at all."';if(b){H.react('headShake');return draw(b)}winCard(['That is a night',`${L.sort((p,q)=>(q.id===P.quiet)-(p.id===P.quiet)).map(x=>x.t).join(', then ')}. ${min} minutes, three countries, and nobody has to read for the first eighteen.`])})};draw()},
 proof(s){const P=G_(s),F=new Set(),tot=P.lines.filter(l=>l.fix).length;const draw=n=>{modal(`<span class="tag">${P.tag}</span><span class="tag v">Found ${F.size} of ${tot}</span><h2>${P.title}</h2><p class="note">${P.note}</p><ul class="ord chk">${P.facts.map(f=>`<li>· ${f}</li>`).join('')}</ul>${n?`<div class="offl">${n}</div>`:''}<div class="paper">${P.lines.map((l,i)=>`<button id="pr_${i}" class="${F.has(i)?'fx':''}" ${F.has(i)?'disabled':''}>${l.t}${F.has(i)?`<small>${l.fix}</small>`:''}</button>`).join('')}</div>${F.size===tot?btn('Sign it','bk','pri'):''}<p class="note">${NL5}</p>`,{lock:true});
   P.lines.forEach((l,i)=>on('pr_'+i,()=>{if(!l.fix){H.react('headShake');return draw('That line is right. Check it against what you know.')}F.add(i);H.react('agree');draw()}));on('bk',()=>winCard(P.win))};draw()},
 sync(s){const P=G_(s);syncGame(P,()=>winCard(P.win))},
 take(s){const P=fillDeep(SG.parties.take),miss0=st.f.dressed?0:2;H.fiesta&&H.fiesta(st.dress&&st.dress.length?[...new Set([...st.dress,'people'])]:['people']);H.timeChanged(.24);let i=0,opts=shuffle(P.calls);
  const call=n=>{modal(`<span class="tag">Rolling</span><h2>Call the take</h2><p class="line"><b>1st AD</b> Your street. Your call. What do we say first?</p>${i?`<ul class="ord chk">${P.calls.slice(0,i).map(c=>`<li class="ok">✓ ${c}</li>`).join('')}</ul>`:''}${n?`<div class="offl">${n}</div>`:''}<div class="choices scr">${opts.filter(c=>P.calls.indexOf(c)>=i).map(c=>btn(`"${c}!"`,'tk_'+P.calls.indexOf(c))).join('')}</div>`,{lock:true});
   P.calls.forEach((c,k)=>on('tk_'+k,()=>{if(k!==i){H.react('headShake');return call(P.oops[c])}i++;if(i<P.calls.length)return call();syncGame({...P.game,light:P.game.light-miss0},miss=>{const good=miss<P.game.light-miss0;st.f.scene=good?1:0;winCard(good?P.game.win:['The sun is gone','You have the grandmother and half a street. It is a good half.'],'That is a wrap')})}))};call()},
 programs(){const PR=SG.programs,list=()=>{modal(`<span class="tag">Master's programs</span><h2>Five places to learn this</h2><p class="note">Real programs. Facts checked in December 2026 and written short; dates move, so confirm on each school's site.</p><div class="choices cyoa">${PR.map(p=>btn(`<b>${p.n}</b><small>${p.w}</small>`,'gp_'+p.id)).join('')}${btn('<b>Close the tab. Not this year.</b><small>You can finish the story without it.</small>','gp_no','ghost')}</div>`,{lock:true});PR.forEach(p=>on('gp_'+p.id,()=>one(p)));on('gp_no',()=>{st.f.prog=0;H.say([[J4,"Not this year. I have a whole year in this year already."]]);next()})};
  const one=p=>{modal(`<span class="tag">${p.city==='NY'?'New York':'Los Angeles'}</span><h2>${p.n}</h2><p>${p.w}</p><p>${p.f}</p><p><b>The game's take:</b> ${p.take}</p><p class="note">In the game they look for ${p.look}. What gets her in is invented for play.</p><div class="choices">${btn('Apply here','gp_go','pri')}${btn('Keep reading','gp_bk','ghost')}</div>`,{lock:true});on('gp_bk',list);on('gp_go',()=>{st.f.prog=p.id;H.say([[J4,"That one. Okay. Printer, then home, then I do it before I can think."]]);next()})};list()},
 gradapp(){const p=prog();if(!p)return next();let i=0,sc=0;const Q=[['Your work sample',`They look for ${p.look}.`,'sample',[['film','The pages you care about most: a family, a roof, one long Sunday'],['plan','A one-page plan for running your company'],['series','The series you made about people who make movies']]],['The first line of your statement','One of these could only be you.','open',[['walkie','"On my first day I had a walkie and a list, and I read the list twice."'],['always','"I have always loved movies."'],['best','"I am the strongest applicant you will read today."']]],['Your recommendation',`They look for ${p.look}.`,'rec',[['mentor','{mentor}, who has watched you work for years'],['partner','{p1}, who has shared a desk and a deadline with you'],['exec','An executive you met once at a party']]]],want={...p.want,open:'walkie'};
  const ask=()=>{const q=Q[i],O=q[3].map(o=>[o[0],fillT(o[1],tv())]);modal(`<span class="tag">Application</span><span class="tag v">${i+1} of 3</span><h2>${q[0]}</h2><p class="note">${q[1]}</p><div class="choices cyoa">${shuffle(O).map(o=>btn(`<b>${o[1]}</b>`,'ga_'+o[0])).join('')}</div>`,{lock:true});O.forEach(o=>on('ga_'+o[0],()=>{if(want[q[2]]===o[0])sc++;i++;if(i<3)return ask();st.f.adm=1;st.f.gradScore=sc;winCard(['Submitted',`${p.n}. ${sc===3?'You read it once more after sending it. You would let you in.':sc===2?'It is good. One part could have been sharper. It is also sent.':'It is honest, and it is in. You already know what you would change.'}`])}))};ask()},
 table(){const T=SG.parties.table,A={},asked=p=>T.q.filter((_,k)=>A[p.id+k]).length;const list=()=>{const all=T.people.every(p=>asked(p)>=4);modal(`<span class="tag">The boardroom</span><h2>Three first films</h2><p class="note">Ask each of them the same four questions. There is no wrong answer here.</p><div class="choices cyoa">${T.people.map(p=>btn(`<b>${p.n}</b><small>${p.film} · ${p.c} · ${asked(p)} of 4 asked</small>`,'tb_'+p.id)).join('')}${btn('Walk them to the elevator and decide','tb_go','pri',!all)}</div>`,{lock:true});T.people.forEach(p=>on('tb_'+p.id,()=>one(p)));on('tb_go',next)};
  const one=(p,k)=>{modal(`<span class="tag">${p.film}</span><span class="tag v">${asked(p)} of 4</span><h2>${p.n}</h2>${k!=null?`<p class="line"><b>You</b> ${T.q[k][1]}</p><p class="line"><b>${p.n.split(' ')[0]}</b> ${p.a[k]}</p>`:`<p class="line"><i>${p.n.split(' ')[0]} puts a folder on the table and lines it up with the edge.</i></p>`}<div class="choices">${T.q.map((q,i)=>btn(`${A[p.id+i]?'✓ ':''}${q[0]}<small>${q[1]}</small>`,'tq_'+i)).join('')}${btn('Next person','tb_bk',asked(p)>=4?'pri':'ghost')}</div>`,{lock:true});T.q.forEach((q,i)=>on('tq_'+i,()=>{A[p.id+i]=1;one(p,i)}));on('tb_bk',list)};list()},
 speech(){const O=[['Thank the people in the room by name',"You get to eleven names before your voice does something. They clap for every one."],['Tell them about the coffee',"You tell them about the walkie and the list. The person laughing hardest is holding a tray."],['Say it in Portuguese first, then English',"Half the room laughs at the first one. The other half laughs at the second. Then everyone sits down."]];modal(`<span class="tag">The Kingsbridge Cinema</span><h2>One minute. What do you say?</h2><p class="note">${crowd().ny} of 180 seats. ${crowd().nyWho}</p><div class="choices cyoa">${O.map((o,i)=>btn(`<b>${o[0]}</b>`,'sp_'+i)).join('')}</div>`,{lock:true});O.forEach((o,i)=>on('sp_'+i,()=>winCard(['Lights down',o[1]],'Walk home')))},
 letter(){const p=prog(),s=st.f.gradScore||0;if(!p||!st.f.adm)return winCard(['No letter. An index card',"There is nothing from a school, because you didn't apply. There is an index card in your own handwriting, from January: \"We finish it ourselves.\" You turn it over. The back is blank."],'Pick up a pen');winCard([p.short.replace(/^the /,'The '),`${s>=3?"They said yes in April, with a scholarship for the first year.":s===2?"They said yes in April.":"They had you on the waitlist until June. Then a place opened up."} You asked for time until the film was out. The film is out. The card on the table has three boxes and needs one check mark.`+` <span class="note">Admission is invented for play. Going back to school can change immigration status, so this is one to ask the international office about first.</span>`],'Pick up a pen')}});
const NL5="Not legal advice. Confirm OPT and H-1B rules with Brown's international office.";
const prog=()=>SG.programs.find(p=>p.id===st.f.prog);
const funded=()=>{const p=SG.parties.table.people.find(p=>st.f['fund_'+p.id]);return p||null};
/* who turns up depends on how she treated people (invented for play) */
function crowd(){const v=(st.kind+st.loyal+st.incl)/3,q=Math.max(0,Math.min(1,(v-40)/55+(st.f.scene?.08:0))),w=[],n=[];
 if(st.kind>=70)w.push('The guard from the gate brought his sister.');if(st.f.paKind)w.push('The PA with the wrong coffee is in the second row, with a project of their own now.');if(st.loyal>=70)w.push('Bianca saved four seats with one coat.');if(!w.length)w.push('Mostly people who bought a ticket.');
 if(st.loyal>=70)n.push('Dani brought half the old crew.');n.push(st.f.dubbed?`There is one empty seat next to ${crew()[0].name}.`:'All three partners are in the front row.');if(st.incl>=70)n.push('Somebody brought their whole building.');
 return{la:Math.round(90+210*q),ny:Math.round(60+120*q),laWho:w.join(' '),nyWho:n.join(' ')}}
/* season 5 close */
const endKey=()=>st.f.series&&st.f.kept5&&!st.f.ohio?'community':st.path;
function gradLine(){const p=prog();if(st.f.gr_go)return`She starts at ${p.short} this fall, and learns ${p.learn}. ${p.city==='NY'?'The train is twenty-five minutes. She reads scripts on it.':'She is back in Los Angeles four days a week, and home for the weekends that matter.'} {p1} runs the office.`;if(st.f.gr_defer)return`${p.short.replace(/^the /,'The ')} is holding her place until fall 2032. She has one more thing to finish first.`;if(st.f.gr_no)return`She turned down ${p.short}, kindly and in writing. They wrote back asking if she would come and talk to the first-years.`;if(st.f.next_teach)return'On Saturdays the back room of the cinema is full of teenagers and borrowed cameras.';if(st.f.next_apply)return"This fall she is applying to a master's program, with a film out and nothing to prove.";return'On Monday she starts the next one.'}
async function ending5(){const K=endKey();let E=SG.endings5[K],N=x=>fillT(x,tv()),F=funded();if(st.f.dubbed)E={...E,text:E.text.replace('It owns everything it makes.','It gave away the last word on its first film, and it will not do that twice.')};
 if(!st.endCut5){lockModal=false;if(modalOpen())closeModal();st.over=true;st.endCut5=1;save();const la=K==='studio';if(la){await H.newMonth();H.city('LA')}const D="Julia (thinking)";
  await H.cutscene({card:[E.title,'One year later'],time:.2,shots:[{shot:la?'lotCrane':'blvd',subs:[['',E.text],['',N(gradLine())]]},F?{shot:la?'theater':'theater',subs:[['',`${F.n} is shooting ${F.film}. Julia reads the pages at night and answers the phone at four in the morning.`]]}:{shot:'theater',subs:[['',"Three first films are out there with her notes in the margins."]]},{shot:'onset',actor:'newpa',headset:true,subs:[['',"5:40 AM. Call time."],['New PA',"Hi. Sorry. Coffee for Julia? Decaf, no foam. I read the list twice."],['Julia',"It's perfect. Thank you."],['Julia',"What do you want to make?"]]}]})}
 st.over=true;act=null;st.act=null;H.waypoint(null);H.guests&&H.guests(null);showTracker();save();const g=SG.goal4,hit=st.money>=g,R=roll().slice(-6);
 modal(`<span class="tag g">Ending · ${routeName()}</span><h2>${E.title}</h2><p>${E.text}</p><p>${N(gradLine())}</p>${R.length?`<div class="pins">${R.map(p=>`<img src="${p.img}" alt="${p.cap}">`).join('')}</div>`:''}
  <table><tr><td>Savings</td><td><b>${money(st.money)}</b> of the ${money(g)} goal <b style="color:var(${hit?'--ok':'--gold'})">${hit?'· reached':'· not yet'}</b></td></tr><tr><td>One film made</td><td><b style="color:var(--ok)">Done.</b> ${st.f.scene?'The street party is the best scene in it.':'It ends on a grandmother and the sound of a party.'} ${st.f.kept5?'Released exactly as she made it.':'Dubbed, with a new ending.'}</td></tr><tr><td>First film fund</td><td>${F?`${F.n}, ${F.film}`:'Notes for all three, no check'}</td></tr>
  <tr><td>Partners</td><td>${crew().filter((c,i)=>!(st.f.dubbed&&i===1)).map(c=>c.name).join(', ')}${st.f.dubbed?` <span class="note">(${crew()[1].name} left)</span>`:''}</td></tr><tr><td>Reputation</td><td>${st.rep}/100</td></tr><tr><td>Compass</td><td>kind ${st.kind} · loyal ${st.loyal} · inclusive ${st.incl}</td></tr></table>
  <h3 style="margin-top:12px">Money</h3><table>${(st.ledger||[]).map(r=>`<tr><td class="note">${r[0]}</td><td>${r[1]}</td><td style="text-align:right">${r[2]<0?'−':'+'}${money(Math.abs(r[2]))}</td></tr>`).join('')}</table><p class="note">Tuition and living costs are left out.</p>
  <h3 style="margin-top:12px">Your choices</h3><ol class="steps">${eps().map(e=>st.choices[e.id]!=null?`<li><b>${e.title}:</b> ${N(e.choice.opts[st.choices[e.id]].t)}</li>`:'').join('')}</ol>
  <p class="note">There are three endings and several ways to reach each. Julia's career story and everyone in it are fictional; dollar amounts are invented for play except the New York move cost from her plan. The five master's programs are real, her admission is not. ${NL5}</p>
  <div class="choices">${btn('Photos','phs')}${btn('Plan printout','pp','gold')}${btn('Play again','ng','pri')}</div>`,{lock:true});
 on('phs',()=>{photosApp();on('bk',()=>ending5())});on('pp',printout);on('ng',()=>{lockModal=false;newGame();closeModal()})}

/* ---------- party, execs and mastermind: guests the player walks up to ---------- */
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function startParty(kind){const P=SG.parties[kind];if(P.type==='task')return startTask(kind,P);if(kind!=='master')H.timeChanged(kind==='execs'?.16:.03);
 if(kind==='buzz'){party={kind,raised:0,ends:Date.now()+P.time*1000,boost:0,talked:{},guests:P.guests.map(g=>({...g,at:P.at,crowd:true}))};H.say([["Julia (thinking)","The sponsors are somewhere in this crowd. Talk to as many people as I can, and listen."]])}
 if(kind==='execs'){const roles=shuffle(['m8','m12','job']);party={kind,raised:0,talked:{},guests:P.guests.map((g,i)=>({...g,at:P.at,role:roles[i],crowd:true}))};H.say([["Dani Reyes","Three execs are up here somewhere. I can't point them out. Go meet people."]])}
 if(kind==='master'){party={kind,recruits:[],gone:{},talked:{},guests:P.candidates.map(c=>({...c}))};H.say([["Julia (thinking)","Talk to each of them and answer the way I really would."]])}
 H.guests(guestList())}
function guestList(){return party?party.guests.map(g=>({verb:g.verb||'',call:!!g.call,noBody:!!g.noBody,bro:!!g.bro,pin:party.mode==='fix'&&!party.helping[g.id],id:g.id,at:g.at,dx:g.dx||0,dz:g.dz||0,who:g.who,fem:!!g.fem,crowd:!!g.crowd,done:!!(party.talked[g.id]||(party.gone&&party.gone[g.id])||(party.recruits&&party.recruits.includes(g.id)))})):null}
function endParty(win,why){if(!party||party.ending)return;party.ending=1;const kind=party.kind,P=SG.parties[kind];
 if(kind==='buzz'){st.f.buzzOK=win?1:0;st.f.raised=party.raised;if(win)bank("Bianca's bonus for Buzz Night",P.bonus);H.passed(win?'Goal reached':why==='out'?'Everyone has been asked':'Time is up',win?`${money(party.raised)} raised`:`${money(party.raised)} of ${money(P.goal)}`,win?`<span class="chip up">Savings +${money(P.bonus)}</span>`:'')}
 if(kind==='execs')st.f.execMoney=party.raised;
 if(kind==='master'){st.f.partners=party.recruits.length;st.crew=party.recruits.slice()}
 party=null;H.guests(null);H.timeChanged(1);if(modalOpen()&&!lockModal)closeModal();setStep(act.step+1)}
function talk(id){if(!party||!act)return;const g=party.guests.find(x=>x.id===id);if(!g)return;const P=SG.parties[party.kind];if(party.task)return taskTalk(g,P);
 if(party.kind==='buzz'){if(party.talked[id]||party.raised>=P.goal)return;const A=P.angles;
  modal(`<span class="tag">Buzz Night</span><span class="tag v">${mmss(party.ends-Date.now())} left</span><h2>${g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase())}</h2><p class="line"><b>${g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase())}</b> ${g.hint}</p>
   <p class="note">Pick the pitch that answers what they care about. A match pledges; a miss means they pass.</p>
   <div class="choices cyoa">${shuffle(Object.keys(A)).map(k=>btn(`<b>${A[k][0]}</b><small>${A[k][1]}</small>`,'an_'+k)).join('')}</div>`);
  Object.keys(A).forEach(k=>on('an_'+k,()=>{const hit=k===g.want;let amt=hit?g.amt:0;amt=Math.round(amt*(1+party.boost));party.raised+=amt;party.talked[id]=1;H.guests(guestList());H.react(hit?'agree':'headShake');
   modal(`<h2>${hit?'Yes!':'They pass'}</h2><p>${hit?`Exactly what they wanted to hear. Pledge: <b>${money(amt)}</b> to the festival.`:'Not what they care about. They wish you luck.'}</p><p class="note">Raised ${money(party.raised)} of ${money(P.goal)}. Pledges are invented for play.</p>${btn('Back to the party','bk','pri')}`);
   on('bk',()=>{closeModal();if(party&&party.kind==='buzz'&&party.raised<P.goal&&party.guests.every(x=>party.talked[x.id]))endParty(false,'out')});if(party.raised>=P.goal)setTimeout(()=>{if(party&&party.kind==='buzz')endParty(true)},900);showTracker()}));return}
 if(party.kind==='execs'){if(party.talked[id])return;const R=P.roles[g.role],lines=R.lines.map(([s,t])=>`<p class="line"><b>${s==='Exec'?g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase()):s}</b> ${t}</p>`).join('');
  if(g.role==='job'){modal(`<span class="tag">The Three Execs</span><h2>${g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase())}</h2>${lines}<p class="note">Going now ends the night. ${Object.keys(party.talked).length<2?'Anyone you haven\'t talked to yet will be gone.':''}</p>${btn('Go meet the team now','jb','pri')}${Object.keys(party.talked).length<2?btn('"Can I find you in ten minutes? I have two more people to meet."','jl'):''}`,{lock:true});
   on('jb',()=>{lockModal=false;closeModal();if(!party)return;party.talked[id]=1;endParty(true)});on('jl',()=>{lockModal=false;closeModal();H.say([[g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase()),"Ten minutes. Don't make me come find you."]])});return}
  party.talked[id]=1;party.raised+=R.amt;bank(`${g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase())} at the party, toward your venture`,R.amt);H.guests(guestList());hud();showTracker();
  modal(`<span class="tag">The Three Execs</span><h2>${g.who.replace(/^the /,'').replace(/^./,c=>c.toUpperCase())}</h2>${lines}<div><span class="chip up">Savings +${money(R.amt)}</span></div><p class="note">Amounts are invented for play.</p>${btn('Back to the party','bk','pri')}`);on('bk',closeModal);return}
 if(party.kind==='master'){if(party.gone[id]||party.recruits.includes(id))return;const opts=shuffle(g.opts.map((o,i)=>[o,i]));
  modal(`<span class="tag">Mastermind</span><span class="tag v">Partners ${party.recruits.length} of ${P.need}</span><h2>${g.who}</h2><p class="line"><b>${g.who.split(',')[0]}</b> ${g.q}</p>
   <div class="choices cyoa">${opts.map(([o,i])=>btn(`<b>${o[0]}</b>`,'ca'+i)).join('')}</div><p class="note">Candidates are fictional.</p>`);
  opts.forEach(([o,i])=>on('ca'+i,()=>{const good=o[1];if(good)party.recruits.push(id);else party.gone[id]=1;H.guests(guestList());H.react(good?'agree':'headShake');
   const left=party.guests.length-party.recruits.length-Object.keys(party.gone).length;let note='';
   if(party.recruits.length>=P.need){modal(`<h2>${g.who.split(',')[0]} is in</h2><p>That's three. Your mastermind group is complete.</p>${btn('Call the first meeting','bk','pri')}`,{lock:true});on('bk',()=>{lockModal=false;closeModal();endParty(true)});return}
   if(party.recruits.length+left<P.need){note='Not enough people left. Word gets around Brooklyn fast: everyone agrees to a fresh conversation, so you start over.';party.recruits=[];party.gone={};H.guests(guestList())}
   modal(`<h2>${good?`${g.who.split(',')[0]} is in`:`${g.who.split(',')[0]} passes`}</h2><p>${good?'Same three words. Kind, loyal, inclusive.':'Not the answer they were hoping for.'}</p>${note?`<p class="note">${note}</p>`:''}<p class="note">Partners ${party.recruits.length} of ${P.need}.</p>${btn('Keep going','bk','pri')}`);on('bk',closeModal);showTracker()}));return}}
function runPitch(key='pitch'){const PP=SG.parties[key],Q=PP.qs;let i=0,score=0;
 const ask=()=>{const [n,q,a]=Q[i];const opts=shuffle(a.map((o,k)=>[o,k]));
  modal(`<span class="tag">${PP.tag||'The Pitch'}</span><span class="tag v">${i+1} of ${Q.length} · ${n}</span><h2>${q}</h2><div class="choices cyoa">${opts.map(([o,k])=>btn(`<b>${o[0]}</b>`,'pq'+k)).join('')}</div>`,{lock:true});
  opts.forEach(([o,k])=>on('pq'+k,()=>{score+=o[1];H.react(o[1]>=2?'agree':'headShake');i++;if(i<Q.length)return ask();
   lockModal=false;const rep=Math.round(score/2);st.rep=Math.min(100,st.rep+rep);if(PP.flag){st.f[PP.flag]=score>=PP.need?1:0;const w=score>=PP.need?PP.win:PP.lose;modal(`<h2>${w[0]}</h2><p>${w[1]}</p><div><span class="chip up">Reputation +${rep}</span></div>${btn('Continue','bk','pri')}`,{lock:true});on('bk',()=>{lockModal=false;closeModal();setStep(act.step+1)});return}st.f.pitchScore=score;
   modal(`<h2>${score>=7?'They lean in':'They nod'}</h2><p>${score>=7?'Every answer landed. The execs ask for a minute alone.':'Some answers wandered. The execs ask for a minute alone anyway.'}</p><div><span class="chip up">Reputation +${rep}</span></div>${btn('Wait for their answer','bk','pri')}`,{lock:true});
   on('bk',()=>{lockModal=false;closeModal();setStep(act.step+1)})}))};ask()}
function postApp(){const s=curStep();if(s&&s.postKind==='series')return postSeries();
 modal(`<span class="tag">Post</span><h2>Post something</h2><div class="choices cyoa">${[['A 10-second clip of the shortlist, captioned in three languages','genz'],['A photo of the crew, tagged','crew'],['Behind the scenes: how a festival gets made','bts']].map(([t,k])=>btn(`<b>${t}</b>`,'po_'+k)).join('')}</div>${btn('Close','bk','ghost')}`);
 ['genz','crew','bts'].forEach(k=>on('po_'+k,()=>{const d=apply({eff:{social:3}});let extra='';
  if(party&&party.kind==='buzz'&&!party.boost){party.boost=SG.parties.buzz.boost;extra='<p>The party sees it live. Pledges from here on are 10% bigger.</p>';showTracker()}
  const RX={genz:'1,900 views by midnight. Three film students DM to ask how to submit.',crew:'Sixty likes, mostly from the crew. Bianca reposts it with one word: "Family."',bts:'Four hundred saves. People want to know how a festival picks its films.'};
  if(s&&s.post){modal(`<span class="tag">Posted</span><h2>The teaser is live</h2><p>${RX[k]}</p><p class="note">Views and likes are invented for play.</p>${btn('Continue','ok','pri')}`);on('ok',()=>{closeModal();setStep(act.step+1)});return}
  closeModal();H.passed('Posted','Phone › Post',chips(d));if(extra)toast('Post is live: pledges +10% from here on')}));on('bk',closeModal)}
function offerMission(id){const m=findMission(id);if(!m)return;const busy=act&&act.id!==id;const job=m.kind==='job',noTime=job&&st.blocks<1;
 const pay=job?`<div>${m.pay?`<span class="chip up">Pay ${money(m.pay)}</span>`:''}${m.tip?`<span class="chip up">Tip ${money(m.tip)} if fast</span>`:''}<span class="chip">1 time block</span></div><p class="note">Lot pay is invented for play.</p>`:'';
 modal(`<span class="tag">${job?'Lot job':'Story mission'}</span><span class="tag v">${m.who}</span><h2>${m.title}</h2>${(m.brief||[]).map(([sp,tx])=>`<p class="line"><b>${sp.replace(/ \(thinking\)/,'')}</b> ${/thinking/.test(sp)?'<i>'+tx+'</i>':tx}</p>`).join('')}
  <ol class="steps">${m.steps.map(x=>`<li>${x.text}</li>`).join('')}</ol>${pay}${busy?`<p class="note">You're on <b>${act.m.title}</b>. Accepting switches to this one.</p>`:''}${noTime?'<p class="note">No time left this month.</p>':''}
  <div class="choices">${btn(act&&act.id===id?'Already on it':'Accept','acc','pri',noTime||(act&&act.id===id))}${btn('Not now · keep exploring','bk','ghost')}</div>`);
 on('acc',()=>{if(act)ditch();closeModal();startMission(m,true)});on('bk',closeModal)}
function missionsApp(){const L=availMissions();
 modal(`<h2>Missions</h2>${act?`<p class="note">Active</p><div class="mrow"><b>${act.m.title}</b><span>${curStep()?curStep().text:''}</span>${btn('Ditch','dt','ghost')}</div>`:'<p class="note">No active mission: free roam.</p>'}
  <p class="note">Available · ${EP().date}</p>${L.length?L.map((m,i)=>`<div class="mrow"><b>${m.kind==='story'?'★':'$'} ${m.title}</b><span>${m.giver==='self'?'Julia':m.who+' · '+placeName(m.giver)}</span>${m.giver==='self'?btn('Start','ms'+i,'pri'):btn('Mark on map','ms'+i)}</div>`).join(''):'<p class="note">Nothing new right now.</p>'}
  <p class="note">Story missions (★) move the story. Lot jobs ($) pay a little. Ditch any time with Q.</p>${btn('Close','bk','ghost')}`);
 on('dt',()=>{ditch();missionsApp()});L.forEach((m,i)=>on('ms'+i,()=>{closeModal();if(m.giver==='self')startMission(m);else{H.waypoint({at:m.giver,label:'Talk to '+m.who,scene:true,giver:true});toast(`Marked: ${m.who} for ${m.title}`)}}));on('bk',closeModal)}
function placeName(at){if(at.startsWith('pt:'))return{gate:'the gate',tower:'the water tower',backlot:'the backlot',lane:'the backlot lane',trailers:'the trailers',corner:'the corner'}[at.slice(3)]||'the lot';if(at.startsWith('spot:'))return'craft services';return H.doorName(at)||at}
function goal(){if(!st||st.over)return[null,'The story is complete','',"free"];const e=EP();
 if(st.epDone)return[null,'Next mission coming up','',"done"+st.ep];
 const s=act&&act.kind==='story'?curStep():null;if(s){const at=s.at&&!s.at.startsWith('spot:')&&!s.at.startsWith('pt:')?s.at:null;return[at,s.text,'',e.id+'_'+act.step]}
 const th=(e.brief.find(x=>/Julia/.test(x[0]))||[0,""])[1];return[e.giver==='self'?null:e.giver,e.giver==='self'?e.title+': start it from Phone › Missions':`Talk to ${e.who} · ${e.title}`,th,e.id]}
function goal0(){return goal()}
function hud(){if(!st)return;showTracker();const e=EP();$('#when').textContent=e.date;$('#chap').textContent=chapter()+` · Episode ${epNo()}`;
 $('#pips').innerHTML=Array.from({length:st.max},(_,i)=>`<span class="pip ${i<st.blocks?'on':''}"></span>`).join('');
 const bar=(n,v,mx=100)=>`<span>${n}</span><div class="bar"><i style="width:${Math.max(0,Math.min(100,v/mx*100))}%"></i></div>`;
 $('#needs').innerHTML='<h3>Julia</h3>'+bar('Energy',st.energy)+bar('Mood',st.mood)+bar('Social',st.social)+bar('Reel',st.reel,10)+bar('Hustle',st.hustle,10)+bar('Money sense',st.msense,10);
 $('#clocks').innerHTML=`<div>Savings <b>${money(st.money)}</b></div><div class="note">Goal ${money(goalNow())} by end of ${goalBy()}</div><div class="bar"><i style="width:${Math.max(0,Math.min(100,st.money/goalNow()*100))}%"></i></div>
  <div>Reputation <b>${st.rep}</b><span class="note">/100</span></div>
  <div class="note">${routeName()}</div>`;
 refreshMissions();const [gd,gt,th,gk]=goal();const clear=H.guidance()==='clear'&&!act;$('#goal').style.display=clear?'block':'none';$('#goal').innerHTML=`<span>Objective</span> · ${gt}`;H.setGoal(act?null:gd,th,gk);
 const eb=$('#endBtn');eb.textContent=st.over?'Ending':'Next mission ▶';eb.classList.toggle('ready',!!st.epDone&&!st.over);
 const r=rank();$('#badge').innerHTML=`<i>${st.team&&!(st.path==='studio'&&st.city==='LA')?'FOUNDER':'BADGE'}</i>${r.t}`}

/* ---------- start ---------- */
let ngAt=0;function newGame(){if(Date.now()-ngAt<4000)return;ngAt=Date.now();try{pics=[];localStorage.removeItem(PK);localStorage.removeItem(KEY)}catch(e){}st=fresh();act=null;clearInterval(misTick);H.waypoint(null);H.missionHud(null);here=null;st.m=EP().m;hud();H.reset();H.weather&&H.weather(null);H.timeChanged(1,true);pushEmpire();
 setTimeout(async()=>{await playCut('intro');modal(`<span class="tag">Season 1 · Call Sheet · June 2027</span><h2>Five seasons. One plan. $100,000 saved, then $200,000.</h2><p>Julia is a Brown junior, just back from a semester in Japan, working the summer as a set PA on the Palmview lot in Los Angeles. Her first job today is a timed coffee run, and a producer is watching.</p>
 <p><b>Story missions (★)</b> drive the game and start one after another. After the coffee run, producer Bianca Duval offers two doors: her <b>Moonwalk Film Festival</b> in LA, or her friend <b>Sebastian St. James</b>'s project in New York. Every route reaches Brooklyn and her own venture by the end of Season 3, with a goal of <b>$100,000 in savings</b>. Season 4 starts in 2030 and splits into a Studio path and an Indie path, and Season 5 finishes the film. When the game asks for a photo, she takes out her phone: aim by dragging (or with the arrow keys), then tap the round button (or press Space). Follow the gold marker to each mission. You can roam between steps and ditch a mission with Q.</p>
 <p class="note">Julia's career story, Bianca, Sebastian, Palmview Studios and Moonwalk are fictional; dollar amounts are invented for play. Not legal advice. Confirm OPT and H-1B rules with Brown's international office.</p>${btn("Roll camera",'go','pri')}`,{lock:true});on('go',()=>{lockModal=false;closeModal();refreshMissions();autoStory();H.think("The 1st AD is waiting outside Stage 8. Follow the marker.")})},0)}
function cont(){st=load();if(!st||st.v!==4)return newGame();st.lessons=st.lessons||[];{const L=eps();if(st.epId){const i=L.findIndex(e=>e.id===st.epId);if(i>=0)st.ep=i}else{const old=L.filter(e=>!e.isNew),o=old[Math.min(st.ep||0,old.length-1)],i=L.findIndex(e=>e.id===o.id);if(i>=0)st.ep=i}if(st.over&&st.path&&!EP().final){st.over=false;st.finale=false;st.epDone=true;const g=L.findIndex(e=>e.id==='n4_grad');if(g>=0&&st.choices.n4_grad==null){st.ep=g;st.epDone=false;st.act=null}}}if(st.over&&!st.path&&!EP().final){st.over=false;st.epDone=true;st.finale=false}pushEmpire();act=null;if(st.act){const sv=st.act.step||0,cof=st.act.cof,send=st.act.send,left=st.act.left,m=findMission(st.act.id);if(m){startMission(m,true);if(cof)act.cof=st.act.cof=cof;if(send)act.send=st.act.send=send;if(left!=null){act.hours=48;act.total=SG.parties.fork.time*1000;act.deadline=Date.now()+left}if(party&&sv>0){party=null;H.guests(null)}if(m.failRestart)act.deadline=Date.now()+m.steps[0].timer*1000;setStep(sv)}else st.act=null}{const cs=act&&curStep(),pa=cs&&cs.party&&SG.parties[cs.party],pt=pa&&pa.at&&MI.pts[pa.at.replace('pt:','')];if(pt)st.pos={x:pt[0]+2,z:pt[1]+1}}hud();H.reset(st.pos);if(H.outfit)H.outfit(st.outfit||'casual');H.timeChanged(st.blocks/st.max,true);setMood();if(party&&party.task){const P=SG.parties[party.kind];if(P.weather)H.weather(P.weather);if(P.night!=null)H.timeChanged(P.night,true)}else if(party&&party.kind!=='master')H.timeChanged(.03,true);pushEmpire();if(st.over)ending();else if(st.finale&&!st.epDone)setTimeout(()=>choiceModal(EP()),600);else if(st.epDone)setTimeout(advance,800);else setTimeout(autoStory,900)}

{const c=document.createElement('style');c.textContent='.way{color:#8fd3ff!important;font:700 13px Inter!important;letter-spacing:0!important;text-transform:none!important;white-space:nowrap}.roll{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0}.roll figure{margin:0;background:#f6f1e7;color:#2a2430;padding:7px 7px 9px;border-radius:4px;font-size:12px;font-weight:600}.roll img,.pol img{width:100%;display:block;border-radius:2px}.roll small{display:block;font-weight:400;color:#6b6472}.pol{background:#f6f1e7;padding:10px 10px 30px;border-radius:4px;max-width:340px;margin:12px auto;transform:rotate(-1.5deg);box-shadow:0 10px 30px #0008}.pins{display:flex;gap:8px;margin:10px 0}.pins img{flex:1 1 0;width:0;max-width:150px;border:4px solid #f6f1e7;border-radius:2px}.slots{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.slot{border:1.5px dashed #ffffff55;border-radius:10px;background:none;padding:8px;min-height:92px;text-align:left;display:flex;flex-direction:column;gap:4px}.slot.on{border-style:solid;border-color:var(--gold);background:#f5c45118}.slot span{font:700 12px Inter;color:var(--gold)}.slot em{color:var(--dim);font-style:normal}.slot small{color:var(--dim);font-size:11px;margin-top:auto}.two{grid-template-columns:1fr 1fr}.b.sel{border-color:var(--gold);background:#f5c45122}#syn{width:100%;height:110px;background:#0006;border-radius:10px;margin:10px 0;display:block}.paper{background:#f6f1e7;border-radius:6px;padding:8px;margin:10px 0;display:grid;gap:2px}.paper button{background:none;border:0;border-bottom:1px solid #d8cfbd;color:#2a2430;text-align:left;padding:10px 8px;min-height:44px;font:600 15px Georgia,serif}.paper button:hover:not(:disabled){background:#e9dfc9}.paper .fx{text-decoration:line-through;color:#b3243c}.paper .fx small{display:block;color:#1d6b45;font:600 13px Inter}#panel{--w:1}@media(max-width:560px){.slots{grid-template-columns:1fr 1fr}.two{grid-template-columns:1fr}}';document.head.appendChild(c)}
return{party:()=>party,act:()=>act,askAdvance,companyApp,talk,postApp,arrive,ditch,unstick,offerMission,missionsApp,activeMission:()=>act&&{id:act.id,kind:act.kind,title:act.m.title},openPlace,afterLeave:()=>checkRank(),newGame,cont,hasSave:()=>{const s=load();return!!(s&&s.m!=null)},openDistrict,hud,modalOpen,closeModal,phone,
 avail:id=>st?S.filter(s=>s.d===id&&avail(s)).length:0,japan:()=>st&&japan(),locked:id=>id==='stage'&&st&&japan(),
 save,state:()=>st,leaveInside:()=>{here=null;closeModal()},toast}
}
