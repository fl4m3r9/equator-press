const $=id=>document.getElementById(id), clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
let D=null, byProj={}, shown=30, openId=null, typeFilter={}, listN={}, calc={}, VIEW="done", QFL=new Set(), SL=new Set();
try{SL=new Set(JSON.parse(localStorage.getItem("wcs-shortlist")||"[]"))}catch(e){}
const mlabel=m=>MON[((m%12)+12)%12]+" "+Math.floor(m/12);
const money=v=>Math.abs(v)>=1e6?"$"+(v/1e6).toFixed(2)+"M":"$"+Math.round(v/1e3)+"k";
const dollars=v=>"$"+Math.round(v).toLocaleString();
const cls=v=>v>=0?"pos":"neg";
const signed=v=>(v<0?"−":"+")+money(Math.abs(v));
const utype=sqft=>sqft<1130?"3BR":sqft<1453?"4BR":"5BR+";
const bedsOf=sqft=>sqft<1130?3:sqft<1453?4:5;
const pct=(v,d=1)=>v==null?"n/a":(v*100).toFixed(d)+"%";
const spct=(v,d=0)=>(v>=0?"+":"−")+pct(Math.abs(v),d);
const SALE={1:"New sale",2:"Sub-sale",3:"Resale"};
const yr=p=>!p.top?"":p.topsrc==="verified"?String(p.top):p.topsrc==="approx"&&p.top<2000?"pre-2000":"~"+p.top;
const walkM=p=>p.walkM??Math.round(p.mrtM*1.3);
const mins=m=>Math.max(1,Math.round(m/80));
const floorMid=f=>{const a=String(f).match(/\d+/g);return a?a.map(Number).reduce((x,y)=>x+y)/a.length:null};
const pctile=(a,q)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*q,l=Math.floor(i);return s[l]+(s[Math.min(l+1,s.length-1)]-s[l])*(i-l)};

const DIST={1:"Raffles Place, Cecil, Marina, People's Park",2:"Anson, Tanjong Pagar",3:"Queenstown, Tiong Bahru",4:"Telok Blangah, Harbourfront",5:"Pasir Panjang, Hong Leong Garden, Clementi New Town",6:"High Street, Beach Road",7:"Middle Road, Golden Mile",8:"Little India",9:"Orchard, Cairnhill, River Valley",10:"Ardmore, Bukit Timah, Holland Road, Tanglin",11:"Watten Estate, Novena, Thomson",12:"Balestier, Toa Payoh, Serangoon",13:"Macpherson, Braddell",14:"Geylang, Eunos",15:"Katong, Joo Chiat, Amber Road",16:"Bedok, Upper East Coast, Eastwood, Kew Drive",17:"Loyang, Changi",18:"Tampines, Pasir Ris",19:"Serangoon Garden, Hougang, Punggol, Sengkang",20:"Bishan, Ang Mo Kio",21:"Upper Bukit Timah, Clementi Park, Ulu Pandan",22:"Jurong",23:"Hillview, Dairy Farm, Bukit Panjang, Choa Chu Kang",24:"Lim Chu Kang, Tengah",25:"Kranji, Woodgrove, Woodlands",26:"Upper Thomson, Springleaf",27:"Yishun, Sembawang",28:"Seletar"};
let QF={type:"none"};
function parseQ(raw){
  const q=raw.trim(); if(!q)return {type:"none"};
  const dm=q.match(/^(?:d|district)\s*0?(\d{1,2})(?![\d])/i);
  if(dm&&DIST[+dm[1]])return {type:"d",n:+dm[1]};
  const base=q.replace(/\s*\(.*\)\s*$/,"").replace(/\s+(mrt|lrt)(\s+station)?$/i,"").replace(/\s+station$/i,"").trim().toLowerCase();
  const st=(D.stations||[]).find(([n])=>n.toLowerCase()===base);
  if(st)return {type:"st",name:st[0],codes:st[1]};
  return {type:"text",q:q.toLowerCase()};
}
const hay=p=>p._h??=(p.name+" "+p.street+" "+p.mrt+" "+(p.walkMrt||"")+" d"+p.district+" "+(DIST[p.district]||"")+" "+(p.nearSt||[]).map(x=>x[0]).join(" ")).toLowerCase();
const stDist=p=>{const h=(p.nearSt||[]).find(([n])=>n===QF.name);return h?h[1]:null};
function qMatch(p){
  if(QF.type==="none")return true;
  if(QF.type==="d")return p.district===QF.n;
  if(QF.type==="st"){const d=stDist(p);return d!=null&&d<=1000}
  return hay(p).includes(QF.q);
}
function qHint(){
  const h=$("qhint");
  h.textContent=QF.type==="d"?`District ${QF.n}: ${DIST[QF.n]}`:QF.type==="st"?`Projects within 1 km of ${QF.name} MRT (${QF.codes.join("/")})`:"";
  tr(h);
}
function buildList(){
  const o=[];
  for(let n=1;n<=28;n++)o.push(`D${n} ${DIST[n]}`);
  for(const[n,c]of D.stations||[])o.push(`${n} MRT (${c.join("/")})`);
  for(const p of D.projects)o.push(p.name);
  $("qlist").innerHTML=[...new Set(o)].map(v=>`<option value="${esc(v)}"></option>`).join("");
}
/* ---------- costs ---------- */
const S={};
const SETTINGS=["buyer","rate","ltv","tenor","legal","agentB","agentS","duty"];
function readSettings(){
  S.buyer=$("buyer").value; S.rate=+$("rate").value/100; S.ltv=+$("ltv").value/100; S.tenor=+$("tenor").value;
  S.legal=+$("legal").value; S.agentB=+$("agentB").value/100; S.agentS=+$("agentS").value/100; S.duty=$("duty").checked;
  try{localStorage.setItem("wcs-settings",JSON.stringify(SETTINGS.map(k=>k==="duty"?$(k).checked:$(k).value)))}catch(e){}
}
try{const s=JSON.parse(localStorage.getItem("wcs-settings")||"null");if(s)SETTINGS.forEach((k,i)=>{if(k==="duty")$(k).checked=s[i];else $(k).value=s[i]})}catch(e){}
function bsd(p){const t=[[180000,.01],[180000,.02],[640000,.03],[500000,.04],[1500000,.05],[Infinity,.06]];let r=p,d=0;for(const[w,x]of t){const a=Math.min(r,w);d+=a*x;r-=a;if(r<=0)break}return d}
const ABSD={sc1:0,sc2:.2,sc3:.3,pr1:.05,pr2:.3,pr3:.35,fr:.6};
const absd=p=>p*ABSD[S.buyer];
const ssdRate=y=>y<1?.16:y<2?.12:y<3?.08:y<4?.04:0; // bought on/after 4 Jul 2025
function buyCosts(price){const duties=S.duty?bsd(price)+absd(price):0;return {bsd:S.duty?bsd(price):0,absd:S.duty?absd(price):0,duties,legal:S.legal,agent:price*S.agentB}}
function roi(b,s,yrs,ssd=0){
  const bc=buyCosts(b), capital=(b+bc.duties)*S.rate*yrs, sell=s*S.agentS+S.legal+(S.duty?s*ssd:0);
  const costs=bc.duties+bc.legal+bc.agent+capital+sell, net=s-b-costs;
  return {yrs,gross:s-b,costs,net,roi:net/b,ann:yrs>0?net/b/yrs:0};
}
// SSD by purchase date: from 4 Jul 2025 16/12/8/4% within 4 yrs; 11 Mar 2017 to 3 Jul 2025 12/8/4% within 3 yrs
function ssdFor(buyAbs,yrs){
  if(buyAbs>=2025*12+6)return yrs<1?.16:yrs<2?.12:yrs<3?.08:yrs<4?.04:0;
  return yrs<1?.12:yrs<2?.08:yrs<3?.04:0;
}
// Past sellers: first-property buyer, BSD at the rates in force when they bought, SSD by holding period
function bsdAt(p,m){
  const t=m<2018*12+1?[[180000,.01],[180000,.02],[Infinity,.03]]:m<2023*12+1?[[180000,.01],[180000,.02],[640000,.03],[Infinity,.04]]:[[180000,.01],[180000,.02],[640000,.03],[500000,.04],[1500000,.05],[Infinity,.06]];
  let r=p,d=0;for(const[w,x]of t){const a=Math.min(r,w);d+=a*x;r-=a;if(r<=0)break}return d}
