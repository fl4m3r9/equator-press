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
