'use strict';
const outlets=['24h','Bóng Đá 24h'];
const labelFor=a=>a.match?'United VN':a.source;
let newsSource='all', newsTab='full', searchTerm='', bookmarks=[], reading=null;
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
function stories(fullOnly=false){
  const list=fullOnly?data.news.items.filter(fullArticle):data.news.items.slice();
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
    <div><h3>${esc(a.title)}</h3><small>${esc(labelFor(a))} <b>·</b> <span data-time="${a.time}">${age(a.time)}</span>${bookmarks.some(x=>x.url===a.url)?'<span class="savedFlag"> · Đã lưu</span>':''}</small></div></button>`;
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
function canEmbed(item){
  if(item.embed!==true || !outlets.includes(item.source)) return false;
  const domain=item.source==='24h'?'https://www.24h.com.vn/':'https://bongda24h.vn/';
  return item.url.startsWith(domain) && item.url.endsWith('.html');
}
const fullArticle=a=>Boolean(a.match)||canEmbed(a);
function homeNews(){
  return data.news.items.filter(fullArticle).slice(0,4).map(article).join('') ||
    dispatches().map(article).join('') || '<p class="blank">Chưa có bài mới.</p>';
}
function savedStories(){
  return bookmarks.map(a=>a.match?a:data.news.items.find(current=>current.url===a.url)||a);
}
function sectionStories(){
  if(newsTab==='saved') return savedStories();
  if(newsTab==='brief') return data.news.items.filter(a=>!fullArticle(a));
  return stories(true);
}
function articleList(){
  const query=normalize(searchTerm.trim());
  const matches=sectionStories().filter(a=>
    (newsSource==='all'||labelFor(a)===newsSource) &&
    normalize([a.title,a.intro,...(a.body||[])].join(' ')).includes(query));
  let empty='Chưa có tin trong mục này.';
  if(searchTerm||newsSource!=='all') empty='Không tìm thấy tin phù hợp.';
  else if(newsTab==='saved') empty='Mở một bản tin và chọn “Lưu tin” để đọc lại ở đây.';
  return matches.map(article).join('') || `<p class="panel blank">${empty}</p>`;
}
function newsPage(){
  const sources=[...new Set(sectionStories().map(labelFor))];
  if(!sources.includes(newsSource)) newsSource='all';
  const filters=sources.length>1?`<div class="outlets" role="group" aria-label="Lọc theo nguồn tin">
      ${['all',...sources].map(name=>`<button data-outlet="${esc(name)}" aria-pressed="${name===newsSource}">${name==='all'?'Tất cả':esc(name)}</button>`).join('')}
    </div>`:'';
  return `<div class="filters newsFilters"><h1>Tin tức</h1>
    <input type="search" id="search" aria-label="Tìm tin" placeholder="Tìm trong mục này" value="${esc(searchTerm)}"></div>
    ${tabs({full:'Toàn bài',brief:'Tin ngắn',saved:'Đã lưu'},newsTab,'news')}
    ${filters}<div class="stories">${articleList()}</div>${sourceDates()}`;
}
function markLabel(){
  return bookmarks.some(a=>a.url===reading.url)?'Đã lưu ✓':'Lưu tin';
}

let loadingArticle;
function showOriginal(a){
  if(!canEmbed(a)) return;
  if(!navigator.onLine){showSummary(a,'Bạn đang ngoại tuyến. Kết nối mạng để đọc toàn bài.');return;}
  clearTimeout(loadingArticle);
  sheet(esc(a.source),`<div class="publisherPage"><div class="loadArticle" role="status">Đang tải bài từ ${esc(a.source)}…</div></div>`);
  modal.className='original';
  $('.sheetHead h2').insertAdjacentHTML('afterend',`<button class="switchMode" data-action="summary">Tóm tắt</button>
    <button class="switchMode" data-action="bookmark">${markLabel()}</button>`);
  const frame=document.createElement('iframe');
  frame.title=a.title;
  frame.setAttribute('sandbox','');
  frame.referrerPolicy='no-referrer';
  const fallback=()=>{
    if(frame.isConnected && modal.open) showSummary(a,'Chưa tải được toàn bài. Bạn có thể thử lại.');
  };
  frame.addEventListener('load',()=>{
    if(!frame.isConnected || !modal.open) return;
    clearTimeout(loadingArticle);
    $('.loadArticle')?.remove();
  },{once:true});
  frame.addEventListener('error',fallback,{once:true});
  loadingArticle=setTimeout(fallback,16000);
  const mobileLayout=a.source==='24h' && /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
  if(mobileLayout){
    const title=document.createElement('h3');
    title.className='originalTitle';
    title.textContent=a.title;
    $('.publisherPage').before(title);
  }
  const anchor=mobileLayout?'#div_news_content':'#article_title';
  frame.src=a.url+(a.source==='24h'?anchor:'');
  $('.publisherPage').append(frame);
}
function readStory(url){
  const items=newsTab==='saved'&&page==='news'?[...savedStories(),...stories()]:[...stories(),...savedStories()];
  reading=items.find(a=>a.url===url);
  if(!reading) return;
  if(canEmbed(reading)) showOriginal(reading);
  else showSummary(reading);
}
function showSummary(a,notice=''){
  clearTimeout(loadingArticle);
  const when=a.time*1000;
  const match=data.games.items.find(m=>m.id===a.match);
  const more=stories().filter(item=>item.url!==a.url && fullArticle(item)===fullArticle(a)).slice(0,3);
  sheet(a.match?'Bản tin':canEmbed(a)?'Tóm tắt':'Tin ngắn',`<article class="reader">
    ${cover(a,true)}
    <h2>${esc(a.title)}</h2>
    <div class="byline"><small>${a.match?'United VN · Dữ liệu ESPN':esc(labelFor(a))}<br>${clock(when)} · ${date(when)}</small>
    <button class="secondary" data-action="bookmark">${markLabel()}</button></div>
    ${(a.body||[a.intro]).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('')}
    ${notice?`<small role="status">${esc(notice)}</small>`:''}
    ${canEmbed(a)?`<button class="primary" data-action="original">Đọc toàn bài ${icon('arrow',16)}</button>`:''}
    ${match?`<button class="primary" data-action="details" data-id="${match.id}">${match.score?'Thống kê và đội hình':'Phong độ và đối đầu'} ${icon('arrow',16)}</button>`:''}
    ${related(a)}
    ${!a.match?'<button class="copySource" data-action="copySource">Sao chép liên kết nguồn</button>':''}
    ${more.length?heading('Đọc tiếp'):''}${more.map((item,i)=>article(item,i+1)).join('')}
  </article>`);
  modal.className='reading';
  modal.scrollTop=0;
}
document.addEventListener('DOMContentLoaded',()=>{
  modal.addEventListener('close',()=>{
    if(!modal.open){
      clearTimeout(loadingArticle);
      modal.querySelector('iframe')?.remove();
      reading=null;
    }
  });
});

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
  if(d.action==='summary' && reading) showSummary(reading);
  if(d.action==='original' && reading) showOriginal(reading);
  if(d.action==='bookmark' && reading){
    const next=bookmarks.filter(a=>a.url!==reading.url);
    if(next.length===bookmarks.length) next.unshift(reading);
    try{
      localStorage.setItem('united-news-v2',JSON.stringify(next.slice(0,60)));
      bookmarks=next.slice(0,60);
      el.textContent=markLabel();
      if(page==='news' && newsTab==='saved'){
        pendingRender=true;
      } else {
        document.querySelectorAll('button[data-read]').forEach(card=>{
          if(card.dataset.read===reading.url){
            const info=card.querySelector('small');
            info.querySelector('.savedFlag')?.remove();
            if(bookmarks.some(a=>a.url===reading.url)) info.insertAdjacentHTML('beforeend','<span class="savedFlag"> · Đã lưu</span>');
          }
        });
      }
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