function sellerRoi(b,s,buyAbs,yrs){
  const duty=bsdAt(b,buyAbs), capital=(b+duty)*S.rate*yrs, sell=s*S.agentS+S.legal+s*ssdFor(buyAbs,yrs);
  const costs=duty+S.legal+b*S.agentB+capital+sell, net=s-b-costs;
  return {yrs,gross:s-b,costs,net,roi:net/b,ann:yrs>0?net/b/yrs:0};
}
// Purchases are matched in the data build (caveat archive from mid-2017; launch-price estimates before that)
function matchPurchases(list){
  for(const r of list){
    delete r.ret;
    if(r.bp==null||r.sale===1)continue;
    r.buy={m:r.bm,price:r.bp,est:!!r.est};
    const yrs=(r.m-r.bm)/12; r.ret=sellerRoi(r.bp,r.price,D.asOf+r.bm,yrs);
  }
}

const covText=p=>{const[m,e,t]=p.matchCov||[0,0,0];return t?`Purchase found for ${m} of ${t}${e?`, estimated for ${e}`:""}`:""};
/* ---------- scoring ---------- */
/* profit: sellers' net profit as % of purchase price (matched resales or sub-sales); fallbacks when too few */
function profitScore(p){
  const all=(byProj[p.id]||[]).filter(r=>r.ret), m=all.filter(r=>!r.buy.est), e=all.filter(r=>r.buy.est);
  const stats=a=>{const rois=a.map(r=>r.ret.roi).sort((x,y)=>x-y);return {med:rois[Math.floor(rois.length/2)],win:a.filter(r=>r.ret.net>0).length/a.length}};
  const sc=a=>20*clamp(a.med/0.30)+10*a.win;
  if(m.length>=5||(m.length>=3&&!e.length)){const a=stats(m);return {v:sc(a),why:`median ${spct(a.med,1)} of price · ${Math.round(a.win*100)}% in profit (${m.length} matched)`,est:null,m:all,nm:m.length}}
  if(m.length+e.length>=3){
    const w=[...m,...m,...e], a=stats(w);   // matched sales count double
    return {v:sc(a),why:`median ${spct(a.med,1)} of price · ${Math.round(a.win*100)}% in profit (${m.length} matched + ${e.length} est.)`,est:null,m:all,nm:m.length};
  }
  let est=null, why="";
  if(p.uc){ if(p.premium!=null)why="est. from "+spct(p.premium)+" vs nearby resale" }
  else if(p.cagr!=null){const b=p.q3||2e6, r=sellerRoi(b,b*Math.pow(1+p.cagr,5),D.asOf,5);est=r.roi;why=`est. ${spct(est,1)} net after 5 yrs at ${pct(p.cagr)} a year`}
  let v=p.uc?(p.premium==null?12:24*clamp((0.6-p.premium)/0.45)):est==null?0:20*clamp(est/0.30)+(est>0?5:0);
  if(all.length){const a=stats(all);v=(v+sc(a))/2;why+=` · ${all.filter(r=>r.ret.net>0).length} of ${all.length} sellers in profit`}
  return {v,why:why||"no price history",est,m:all,nm:m.length};
}
function amenScore(p){
  if(!p.mall)return 0;
  return 9*clamp((1500-p.mall[1])/1000)+3*clamp((800-(p.supM??9999))/500)+3*clamp((1200-(p.hawkM??9999))/800);
}
const amenWhy=p=>p.mall?`${p.mall[0]} ${p.mall[1].toLocaleString()} m`:"no data";
const schoolScore=p=>(p.nSchools?6:0)+(p.hotSchools?4:0);
function scoreUC(p){
  const w=walkM(p), disc=p.benchPsf&&p.psfNow?1-p.psfNow/p.benchPsf:null, pr=profitScore(p);
  const s={
    pro:pr.v,
    liq:(15*clamp((p.soldPct??0)/0.9)+10*((p.soldPct??0)>=0.9?1:clamp(p.units?p.sales12/(p.units*0.25):p.sales12/100)))*clamp((p.units||p.sold||0)/300,0.2,1),
    mrt:20*clamp((1200-w)/800), am:amenScore(p), sch:schoolScore(p)
  };
  const flags=[];
  if(p.soldPct!=null&&p.soldPct<0.5)flags.push(["Only "+pct(p.soldPct,0)+" sold",1]);
  if((p.units||p.sold||0)<200)flags.push(["Small project: "+(p.units||p.sold)+" units",1]);
  if(pr.m.length&&pr.m.filter(r=>r.ret.net>0).length/pr.m.length<0.5)flags.push(["Most sub-sale sellers lost money",1]);
  if(p.premium!=null&&p.premium>0.45)flags.push([pct(p.premium,0)+" above nearby resale",1]);
  if(p.pipeUnits>=3000)flags.push([p.pipeUnits.toLocaleString()+" other new units within 2 km",1]);
  if(p.upRatio!=null&&p.upRatio>3.2)flags.push(["Out of reach for most HDB upgraders",1]);
  if(p.soldPct!=null&&p.soldPct>=0.9)flags.push([pct(p.soldPct,0)+" sold",0]);
  const mt=(byProj[p.id]||[]).filter(r=>r.ret);
  if(mt.length>=3){const wn=mt.filter(r=>r.ret.net>0).length;flags.push([`${wn} of ${mt.length} sub-sale sellers in profit`,wn/mt.length<0.5?1:0])}
  if(p.premium!=null&&p.premium<=0.2)flags.push(["Close to nearby resale prices",0]);
  if(w<=400)flags.push([mins(w)+" min walk to MRT",0]);
  if(p.mall&&p.mall[1]<=500)flags.push(["Mall within 500 m",0]);
  if(p.hotSchools)flags.push([p.hotSchools+" popular school"+(p.hotSchools>1?"s":"")+" within 1 km",0]);
  if(p.upRatio!=null&&p.upRatio<=2.2)flags.push(["Affordable for nearby HDB upgraders",0]);
  if(p.fut&&p.fut[2]<=800)flags.push(["New MRT: "+p.fut[0],0]);
  const total=finish(s,pr,flags);
  return {s,total,disc,flags,proWhy:pr.why};
}
function score(p){
  if(p.uc)return scoreUC(p);
  const disc=p.benchPsf&&p.psfNow?1-p.psfNow/p.benchPsf:null, w=walkM(p), pr=profitScore(p);
  const s={
    pro:pr.v,
    liq:12.5*clamp(p.resale12/40)+12.5*(p.units?clamp(p.resale12/p.units/0.05):clamp(p.resale12/40)),
    mrt:20*clamp((1200-w)/800), am:amenScore(p), sch:schoolScore(p)
  };
  const flags=[];
  if(p.resale12===0)flags.push(["No resale in the last 12 months",1]);
  {const mm=pr.m.filter(r=>!r.buy.est);if(mm.length>=3&&mm.filter(r=>r.ret.net>0).length/mm.length<0.5)flags.push(["Most matched sellers lost money",1]);}
  if(pr.m.length<3&&pr.est!=null&&pr.est<0)flags.push(["Estimated loss after costs over 5 yrs",1]);
  if(p.units&&p.units<200)flags.push(["Small project: "+p.units+" units",1]);
  if(!p.units&&p.resaleAll<25)flags.push(["Likely under 200 units",1]);
  if(p.cagr!=null&&p.cagr<0)flags.push(["3BR+ psf has fallen",1]);
  if(disc!=null&&disc<0.10)flags.push(["Within 10% of new-launch psf",1]);
  if(p.upRatio!=null&&p.upRatio>3.2)flags.push(["Out of reach for most HDB upgraders",1]);
  if(p.pipeUnits>=3000)flags.push([p.pipeUnits.toLocaleString()+" new units coming within 2 km",1]);
  if(p.yield!=null&&p.yield<0.025)flags.push(["Low rental yield",1]);
  if(!p.fh&&p.topsrc==="approx")flags.push(["Completion year approximate",1]);
  if(p.old)flags.push(["Leasehold over 15 years old",1]);
  if(p.resale12>=30)flags.push(["Very liquid",0]);
  if(p.cagr!=null&&p.cagr>=0.06)flags.push(["Strong price growth",0]);
  if(w<=400)flags.push([mins(w)+" min walk to MRT",0]);
  if(p.mall&&p.mall[1]<=500)flags.push(["Mall within 500 m",0]);
  if(p.hotSchools)flags.push([p.hotSchools+" popular school"+(p.hotSchools>1?"s":"")+" within 1 km",0]);
  if(p.yield!=null&&p.yield>=0.035)flags.push(["Yield "+pct(p.yield),0]);
  if(p.upRatio!=null&&p.upRatio<=2.2)flags.push(["Affordable for nearby HDB upgraders",0]);
  if(p.fut&&p.fut[2]<=800)flags.push(["New MRT: "+p.fut[0],0]);
  const total=finish(s,pr,flags);
  return {s,total,disc,flags,proWhy:pr.why};
}
const MAXP={pro:30,liq:25,mrt:20,am:15,sch:10};
const WEIGHTS={yours:{pro:30,liq:25,mrt:20,am:15,sch:10},tested:{pro:25,liq:30,mrt:10,am:10,sch:25}};
let WKEY="yours"; try{WKEY=localStorage.getItem("wcs-weights")||"yours"}catch(e){}
const wv=(s,k)=>s[k]*WEIGHTS[WKEY][k]/MAXP[k];
function finish(s,pr,flags){
  const raw=Math.round(Object.keys(MAXP).reduce((a,k)=>a+wv(s,k),0)), loss=pr.nm>=5&&s.pro<6;
  if(loss&&raw>54)flags.unshift(["Capped at Avoid: sellers lost money",1]);
  return loss?Math.min(raw,54):raw;
}
const verdict=t=>t>=75?["Winning","win"]:t>=55?["Watchlist","watch"]:["Avoid","avoid"];

