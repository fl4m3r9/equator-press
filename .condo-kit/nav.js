Object.assign(ZH_EXACT,{"Completed":"已竣工","Under construction":"建设中","New launches":"新盘","All":"全部","★ Shortlist":"★ 收藏","Winning only":"只看优选","≤ 5 min to MRT":"步行5分钟内到地铁","Popular school":"热门小学","Freehold":"永久地契","Under $2,000 psf":"每平方尺低于$2,000","More filters":"更多筛选","Ranked results":"排名结果","Your shortlist":"我的收藏","Compare your shortlist":"比较收藏项目","Clear shortlist":"清空收藏","Score":"评分","Stage":"阶段","Region":"区域","Tenure":"地契","Units":"单位数","3BR+ psf":"三房以上每平方尺价格","Price growth a year":"年均涨幅","Liquidity":"流动性","Rental yield":"租金回报率","Walk to MRT":"步行到地铁","Primary schools within 1 km":"1公里内小学","Nearest mall":"最近商场","3BR vs 5-room HDB":"三房对比五房组屋"});
/* ---------- navigation: tabs, quick filters, shortlist, compare, deep links ---------- */
function qfPass(p){
  if(QFL.has("win")&&p.sc.total<75)return false;
  if(QFL.has("mrt5")&&walkM(p)>400)return false;
  if(QFL.has("hot")&&!(p.hotSchools>0))return false;
  if(QFL.has("fh")&&!p.fh)return false;
  if(QFL.has("psf2k")&&!(p.psfNow&&p.psfNow<2000))return false;
  return true;
}
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function saveSL(){try{localStorage.setItem("wcs-shortlist",JSON.stringify([...SL]))}catch(e){}$("slN").textContent=SL.size}

function compareHTML(){
  const ps=D.projects.filter(p=>SL.has(p.name)).sort((a,b)=>b.sc.total-a.sc.total);
  if(ps.length<2)return "";
  const near=p=>p.schools&&p.schools.length?`${p.schools.length} (${p.hotSchools||0} popular)`:"None";
  const rows=[
    ["Score",p=>{const[v,c]=verdict(p.sc.total);return `<b>${p.sc.total}</b> <span class="pill ${c}">${v}</span>`}],
    ["Stage",p=>p.uc?(p.top<=Math.floor(D.asOf/12)?"Just completed":"Under construction")+(p.top?" · TOP ~"+p.top:""):p.top?"TOP "+yr(p):"Age unknown"],
    ["Region",p=>`D${p.district} ${p.seg}`],
    ["Tenure",p=>p.fh?"Freehold":p.type==="EC"?"EC (99-yr)":"99-yr"],
    ["Units",p=>p.units?p.units.toLocaleString():"n/a"],
    ["3BR+ psf",p=>p.psfNow?"$"+p.psfNow.toLocaleString():"n/a"],
    ["Price growth a year",p=>p.uc?(p.premium!=null?`New launch · ${spct(p.premium)} vs nearby resale`:"New launch"):pct(p.cagr)],
    ["Liquidity",p=>p.uc?(p.soldPct!=null?pct(p.soldPct,0)+" of units sold":"n/a"):p.resale12+" resales in 12 months"],
    ["Rental yield",p=>pct(p.yield)],
    ["Walk to MRT",p=>`${mins(walkM(p))} min · ${esc(p.walkMrt||p.mrt)}`],
    ["Primary schools within 1 km",near],
    ["Nearest mall",p=>p.mall?`${esc(p.mall[0])} · ${p.mall[1].toLocaleString()} m`:"n/a"],
    ["3BR vs 5-room HDB",p=>p.upRatio!=null?p.upRatio+"×":"n/a"],
  ];
  return `<div class="cmp-h"><h2>Compare your shortlist</h2><button type="button" class="fbtn ghost" id="slClear">Clear shortlist</button></div>
  <div class="tw"><table class="cmp"><tr><th></th>${ps.map(p=>`<th><button type="button" class="cmp-name" data-goto="${p.id}">${esc(p.name)}</button></th>`).join("")}</tr>
  ${rows.map(([l,f])=>`<tr><td class="cmp-l">${l}</td>${ps.map(p=>`<td>${f(p)}</td>`).join("")}</tr>`).join("")}</table></div>`;
}

