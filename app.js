/* =========================================================
   福彩3D 分析大师 · 网页版
   纯前端实现，数据保存在 localStorage
   ========================================================= */
const STORE_KEY = 'lottery3d.web.data.v2';
const REAL_DATA_KEY = 'lottery3d.web.real.v1';
const $ = s => document.querySelector(s);
const $all = s => [...document.querySelectorAll(s)];

/* 统计窗口：0 = 全部，其他 = 最近 N 期（仅影响分析、不影响数据本身） */
let WINDOW = 0;
const VIEW = () => (WINDOW > 0 ? DATA.slice(-WINDOW) : DATA);

/* 内置示例数据（格式：期号, 百, 十, 个）*/
const SAMPLE = [
  ['2024001',5,2,7],['2024002',1,8,3],['2024003',7,4,9],['2024004',0,6,2],
  ['2024005',3,3,8],['2024006',9,1,5],['2024007',6,0,4],['2024008',2,7,1],
  ['2024009',8,5,0],['2024010',4,9,6],['2024011',1,3,9],['2024012',7,0,3],
  ['2024013',5,6,8],['2024014',2,1,4],['2024015',9,8,2],['2024016',0,4,7],
  ['2024017',3,7,0],['2024018',6,5,1],['2024019',8,2,9],['2024020',1,0,6],
  ['2024021',4,3,5],['2024022',7,8,4],['2024023',0,1,2],['2024024',5,9,3],
  ['2024025',2,6,8],['2024026',9,4,1],['2024027',3,0,7],['2024028',6,1,9],
  ['2024029',8,7,5],['2024030',4,2,0]
];

let DATA = loadData();

function loadData(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(raw){
      const arr = JSON.parse(raw);
      if(Array.isArray(arr) && arr.length) return arr;
    }
  }catch(e){}
  // 首次：尝试加载真实历史数据（lottery3d-data.json），失败则退回示例
  const real = loadRealDataSync();
  if(real && real.length) return real;
  return SAMPLE.map(r => ({issue:r[0], d:[r[1],r[2],r[3]]}));
}
function clearOldStores(){
  try{ localStorage.removeItem('lottery3d.web.data.v1'); }catch(e){}
}

function saveData(){
  // 3000 期本地存储约 90KB，普通容量足够；极端情况降级为仅保存最近 1500 期
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(DATA)); }
  catch(e){
    try{ localStorage.setItem(STORE_KEY, JSON.stringify(DATA.slice(-1500))); }catch(_){}
  }
}
/* 同步读取 lottery3d-data.json（XHR 同步，仅首次启动用一次） */
function loadRealDataSync(){
  try{
    const xhr = new XMLHttpRequest();
    xhr.open('GET', 'lottery3d-data.json', false);
    xhr.send(null);
    if(xhr.status === 200 || xhr.status === 0){
      const rows = normalizeRows(JSON.parse(xhr.responseText));
      if(rows.length) return rows;
    }
  }catch(e){}
  return null;
}

/* ---------------- 分析函数 ---------------- */
const SUM3  = d => d[0]+d[1]+d[2];
const SPAN9 = d => Math.max(...d) - Math.min(...d);
const FORM  = d => new Set(d).size === 1 ? '豹子' : new Set(d).size === 2 ? '组三' : '组六';

function posCount(pos){
  const c = Array(10).fill(0);
  for(const r of VIEW()) c[r.d[pos]]++;
  return c;
}
function allCount(){
  const c = Array(10).fill(0);
  for(const r of VIEW()) for(const v of r.d) c[v]++;
  return c;
}
function omenTotal(digit){
  const arr = VIEW();
  let n = 0;
  for(let i = arr.length - 1; i >= 0; i--){
    if(arr[i].d.includes(digit)) break;
    n++;
  }
  return n;
}
function omenPos(pos, digit){
  const arr = VIEW();
  let n = 0;
  for(let i = arr.length - 1; i >= 0; i--){
    if(arr[i].d[pos] === digit) break;
    n++;
  }
  return n;
}
function maxOmenTotal(digit){
  let cur = 0, mx = 0;
  for(const r of VIEW()){
    if(r.d.includes(digit)){ mx = Math.max(mx, cur); cur = 0; }
    else cur++;
  }
  return Math.max(mx, cur);
}
function sumDist(){
  const c = Array(28).fill(0);
  for(const r of VIEW()) c[SUM3(r.d)]++;
  return c;
}
function spanDist(){
  const c = Array(10).fill(0);
  for(const r of VIEW()) c[SPAN9(r.d)]++;
  return c;
}
function formDist(){
  const c = {'豹子':0,'组三':0,'组六':0};
  for(const r of VIEW()) c[FORM(r.d)]++;
  return c;
}
/* 号码评分：冷号 + 遗漏越大，分数越高 */
function calculateScores(){
  const cnt = allCount();
  const maxCnt = Math.max(...cnt) || 1;
  const minCnt = Math.min(...cnt);
  const avgOmen = Math.max(VIEW().length * 0.3, 1);
  const s = {};
  for(let i=0;i<10;i++){
    const span = Math.max(maxCnt - minCnt, 1);
    const hotness = (cnt[i] - minCnt) / span;            // 0~1（相对冷热）
    const omenScore = Math.min(omenTotal(i)/avgOmen, 3); // 0~3
    s[i] = +((1-hotness)*1.2 + omenScore*1.0).toFixed(3);
  }
  return s;
}

/* ---------------- 渲染 ---------------- */
const COLORS = ['#ff5c8a','#4ecdc4','#ffc247','#7c9cff','#3ddc84','#ff8f5c','#c084fc','#5ec8ff','#f472b6','#a3e635'];
let charts = {};

function mkChart(id, cfg){
  if(charts[id]){ try{ charts[id].destroy(); }catch(e){} }
  const el = document.getElementById(id);
  if(!el || typeof Chart === 'undefined') return;
  charts[id] = new Chart(el, cfg);
}
const axis = {x:{ticks:{color:'#8b96ad'}}, y:{ticks:{color:'#8b96ad'}}};

function renderAll(){
  renderInfo(); renderOverview(); renderFreq(); renderOmen();
  renderSum(); renderTrend(); renderRecommend(); renderData();
  renderRecoWindow();
}

function renderInfo(){
  const last = DATA[DATA.length-1];
  const win = WINDOW > 0 ? `（统计窗口：最近 ${WINDOW} 期）` : '（统计窗口：全部）';
  $('#info').textContent = `历史期数：${DATA.length} 期 · 最新 ${last ? (last.issue||'-') + ' → ' + last.d.join('') : '-'} ${win}`;
}