function filtered(){
  if(VIEW==="sl")return D.projects.filter(p=>SL.has(p.name)).sort((a,b)=>b.sc.total-a.sc.total);
  const reg=$("region").value, mx=+$("mrt").value, min=+$("minScore").value;
  const stage=$("stage").value, incOld=$("old").checked, big=$("big").checked, sch=$("school").checked, hot=$("hot").checked, ec=$("ec").checked, ten=$("tenure").value;
  const rows=D.projects.filter(p=>(stage==="all"||(stage==="uc")===!!p.uc)&&(incOld||!p.old)&&(!reg||p.seg===reg)&&(!big||(p.uc?(p.units||p.sold)>=200:p.units?p.units>=200:p.resaleAll>=25))&&(mx>=2000||walkM(p)<=mx)&&(!sch||p.nSchools>0)&&(!hot||p.hotSchools>0)&&(ec||p.type!=="EC")&&
    (!ten||(ten==="fh")===!!p.fh)&&qMatch(p)&&qfPass(p)&&p.sc.total>=min);
  const f={score:p=>-p.sc.total,profit:p=>-p.sc.s.pro,mall:p=>p.mall?p.mall[1]:1e9,resale12:p=>-(p.uc?p.sales12:p.resale12),cagr:p=>-(p.cagr??-9),yield:p=>-(p.yield??-9),up:p=>p.upRatio??99,disc:p=>-(p.sc.disc??-9),psfAsc:p=>p.psfNow??1e9,walk:p=>walkM(p)}[$("sort").value];
  return rows.sort((a,b)=>f(a)-f(b));
}