const _renderList=renderList;
renderList=function(){
  _renderList();
  const sl=VIEW==="sl";
  $("listTitle").textContent=sl?"Your shortlist":"Ranked results";
  if(sl){const n=SL.size;$("counts").textContent=`${n} project${n===1?"":"s"} saved on this device`}
  const c=$("compare"), h=sl?compareHTML():"";
  c.hidden=!h; c.innerHTML=h;
  document.querySelectorAll(".tabs [data-stage]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.stage===VIEW)));
  document.querySelectorAll(".quick [data-qf]").forEach(b=>{b.setAttribute("aria-pressed",String(QFL.has(b.dataset.qf)));b.disabled=sl});
  $("slN").textContent=SL.size;
  tr(c); tr($("listTitle")); tr($("counts"));
};

function setView(v){
  VIEW=v; if(v!=="sl")$("stage").value=v;
  shown=30; renderList();
}
document.querySelector(".tabs").addEventListener("click",e=>{const b=e.target.closest("[data-stage]");if(b)setView(b.dataset.stage)});
document.querySelector(".quick").addEventListener("click",e=>{
  const b=e.target.closest("[data-qf]"); if(!b)return;
  const k=b.dataset.qf; QFL.has(k)?QFL.delete(k):QFL.add(k); shown=30; renderList();
});
$("slBtn").addEventListener("click",()=>{setView("sl");document.querySelector(".tabs").scrollIntoView({block:"start",behavior:"smooth"})});
$("brand").addEventListener("click",e=>{e.preventDefault();openId=null;setHash(null);window.scrollTo({top:0,behavior:"smooth"})});

/* shortlist stars (outside the row button) */
$("list").addEventListener("click",e=>{
  const s=e.target.closest("[data-star]"); if(!s)return;
  const n=s.dataset.star; SL.has(n)?SL.delete(n):SL.add(n); saveSL();
  const keep=window.scrollY; renderList(); window.scrollTo(0,keep);
});
$("compare").addEventListener("click",e=>{
  if(e.target.closest("#slClear")){SL.clear();saveSL();renderList();return}
  const g=e.target.closest("[data-goto]"); if(!g)return;
  openId=+g.dataset.goto; renderList(); setHash(openId);
  const el=document.getElementById("p"+openId); if(el)el.scrollIntoView({block:"start",behavior:"smooth"});
});

/* deep links: #jadescape opens that project's fact sheet */
function setHash(id){
  try{const p=id!=null&&D.projects.find(x=>x.id===id);history.replaceState(null,"",p?"#"+slug(p.name):location.pathname+location.search)}catch(e){}
}
$("list").addEventListener("click",e=>{if(e.target.closest(".row"))setHash(openId)});
function openFromHash(){
  let h=""; try{h=decodeURIComponent(location.hash.slice(1))}catch(e){}
  if(!h||h==="top")return;
  const p=D.projects.find(x=>slug(x.name)===h); if(!p)return;
  VIEW=p.uc?"uc":"done"; $("stage").value=VIEW;
  if(!filtered().includes(p)){VIEW="all";$("stage").value="all";$("old").checked=true;$("big").checked=false;$("school").checked=false;$("mrt").value=2000}
  openId=p.id; const i=filtered().indexOf(p); if(i>=shown)shown=i+1; renderList();
  setTimeout(()=>{const el=document.getElementById("p"+p.id);if(el)el.scrollIntoView({block:"start"})},50);
}
window.addEventListener("hashchange",openFromHash);

["showall","resetf"].forEach(id=>$(id).addEventListener("click",()=>{VIEW=$("stage").value;QFL.clear();renderList()}));

/* "More filters" works at every width; back to top */
$("filters").classList.add("collapsed");
const tt=$("totop");
window.addEventListener("scroll",()=>{tt.hidden=window.scrollY<900},{passive:true});
tt.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));

if(D){ $("slN").textContent=SL.size; renderList(); openFromHash(); tr(document.body); }