function renderOverview(){
  const last = DATA[DATA.length-1];
  if(!last){
    $('#lastBalls').innerHTML = '<span class="hint">暂无数据</span>';
    return;
  }
  $('#lastBalls').innerHTML = last.d.map((v,i)=>`<div class="ball b${i+1}">${v}</div>`).join('');
  $('#lastChips').innerHTML = `
    <span class="chip">期号 ${last.issue || '-'}</span>
    <span class="chip">和值 ${SUM3(last.d)}</span>
    <span class="chip">跨度 ${SPAN9(last.d)}</span>
    <span class="chip">${FORM(last.d)}</span>`;

  const oddN = last.d.filter(v=>v%2===1).length;
  const bigN = last.d.filter(v=>v>=5).length;
  const view = VIEW();
  $('#sCount').textContent = view.length;
  $('#sSum').textContent   = SUM3(last.d);
  $('#sSpan').textContent  = SPAN9(last.d);
  $('#sOdd').textContent   = `${oddN}:${3-oddN}`;
  $('#sBig').textContent   = `${bigN}:${3-bigN}`;
  $('#sAvg').textContent   = (view.reduce((a,r)=>a+SUM3(r.d),0)/view.length).toFixed(2);

  const sd = sumDist();
  mkChart('chartSum', {
    type:'bar',
    data:{labels:sd.map((_,i)=>i),
          datasets:[{label:'期数',data:sd,backgroundColor:'#ff5c8a99',borderRadius:4}]},
    options:{plugins:{legend:{display:false}}, scales:axis}
  });

  const fd = formDist();
  mkChart('chartForm', {
    type:'doughnut',
    data:{labels:Object.keys(fd),
          datasets:[{data:Object.values(fd),backgroundColor:['#ffc247','#ff5c8a','#4ecdc4']}]},
    options:{plugins:{legend:{labels:{color:'#c9d3e8'}}}}
  });
}

function renderFreq(){
  const cnt = allCount();
  const mx = Math.max(...cnt) || 1;
  const sorted = [...cnt.keys()].sort((a,b)=>cnt[b]-cnt[a]);
  const hot = sorted.slice(0,3), cold = sorted.slice(-3);

  $('#freqAll').innerHTML = cnt.map((v,i)=>{
    const cls = (hot.includes(i) && v>0) ? 'hot' : (cold.includes(i) ? 'cold' : '');
    return `<div class="dcell ${cls}"><b>${i}</b><span>${v} 次</span>
            <div class="bar"><i style="width:${v/mx*100}%"></i></div></div>`;
  }).join('');

  $('#hotCold').innerHTML =
    hot.map(i=>`<span class="chip hot">🔥 热号 ${i}（${cnt[i]}次）</span>`).join('') +
    cold.map(i=>`<span class="chip cold">❄ 冷号 ${i}（${cnt[i]}次）</span>`).join('');

  $('#freqPos').innerHTML = ['百位','十位','个位'].map((name,pos)=>{
    const c = posCount(pos), m = Math.max(...c)||1;
    return `<div class="card"><h3>${name}</h3><div class="dnum">${c.map((v,i)=>
      `<div class="dcell"><b>${i}</b><span>${v}</span>
       <div class="bar"><i style="width:${v/m*100}%"></i></div></div>`).join('')}</div></div>`;
  }).join('');
}

function renderOmen(){
  const om = [...Array(10).keys()].map(omenTotal);
  const mx = Math.max(...om) || 1;

  $('#omenAll').innerHTML = om.map((v,i)=>{
    const cls = v >= mx*0.7 ? 'hot' : (v===0 ? 'cold' : '');
    return `<div class="dcell ${cls}"><b>${i}</b><span>遗漏 ${v}</span>
            <div class="bar"><i style="width:${v/mx*100}%"></i></div></div>`;
  }).join('');

  $('#omenPos').innerHTML = ['百位','十位','个位'].map((name,pos)=>{
    const c = [...Array(10).keys()].map(i=>omenPos(pos,i));
    const m = Math.max(...c)||1;
    return `<div class="card"><h3>${name} 遗漏</h3><div class="dnum">${c.map((v,i)=>
      `<div class="dcell"><b>${i}</b><span>${v}</span>
       <div class="bar"><i style="width:${v/m*100}%"></i></div></div>`).join('')}</div></div>`;
  }).join('');

  const cnt = allCount();
  let html = `<thead><tr><th>数字</th><th>整体频次</th><th>当前遗漏</th><th>历史最大遗漏</th>
              <th>百位遗漏</th><th>十位遗漏</th><th>个位遗漏</th></tr></thead><tbody>`;
  for(let i=0;i<10;i++){
    html += `<tr><td><b>${i}</b></td><td>${cnt[i]}</td><td>${omenTotal(i)}</td><td>${maxOmenTotal(i)}</td>
             <td>${omenPos(0,i)}</td><td>${omenPos(1,i)}</td><td>${omenPos(2,i)}</td></tr>`;
  }
  html += '</tbody>';
  $('#omenTable').innerHTML = html;
}

function renderSum(){
  const sd = sumDist();
  mkChart('chartSumBig', {
    type:'bar',
    data:{labels:sd.map((_,i)=>i),
          datasets:[{label:'出现次数',data:sd,
                     backgroundColor:sd.map((_,i)=>COLORS[i%10]+'aa'),borderRadius:5}]},
    options:{plugins:{legend:{display:false}}, scales:axis}
  });
  const core = sd.slice(9,19).reduce((a,b)=>a+b,0);
  const total = VIEW().length || 1;
  $('#sumHint').textContent =
    `和值 9~18 占全部 ${(core/total*100).toFixed(1)}%（理论值约 66.7%），和值 13、14 为理论高发区间。`;

  const pd = spanDist();
  mkChart('chartSpan', {
    type:'bar',
    data:{labels:pd.map((_,i)=>i),
          datasets:[{label:'出现次数',data:pd,backgroundColor:'#4ecdc4aa',borderRadius:5}]},
    options:{plugins:{legend:{display:false}}, scales:axis}
  });
  const topSpan = pd.indexOf(Math.max(...pd));
  $('#spanHint').textContent =
    `历史最常见跨度为 ${topSpan}（${Math.max(...pd)} 次）。跨度大 = 号码分散，跨度小 = 号码集中。`;

  const fd = formDist();
  $('#formStats').innerHTML = Object.entries(fd).map(([k,v])=>
    `<div class="stat"><span class="v">${v}</span>
     <span class="l">${k} · ${(v/total*100).toFixed(1)}%</span></div>`).join('');

  // 奇偶 / 大小 / 质合
  const st = {奇数:0,偶数:0,大数:0,小数:0,质数:0,合数:0};
  for(const r of VIEW()){
    for(const v of r.d){
      v%2 ? st.奇数++ : st.偶数++;
      v>=5 ? st.大数++ : st.小数++;
      [2,3,5,7].includes(v) ? st.质数++ : st.合数++;
    }
  }
  const rows = [['奇数','偶数'],['大数','小数'],['质数','合数']];
  let html = `<thead><tr><th>指标</th><th>数量</th><th>占比</th></tr></thead><tbody>`;
  for(const [a,b] of rows){
    const total = st[a]+st[b] || 1;
    html += `<tr><td>${a}</td><td>${st[a]}</td><td>${(st[a]/total*100).toFixed(1)}%</td></tr>`;
    html += `<tr><td>${b}</td><td>${st[b]}</td><td>${(st[b]/total*100).toFixed(1)}%</td></tr>`;
  }
  html += '</tbody>';
  $('#featureTable').innerHTML = html;
}