function renderList(){
  $("mrtO").textContent=+$("mrt").value>=2000?"Any":(+$("mrt").value).toLocaleString()+" m";
  $("minO").textContent=$("minScore").value;
  const rows=filtered(), win=rows.filter(p=>p.sc.total>=75).length;
  $("counts").textContent=`${rows.length} projects · ${win} winning`;
  $("list").innerHTML=rows.slice(0,shown).map(p=>{
    const [v,c]=verdict(p.sc.total);
    return `<article class="card" id="p${p.id}"><button type="button" class="star" data-star="${esc(p.name)}" aria-pressed="${SL.has(p.name)}" aria-label="${SL.has(p.name)?"Remove from":"Add to"} shortlist">${SL.has(p.name)?"★":"☆"}</button>
      <button class="row" data-id="${p.id}" aria-expanded="${openId===p.id}">
        <div style="min-width:0"><div class="name">${esc(p.name)}</div>
          <div class="meta">D${p.district} ${p.seg} · ${p.fh?"Freehold":p.type==="EC"?"EC":"99-yr"} · ${p.uc?(p.top<=Math.floor(D.asOf/12)?"Recently completed, TOP ~"+p.top:"Under construction, TOP ~"+p.top):p.top?"TOP "+yr(p):"age unknown"}${p.units?" · "+p.units.toLocaleString()+" units":""} · ${esc(p.walkMrt||p.mrt)} ${mins(walkM(p))} min walk</div>
          <div class="chips">${QF.type==="st"?`<span class="chip hl">${stDist(p).toLocaleString()} m to ${esc(QF.name)}</span>`:""}<span class="chip">${p.psfNow?"$"+p.psfNow.toLocaleString()+" psf":"psf n/a"}</span>${p.uc?`${p.soldPct!=null?`<span class="chip">${pct(p.soldPct,0)} sold</span>`:""}${p.premium!=null?`<span class="chip">${spct(p.premium)} vs resale</span>`:""}`:`<span class="chip">${pct(p.cagr)}/yr</span><span class="chip">${p.resale12} resales/yr</span>`}${p.yield!=null?`<span class="chip">${pct(p.yield)} yield</span>`:""}${p.upRatio!=null?`<span class="chip">${p.upRatio}× HDB</span>`:""}</div></div>
        <div class="score"><span class="num">${p.sc.total}</span><span class="pill ${c}">${v}</span></div>
        <div class="mini" aria-hidden="true">${Object.keys(MAXP).map((k,i)=>`<i class="b${i+1}" style="width:${wv(p.sc.s,k)}%"></i>`).join("")}</div>
      </button>${openId===p.id?detail(p):""}</article>`}).join("")||(VIEW==="sl"?`<p class="meta">Your shortlist is empty. Tap ☆ on any project to add it here and compare side by side.</p>`:`<p class="meta">Nothing matches. Try a longer walk, clear a quick filter, or turn off the school filters.</p>`);
  $("more").hidden=rows.length<=shown;
  tr($("list")); tr($("more")); tr($("counts"));
}

/* ---------- fair price ---------- */
function fairPrice(p,sqft,floor){
  const tx=(byProj[p.id]||[]).filter(r=>r.m>-24);
  let comps=tx.filter(r=>Math.abs(r.sqft-sqft)/sqft<=0.2);
  if(comps.length<4)comps=tx;
  if(comps.length<2)return null;
  const fm=comps.map(r=>floorMid(r.floor)), ps=comps.map(r=>r.psf);
  const mf=fm.reduce((a,b)=>a+b,0)/fm.length, mp=ps.reduce((a,b)=>a+b,0)/ps.length;
  let num=0,den=0; fm.forEach((f,i)=>{num+=(f-mf)*(ps[i]-mp);den+=(f-mf)**2});
  let slope=den>0&&comps.length>=6?num/den:0; slope=clamp(slope,0,mp*0.015);
  const adj=comps.map((r,i)=>r.psf+slope*(floor-fm[i]));
  return {n:comps.length,lo:pctile(adj,.25),mid:pctile(adj,.5),hi:pctile(adj,.75),slope};
}
function calcBlock(p){
  const c=calc[p.id]||(calc[p.id]={sqft:1100,floor:10,ask:"",hold:5});
  const f=fairPrice(p,+c.sqft,+c.floor);
  const ask=+c.ask||(f?Math.round(f.mid*c.sqft/1000)*1000:0);
  let out="";
  if(f){
    const lo=f.lo*c.sqft, hi=f.hi*c.sqft;
    const v=!+c.ask?"":ask<lo?`<span class="pill win">Below market</span>`:ask>hi?`<span class="pill avoid">Above market</span>`:`<span class="pill watch">Within market</span>`;
    out+=`<div class="calc-out"><div><span class="lab">Fair value</span><b>${money(lo)} – ${money(hi)}</b><span class="sub">$${Math.round(f.lo).toLocaleString()}–$${Math.round(f.hi).toLocaleString()} psf · ${f.n} sales, last 24 months${f.slope?` · +$${Math.round(f.slope)} psf per floor`:""}</span></div>${v?`<div>${v}</div>`:""}</div>`;
  }else out+=`<p class="meta">Too few sales in the last 24 months to value this unit.</p>`;
  if(ask){
    const bc=buyCosts(ask), loan=ask*S.ltv, r=S.rate/12, n=S.tenor*12, pm=r?loan*r/(1-Math.pow(1+r,-n)):loan/n;
    const cash=ask-loan+bc.duties+bc.legal+bc.agent;
    const rentRow=p.rent[String(bedsOf(+c.sqft))], rent=rentRow?rentRow[0]:null;
    const H=+c.hold, ssd=ssdRate(H), capital=(ask+bc.duties)*S.rate*H;
    const need=ask+bc.duties+bc.legal+bc.agent+capital+S.legal, be=need/(1-S.agentS-(S.duty?ssd:0));
    const g=Math.pow(be/ask,1/H)-1;
    out+=`<dl class="facts small">
      <div><dt>Stamp duty</dt><dd>${S.duty?`BSD ${dollars(bc.bsd)}${bc.absd?` + ABSD ${dollars(bc.absd)}`:""}`:"Not included"}</dd></div>
      <div><dt>Cash up front</dt><dd>${dollars(cash)}</dd><dd class="sub">${Math.round((1-S.ltv)*100)}% down + duties + fees</dd></div>
      <div><dt>Monthly mortgage</dt><dd>${dollars(pm)}</dd><dd class="sub">${money(loan)} over ${S.tenor} yrs at ${(S.rate*100).toFixed(1)}%</dd></div>
      <div><dt>Market rent (${bedsOf(+c.sqft)}BR)</dt><dd>${rent?dollars(rent)+"/mo":"n/a"}</dd><dd class="sub">${rent?pct(rent*12/ask)+" gross yield":"no recent contracts"}</dd></div>
      <div><dt>Break-even sale in ${H} yrs</dt><dd>${money(be)}</dd><dd class="sub">needs ${pct(g)} a year${S.duty&&ssd?` · includes ${Math.round(ssd*100)}% SSD`:""}</dd></div>
    </dl>`;
  }
  return `<div class="calc" data-pid="${p.id}"><h3>Fair-price check</h3>
    <div class="calc-in">
      <div class="f"><label for="cs${p.id}">Size (sq ft)</label><input id="cs${p.id}" data-k="sqft" type="number" value="${c.sqft}"></div>
      <div class="f"><label for="cf${p.id}">Floor</label><input id="cf${p.id}" data-k="floor" type="number" value="${c.floor}"></div>
      <div class="f"><label for="ca${p.id}">Asking price ($)</label><input id="ca${p.id}" data-k="ask" type="number" step="10000" placeholder="e.g. 2100000" value="${c.ask}"></div>
      <div class="f"><label for="ch${p.id}">Plan to hold (yrs)</label><input id="ch${p.id}" data-k="hold" type="number" min="1" value="${c.hold}"></div>
    </div><div class="calc-res">${out}</div></div>`;
}