/* ---------- Visuals view: each condo's statistics as pictures ---------- */
(function(){
if(typeof detail!=="function"||typeof renderList!=="function")return;
const css=`
.vtabs{display:inline-flex;border:1px solid var(--accent);border-radius:999px;padding:2px;gap:2px;justify-self:start}
.vtabs button{font:inherit;font-size:13px;font-weight:600;border:0;border-radius:999px;padding:6px 16px;background:transparent;color:var(--accent);cursor:pointer}
.vtabs button[aria-pressed=true]{background:var(--accent);color:var(--surface)}
.vtabs button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.vis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:22px 28px}
.vis figure{margin:0;display:grid;gap:6px;align-content:start;border-top:1px solid var(--line);padding-top:12px;min-width:0}
.vis figure.wide{grid-column:1/-1}
.vis h4{margin:0;font-family:var(--display);font-weight:600;font-size:16px;color:var(--ink)}
.vis figcaption{font-size:12.5px;color:var(--muted);line-height:1.45;max-width:62ch}
.vis svg{width:100%;height:auto;display:block;overflow:visible}
.vis svg text{font-family:var(--body);fill:var(--muted);font-size:11px}
.vis svg text.v{fill:var(--ink);font-weight:600}
.vis svg text.big{font-family:var(--display);font-weight:800;fill:var(--ink)}
.vis .ax{stroke:var(--line);stroke-width:1}
.vis .ring{fill:none;stroke:var(--line);stroke-dasharray:3 4}
.vis .key{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--muted)}
.vis .key span{display:inline-flex;align-items:center;gap:6px}
.vis .key i{width:10px;height:10px;border-radius:50%;display:inline-block}
.vis .score-wrap{display:grid;grid-template-columns:minmax(150px,190px) 1fr;gap:18px;align-items:center}
.vis .score-wrap svg{max-width:190px}
.vis .walk svg{max-width:460px;justify-self:center}
.vis .plist{display:grid;gap:7px;margin:0;padding:0;list-style:none;font-size:13px}
.vis .plist li{display:grid;grid-template-columns:12px 1fr auto;gap:8px;align-items:center}
.vis .plist i{width:10px;height:10px;border-radius:2px}
.vis .plist b{font-variant-numeric:tabular-nums}
.vis .bullets{display:grid;gap:14px}
.vis .bl{display:grid;gap:3px}
.vis .bl .top{display:flex;justify-content:space-between;gap:10px;font-size:13px}
.vis .bl .top b{font-variant-numeric:tabular-nums}
.vis .bl.na .top b{color:var(--muted);font-weight:500}
.vis .empty{font-size:13px;color:var(--muted);padding:14px 0}
@media (max-width:520px){.vis .score-wrap{grid-template-columns:1fr;justify-items:center}.vis .plist{width:100%}}
`;
const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
if(typeof ZH_EXACT==="object")Object.assign(ZH_EXACT,{
"Numbers":"数字","Visuals":"图表","Score":"评分","How the score is built":"评分构成",
"Walking distance":"步行距离","Price per sq ft over time":"每平方尺价格走势","What past sellers made":"过往卖家的回报",
"Resales a year":"每年转售量","Sales a year":"每年成交量","Latest price by floor":"各楼层最新价格","Value checks":"价值检查",
"Rental yield":"租金回报率","Next buyer: price vs 5-room HDB":"下一位买家：价格对比五房组屋","Discount to new launches nearby":"相对附近新盘的折扣",
"New units coming within 2 km":"2公里内即将落成的单位","Price growth a year":"每年价格增长","Units sold":"已售单位","Premium over nearby resale":"相对附近转售的溢价",
"MRT":"地铁","New MRT":"新地铁","Mall":"购物中心","Supermarket":"超市","Hawker":"小贩中心","School":"小学","Popular school":"热门小学",
"Profit":"盈利","Liquidity":"流动性","Near MRT":"靠近地铁","Shopping & amenities":"购物与配套","Primary schools":"小学",
"In profit":"盈利","Loss":"亏损","Median":"中位数","Not enough data":"数据不足","No resales traced yet":"尚未追踪到转售",
"Winning":"赢家","Watchlist":"观察","Avoid":"避开","now":"现在","5 min":"5分钟","10 min":"10分钟","15 min":"15分钟",
"Each dot is one 3BR+ sale; the line is the median for each half-year.":"每个点是一宗三房以上成交；线条为每半年中位数。",
"Each dot is one seller whose purchase was traced, placed by net return a year after all costs.":"每个点是一位追踪到买入价的卖家，按扣除所有成本后的每年净回报排列。",
"Rings are 5, 10 and 15 minutes on foot. MRT uses the walking route; the rest are straight-line distances.":"圆圈代表步行5、10和15分钟。地铁按步行路线计算，其余为直线距离。",
"Colour shows the latest sale price per sq ft for each floor band and unit type. Stronger colour is dearer.":"颜色代表各楼层段和户型的最新每平方尺成交价，颜色越浓越贵。",
"The marker shows this project. Green is the good end, red the warning zone.":"标记为本项目位置。绿色为理想区间，红色为警示区间。",
"Shares of 100 points, with your current weighting.":"按当前权重，满分100分的构成。"
});
let MODE="num"; try{MODE=localStorage.getItem("wcs-view")||"num"}catch(e){}
const KEYS=["pro","liq","mrt","am","sch"], PN={pro:"Profit",liq:"Liquidity",mrt:"Near MRT",am:"Shopping & amenities",sch:"Primary schools"};
const TC={"3BR":"var(--accent)","4BR":"var(--gold)","5BR+":"var(--k3)"};
const f0=v=>Math.round(v).toLocaleString(), e=s=>esc(s);
const arc=(cx,cy,r,a0,a1)=>{const p=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)],[x0,y0]=p(a0),[x1,y1]=p(a1);return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1-a0>Math.PI?1:0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`};

function scoreFig(p){
  const sc=p.sc, W=WEIGHTS[WKEY]; let a=-Math.PI/2, segs="";
  KEYS.forEach((k,i)=>{const v=wv(sc.s,k); if(v<=0.3)return; const a1=a+2*Math.PI*v/100-0.025;
    segs+=`<path d="${arc(90,90,72,a,Math.max(a+0.01,a1))}" stroke="var(--k${i+1})" stroke-width="18" fill="none"><title>${PN[k]} ${v.toFixed(0)}/${W[k]}</title></path>`; a+=2*Math.PI*v/100});
  const [vt,vc]=verdict(sc.total);
  return `<figure><h4>How the score is built</h4>
   <div class="score-wrap"><svg viewBox="0 0 180 180" role="img" aria-label="Score ${sc.total} of 100">
    <circle cx="90" cy="90" r="72" fill="none" stroke="var(--line)" stroke-width="18"/>${segs}
    <text x="90" y="96" text-anchor="middle" class="big" style="font-size:44px">${sc.total}</text>
    <text x="90" y="120" text-anchor="middle" class="v" style="fill:var(--${vc==="win"?"good":vc==="watch"?"warn":"bad"})">${vt}</text></svg>
   <ul class="plist">${KEYS.map((k,i)=>`<li><i style="background:var(--k${i+1})"></i><span>${PN[k]}</span><b>${wv(sc.s,k).toFixed(0)}<span style="color:var(--muted);font-weight:400">/${W[k]}</span></b></li>`).join("")}</ul></div>
   <figcaption>Shares of 100 points, with your current weighting.</figcaption></figure>`;
}

function walkFig(p){
  const S=300,c=S/2,R=128,MAXD=1200, rr=d=>R*Math.min(d,MAXD*1.15)/MAXD;
  const pts=[], add=(d,ang,kind,label)=>{if(d!=null&&isFinite(d))pts.push({d,ang,kind,label})};
  add(walkM(p),-90,"MRT",(p.walkMrt||p.mrt||"")+" "+walkM(p)+" m");
  if(p.fut)add(p.fut[2],-50,"New MRT",p.fut[0]+" "+p.fut[2]+" m");
  if(p.mall)add(p.mall[1],0,"Mall",p.mall[0]+" "+p.mall[1]+" m");
  if(p.supM!=null)add(p.supM,40,"Supermarket","Supermarket "+p.supM+" m");
  if(p.hawkM!=null)add(p.hawkM,80,"Hawker",(p.hawk||"Hawker")+" "+p.hawkM+" m");
  const sch=(p.schools||[]).slice().sort((a,b)=>a[1]-b[1]).slice(0,6);
  sch.forEach((s,i)=>add(s[1],125+i*(130/Math.max(1,sch.length-1||1)),s[2]?"Popular school":"School",s[0]+" "+s[1]+" m"));
  const COL={"MRT":"var(--k3)","New MRT":"var(--k3)","Mall":"var(--k4)","Supermarket":"var(--k4)","Hawker":"var(--k4)","School":"var(--k5)","Popular school":"var(--k5)"};
  const dot=q=>{const a=q.ang*Math.PI/180,x=c+rr(q.d)*Math.cos(a),y=c+rr(q.d)*Math.sin(a),big=q.kind==="MRT"||q.kind==="Mall",hollow=q.kind==="New MRT"||q.kind==="School";
    const lx=x+(Math.cos(a)>=0?9:-9), anchor=Math.cos(a)>=0.2?"start":Math.cos(a)<=-0.2?"end":"middle", ly=y+(Math.abs(Math.cos(a))<0.2?(Math.sin(a)<0?-10:16):4);
    return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${COL[q.kind]}" stroke-opacity=".35"/>
     <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big?7:5.5}" fill="${hollow?"var(--surface)":COL[q.kind]}" stroke="${COL[q.kind]}" stroke-width="2"><title>${e(q.label)}</title></circle>
     ${big||q.kind==="Popular school"?`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" class="v notr" style="font-size:10.5px">${e(q.kind==="MRT"?(p.walkMrt||p.mrt||""):q.kind==="Mall"?p.mall[0]:q.label.replace(/ \d+ m$/,""))}</text>`:""}`};
  const rings=[[400,"5 min"],[800,"10 min"],[1200,"15 min"]].map(([d,l])=>{const a=103*Math.PI/180;return `<circle cx="${c}" cy="${c}" r="${rr(d).toFixed(1)}" class="ring"/><text x="${(c+rr(d)*Math.cos(a)).toFixed(1)}" y="${(c+rr(d)*Math.sin(a)+12).toFixed(1)}" text-anchor="middle" style="font-size:10px">${l}</text>`}).join("");
  const kinds=[["MRT","var(--k3)",0],["New MRT","var(--k3)",1],["Mall","var(--k4)",0],["Supermarket","var(--k4)",0],["Hawker","var(--k4)",0],["Popular school","var(--k5)",0],["School","var(--k5)",1]].filter(k=>pts.some(q=>q.kind===k[0]));
  return `<figure class="walk"><h4>Walking distance</h4>
   <svg viewBox="-95 0 ${S+190} ${S+14}" role="img" aria-label="Distances to MRT, shops and schools">${rings}
    ${pts.sort((a,b)=>b.d-a.d).map(dot).join("")}
    <rect x="${c-9}" y="${c-9}" width="18" height="18" rx="3" fill="var(--ink)"><title>${e(p.name)}</title></rect></svg>
   <div class="key">${kinds.map(([k,col,h])=>`<span><i style="${h?`border:2px solid ${col};background:var(--surface)`:`background:${col}`}"></i>${k}</span>`).join("")}</div>
   <figcaption>Rings are 5, 10 and 15 minutes on foot. MRT uses the walking route; the rest are straight-line distances.</figcaption></figure>`;
}

