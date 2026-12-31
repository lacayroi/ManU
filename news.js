'use strict';
const outlets=['24h','Bóng Đá 24h'];
const labelFor=a=>a.match?'United VN':a.source;
let newsSource='all', newsTab='latest', searchTerm='', bookmarks=[], reading=null;
try {
  const stored=JSON.parse(localStorage.getItem('united-news-v2')??localStorage.getItem('united-stories'));
  if(Array.isArray(stored)) bookmarks=stored.filter(a=>a && a.title && a.url && (a.match||outlets.includes(a.source))).slice(0,60);
} catch {}

function dispatches(){
  const [last]=results(),[next]=future(), articles=[];
  const rank=id=>data.table.items.rows.find(r=>r.team.id===id);
  if(next){
    const other=opponent(next);
    const preview=[
      `Man United ${next.home.id==='360'?'tiếp':'làm khách trước'} ${other.name} tại ${next.venue || 'sân chưa xác định'} ở ${next.league}. Trận đấu bắt đầu lúc ${kick(next)} ngày ${date(next.date)} theo giờ Việt Nam.`
    ];
    const r=rank('360'), rival=rank(other.id);
    if(r && rival && next.league==='Premier League'){
      preview.push(`Trước trận, MU xếp thứ ${r.rank} với ${r.points} điểm sau ${r.gamesPlayed} trận. ${other.name} đang đứng thứ ${rival.rank}, giành ${rival.points} điểm sau ${rival.gamesPlayed} trận.`);
    }
    const recent=results().slice(0,5);
    if(recent.length===5){
      const counts=recent.map(outcome);
      preview.push(`Trong 5 trận gần nhất trên mọi đấu trường, MU thắng ${counts.filter(x=>x==='W').length}, hòa ${counts.filter(x=>x==='D').length} và thua ${counts.filter(x=>x==='L').length} trận.`);
    }
    const scorer=data.squad?.items.players.slice().sort((a,b)=>b.goals-a.goals)[0];
    if(scorer?.goals && next.league==='Premier League') preview.push(`${scorer.name} đang dẫn đầu danh sách ghi bàn của MU ở Premier League với ${scorer.goals} bàn trong ${scorer.games} lần ra sân.`);
    articles.push({title:`Trước trận ${next.home.name} – ${next.away.name}`,body:preview,match:next.id,time:Date.parse(data.games.updated)/1000,url:'preview-'+next.id});
  }
  if(last){
    const recent=results().slice(0,5);
    const goals=recent.reduce((acc,g)=>acc+Number(g.score[g.home.id==='360'?0:1]),0);
    const clean=recent.filter(g=>Number(g.score[g.home.id==='360'?1:0])===0).length;
    const [home,away]=last.score;
    const body=[
      `${last.home.name} ${home} – ${away} ${last.away.name}. Hai đội gặp nhau ngày ${date(last.date)}${last.venue?' tại '+last.venue:''} trong khuôn khổ ${last.league}.`,
      `Tính cả trận này, MU đã ghi ${goals} bàn và giữ sạch lưới ${clean} lần trong ${recent.length} trận gần nhất trên mọi đấu trường.`
    ];
    articles.push({title:`Nhìn lại trận gặp ${opponent(last).name}`,body,match:last.id,time:Date.parse(last.date)/1000,url:'review-'+last.id});
  }
  return articles;
}
function stories(){
  const list=data.news.items.slice();
  const [first,second]=dispatches();
  if(first) list.splice(1,0,first);
  if(second) list.splice(4,0,second);
  return list;
}
function age(time){
  const diff=Math.floor((Date.now()/1000-time)/60);
  return diff<60?Math.max(1,diff)+' phút trước':diff<1440?Math.floor(diff/60)+' giờ trước':date(time*1000).slice(0,5);
}
function article(a,i){
  return `<button class="story ${i===0?'lead':''}" data-read="${esc(a.url)}">
    ${cover(a)}
    <div><h3>${esc(a.title)}</h3><small>${esc(labelFor(a))} <b>·</b> <span data-time="${a.time}">${age(a.time)}</span>${bookmarks.some(x=>x.url===a.url)?' · Đã lưu':''}</small></div></button>`;
}
function normalize(value){
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
}
function sourceDates(){
  return outlets.map(name=>{
    const at=data.news.sources?.[name];
    if(!at) return `<p class="source">${name} · Chưa có dữ liệu</p>`;
    return source('news',name,at);
  }).join('');
}
function articleList(){
  const query=normalize(searchTerm.trim());
  const matches=(newsTab==='saved'?bookmarks:stories()).filter(a=>
    (newsSource==='all'||labelFor(a)===newsSource) &&
    normalize([a.title,a.intro,...(a.body||[])].join(' ')).includes(query));
  return matches.map(article).join('') || `<p class="panel blank">${searchTerm||newsSource!=='all'||newsTab==='latest'?'Không tìm thấy tin phù hợp.':'Mở một bản tin và chọn “Lưu tin” để đọc lại ở đây.'}</p>`;
}
function newsPage(){
  return `<h1>Tin tức</h1><div class="filters newsFilters">${tabs({latest:'Mới nhất',saved:'Đã lưu'},newsTab,'news')}
    <input type="search" id="search" aria-label="Tìm tin" placeholder="Tìm tin…" value="${esc(searchTerm)}"></div>
    <div class="outlets" role="group" aria-label="Lọc theo nguồn tin">
      ${['all',...outlets,'United VN'].map(name=>`<button data-outlet="${name}" aria-pressed="${name===newsSource}">${name==='all'?'Tất cả':name}</button>`).join('')}
    </div><div class="stories">${articleList()}</div>${sourceDates()}`;
}
function markLabel(){
  return bookmarks.some(a=>a.url===reading.url)?'Đã lưu ✓':'Lưu tin';
}
function readStory(url){
  const items=newsTab==='saved'&&page==='news'?[...bookmarks,...stories()]:[...stories(),...bookmarks];
  reading=items.find(a=>a.url===url);
  if(!reading) return;
  const a=reading, when=a.time*1000;
  const match=data.games.items.find(m=>m.id===a.match);
  const more=stories().filter(item=>item.url!==url).slice(0,3);
  sheet('Bản tin',`<article class="reader">
    ${cover(a,true)}
    <h2>${esc(a.title)}</h2>
    <div class="byline"><small>${a.match?'United VN · Dữ liệu ESPN':'Tin tóm tắt · '+esc(labelFor(a))}<br>${clock(when)} · ${date(when)}</small>
    <button class="secondary" data-action="bookmark">${markLabel()}</button></div>
    ${(a.body||[a.intro]).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('')}
    ${match?`<button class="primary" data-action="details" data-id="${match.id}">${match.score?'Thống kê và đội hình':'Phong độ và đối đầu'} ${icon('arrow',16)}</button>`:''}
    ${related(a)}
    ${!a.match?'<button class="copySource" data-action="copySource">Sao chép liên kết nguồn</button>':''}
    ${heading('Đọc tiếp')}${more.map((item,i)=>article(item,i+1)).join('')}
  </article>`);
  modal.scrollTop=0;
}
document.addEventListener('input',e=>{
  if(e.target.id==='search'){
    searchTerm=e.target.value;
    $('.stories').innerHTML=articleList();
  }
});
document.addEventListener('click',async e=>{
  const el=e.target.closest('button');
  if(!el) return;
  const d=el.dataset;
  if(d.news){newsTab=d.news;searchTerm='';newsSource='all';render();}
  if(d.outlet){
    newsSource=d.outlet;
    document.querySelectorAll('[data-outlet]').forEach(b=>b.setAttribute('aria-pressed',b===el));
    $('.stories').innerHTML=articleList();
  }
  if(d.read) readStory(d.read);
  if(d.action==='bookmark' && reading){
    const next=bookmarks.filter(a=>a.url!==reading.url);
    if(next.length===bookmarks.length) next.unshift(reading);
    try{
      localStorage.setItem('united-news-v2',JSON.stringify(next.slice(0,60)));
      bookmarks=next.slice(0,60);
      el.textContent=markLabel();
      if($('.stories')) $('.stories').innerHTML=page==='news'?articleList():data.news.items.slice(0,4).map(article).join('');
    }catch{ el.textContent='Không lưu được'; }
  }
  if(d.action==='copySource' && reading){
    try{await navigator.clipboard.writeText(reading.url);el.textContent='Đã sao chép';}
    catch{el.textContent=reading.url;}
  }
});