/* ---------- detail ---------- */
let DEVSTATS={};
function buildDevStats(){
  DEVSTATS={};
  for(const p of D.projects){
    for(const k of p.devKeys||[]){
      const d=DEVSTATS[k]??={projects:0,sales:0,wins:0,anns:[]};
      d.projects++;
      for(const r of byProj[p.id]||[]) if(r.ret&&!r.buy.est){d.sales++;if(r.ret.net>0)d.wins++;d.anns.push(r.ret.ann)}
    }
  }
}
function devRecord(p){
  const ks=p.devKeys||[]; if(!ks.length)return null;
  let pr=0,s=0,w=0,a=[];for(const k of ks){const d=DEVSTATS[k];if(!d)continue;pr=Math.max(pr,d.projects);s+=d.sales;w+=d.wins;a.push(...d.anns)}
  if(s<20)return {label:"Too few resales to judge",cls:"",line:`${pr} project${pr>1?"s":""} in this tracker`};
  a.sort((x,y)=>x-y);const med=a[Math.floor(a.length/2)],win=w/s;
  const [label,c]=win>=0.85&&med>=0.03?["Strong track record","pos"]:win<0.6||med<0?["Weak track record","neg"]:["Mixed track record",""];
  return {label,cls:c,line:`${pr} project${pr>1?"s":""} in this tracker · ${Math.round(win*100)}% of ${s.toLocaleString()} traced sellers in profit · median ${pct(med)} a year`};
}
function sizeRange(p){const a=(byProj[p.id]||[]).map(r=>r.sqft);if(!a.length)return null;return [Math.min(...a),Math.max(...a)]}
function projFacts(p,timing){
  const dr=devRecord(p), sz=sizeRange(p);
  return `<div><dt>Address</dt><dd>${esc(p.street)}, D${p.district}</dd><dd class="sub">${esc(DIST[p.district]||"")} · ${p.seg}</dd></div>
      <div><dt>Tenure</dt><dd>${esc(p.tenure)}</dd></div>
      ${timing}
      <div><dt>Developer</dt><dd>${esc(p.developer||"Not listed")}</dd></div>
      <div><dt>Developer quality</dt>${dr?`<dd class="${dr.cls}">${dr.label}</dd><dd class="sub">${dr.line}</dd>`:`<dd>Not rated</dd>`}</div>
      <div><dt>Blocks</dt><dd>${p.blocks?p.blocks:"Not checked"}</dd></div>
      <div><dt>Total units</dt><dd>${p.units?p.units.toLocaleString():"Not checked"}</dd>${p.siteSqft?`<dd class="sub">${Math.round(p.siteSqft).toLocaleString()} sq ft site</dd>`:""}</div>
      <div><dt>3BR+ unit sizes traded</dt><dd>${sz?sz[0].toLocaleString()+"–"+sz[1].toLocaleString()+" sq ft":"n/a"}</dd></div>
      <div><dt>Property type</dt><dd>${p.type==="EC"?"Executive condominium":"Condominium"}</dd></div>`;
}
const OPEN=(typeof matchMedia!=="undefined"&&matchMedia("(min-width: 721px)").matches)?" open":"";
function locFacts(p,w){
  return `<div><dt>Nearest MRT</dt><dd>${esc(p.walkMrt||p.mrt)} · ${w.toLocaleString()} m walk (~${mins(w)} min)</dd>${p.walkM?"":`<dd class="sub">Estimated from straight-line distance</dd>`}</div>
      <div><dt>New MRT nearby</dt><dd>${p.fut?`${esc(p.fut[0])}, ${p.fut[2]} m · ${esc(p.fut[1])}`:"None within 1 km"}</dd></div>
      <div><dt>Nearest mall</dt><dd>${p.mall?esc(p.mall[0])+" · "+p.mall[1].toLocaleString()+" m":"n/a"}</dd></div>
      <div><dt>Supermarkets within 500 m</dt><dd>${p.supN??0}</dd><dd class="sub">${p.supM!=null?"Nearest "+p.supM.toLocaleString()+" m":""}</dd></div>
      <div><dt>Nearest hawker centre</dt><dd>${p.hawk?esc(p.hawk)+" · "+p.hawkM.toLocaleString()+" m":"n/a"}</dd></div>
      <div><dt>Primary schools ≤1 km</dt><dd>${p.schools.length?p.schools.map(s=>`${esc(s[0])} ${s[1]} m${s[2]?` <span class="tag">${s[2]>=2?"very popular":"popular"}</span>`:""}`).join("<br>"):"None"}</dd></div>`;
}
function detail(p){
  if(p.uc)return detailUC(p);
  const sc=p.sc, tx=byProj[p.id]||[], now=D.asOf, w=walkM(p);
  const bar=(lab,k,why)=>{const W=WEIGHTS[WKEY][k],val=wv(sc.s,k);return `<div class="p"><div class="lab">${lab}<b>${val.toFixed(0)}/${W}</b></div><div class="bar"><i class="b${Object.keys(MAXP).indexOf(k)+1}" style="width:${W?100*val/W:0}%"></i></div><div class="why">${why}</div></div>`};
  const types=["3BR","4BR","5BR+"].filter(t=>tx.some(r=>utype(r.sqft)===t));
  const floors=[...new Set(tx.map(r=>r.floor))].filter(f=>f&&f!=="-").sort((a,b)=>floorMid(b)-floorMid(a));
  const grid=floors.map(f=>`<tr><td><b>${f}</b></td>${types.map(t=>{
      const c=tx.filter(r=>r.floor===f&&utype(r.sqft)===t).sort((a,b)=>b.m-a.m)[0];
      return c?`<td class="c"><b>$${c.psf.toLocaleString()}</b><span>${money(c.price)} · ${c.sqft.toLocaleString()} sf</span><span>${mlabel(now+c.m)} · ${SALE[c.sale]}</span></td>`:`<td class="c"><span>—</span></td>`}).join("")}</tr>`).join("");
  const med12=t=>{const a=tx.filter(r=>utype(r.sqft)===t&&r.m>-12).map(r=>r.psf).sort((x,y)=>x-y);return a.length?`$${a[Math.floor(a.length/2)].toLocaleString()} (${a.length})`:"no deals"};
  const real=tx.filter(r=>r.ret&&!r.buy.est), matched=real.length>=3?real:tx.filter(r=>r.ret), wins=matched.filter(r=>r.ret.net>0).length;
  const anns=matched.map(r=>r.ret.ann).sort((a,b)=>a-b), medAnn=anns.length?anns[Math.floor(anns.length/2)]:null;
  const tf=typeFilter[p.id]||"All", n=listN[p.id]||10;
  const all=tx.filter(r=>tf==="All"||utype(r.sqft)===tf).sort((a,b)=>b.m-a.m||b.psf-a.psf), list=all.slice(0,n);
  const rents=Object.entries(p.rent).filter(([b])=>+b>=3).map(([b,[r,c]])=>`${b}BR ${dollars(r)} (${c})`).join(" · ")||"No recent 3BR+ contracts";
  const liqWhy=p.resale12+" resales in 12 mths"+(p.units?", "+pct(p.resale12/p.units)+" of units":"");
  const loc=locFacts(p,w);
  return `<div class="detail">
    <div class="pillars">
      ${bar("Profit","pro",sc.proWhy)}
      ${bar("Liquidity","liq",liqWhy)}
      ${bar("Near MRT","mrt",w+" m walk")}
      ${bar("Shopping & amenities","am",amenWhy(p))}
      ${bar("Primary schools","sch",p.hotSchools?"popular school ≤1 km":p.nSchools?"school ≤1 km":"none ≤1 km")}
    </div>
    <div class="flags">${sc.flags.map(([t,r])=>`<span class="flag ${r?"red":""}">${esc(t)}</span>`).join("")}</div>
    <details class="part" open><summary>Project information</summary>
      <dl class="facts">${projFacts(p,`<div><dt>Completion</dt><dd>${p.top?yr(p)+({verified:" (checked)",lease:" (from lease)",launch:" (from launch)",approx:" (approximate)"}[p.topsrc]||""):"Unknown"}</dd></div>`)}</dl>
      <h4 class="sub-h">Location</h4><dl class="facts">${loc}</dl>
    </details>
    <details class="part" open><summary>Financial information</summary>
    <div class="keys">
      <div><span>Sellers in profit</span><b class="${matched.length?(wins/matched.length>=0.8?"pos":wins/matched.length<0.5?"neg":""):""}">${matched.length?wins+" of "+matched.length:"n/a"}</b><small>${real.length>=3?"matched resales":"incl. launch estimates"} · ${covText(p)}</small></div>
      <div><span>Median net ROI a year</span><b class="${medAnn==null?"":cls(medAnn)}">${medAnn==null?"n/a":(medAnn*100).toFixed(1)+"%"}</b><small>after costs</small></div>
      <div><span>3BR+ psf</span><b>${p.psfNow?"$"+p.psfNow.toLocaleString():"n/a"}</b><small>${p.psfThen?"5 yrs ago $"+p.psfThen.toLocaleString():""}</small></div>
      <div><span>Rental yield</span><b>${p.yield!=null?pct(p.yield):"n/a"}</b><small>${p.rent["3"]?"3BR "+dollars(p.rent["3"][0])+"/mo":""}</small></div>
    </div>
    <dl class="facts">
      <div><dt>3BR+ psf now / 5 yrs ago</dt><dd>${p.psfNow?"$"+p.psfNow.toLocaleString():"n/a"} / ${p.psfThen?"$"+p.psfThen.toLocaleString():"n/a"}</dd><dd class="sub">${p.cagr!=null?pct(p.cagr)+" a year":""}</dd></div>
      <div><dt>Typical 3BR price</dt><dd>${p.q3?money(p.q3):"n/a"}</dd><dd class="sub">median, last 12 months</dd></div>
      <div><dt>Median rent, last 12 months</dt><dd>${rents}</dd><dd class="sub">${p.yield!=null?pct(p.yield)+" gross yield on a 3BR":""}</dd></div>
      <div><dt>Next buyer</dt><dd>${p.upRatio!=null?`3BR ${money(p.q3)} = ${p.upRatio}× a nearby 5-room HDB (${money(p.hdb5)})`:"Too few HDB sales within 1.5 km"}</dd></div>
      <div><dt>New launches within 2 km</dt><dd>${p.benchPsf?"$"+p.benchPsf.toLocaleString()+" psf median":"Too few to compare"}</dd><dd class="sub">${sc.disc!=null?(sc.disc>=0?Math.round(sc.disc*100)+"% cheaper than new":Math.round(-sc.disc*100)+"% dearer than new"):""}</dd></div>
      <div><dt>Upcoming supply within 2 km</dt><dd>${p.pipeUnits?p.pipeUnits.toLocaleString()+" units in "+p.pipeN+" project"+(p.pipeN>1?"s":""):"None in URA pipeline"}</dd></div>
    </dl>
    ${calcBlock(p)}
    <div style="display:grid;gap:8px"><h3>Latest transacted price by floor and unit type</h3>
      <div class="meta">Median psf, last 12 months: ${types.map(t=>t+" "+med12(t)).join(" · ")}</div>
      <div class="tw"><table><tr><th>Floor</th>${types.map(t=>`<th>${t}</th>`).join("")}</tr>${grid}</table></div></div>
    <div style="display:grid;gap:8px"><h3>3BR+ transactions and sellers' returns</h3>
      <div class="seg" role="group" aria-label="Unit type">${["All",...types].map(t=>`<button data-tf="${t}" data-pid="${p.id}" aria-pressed="${t===tf}">${t}</button>`).join("")}</div>
      <div class="tw"><table><tr><th>Month</th><th>Type</th><th>Floor</th><th>Size</th><th>Sold</th><th>Psf</th><th>Sale</th><th>Bought (est.)</th><th>Held</th><th>Gross gain</th><th>Costs</th><th>Net profit</th><th>ROI</th><th>ROI/yr</th></tr>
      ${list.map(r=>{const t=r.ret;return `<tr><td>${mlabel(now+r.m)}</td><td>${utype(r.sqft)}</td><td>${r.floor}</td><td>${r.sqft.toLocaleString()} sf</td><td>${money(r.price)}</td><td><b>$${r.psf.toLocaleString()}</b></td><td>${SALE[r.sale]}</td>${t?`<td${r.buy.est?' class="estc"':""}>${r.buy.est?"~":""}${money(r.buy.price)} · ${r.buy.est?Math.floor((now+r.buy.m)/12)+" launch (est.)":mlabel(now+r.buy.m)}</td><td>${t.yrs.toFixed(1)} yrs</td><td class="${cls(t.gross)}">${signed(t.gross)}</td><td>${money(t.costs)}</td><td class="${cls(t.net)}"><b>${signed(t.net)}</b></td><td class="${cls(t.roi)}">${pct(t.roi)}</td><td class="${cls(t.ann)}">${pct(t.ann)}</td>`:`<td colspan="7" class="muted">${r.sale===1?"Developer sale":"Bought before "+mlabel(D.histStart)+", price unknown"}</td>`}</tr>`}).join("")}</table></div>
      <div class="meta">Showing ${list.length} of ${all.length}. Sellers' costs: buyer's stamp duty at the rates when they bought (no ABSD), ${(S.rate*100).toFixed(1)}% a year cost of capital, ${dollars(S.legal)} legal fees each side, ${(S.agentB*100).toFixed(1)}% / ${(S.agentS*100).toFixed(1)}% agent fees, and seller's stamp duty where the hold was short. The purchase is the earliest unclaimed sale of the same size and floor band at least 3 years before, from caveats since ${mlabel(D.histStart)}, so it may be a neighbouring unit. Rows marked ~ assume the seller bought at launch, priced from the project's ${Math.floor(D.histStart/12)} prices backdated with URA's price index.</div>
      ${all.length>n?`<button class="more" data-more="${p.id}">Show 10 more</button>`:""}</div>
    </details>
  </div>`;
}