function renderTrend(){
  const labels = DATA.map(r=>r.i || '');
  const sums = DATA.map(r=>SUM3(r.d));
  mkChart('chartTrendSum', {
    type:'line',
    data:{labels, datasets:[{label:'和值',data:sums,borderColor:'#ff5c8a',
          backgroundColor:'#ff5c8a33',tension:.3,fill:true,pointRadius:2}]},
    options:{plugins:{legend:{labels:{color:'#c9d3e8'}}}, scales:axis}
  });

  mkChart('chartTrendPos', {
    type:'line',
    data:{labels, datasets:[
      {label:'百位',data:DATA.map(r=>r.d[0]),borderColor:'#ff5c8a',pointRadius:1.5,tension:.2,borderWidth:1.5},
      {label:'十位',data:DATA.map(r=>r.d[1]),borderColor:'#4ecdc4',pointRadius:1.5,tension:.2,borderWidth:1.5},
      {label:'个位',data:DATA.map(r=>r.d[2]),borderColor:'#ffc247',pointRadius:1.5,tension:.2,borderWidth:1.5}
    ]},
    options:{plugins:{legend:{labels:{color:'#c9d3e8'}}},
             scales:{x:{ticks:{color:'#8b96ad',maxTicksLimit:12}},
                     y:{min:0,max:9,ticks:{color:'#8b96ad'}}}}
  });
}

/* ---- 智能推荐 ---- */
/* 确定性伪随机（mulberry32），保种可复现 */
function mulberry32(seed){
  return function(){
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function recommend(){
  const count = Math.max(1, Math.min(30, +$('#recoCount').value || 6));
  const lo  = Math.max(0, +$('#sumLo').value || 0);
  const hi  = Math.min(27, +$('#sumHi').value || 27);
  const slo = Math.max(0, +$('#spanLo').value || 0);
  const shi = Math.min(9, +$('#spanHi').value || 9);
  const excl = ($('#exclude').value || '').split(/[,，\s]+/)
    .map(x=>parseInt(x,10)).filter(n=>!isNaN(n)&&n>=0&&n<=9);
  const exclSet = new Set(excl);

  const scores = calculateScores();
  const ranked = Object.keys(scores).sort((a,b)=>scores[b]-scores[a]).map(Number);
  const pool = ranked.filter(d=>!exclSet.has(d));
  if(pool.length === 0){
    return {list:[], msg:'排除号码把 0-9 全排除了，无法推荐。', scores, ranked};
  }

  // 权重池：分数越高，被选中的概率越大
  const weights = pool.map(d=>Math.max(scores[d], 0.15));
  const wsum = weights.reduce((a,b)=>a+b,0);
  function pick(rnd){
    let r = rnd()*wsum;
    for(let i=0;i<pool.length;i++){
      r -= weights[i];
      if(r <= 0) return pool[i];
    }
    return pool[pool.length-1];
  }

  const seed = (lo*31 + hi*7 + slo*3 + shi + excl.length*97 + WINDOW) | 0;
  const rnd = mulberry32(seed);
  const seen = new Set(), out = [];
  let tries = 0;
  while(out.length < count && tries < 20000){
    tries++;
    const a = pick(rnd), b = pick(rnd), c = pick(rnd);
    const d = [a,b,c];
    const s = SUM3(d), sp = SPAN9(d);
    if(s < lo || s > hi) continue;
    if(sp < slo || sp > shi) continue;
    const key = [...d].sort().join('');
    if(seen.has(key)) continue;
    seen.add(key);
    out.push(d);
  }

  const excludedForm = slo > 0 ? '豹子（如 111 / 333，跨度为 0）' : '';
  const msg = out.length < count
    ? `条件过严，仅生成 ${out.length}/${count} 组（放宽和值或跨度区间可得到更多）。`
    : `已按条件生成 ${out.length} 组，同参数结果可复现。`
      + (excludedForm ? ` 当前跨度下限为 ${slo}，因此不会出现${excludedForm}。` : '');
  return {list:out, msg, scores, ranked};
}

function renderRecommend(){
  const {list, msg, scores, ranked} = recommend();
  $('#recoOut').innerHTML = list.length
    ? list.map(d=>`<span class="n">${d.join(' ')}</span>`).join('')
    : '<span class="hint">没有符合条件的号码</span>';

  $('#recoDetail').innerHTML = msg + (list.length
    ? `<br>提示：这些号码的和值/跨度均落在你设定的区间内，且不含排除数字。`
    : '');

  $('#scoreBoard').innerHTML = ranked.map(i=>{
    const cls = i === ranked[0] ? 'hot' : '';
    return `<div class="dcell ${cls}"><b>${i}</b><span>${scores[i].toFixed(2)}</span>
            <div class="bar"><i style="width:${Math.min(scores[i]/3*100,100)}%"></i></div></div>`;
  }).join('');
}

/* ---- 数据表 ---- */
function renderData(){
  const rows = [...DATA].reverse();
  const MAX_ROWS = 400;
  const shown = rows.slice(0, MAX_ROWS);
  let html = `<thead><tr><th>期号</th><th>百位</th><th>十位</th><th>个位</th>
              <th>号码</th><th>和值</th><th>跨度</th><th>形态</th><th>操作</th></tr></thead><tbody>`;
  for(let i=0;i<shown.length;i++){
    const r = shown[i];
    const idx = DATA.length - 1 - i;
    html += `<tr>
      <td>${r.i || '-'}</td>
      <td>${r.d[0]}</td><td>${r.d[1]}</td><td>${r.d[2]}</td>
      <td><b>${r.d.join('')}</b></td>
      <td>${SUM3(r.d)}</td><td>${SPAN9(r.d)}</td><td>${FORM(r.d)}</td>
      <td><button class="ghost" data-del="${idx}" style="padding:3px 8px;font-size:12px">删除</button></td>
    </tr>`;
  }
  html += '</tbody>';
  $('#dataTable').innerHTML = html;
  const moreEl = $('#dataMore');
  if(moreEl) moreEl.textContent = rows.length > MAX_ROWS
    ? `共 ${DATA.length} 期，列表仅显示最近 ${MAX_ROWS} 期（分析使用全部数据）` : '';

  $all('#dataTable [data-del]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const idx = +btn.dataset.del;
      DATA.splice(idx,1);
      saveData(); renderAll();
      toast('已删除该期数据');
    });
  });
}

