'use strict';
const espn='https://site.api.espn.com/apis/site/v2/sports/soccer/';
const activeGame=()=>data?.games.items.find(m=>{
  const elapsed=Date.now()-Date.parse(m.date);
  return (m.status==='in'||(m.status==='pre'&&elapsed>=0)) && elapsed<4*3600000;
});
const outcome=m=>{
  const diff=(Number(m.score[0])-Number(m.score[1]))*(m.home.id==='360'?1:-1);
  return diff===0?'D':diff>0?'W':'L';
};
function streak(values){
  return values.map(x=>`<b class="form${esc(x)}">${({D:'H',W:'T',L:'B'})[x]||'–'}</b>`).join('');
}
function lastGame(){
  const list=results().slice(0,5);
  if(!list.length) return '';
  const m=list[0];
  return `<button class="lastGame panel" data-action="details" data-id="${m.id}">
    <span><small>Trận gần nhất</small><strong>${esc(m.home.name)} ${esc(m.score.join(' – '))} ${esc(m.away.name)}</strong></span>
    <span><small>Phong độ gần đây</small><span class="streak">${streak(list.map(outcome).reverse())}</span></span>${icon('arrow',17)}</button>`;
}
function squadView(){
  const squad=data.squad?.items;
  if(!squad) return;
  const labels={G:'Thủ môn',D:'Hậu vệ',M:'Tiền vệ',F:'Tiền đạo','?':'Khác'};
  const players=squad.players.slice().sort((a,b)=>(b.games||0)-(a.games||0));
  const groups=Object.entries(labels).map(([role,label])=>{
    const list=players.filter(p=>p.role===role);
    return !list.length?'':`<tr><th colspan="5" class="role">${label}</th></tr>`+
      list.map(p=>`<tr><td>${esc(p.number)}</td><td>${esc(p.name)}</td><td>${p.games??'–'}</td><td>${p.goals??'–'}</td><td>${p.assists??'–'}</td></tr>`).join('');
  }).join('');
  sheet('Đội hình MU',`<p>Premier League · ${esc(squad.season)}<br>Tr · Số trận &nbsp; BT · Bàn thắng &nbsp; KT · Kiến tạo</p>
    <table class="players"><thead><tr><th>#</th><th>Cầu thủ</th><th>Tr</th><th>BT</th><th>KT</th></tr></thead><tbody>${groups}</tbody></table>${source('squad')}`);
}
function eventStats(d,m){
  const stats=[m.home,m.away].map(t=>d.stats[t.id]||{});
  const labels={possessionPct:'Kiểm soát bóng (%)',totalShots:'Dứt điểm',shotsOnTarget:'Trúng đích',wonCorners:'Phạt góc',offsides:'Việt vị',foulsCommitted:'Phạm lỗi',yellowCards:'Thẻ vàng',redCards:'Thẻ đỏ',saves:'Cứu thua'};
  const bars=Object.entries(labels).map(([key,label])=>{
    const [a,b]=stats.map(s=>Number(s[key]));
    if(![a,b].every(Number.isFinite)) return '';
    const percent=a+b===0?50:Math.min(100,Math.max(0,100*a/(a+b)));
    return `<div class="bar"><span>${a}</span>${label}<span>${b}</span></div><div class="track ${m.home.id==='360'?'':'reverse'}"><i style="width:${percent}%"></i></div>`;
  }).join('');
  const events=d.events.map(([minute,name,id,goal])=>`<div class="goal">${esc(minute)} · ${esc(name)}<small>${goal?'Bàn thắng':'Thẻ đỏ'} · ${esc([m.home,m.away].find(t=>t.id===id)?.name||'')}</small></div>`).join('');
  return (events?heading('Diễn biến chính')+events:'')+(bars?heading('Thống kê')+`<div class="bar"><b>${esc(m.home.name)}</b><b>${esc(m.away.name)}</b></div>`+bars:'');
}
function startingXI(d,m){
  const squads=[m.home,m.away].map(t=>{
    if(!d.lineup[t.id]) return '';
    const [formation,players]=d.lineup[t.id];
    return `<div><h3>${esc(t.name)}</h3><small>${esc(formation)}</small>${players.map(([jersey,name])=>`<p><b>${esc(jersey)}</b> ${esc(name)}</p>`).join('')}</div>`;
  }).join('');
  return squads?heading('Đội hình xuất phát')+`<div class="lineup">${squads}</div>`:'';
}
function comparison(d,m){
  const form=[m.home,m.away].map(t=>d.form[t.id]?.length?
    `<div class="bar">${esc(t.name)}<span class="streak">${streak(d.form[t.id])}</span></div>`:'').join('');
  const past=d.h2h.map(([when,homeId,h,a])=>{
    const sides=homeId===m.home.id?[m.home,m.away]:[m.away,m.home];
    return `<div class="h2h"><small>${date(when)}</small>${esc(sides[0].name)}<b>${esc(h)} – ${esc(a)}</b><span>${esc(sides[1].name)}</span></div>`;
  }).join('');
  return (form?heading('Phong độ')+form+'<small>Thắng · Hòa · Bại &nbsp; / &nbsp; Trận mới nhất bên phải</small>':'')+(past?heading('Đối đầu gần đây')+past:'');
}