/* ---------- events ---------- */
$("list").addEventListener("click",e=>{
  const tb=e.target.closest("[data-tf]");
  if(tb){typeFilter[tb.dataset.pid]=tb.dataset.tf;listN[tb.dataset.pid]=10;renderList();return}
  const mb=e.target.closest("[data-more]");
  if(mb){listN[mb.dataset.more]=(listN[mb.dataset.more]||10)+10;renderList();return}
  const row=e.target.closest(".row"); if(!row)return;
  const id=+row.dataset.id; openId=openId===id?null:id; renderList();
  if(openId!=null)document.getElementById("p"+id).scrollIntoView({block:"start",behavior:"smooth"});
});
$("list").addEventListener("change",e=>{
  const box=e.target.closest(".calc"); if(!box||!e.target.dataset.k)return;
  const pid=+box.dataset.pid; calc[pid][e.target.dataset.k]=e.target.value;
  const p=D.projects.find(x=>x.id===pid);
  box.querySelector(".calc-res").innerHTML=calcBlock(p).split('<div class="calc-res">')[1].replace(/<\/div><\/div>$/,"");
  tr(box);
});
["stage","mrt","minScore","region","tenure","sort","big","school","hot","ec","old"].forEach(id=>$(id).addEventListener("input",()=>{shown=30;renderList()}));
$("q").addEventListener("input",()=>{QF=parseQ($("q").value);qHint();shown=30;renderList()});
$("weights").addEventListener("change",()=>{WKEY=$("weights").value;try{localStorage.setItem("wcs-weights",WKEY)}catch(e){}rescore();renderList();renderBT()});
$("ftoggle").addEventListener("click",()=>{const f=$("filters"),c=f.classList.toggle("collapsed");$("ftoggle").setAttribute("aria-expanded",String(!c))});
function renderBT(){
  const B=D.backtest, el=$("bt"); if(!B){$("btpanel").hidden=true;return}
  const o=B.presets[WKEY], other=B.presets[WKEY==="yours"?"tested":"yours"], mx=Math.max(...o.quint.map(q=>q.cagr),0.001);
  const row=q=>`<tr><td>${q.label}</td><td>${q.lo}–${q.hi}</td><td>${q.n}</td><td><span class="hb"><i style="width:${Math.max(0,100*q.cagr/mx)}%"></i></span>${pct(q.cagr)}</td><td class="${cls(q.net)}">${spct(q.net,1)}</td><td>${Math.round(q.win*100)}%</td></tr>`;
  const pc=B.presets.yours.corr, nm={pro:"Profit",liq:"Liquidity",mrt:"Near MRT",am:"Shopping & amenities",sch:"Primary schools"};
  el.innerHTML=`<p>Each of ${B.n} completed projects was scored as at ${mlabel(B.t0)} using only transactions known then, then compared with what its 3BR+ resale prices did over the next five years to ${mlabel(B.t1)}. The private home price index rose ${pct(B.market)} a year over the same period.</p>
    <p><b>${WKEY==="yours"?"My priorities":"Backtested weights"}:</b> rank correlation between score and later growth ${o.corr.score.toFixed(2)} (0 means no link, 1 a perfect one), compared with ${other.corr.score.toFixed(2)} for the ${WKEY==="yours"?"backtested weights":"my priorities"} setting.</p>
    <div class="tw"><table><tr><th>Projects by 2021 score</th><th>Score</th><th>Projects</th><th>Price growth a year</th><th>Net return, 5 yrs</th><th>In profit</th></tr>${o.quint.map(row).join("")}</table></div>
    <p>How each pillar related to later growth: ${Object.keys(nm).map(k=>`${nm[k]} ${pc[k]>=0?"+":"−"}${Math.abs(pc[k]).toFixed(2)}`).join(" · ")}. Projects near MRT and malls were already priced higher in 2021, so they grew a little less; schools and liquidity pointed to stronger growth.</p>
    <p class="meta">Net return assumes buying a 3BR at the 2021 median price and selling at the 2026 median, after first-property costs. Location, amenity and school inputs use today's values. The backtested weights were chosen using this same period, so their result is optimistic. 2021–2026 was a rising market, so most projects made money either way.</p>`;
  tr(el);
}
SETTINGS.forEach(id=>$(id).addEventListener("change",()=>{readSettings();rescore();renderList()}));
$("more").addEventListener("click",()=>{shown+=30;renderList()});
$("showall").addEventListener("click",()=>{
  $("stage").value="all";$("old").checked=true;$("big").checked=false;$("school").checked=false;$("hot").checked=false;$("ec").checked=true;
  $("mrt").value=2000;$("minScore").value=0;$("region").value="";$("tenure").value="";$("q").value="";QF={type:"none"};qHint();shown=30;renderList();
});
$("resetf").addEventListener("click",()=>{
  $("stage").value="done";$("old").checked=false;$("big").checked=true;$("school").checked=true;$("hot").checked=false;$("ec").checked=true;
  $("mrt").value=900;$("minScore").value=0;$("region").value="";$("tenure").value="";shown=30;renderList();
});