/* ---------------- 启动时自动拉取最新（可选） ---------------- */
/* 每次打开页面，如果 10 分钟内没检查过，就静默尝试拉一次最新数据（失败不影响使用） */
const AUTO_CHECK_KEY = 'lottery3d.web.lastCheck';
async function autoCheckOnStart(){
  try{
    const last = +(localStorage.getItem(AUTO_CHECK_KEY) || 0);
    if(Date.now() - last < 10 * 60 * 1000) return;
    localStorage.setItem(AUTO_CHECK_KEY, String(Date.now()));

    // 检查本地 lottery3d-data.json 是否比浏览器里的数据新
    // （计划任务每天更新这个文件，所以打开页面即可自动拿到新期号）
    if(location.protocol === 'file:'){
      const local = normalizeRows(localSync());
      applyNewer(local);
      return;
    }
    try{
      const r = await fetch('lottery3d-data.json?t=' + Date.now(), {cache:'no-store'});
      if(r.ok) applyNewer(normalizeRows(await r.json()));
    }catch(e){}
  }catch(e){ /* 静默 */ }
}
function localSync(){
  try{
    const xhr = new XMLHttpRequest();
    xhr.open('GET', 'lottery3d-data.json', false);
    xhr.send(null);
    if(xhr.status === 200 || xhr.status === 0) return JSON.parse(xhr.responseText);
  }catch(e){}
  return null;
}
function applyNewer(local){
  if(!local || !local.length) return;
  const curLast = DATA.length ? DATA[DATA.length-1].issue : '';
  const newLast = local[local.length-1].issue;
  if(newLast && newLast > curLast){
    DATA = local; saveData(); renderAll();
    toast(`已自动加载新数据：最新 ${newLast}`);
  }
}

/* ---------------- 交互 ---------------- */
function toast(msg){
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(()=>t.classList.remove('show'), 1800);
}

function switchTab(name){
  $all('.tab').forEach(t=>t.classList.toggle('on', t.dataset.t === name));
  $all('.panel').forEach(p=>p.classList.toggle('on', p.id === 'p-'+name));
  if(name === 'jiugong' && typeof jgOnShow === 'function') jgOnShow();
}

function bindEvents(){
  // 选项卡
  $all('.tab').forEach(tab=>tab.addEventListener('click', ()=>switchTab(tab.dataset.t)));

  // 录入开奖
  $('#btnAddDraw').addEventListener('click', ()=>{
    $('#modal').style.display = 'grid';
    $('#mIssue').value = suggestIssue();
    ['mH','mT','mU'].forEach(id=>$('#'+id).value = '');
    $('#mH').focus();
  });
  $('#mCancel').addEventListener('click', ()=>$('#modal').style.display = 'none');
  $('#modal').addEventListener('click', e=>{
    if(e.target.id === 'modal') $('#modal').style.display = 'none';
  });
  $('#mOk').addEventListener('click', ()=>{
    const h = +$('#mH').value, t = +$('#mT').value, u = +$('#mU').value;
    if([h,t,u].some(v=>isNaN(v) || v<0 || v>9)){
      toast('请输入 0-9 的百、十、个位号码');
      return;
    }
    DATA.push({issue: $('#mIssue').value.trim() || suggestIssue(), d:[h,t,u]});
    saveData();
    $('#modal').style.display = 'none';
    renderAll();
    toast('已加入新一期开奖');
  });

  // 更新开奖数据（抓取 datachart.500.com）
  $('#btnUpdate').addEventListener('click', updateDraws);

  // 统计窗口
  $('#windowSize').addEventListener('change', e=>{
    WINDOW = +e.target.value || 0;
    renderAll();
  });

  // 生成模拟数据
  $('#btnGen').addEventListener('click', ()=>{
    const n = 50;
    const base = DATA.length ? DATA[DATA.length-1].issue : '2024000';
    let num = parseInt(String(base).replace(/\D/g,''),10) || 2024000;
    for(let i=0;i<n;i++){
      num++;
      DATA.push({issue:String(num), d:[rnd10(), rnd10(), rnd10()]});
    }
    saveData(); renderAll();
    toast(`已追加 ${n} 期随机模拟数据（仅供测试）`);
  });

  // 导出
  $('#btnExport').addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(DATA, null, 2)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lottery3d-data-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出 JSON');
  });

  // 清空
  $('#btnClear').addEventListener('click', ()=>{
    if(!confirm('确定清空全部历史数据吗？（不会恢复）')) return;
    DATA = [];
    saveData(); renderAll();
    toast('已清空');
  });

  // 导入按钮（顶部）→ 跳到数据页
  $('#btnImport').addEventListener('click', ()=>{
    switchTab('data');
    $('#importText').focus();
  });

  // 文本导入
  $('#btnImportText').addEventListener('click', ()=>{
    const rows = parseLines($('#importText').value);
    if(!rows.length){ toast('没解析到有效数据，请检查格式'); return; }
    DATA = rows;
    saveData(); renderAll();
    switchTab('data');
    toast(`已导入 ${rows.length} 期`);
  });

  // 文件导入
  $('#btnImportFile').addEventListener('click', ()=>$('#fileInput').click());
  $('#fileInput').addEventListener('change', e=>{
    const f = e.target.files[0];
    if(!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      const text = String(fr.result || '');
      let rows = [];
      if(text.trim().startsWith('[')){
        try{
          const obj = JSON.parse(text);
          rows = obj.map(r => {
            if(Array.isArray(r)) return {issue:'', d:r.map(Number)};
            return {issue: (r.issue || r.i || '').toString(), d: (r.d || r.nums || []).map(Number)};
          }).filter(r=>r.d.length===3 && r.d.every(v=>v>=0&&v<=9));
        }catch(err){ rows = []; }
      }
      if(!rows.length) rows = parseLines(text);
      if(!rows.length){ toast('文件里没有可识别的数据'); return; }
      DATA = rows;
      saveData(); renderAll();
      toast(`已导入 ${rows.length} 期`);
    };
    fr.readAsText(f, 'utf-8');
    e.target.value = '';
  });

  // 推荐
  $('#btnReco').addEventListener('click', renderRecommend);

  // 键盘：弹窗回车
  ['mIssue','mH','mT','mU'].forEach(id=>{
    $('#'+id).addEventListener('keydown', e=>{ if(e.key === 'Enter') $('#mOk').click(); });
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape') $('#modal').style.display = 'none';
  });
}