function priceFig(p,tx){
  const rows=tx.filter(r=>r.psf>0&&r.m!=null);
  if(rows.length<2)return `<figure class="wide"><h4>Price per sq ft over time</h4><p class="empty">Not enough data</p></figure>`;
  const W=(window.innerWidth||900)<640?380:900,H=W<500?200:270,L=48,Rr=12,T=12,B=26, m0=Math.min(...rows.map(r=>r.m)), m1=Math.max(0,...rows.map(r=>r.m));
  const ps=rows.map(r=>r.psf).sort((a,b)=>a-b), lo=pctile(ps,.01)*0.95, hi=pctile(ps,.99)*1.05;
  const X=m=>L+(W-L-Rr)*(m-m0)/Math.max(1,m1-m0), Y=v=>T+(H-T-B)*(1-(clamp(v,lo,hi)-lo)/(hi-lo));
  const step=(hi-lo)>1200?500:(hi-lo)>500?200:100, gy=[];for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step)gy.push(v);
  const now=D.asOf, yrs=[];for(let y=Math.ceil((now+m0)/12);y<=Math.floor((now+m1)/12);y++)yrs.push(y);
  const ystep=Math.max(1,Math.ceil(yrs.length/8));
  const buckets={};rows.forEach(r=>{const b=Math.floor((now+r.m)/6);(buckets[b]=buckets[b]||[]).push(r.psf)});
  const line=Object.keys(buckets).map(Number).sort((a,b)=>a-b).filter(b=>buckets[b].length>=2).map(b=>[X(b*6+3-now),Y(pctile(buckets[b],.5))]);
  const types=["3BR","4BR","5BR+"].filter(t=>rows.some(r=>utype(r.sqft)===t));
  return `<figure class="wide"><h4>Price per sq ft over time</h4>
   <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Price per square foot of each sale over time">
    ${gy.map(v=>`<line x1="${L}" x2="${W-Rr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="ax"/><text x="${L-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" class="notr">$${f0(v)}</text>`).join("")}
    ${yrs.filter((y,i)=>i%ystep===0).map(y=>`<text x="${X(y*12-now).toFixed(1)}" y="${H-6}" text-anchor="middle" class="notr">${y}</text>`).join("")}
    ${rows.map(r=>`<circle cx="${X(r.m).toFixed(1)}" cy="${Y(r.psf).toFixed(1)}" r="3" fill="${TC[utype(r.sqft)]}" fill-opacity=".55"><title>${mlabel(now+r.m)} · ${utype(r.sqft)} · ${r.floor} · $${f0(r.psf)} psf · ${money(r.price)}</title></circle>`).join("")}
    ${line.length>1?`<polyline points="${line.map(q=>q.map(v=>v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>`:""}
   </svg>
   <div class="key">${types.map(t=>`<span><i style="background:${TC[t]}"></i>${t}</span>`).join("")}<span><i style="background:var(--ink);border-radius:1px;height:3px;width:14px"></i>Median</span></div>
   <figcaption>Each dot is one 3BR+ sale; the line is the median for each half-year.</figcaption></figure>`;
}

function sellerFig(tx){
  const real=tx.filter(r=>r.ret&&!r.buy.est), m=real.length>=3?real:tx.filter(r=>r.ret);
  if(!m.length)return `<figure><h4>What past sellers made</h4><p class="empty">No resales traced yet</p></figure>`;
  const W=340,H=150,L=8,Rr=8, lo=-0.10, hi=0.20, X=v=>L+(W-L-Rr)*(clamp(v,lo,hi)-lo)/(hi-lo);
  const anns=m.map(r=>r.ret.ann).sort((a,b)=>a-b), med=pctile(anns,.5), wins=m.filter(r=>r.ret.net>0).length;
  const cols={};const dots=m.slice().sort((a,b)=>a.ret.ann-b.ret.ann).map(r=>{const bx=Math.round(X(r.ret.ann)/7);cols[bx]=(cols[bx]||0)+1;const k=cols[bx],y=78+((k%2?1:-1)*Math.ceil((k-1)/2))*7.5;
    return `<circle cx="${X(r.ret.ann).toFixed(1)}" cy="${clamp(y,14,128).toFixed(1)}" r="3.3" fill="var(--${r.ret.net>0?"good":"bad"})" fill-opacity=".8"><title>Sold ${mlabel(D.asOf+r.m)} · held ${r.ret.yrs.toFixed(1)} yrs · net ${signed(r.ret.net)} · ${pct(r.ret.ann)} a year</title></circle>`}).join("");
  const ticks=[-0.1,-0.05,0,0.05,0.1,0.15,0.2];
  return `<figure><h4>What past sellers made</h4>
   <svg viewBox="0 0 ${W} ${H+18}" role="img" aria-label="${wins} of ${m.length} sellers made a profit">
    <rect x="${X(lo)}" y="8" width="${(X(0)-X(lo)).toFixed(1)}" height="${H-16}" fill="var(--bad)" fill-opacity=".07"/>
    <line x1="${X(0).toFixed(1)}" x2="${X(0).toFixed(1)}" y1="6" y2="${H-6}" stroke="var(--muted)"/>
    ${dots}
    <line x1="${X(med).toFixed(1)}" x2="${X(med).toFixed(1)}" y1="4" y2="${H-4}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="${X(med).toFixed(1)}" y="${H+2}" text-anchor="middle" class="v notr">${pct(med)}</text>
    ${ticks.map(t=>`<text x="${X(t).toFixed(1)}" y="${H+16}" text-anchor="middle" class="notr" style="font-size:10px">${t>0?"+":""}${Math.round(t*100)}%</text>`).join("")}
   </svg>
   <div class="key"><span><i style="background:var(--good)"></i>In profit</span><b class="notr" style="font-weight:600;color:var(--ink)">${wins}/${m.length}</b><span><i style="background:var(--bad)"></i>Loss</span><b class="notr" style="font-weight:600;color:var(--ink)">${m.length-wins}</b><span><i style="background:var(--ink);border-radius:1px;height:3px;width:14px"></i>Median</span></div>
   <figcaption>Each dot is one seller whose purchase was traced, placed by net return a year after all costs.</figcaption></figure>`;
}

function liqFig(p,tx){
  const now=D.asOf, yNow=Math.floor(now/12), yrs=[];for(let y=yNow-5;y<=yNow;y++)yrs.push(y);
  const cnt=yrs.map(y=>tx.filter(r=>(p.uc?true:r.sale===3)&&Math.floor((now+r.m)/12)===y).length), mx=Math.max(1,...cnt);
  const W=340,H=150,bw=(W-20)/yrs.length;
  return `<figure><h4>${p.uc?"Sales a year":"Resales a year"}</h4>
   <svg viewBox="0 0 ${W} ${H+18}" role="img" aria-label="Number of sales each year">
    <line x1="0" x2="${W}" y1="${H}" y2="${H}" class="ax"/>
    ${yrs.map((y,i)=>{const h=(H-22)*cnt[i]/mx,x=10+i*bw+bw*0.18,partial=y===yNow;
      return `<rect x="${x.toFixed(1)}" y="${(H-h).toFixed(1)}" width="${(bw*0.64).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="var(--k2)" fill-opacity="${partial?.45:1}"><title>${y}: ${cnt[i]}</title></rect>
       <text x="${(x+bw*0.32).toFixed(1)}" y="${(H-h-5).toFixed(1)}" text-anchor="middle" class="v notr">${cnt[i]}</text>
       <text x="${(x+bw*0.32).toFixed(1)}" y="${H+14}" text-anchor="middle" class="notr">${partial?"'"+String(y).slice(2)+"*":y}</text>`}).join("")}
   </svg>
   <figcaption class="notr">${p.units?`${p.units.toLocaleString()} units in the project. `:""}* ${yNow} is the year to date.</figcaption></figure>`;
}

function heatFig(tx){
  const types=["3BR","4BR","5BR+"].filter(t=>tx.some(r=>utype(r.sqft)===t));
  const floors=[...new Set(tx.map(r=>r.floor))].filter(f=>f&&f!=="-").sort((a,b)=>floorMid(b)-floorMid(a)).slice(0,14);
  if(!types.length||!floors.length)return "";
  const cell={};floors.forEach(f=>types.forEach(t=>{const c=tx.filter(r=>r.floor===f&&utype(r.sqft)===t).sort((a,b)=>b.m-a.m)[0];if(c)cell[f+t]=c}));
  const v=Object.values(cell).map(c=>c.psf), lo=Math.min(...v), hi=Math.max(...v);
  const W=340,L=52,ch=22,cw=(W-L)/types.length,H=floors.length*ch+22;
  return `<figure><h4>Latest price by floor</h4>
   <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Latest price per square foot by floor and unit type">
    ${types.map((t,j)=>`<text x="${(L+j*cw+cw/2).toFixed(1)}" y="12" text-anchor="middle" class="v">${t}</text>`).join("")}
    ${floors.map((f,i)=>`<text x="${L-6}" y="${(22+i*ch+ch/2+4).toFixed(1)}" text-anchor="end" class="notr">${e(f)}</text>`+types.map((t,j)=>{const c=cell[f+t],x=L+j*cw+1,y=22+i*ch+1;
      if(!c)return `<rect x="${x.toFixed(1)}" y="${y}" width="${(cw-2).toFixed(1)}" height="${ch-2}" rx="3" fill="var(--line)" fill-opacity=".35"/>`;
      const k=hi>lo?(c.psf-lo)/(hi-lo):.5, pc=Math.round(15+75*k);
      return `<rect x="${x.toFixed(1)}" y="${y}" width="${(cw-2).toFixed(1)}" height="${ch-2}" rx="3" fill="color-mix(in srgb, var(--accent) ${pc}%, var(--surface))"><title>${f} ${t}: $${f0(c.psf)} psf · ${money(c.price)} · ${mlabel(D.asOf+c.m)}</title></rect>
        <text x="${(x+cw/2-1).toFixed(1)}" y="${(y+ch/2+3).toFixed(1)}" text-anchor="middle" class="notr" style="font-size:10.5px;font-weight:600;fill:${pc>55?"var(--surface)":"var(--ink)"}">$${f0(c.psf)}</text>`}).join("")).join("")}
   </svg>
   <figcaption>Colour shows the latest sale price per sq ft for each floor band and unit type. Stronger colour is dearer.</figcaption></figure>`;
}

/* bullet chart: value on a scale with good / warning zones */
function bullet(label,val,txt,min,max,zones){
  const W=320,H=22,X=v=>W*(clamp(v,min,max)-min)/(max-min);
  const z=zones.map(([a,b,col])=>`<rect x="${X(a).toFixed(1)}" y="7" width="${(X(b)-X(a)).toFixed(1)}" height="8" fill="var(--${col})" fill-opacity="${col==="line"?1:.28}"/>`).join("");
  return `<div class="bl${val==null?" na":""}"><div class="top"><span>${label}</span><b class="notr">${val==null?"n/a":txt}</b></div>
   <svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect x="0" y="7" width="${W}" height="8" rx="4" fill="var(--line)"/>${z}
    ${val==null?"":`<rect x="${(X(val)-2).toFixed(1)}" y="1" width="4" height="20" rx="1.5" fill="var(--ink)"/>`}</svg></div>`;
}
function valueFig(p){
  const sc=p.sc, b=[];
  if(p.uc){
    b.push(bullet("Units sold",p.soldPct,pct(p.soldPct,0),0,1,[[0,.5,"bad"],[.9,1,"good"]]));
    b.push(bullet("Premium over nearby resale",p.premium,spct(p.premium??0),-0.1,0.8,[[-.1,.2,"good"],[.45,.8,"bad"]]));
  }else{
    b.push(bullet("Price growth a year",p.cagr,pct(p.cagr),-0.02,0.10,[[-.02,0,"bad"],[.06,.10,"good"]]));
    b.push(bullet("Rental yield",p.yield,pct(p.yield),0.01,0.05,[[.01,.025,"bad"],[.035,.05,"good"]]));
    b.push(bullet("Discount to new launches nearby",sc.disc,sc.disc==null?"":spct(sc.disc),-0.2,0.5,[[-.2,.1,"bad"],[.25,.5,"good"]]));
  }
  b.push(bullet("Next buyer: price vs 5-room HDB",p.upRatio,p.upRatio+"×",1,4.5,[[1,2.2,"good"],[3.2,4.5,"bad"]]));
  b.push(bullet("New units coming within 2 km",p.pipeUnits??0,(p.pipeUnits??0).toLocaleString(),0,6000,[[0,1000,"good"],[3000,6000,"bad"]]));
  return `<figure><h4>Value checks</h4><div class="bullets">${b.join("")}</div>
   <figcaption>The marker shows this project. Green is the good end, red the warning zone.</figcaption></figure>`;
}

function visual(p){
  const tx=byProj[p.id]||[];
  return `<div class="vis">${scoreFig(p)}${walkFig(p)}${priceFig(p,tx)}${sellerFig(tx)}${liqFig(p,tx)}${heatFig(tx)}${valueFig(p)}</div>`;
}
const tabs=()=>`<div class="vtabs" role="group" aria-label="Show as"><button type="button" data-vmode="num" aria-pressed="${MODE==="num"}">Numbers</button><button type="button" data-vmode="vis" aria-pressed="${MODE==="vis"}">Visuals</button></div>`;
const orig=detail;
const wrapped=function(p){
  if(MODE==="vis"){try{return `<div class="detail">${tabs()}${visual(p)}</div>`}catch(err){console.error(err)}}
  const h=orig(p);
  return h.includes('<div class="detail">')?h.replace('<div class="detail">','<div class="detail">'+tabs()):tabs()+h;
};
try{detail=wrapped}catch(err){window.detail=wrapped}
$("list").addEventListener("click",ev=>{const b=ev.target.closest("[data-vmode]");if(!b)return;ev.stopPropagation();
  MODE=b.dataset.vmode;try{localStorage.setItem("wcs-view",MODE)}catch(err){}renderList();});
if(D&&openId!=null)renderList();
})();