function rescore(){Object.values(byProj).forEach(matchPurchases);buildDevStats();D.projects.forEach(p=>{p.sc=score(p)})}
try{
  D=JSON.parse(document.getElementById("data").textContent);
  D.tx.forEach(([pid,m,sqft,floor,price,psf,sale,bm,bp,est])=>{(byProj[pid]??=[]).push({m,sqft,floor,price,psf,sale,bm,bp,est})});
  readSettings(); rescore();
  $("asof").textContent="Singapore private condos · URA caveats to "+mlabel(D.asOf);
  $("weights").value=WKEY; buildList(); renderList(); renderBT(); tr(document.body);
  $("lang").addEventListener("click",()=>{LANG=LANG==="zh"?"en":"zh";try{localStorage.setItem("wcs-lang",LANG)}catch(e){}tr(document.body)});
}catch(err){$("list").innerHTML=`<p class="meta">The data couldn't be read. Reload the page to try again.</p>`}

function detailUC(p){
  const sc=p.sc, tx=byProj[p.id]||[], now=D.asOf, w=walkM(p);
  const bar=(lab,k,why)=>{const W=WEIGHTS[WKEY][k],val=wv(sc.s,k);return `<div class="p"><div class="lab">${lab}<b>${val.toFixed(0)}/${W}</b></div><div class="bar"><i class="b${Object.keys(MAXP).indexOf(k)+1}" style="width:${W?100*val/W:0}%"></i></div><div class="why">${why}</div></div>`};
  const types=["3BR","4BR","5BR+"].filter(t=>tx.some(r=>utype(r.sqft)===t));
  const floors=[...new Set(tx.map(r=>r.floor))].filter(f=>f&&f!=="-").sort((a,b)=>floorMid(b)-floorMid(a));
  const grid=floors.map(f=>`<tr><td><b>${f}</b></td>${types.map(t=>{
      const c=tx.filter(r=>r.floor===f&&utype(r.sqft)===t).sort((a,b)=>b.m-a.m)[0];
      return c?`<td class="c"><b>$${c.psf.toLocaleString()}</b><span>${money(c.price)} · ${c.sqft.toLocaleString()} sf</span><span>${mlabel(now+c.m)} · ${SALE[c.sale]}</span></td>`:`<td class="c"><span>—</span></td>`}).join("")}</tr>`).join("");
  const tf=typeFilter[p.id]||"All", n=listN[p.id]||10;
  const all=tx.filter(r=>tf==="All"||(tf==="Sub-sales"?r.sale===2:utype(r.sqft)===tf)).sort((a,b)=>b.m-a.m||b.psf-a.psf), list=all.slice(0,n);
  const subs=tx.filter(r=>r.sale===2).length, matched=tx.filter(r=>r.ret), wins=matched.filter(r=>r.ret.net>0).length;
  const anns=matched.map(r=>r.ret.ann).sort((a,b)=>a-b), medAnn=anns.length?anns[Math.floor(anns.length/2)]:null;
  const loc=locFacts(p,w);
  return `<div class="detail">
    <div class="pillars">
      ${bar("Profit","pro",sc.proWhy)}
      ${bar("Liquidity","liq",p.soldPct!=null?pct(p.soldPct,0)+" sold":p.sales12+" sold in 12 mths")}
      ${bar("Near MRT","mrt",w+" m walk")}
      ${bar("Shopping & amenities","am",amenWhy(p))}
      ${bar("Primary schools","sch",p.hotSchools?"popular school ≤1 km":p.nSchools?"school ≤1 km":"none ≤1 km")}
    </div>
    <div class="flags">${sc.flags.map(([t,r])=>`<span class="flag ${r?"red":""}">${esc(t)}</span>`).join("")}</div>
    <details class="part" open><summary>Project information</summary>
      <dl class="facts">${projFacts(p,`<div><dt>Launched / ${p.top<=Math.floor(now/12)?"TOP":"expected TOP"}</dt><dd>${mlabel(now+p.launch)} / ~${p.top}${p.topsrc==="ura"?" (URA)":""}</dd>${p.top<=Math.floor(now/12)?`<dd class="sub">Completed; sales still count as sub-sales until its CSC is issued</dd>`:""}</div>`)}</dl>
      <h4 class="sub-h">Location</h4><dl class="facts">${loc}</dl>
    </details>
    <details class="part" open><summary>Financial information</summary>
    <div class="keys">
      <div><span>Units sold</span><b>${p.soldPct!=null?pct(p.soldPct,0):p.sold}</b><small>${p.units?p.sold.toLocaleString()+" of "+p.units.toLocaleString():"caveats lodged"} · ${p.sales12} in last 12 months</small></div>
      <div><span>Vs nearby resale</span><b>${p.premium!=null?spct(p.premium):"n/a"}</b><small>${p.nearResalePsf?"$"+p.nearResalePsf.toLocaleString()+" psf nearby":""}</small></div>
      <div><span>Sub-sale sellers in profit</span><b class="${matched.length?(wins/matched.length>=0.8?"pos":wins/matched.length<0.5?"neg":""):""}">${matched.length?wins+" of "+matched.length:"n/a"}</b><small>${medAnn!=null?"median "+pct(medAnn)+" a year":subs?subs+" sub-sales":"none yet"}</small></div>
      <div><span>Est. rental yield</span><b>${p.yield!=null?pct(p.yield):"n/a"}</b><small>${p.rent["3"]?"3BR "+dollars(p.rent["3"][0])+"/mo nearby":""}</small></div>
    </div>
    <dl class="facts">
      <div><dt>3BR+ psf now / at launch</dt><dd>${p.psfNow?"$"+p.psfNow.toLocaleString():"n/a"} / ${p.launchPsf?"$"+p.launchPsf.toLocaleString():"n/a"}</dd></div>
      <div><dt>Typical 3BR price</dt><dd>${p.q3?money(p.q3):"n/a"}</dd><dd class="sub">median developer price</dd></div>
      <div><dt>Nearby completed resale</dt><dd>${p.nearResalePsf?"$"+p.nearResalePsf.toLocaleString()+" psf (3BR+, 1.5 km)":"Too few to compare"}</dd><dd class="sub">${p.premium!=null?"This launch is "+pct(Math.abs(p.premium),0)+(p.premium>=0?" higher":" lower"):""}</dd></div>
      <div><dt>Other new launches within 2 km</dt><dd>${p.benchPsf?"$"+p.benchPsf.toLocaleString()+" psf median":"Too few to compare"}</dd></div>
      <div><dt>Next buyer</dt><dd>${p.upRatio!=null?`3BR ${money(p.q3)} = ${p.upRatio}× a nearby 5-room HDB (${money(p.hdb5)})`:"Too few HDB sales within 1.5 km"}</dd></div>
      <div><dt>Other new supply within 2 km</dt><dd>${p.pipeUnits?p.pipeUnits.toLocaleString()+" units in "+p.pipeN+" project"+(p.pipeN>1?"s":""):"None"}</dd></div>
    </dl>
    ${calcBlock(p)}
    <div style="display:grid;gap:8px"><h3>Latest developer price by floor and unit type</h3>
      <div class="tw"><table><tr><th>Floor</th>${types.map(t=>`<th>${t}</th>`).join("")}</tr>${grid}</table></div></div>
    <div style="display:grid;gap:8px"><h3>3BR+ transactions and sub-sale returns</h3>
      <div class="seg" role="group" aria-label="Unit type">${["All",...types,...(subs?["Sub-sales"]:[])].map(t=>`<button data-tf="${t}" data-pid="${p.id}" aria-pressed="${t===tf}">${t}</button>`).join("")}</div>
      <div class="tw"><table><tr><th>Month</th><th>Type</th><th>Floor</th><th>Size</th><th>Price</th><th>Psf</th><th>Sale</th><th>Bought (est.)</th><th>Held</th><th>Gross gain</th><th>Costs</th><th>Net profit</th><th>ROI</th><th>ROI/yr</th></tr>
      ${list.map(r=>{const t=r.ret;return `<tr><td>${mlabel(now+r.m)}</td><td>${utype(r.sqft)}</td><td>${r.floor}</td><td>${r.sqft.toLocaleString()} sf</td><td>${money(r.price)}</td><td><b>$${r.psf.toLocaleString()}</b></td><td>${SALE[r.sale]}</td>${t?`<td${r.buy.est?' class="estc"':""}>${r.buy.est?"~":""}${money(r.buy.price)} · ${r.buy.est?Math.floor((now+r.buy.m)/12)+" launch (est.)":mlabel(now+r.buy.m)}</td><td>${t.yrs.toFixed(1)} yrs</td><td class="${cls(t.gross)}">${signed(t.gross)}</td><td>${money(t.costs)}</td><td class="${cls(t.net)}"><b>${signed(t.net)}</b></td><td class="${cls(t.roi)}">${pct(t.roi)}</td><td class="${cls(t.ann)}">${pct(t.ann)}</td>`:`<td colspan="7" class="muted">${r.sale===1?"Developer sale":"Original purchase not found"}</td>`}</tr>`}).join("")}</table></div>
      <div class="meta">Showing ${list.length} of ${all.length}. A sub-sale is matched to the earliest unclaimed developer sale of the same size and floor band at least 6 months earlier, so it may be a neighbouring unit. Sellers' costs: buyer's stamp duty at the rates when they bought (no ABSD), cost of capital, legal and agent fees, and seller's stamp duty for the holding period.</div>
      ${all.length>n?`<button class="more" data-more="${p.id}">Show 10 more</button>`:""}</div>
    </details>
  </div>`;
}