const rnd10 = () => Math.floor(Math.random()*10);

/* ---------------- 在线更新开奖数据 ----------------
   优先尝试同目录的 lottery3d-data.json（本地服务器 / 已抓取），
   其次尝试 datachart.500.com 接口（失败时提示原因）。 */
const FETCH_SOURCES = [
  { url:'https://datachart.500.com/sd/history/inc/history.php?limit=3000&sort=0', type:'500' },
];

async function updateDraws(){
  const btn = $('#btnUpdate');
  const oldText = btn.textContent;
  btn.disabled = true; btn.textContent = '⏳ 更新中…';
  try{
    let rows = null, src = '';
    // 1) 本地 json：file:// 打开时 fetch 被禁，改用 XHR 同步读取
    if(location.protocol === 'file:'){
      const local = loadRealDataSync();
      if(local && local.length){ rows = local; src = 'lottery3d-data.json'; }
    }
    if(!rows){
      try{
        const r = await fetch('lottery3d-data.json?t=' + Date.now(), {cache:'no-store'});
        if(r.ok) rows = normalizeRows(await r.json());
        if(rows && rows.length) src = 'lottery3d-data.json';
      }catch(e){ /* 忽略 */ }
    }

    // 2) 本地服务器代理（serve.js 提供）。可用时优先用最新在线数据
    let proxyRows = null;
    try{
      const r = await fetch('/api/update?t=' + Date.now(), {cache:'no-store'});
      if(r.ok){
        const j = await r.json();
        if(j && j.ok && j.html){
          const bytes = Uint8Array.from(j.html, c => c.charCodeAt(0));
          const text = new TextDecoder('gb18030').decode(bytes);
          const parsed = parse500Html(text);
          if(parsed.length){ proxyRows = parsed; src = 'datachart.500.com（代理）'; }
        }
      }
    }catch(e){ /* 忽略：可能不是通过 serve.js 打开 */ }
    if(proxyRows){
      // 本地 json 与在线数据合并，取期号并集
      const map = new Map();
      for(const r of (rows||[])) map.set(r.i, r);
      for(const r of proxyRows) map.set(r.i, r);
      rows = [...map.values()].sort((a,b)=>a.issue.localeCompare(b.issue));
    }

    // 3) 直接抓 500.com（可能被跨域拦截）
    if(!rows){
      for(const s of FETCH_SOURCES){
        try{
          const r = await fetch(s.url + '&t=' + Date.now(), {cache:'no-store'});
          if(!r.ok) continue;
          const buf = await r.arrayBuffer();
          const text = new TextDecoder('gb18030').decode(buf);
          const parsed = parse500Html(text);
          if(parsed.length){ rows = parsed; src = 'datachart.500.com'; break; }
        }catch(e){ /* 尝试下一个源 */ }
      }
    }

    if(!rows || !rows.length) throw new Error('没有可用的数据源（可能需要联网，或浏览器拦截了跨域请求）');

    // 按本地数据对比新增期数
    const before = DATA.length ? DATA[DATA.length-1].issue : '';
    const map = new Map(DATA.map(r => [r.i || ('#'+r.d.join('')), r]));
    let added = 0;
    for(const r of rows){
      const key = r.i || ('#'+r.d.join(''));
      if(!map.has(key)){ map.set(key, r); added++; }
      else if(!r.i) continue;
    }
    DATA = [...map.values()].sort((a,b)=> String(a.issue||'').localeCompare(String(b.issue||'')));
    if(!DATA.length) DATA = rows;
    saveData(); renderAll();
    if(added > 0) toast(`已从 ${src} 更新：新增 ${added} 期，最新 ${DATA[DATA.length-1].issue||''} ${DATA[DATA.length-1].d.join('')}`);
    else toast(`已是最新数据（共 ${DATA.length} 期，最新 ${DATA[DATA.length-1].issue||''} ${DATA[DATA.length-1].d.join('')}）`);
  }catch(err){
    toast('更新失败：' + (err && err.message ? err.message : err));
  }finally{
    btn.disabled = false; btn.textContent = oldText;
  }
}

/* 把各种 JSON 结构统一成 {issue, d} */
function normalizeRows(obj){
  const arr = Array.isArray(obj) ? obj : (obj && obj.data ? obj.data : []);
  const out = [];
  for(const r of arr){
    if(Array.isArray(r) && r.length === 3){ out.push({issue:'', d:r.map(Number)}); continue; }
    if(r && Array.isArray(r.d) && r.d.length === 3) out.push({issue: (r.issue || r.i || '').toString(), d: r.d.map(Number)});
    else if(r && Array.isArray(r.balls) && r.balls.length === 3) out.push({issue: (r.issue || r.i || '').toString(), d: r.balls.map(Number)});
  }
  return out.filter(r => r.d.every(v => Number.isInteger(v) && v>=0 && v<=9));
}

/* 解析 500.com 历史表格 HTML */
function parse500Html(html){
  const out = [];
  const trRe = /<tr[^>]*class="t_tr1"[\s\S]*?<\/tr>/g;
  let m;
  while((m = trRe.exec(html))){
    const txt = m[0].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    const parts = txt.split(' ').filter(Boolean);
    for(let i=0; i<=parts.length-4; i++){
      if(/^\d{7}$/.test(parts[i]) && /^\d$/.test(parts[i+1]) && /^\d$/.test(parts[i+2]) && /^\d$/.test(parts[i+3])){
        out.push({issue: parts[i], d:[+parts[i+1], +parts[i+2], +parts[i+3]]});
        break;
      }
    }
  }
  // 去重
  const map = new Map();
  for(const r of out) map.set(r.i, r);
  return [...map.values()].sort((a,b)=>a.issue.localeCompare(b.issue));
}

/* 渲染推荐窗口提示 */
function renderRecoWindow(){
  const el = $('#recoWindow');
  if(!el) return;
  const n = VIEW().length;
  el.textContent = `当前统计窗口：${WINDOW > 0 ? '最近 ' + WINDOW : '全部'} 期（实际 ${n} 期）—— 窗口越短，越贴合近期走势。`;
}

function suggestIssue(){
  const last = DATA[DATA.length-1];
  const base = last ? (parseInt(String(last.issue||'').replace(/\D/g,''),10) || 2024000) : 2024000;
  return String(base + 1);
}