let detailData,detailTime;

const apiPath=m=>/^[a-z0-9.]+$/.test(m.slug)&&/^\d+$/.test(m.id)?espn+m.slug+'/':'';
let detailRequest, liveRequest=false, lastPoll=0, liveUpdate=null;
function details(m){
  if(!m) return;
  const canRemind=m.status==='pre' && Date.parse(m.date)>Date.now();
  sheet('Chi tiết trận đấu',`<div class="detail">${badge(m.home)}<b id="detailScore">${m.score?esc(m.score.join(' – ')):kick(m)}</b>${badge(m.away)}</div>
  <h3>${esc(title(m))}</h3><p>${esc(m.league)} · ${esc(m.venue)}<br>${day(m.date)}, ${date(m.date)} · ${kick(m)} (giờ Việt Nam)</p>
  ${canRemind?`<button class="primary" data-action="remind" data-id="${m.id}">${icon('bell')}Nhắc tôi</button>
  <a class="secondary" data-wall="${m.id}" href="#image">${icon('image')}Tạo hình nền</a>`:''}
  <div id="matchInfo" data-match="${m.id}"><p>Đang tải dữ liệu trận đấu…</p></div>
  <button class="secondary" data-action="share" data-id="${m.id}">${icon('share')}Chia sẻ</button>`);
  updateDetail(m);
}
async function updateDetail(m){
  const target=$('#matchInfo');
  if(!target||target.dataset.match!==m.id||!modal.open) return;
  detailRequest?.abort();
  const request=detailRequest=new AbortController();
  const timer=setTimeout(()=>request.abort(),9000);
  try{
    if(!detailData || detailTime!==data.games.updated){
      const res=await fetch('details.json',{signal:request.signal,cache:'no-store'});
      if(!res.ok) throw Error();
      const fresh=await res.json();
      if(request.signal.aborted) return;
      detailData=fresh;
      if(!res.headers.has('X-Offline')) detailTime=data.games.updated;
    }
    const d=detailData[m.id];
    if(!d) throw Error();
    const html=eventStats(d,m)+startingXI(d,m)+comparison(d,m);
    if(target.isConnected) target.innerHTML=html+`<p class="source">ESPN · Cập nhật ${clock(d.updated)} ngày ${date(d.updated)}</p>`;
  }catch{
    if(target.isConnected && !target.querySelector('.heading')) target.innerHTML=`<p>Chưa có thông tin bổ sung.</p><button data-action="retry" data-id="${m.id}" class="secondary">Thử lại</button>`;
  }finally{clearTimeout(timer);}
}

function applyLive(games){
  if(!liveUpdate) return;
  const m=games.find(x=>x.id===liveUpdate.id);
  if(!m||m.status==='post'||m.date!==liveUpdate.date||m.status==='tbd') { liveUpdate=null;return; }
  Object.assign(m,liveUpdate);
}
async function pollScore(){
  const m=activeGame();
  if(!m||liveRequest||!apiPath(m)||document.hidden||!navigator.onLine||Date.now()-lastPoll<55000) return;
  liveRequest=true;lastPoll=Date.now();
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
  try{
    const dayUTC=new Date(m.date).toISOString().slice(0,10).replaceAll('-','');
    const res=await fetch(apiPath(m)+'scoreboard?dates='+dayUTC,{signal:abort.signal,credentials:'omit'});
    if(!res.ok) throw Error();
    const board=await res.json();
    const comp=board.events?.find(e=>e.id===m.id)?.competitions?.[0];
    const status=comp?.status?.type?.state;
    if(!['in','post'].includes(status)) return;
    const score=[m.home,m.away].map(t=>comp.competitors.find(c=>c.id===t.id)?.score);
    if(!score.every(s=>/^\d+$/.test(s))) return;
    liveUpdate={id:m.id,date:m.date,status,score,minute:comp.status.displayClock||'',checked:Date.now()};
    applyLive(data.games.items);
    if(page==='home'||page==='calendar'||page==='news'){
      if(modal.open || document.activeElement?.matches('input,select')) pendingRender=true;
      else render();
    }
    if(modal.open && $('#matchInfo')?.dataset.match===m.id){
      $('#detailScore').textContent=score.join(' – ');
      updateDetail(m);
    }
  }catch{ /* Keep the last confirmed score and its timestamp. */ }
  finally{liveRequest=false;clearTimeout(timer);}
}