function cover(a,large=false){
  const match=a.match && data.games.items.find(m=>m.id===a.match);
  if(!match) return `<img ${large?'class="cover"':''} src="${esc(a.image||'assets/stands.webp')}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
  return `<span class="art ${large?'cover':''}" aria-hidden="true">${badge(match.home)}<b>${match.score?esc(match.score.join('–')):'VS'}</b>${badge(match.away)}</span>`;
}
function related(a){
  if(a.match) return '';
  const text=normalize(a.title+' '+a.intro);
  const players=(data.squad?.items.players||[]).filter(p=>{
    const surname=normalize(p.name.split(' ').pop());
    return surname.length>=4&&text.includes(surname)&&p.games>0;
  }).slice(0,2);
  const prior=results().find(m=>Date.parse(m.date)<a.time*1000 && a.time*1000-Date.parse(m.date)<86400000*2);
  if(!players.length && !prior) return '';
  return `<section class="context"><small>United VN · Số liệu ESPN</small>
    ${players.map(p=>`<button data-action="squad"><span>${esc(p.name)}<small>Premier League · ${p.games} trận · ${p.goals??'–'} bàn · ${p.assists??'–'} kiến tạo</small></span>${icon('arrow',16)}</button>`).join('')}
    ${prior?`<button data-action="details" data-id="${prior.id}"><span>${esc(prior.home.name)} ${esc(prior.score.join(' – '))} ${esc(prior.away.name)}<small>Trận trước bản tin · ${date(prior.date)}</small></span>${icon('arrow',16)}</button>`:''}</section>`;
}