/* 解析文本：支持 "期号 百 十 个" / "527" / "5,2,7" / "5 2 7" */
function parseLines(text){
  const out = [];
  for(const raw of text.split(/\r?\n/)){
    const line = raw.trim();
    if(!line) continue;
    let parts = line.split(/[\s,，\t]+/).filter(Boolean);
    let nums, issue = '';
    if(parts.length >= 4){
      issue = parts[0];
      nums = parts.slice(-3).map(x=>parseInt(x,10));
    }else if(parts.length === 3){
      nums = parts.map(x=>parseInt(x,10));
    }else if(parts.length === 1){
      const p = parts[0];
      if(/^\d{3}$/.test(p)) nums = p.split('').map(Number);
      else if(/^\d+$/.test(p) && p.length > 3){
        // 可能是 "2024001527" → 末三位
        nums = p.slice(-3).split('').map(Number);
        issue = p.slice(0,-3);
      }else continue;
    }else continue;

    if(nums.length !== 3 || nums.some(v=>isNaN(v) || v<0 || v>9)) continue;
    out.push({issue, d:nums});
  }
  return out;
}


/* =========================================================
   试机号 → 九宫格（洛书数码盘）
   数据来源：datachart.500.com 的“3D试机号走势图”
   ========================================================= */
const JG_GRID = [[4,9,2],[3,5,7],[8,1,6]];
const JG_POS = {};
JG_GRID.forEach((row,r)=>row.forEach((v,c)=>{ JG_POS[v] = {r,c}; }));
const jgPair = d => (d + 5) % 10;           // 对码（差5）
function jgSameLine(a,b){
  const pa = JG_POS[a], pb = JG_POS[b];
  if(!pa || !pb) return false;
  return pa.r===pb.r || pa.c===pb.c || (pa.r-pa.c===pb.r-pb.c) || (pa.r+pa.c===pb.r+pb.c);
}
function jgLineSet(sjh){
  const out = new Set();
  for(const d of sjh){
    const p = JG_POS[d];
    if(!p) continue;
    for(let v=0; v<=9; v++){
      const q = JG_POS[v];
      if(!q || v===d) continue;
      if(q.r===p.r || q.c===p.c || (q.r-q.c===p.r-p.c) || (q.r+q.c===p.r+p.c)) out.add(v);
    }
  }
  // 去掉试机号自身
  for(const d of sjh) out.delete(d);
  return [...out].sort((a,b)=>a-b);
}

let JG_SJH = null;   // 试机号数据（与开奖数据按期号对应）
let JG_READY = false;

async function jgLoadData(){
  try{
    if(location.protocol === 'file:'){
      const xhr = new XMLHttpRequest();
      xhr.open('GET', 'lottery3d-sjh.json', false);
      xhr.send(null);
      if(xhr.status === 200 || xhr.status === 0){ JG_SJH = JSON.parse(xhr.responseText); }
    }else{
      const r = await fetch('lottery3d-sjh.json?t=' + Date.now(), {cache:'no-store'});
      if(r.ok) JG_SJH = await r.json();
    }
  }catch(e){ JG_SJH = null; }
  JG_READY = true;
}

function jgFind(issue){
  if(!JG_SJH || !Array.isArray(JG_SJH)) return null;
  for(let i = JG_SJH.length-1; i>=0; i--) if(JG_SJH[i].i === issue) return JG_SJH[i];
  return null;
}

function jgSetInput(v){
  const el = $('#jgInput');
  if(el) el.value = v;
  jgRender(v);
  try{ jgCandRender(); jgCandHistory(); }catch(e){}
}

function jgRender(raw){
  const wrap = $('#jgGridWrap');
  if(!wrap) return;
  const s = String(raw || '').replace(/\D/g,'').slice(0,3);
  const meta = $('#jgMeta');
  if(s.length < 3){
    wrap.innerHTML = '';
    $('#jgChips').innerHTML = '';
    $('#jgInfo').innerHTML = '<div class="hint">输入 3 位试机号后点「分析」。</div>';
    $('#jgLines').innerHTML = '';
    if(meta) meta.textContent = '';
    return;
  }
  const sjh = s.split('').map(Number);
  const last = DATA[DATA.length-1];
  const cur = last ? jgFind(last.issue) : null;
  const isLatest = cur && cur.d.join('') === sjh.join('');
  if(meta) meta.textContent = isLatest ? ('最近一期 ' + last.issue + ' 的试机号') : ('第 ' + (last ? last.issue : '-') + ' 期试机号：' + (cur ? cur.d.join('') : '—'));

  const lines = jgLineSet(sjh);
  const pairs = [...new Set(sjh.map(jgPair))];
  const lineSet = new Set(lines), pairSet = new Set(pairs);

  let cells = '';
  for(let r=0;r<3;r++) for(let c=0;c<3;c++){
    const v = JG_GRID[r][c];
    let cls = 'jg-cell', tag = '';
    if(sjh.includes(v)){ cls += ' hit'; tag = '试机'; }
    else if(pairSet.has(v)){ cls += ' pair'; tag = '对码'; }
    else if(lineSet.has(v)){ cls += ' line'; tag = '同线'; }
    cells += '<div class="' + cls + '"><span class="tag">' + tag + '</span>' + v + '</div>';
  }
  wrap.innerHTML = cells;

  const sum = sjh[0]+sjh[1]+sjh[2];
  const form = new Set(sjh).size === 1 ? '豹子' : new Set(sjh).size === 2 ? '组三' : '组六';
  $('#jgChips').innerHTML =
    '<span class="chip">试机号 ' + sjh.join('') + '</span>' +
    '<span class="chip">和值 ' + sum + '</span>' +
    '<span class="chip">和尾 ' + (sum%10) + '</span>' +
    '<span class="chip">跨度 ' + (Math.max(...sjh)-Math.min(...sjh)) + '</span>' +
    '<span class="chip">' + form + '</span>';

  $('#jgInfo').innerHTML = '<div class="jg-stat">' +
    '<div class="box"><b>' + pairs.join(' ') + '</b><span>对码（试机号±5）</span></div>' +
    '<div class="box"><b>' + (lines.join(' ') || '—') + '</b><span>同线数字（' + lines.length + ' 个）</span></div>' +
    '<div class="box"><b>' + (sum%10) + '</b><span>和值尾数</span></div>' +
    '<div class="box"><b>' + (Math.max(...sjh)-Math.min(...sjh)) + '</b><span>跨度</span></div>' +
  '</div>' +
  '<div class="hint" style="margin-top:10px">九宫格里“同线”= 与试机号所在格同一行 / 同一列 / 同一对角线的数字（含试机号本身时已排除）。</div>';

  let lr = '';
  sjh.forEach((v,idx)=>{
    const p = JG_POS[v];
    const rowNums = JG_GRID[p.r].join(' ');
    const colNums = [JG_GRID[0][p.c],JG_GRID[1][p.c],JG_GRID[2][p.c]].join(' ');
    const diag1 = (p.r===p.c) ? JG_GRID[0][0]+' '+JG_GRID[1][1]+' '+JG_GRID[2][2] : '';
    const diag2 = (p.r+p.c===2) ? JG_GRID[0][2]+' '+JG_GRID[1][1]+' '+JG_GRID[2][0] : '';
    lr += '<div class="jg-line-row"><span class="k">' + ['百','十','个'][idx] + '位 ' + v + '</span>' +
          '<span class="n">行 ' + rowNums + ' · 列 ' + colNums + '</span>' +
          '<span class="d">' + (diag1 ? '· 对角 ' + diag1 + ' ' : '') + (diag2 ? '· 对角 ' + diag2 : '') + '</span></div>';
  });
  $('#jgLines').innerHTML = lr;
}

function jgBacktest(){
  const tb = $('#jgBacktest');
  if(!tb) return;
  if(!JG_SJH){ tb.innerHTML = '<tr><td class="hint">试机号数据未加载</td></tr>'; return; }
  const D = new Map(DATA.map(r=>[r.issue, r.d]));
  const S = new Map(JG_SJH.map(r=>[r.i, r.d]));
  const issues = [...S.keys()].filter(k=>D.has(k)).sort();
  if(!issues.length){ tb.innerHTML = '<tr><td class="hint">没有可配对的历史数据</td></tr>'; return; }
  const N = issues.length;

  // 规则：返回 [预测数字...] ；命中 = 全部出现在开奖号中
  const rules = [
    { name:'试机号 3 位全中', fn:s=>s, desc:'试机号三位数字都出现在下一期开奖号里' },
    { name:'试机号 3 位全中（含对码）', fn:s=>s.map(jgPair), desc:'把试机号三位换成对码后，全部出现在开奖号里' },
    { name:'试机号和值尾数命中', fn:s=>[ (s[0]+s[1]+s[2])%10 ], desc:'试机号和值的个位数出现在开奖号里' },
    { name:'试机号九宫格同线至少 1 个', fn:s=>jgLineSet(s).slice(0,1), desc:'仅取同线数字中的第 1 个（用于观察）' },
  ];

  let rows = '';
  for(const r of rules){
    let hit = 0;
    for(const iss of issues){
      const pred = r.fn(S.get(iss));
      if(pred.length && pred.every(x=>D.get(iss).includes(x))) hit++;
    }
    rows += '<tr><td style="text-align:left">' + r.name + '<div class="hint" style="font-size:11px">' + r.desc + '</div></td>' +
            '<td>' + (100*hit/N).toFixed(2) + '%</td><td>' + hit + ' / ' + N + '</td></tr>';
  }
  tb.innerHTML = '<tr><th style="text-align:left">规则</th><th>命中率</th><th>命中 / 总期数</th></tr>' + rows;

  const hint = $('#jgBacktestHint');
  if(hint) hint.textContent = '对照：随机三个不同数字与开奖号至少重 1 个的概率约 65.7%，重 2 个约 12.2%。以上命中率若与这些基准相当，说明该说法没有预测力。';
}

function jgInit(){
  const btn = $('#btnJg');
  if(!btn) return;
  btn.addEventListener('click', ()=>{ jgRender($('#jgInput').value); try{ jgCandRender(); jgCandHistory(); }catch(e){} });
  $('#btnJgLast').addEventListener('click', ()=>{
    const last = DATA[DATA.length-1];
    const cur = last ? jgFind(last.issue) : null;
    if(cur) jgSetInput(cur.d.join(''));
    else toast('没有试机号数据');
  });
  const input = $('#jgInput');
  input.addEventListener('input', e=>{
    e.target.value = e.target.value.replace(/\D/g,'').slice(0,3);
    if(e.target.value.length === 3) jgRender(e.target.value);
  });
  jgLoadData().then(()=>{
    const last = DATA[DATA.length-1];
    const cur = last ? jgFind(last.issue) : null;
    if(cur){ jgSetInput(cur.d.join('')); }
    jgBacktest();
  });
}

document.addEventListener('DOMContentLoaded', ()=>{ try{ jgInit(); }catch(e){ console.error(e); } });

/* 启动 */
bindEvents();
renderAll();
autoCheckOnStart();


/* ---------------- 试机号 → 候选注（过滤器工具，非预测） ---------------- */
function jgCandAllowed(sjh){
  const line = $('#ckLine') && $('#ckLine').checked;
  const pair = $('#ckPair') && $('#ckPair').checked;
  const sumTail = $('#ckSumTail') && $('#ckSumTail').checked;
  const spanOn = $('#ckSpan') && $('#ckSpan').checked;
  const rangeOn = $('#ckSumRange') && $('#ckSumRange').checked;
  const smin = rangeOn ? +($('#inSumMin').value || 0) : null;
  const smax = rangeOn ? +($('#inSumMax').value || 27) : null;

  let allowed = new Set();
  let mode = 'all';   // all=全部数字, pool=只在给定集合内选
  const reasons = [];
  if(line){ const s = jgLineSet(sjh); s.forEach(v=>allowed.add(v)); reasons.push('同线 ' + s.join('')); }
  if(pair){ const s = sjh.map(jgPair); s.forEach(v=>allowed.add(v)); reasons.push('对码 ' + s.join('')); }
  if(allowed.size){ mode = 'pool'; } else { for(let v=0;v<=9;v++) allowed.add(v); }
  if(sumTail){ reasons.push('和尾 ' + ((sjh[0]+sjh[1]+sjh[2])%10)); }
  if(spanOn){ reasons.push('跨度 ' + (Math.max(...sjh)-Math.min(...sjh))); }
  if(rangeOn){ reasons.push('和值 ' + smin + '-' + smax); }

  const key = { sumTailOn: sumTail, sumTailVal: (sjh[0]+sjh[1]+sjh[2])%10, spanOn, spanVal: Math.max(...sjh)-Math.min(...sjh), rangeOn, smin, smax };
  return { allowed, mode, key, reasons };
}

function jgCandPass(d, key){
  const s = d[0]+d[1]+d[2];
  if(key.sumTailOn && s%10 !== key.sumTailVal) return false;
  if(key.spanOn && (Math.max(...d)-Math.min(...d)) !== key.spanVal) return false;
  if(key.rangeOn && (s < key.smin || s > key.smax)) return false;
  return true;
}

function jgCandTotal(){ let n=0; for(let a=0;a<10;a++) for(let b=a;b<10;b++) for(let c=b;c<10;c++) n++; return n; }

function jgCandBuild(sjh){
  const cfg = jgCandAllowed(sjh);
  const pool = [...cfg.allowed].sort((a,b)=>a-b);
  const out = [];
  // 组选（去重排序的组合），不超过 1000
  for(let i=0;i<10;i++) for(let j=i;j<10;j++) for(let k=j;k<10;k++){
    if(cfg.mode === 'pool' && !(cfg.allowed.has(i) && cfg.allowed.has(j) && cfg.allowed.has(k))) continue;
    const d = [i,j,k];
    if(!jgCandPass(d, cfg.key)) continue;
    out.push(d);
  }
  return { cfg, pool, list: out };
}

function jgCandRender(){
  const out = $('#candOut');
  if(!out) return;
  const raw = $('#jgInput') ? $('#jgInput').value : '';
  const s = String(raw || '').replace(/\D/g,'').slice(0,3);
  if(s.length < 3){ out.innerHTML = '<div class="hint">先在上面输入 3 位试机号。</div>'; return; }
  const sjh = s.split('').map(Number);
  const { cfg, pool, list } = jgCandBuild(sjh);

  const meta = $('#candMeta');
  const cnt220 = [...Array(10).keys()].reduce((n,a)=>{ for(let b=a;b<10;b++) for(let c=b;c<10;c++) n++; return n; }, 0);
  if(meta) meta.textContent = cfg.reasons.length ? ('条件：' + cfg.reasons.join(' / ')) : ('未选任何条件（=全部 ' + cnt220 + ' 注组选）');

  let html = '<div class="row" style="gap:6px;margin-bottom:8px">' +
    '<span class="chip">试机号 ' + s + '</span>' +
    '<span class="chip">可用数字 ' + pool.join(' ') + '（' + pool.length + ' 个）</span>' +
    '<span class="chip">组选 ' + list.length + ' 注</span>' +
    '<span class="chip">拆直选 ' + list.length + ' ~ ' + (list.reduce((a,d)=>a+(new Set(d).size===3?6:new Set(d).size===2?3:1),0)) + ' 注</span>' +
    '</div>';

  if(!list.length){
    html += '<div class="hint">这个条件下没有候选注，放宽一点试试。</div>';
    out.innerHTML = html; return;
  }
  const MAXSHOW = 120;
  const show = list.slice(0, MAXSHOW);
  html += '<div class="cand-grid">' + show.map(d=>{
    const f = new Set(d).size===1?'豹子':new Set(d).size===2?'组三':'组六';
    return '<span class="cand">' + d.join('') + '<i>' + f + '</i></span>';
  }).join('') + '</div>';
  if(list.length > MAXSHOW) html += '<div class="hint" style="margin-top:8px">仅显示前 ' + MAXSHOW + ' 注，共 ' + list.length + ' 注（复制按钮会复制全部）。</div>';
  out.innerHTML = html;
}

function jgCandCopy(){
  const raw = $('#jgInput') ? $('#jgInput').value : '';
  const s = String(raw || '').replace(/\D/g,'').slice(0,3);
  if(s.length < 3){ toast('先输入试机号'); return; }
  const sjh = s.split('').map(Number);
  const { list } = jgCandBuild(sjh);
  if(!list.length){ toast('没有候选注'); return; }
  const text = list.map(d=>d.join('')).join(' ');
  const done = ()=>toast('已复制 ' + list.length + ' 注');
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(text).then(done).catch(()=>{ fallbackCopy(text); done(); }); }
  else { fallbackCopy(text); done(); }
}

function fallbackCopy(text){
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position='fixed'; ta.style.left='-9999px';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); }catch(e){}
  document.body.removeChild(ta);
}

function jgCandHistory(){
  // 用 698 期数据实测：同一套条件过滤后，开奖号是否落在候选里
  const box = $('#candStat');
  if(!box) return;
  if(!JG_SJH || !JG_SJH.length){ box.innerHTML = '<div class="hint">试机号数据未加载</div>'; return; }
  const raw = $('#jgInput') ? $('#jgInput').value : '';
  const s = String(raw || '').replace(/\D/g,'').slice(0,3);
  if(s.length < 3){ box.innerHTML = '<div class="hint">先输入试机号。</div>'; return; }
  const sjh = s.split('').map(Number);
  const { cfg, list } = jgCandBuild(sjh);
  const allowedKeys = new Set(list.map(d=>d.slice().sort((a,b)=>a-b).join('')));
  const D = new Map(DATA.map(r=>[r.issue, r.d]));
  const S = new Map(JG_SJH.map(r=>[r.i, r.d]));
  const issues = [...S.keys()].filter(k=>D.has(k));
  if(!issues.length){ box.innerHTML = '<div class="hint">没有可配对的历史数据</div>'; return; }
  let hit = 0;
  for(const iss of issues){
    const key = D.get(iss).slice().sort((a,b)=>a-b).join('');
    if(allowedKeys.has(key)) hit++;
  }
  const N = issues.length;
  box.innerHTML = '<div class="jg-stat">' +
    '<div class="box"><b>' + list.length + '</b><span>当前条件下组选注数</span></div>' +
    '<div class="box"><b>' + (100*hit/N).toFixed(2) + '%</b><span>历史覆盖：真开奖号落在候选里</span></div>' +
    '<div class="box"><b>' + hit + ' / ' + N + '</b><span>实测命中期数</span></div>' +
    '<div class="box"><b>' + (100*list.length/jgCandTotal()).toFixed(1) + '%</b><span>注数占比（' + jgCandTotal() + ' 组选）</span></div>' +
  '</div>' +
  '<div class="hint" style="margin-top:8px">注：覆盖 ' + (100*hit/N).toFixed(1) + '% ≈ 注数占比 ' + (100*list.length/jgCandTotal()).toFixed(1) + '%，说明过滤只是等比例缩小范围，<b>并没有提高命中率</b>——这是数学上的必然。</div>';
}

function jgCandInit(){
  if(document.getElementById('btnCand') && !window._jgCandBound){
    window._jgCandBound = true;
    document.getElementById('btnCand').addEventListener('click', ()=>{ jgCandRender(); jgCandHistory(); });
    document.getElementById('btnCandCopy').addEventListener('click', jgCandCopy);
    ['ckLine','ckPair','ckSumTail','ckSpan','ckSumRange','inSumMin','inSumMax'].forEach(id=>{
      const el = document.getElementById(id);
      if(el) el.addEventListener('change', ()=>{ if(document.getElementById('candOut').children.length) { jgCandRender(); jgCandHistory(); } });
    });
  }
}

document.addEventListener('DOMContentLoaded', ()=>{ try{ jgCandInit(); }catch(e){ console.error(e); } });

function jgOnShow(){
  if(!JG_READY){
    jgLoadData().then(()=>{
      const last = DATA[DATA.length-1];
      const cur = last ? jgFind(last.issue) : null;
      if(cur && !$('#jgInput').value) jgSetInput(cur.d.join(''));
      jgBacktest();
      try{ if($('#jgInput').value.length===3){ jgCandRender(); jgCandHistory(); } }catch(e){}
    });
  }
}
