'use strict';
const $ = s => document.querySelector(s);
const icons = {
  home:'<path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h1m3 0h1M7 17h2m3 0h1"/>',
  table:'<path d="M3 20V10h6v10zm6 0V4h6v16zm6 0v-7h6v7z"/>',
  news:'<path d="M5 21a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h13v16a2 2 0 0 0 4 0V8h-4M5 21h15M7 8h7m-7 4h7m-7 4h4"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m4 18 5-5 3 3 5-6 4 5"/>',
  bell:'<path d="M18.3 9a6.3 6.3 0 0 0-12.6 0c0 5-2.7 6-2.7 8h18c0-2-2.7-3-2.7-8ZM10 20a2.3 2.3 0 0 0 4 0"/>',
  settings:'<path d="m9.4 4 .8-2h3.6l.8 2 2.2 1.3 2.2-.3 1.9 3.1-1.4 1.8v3.9l1.4 1.9-1.9 3.2-2.2-.4-2.2 1.4-.8 2.1h-3.6l-.8-2.1-2.3-1.4-2.2.4L3 15.7l1.4-1.9V10L3 8.1 4.9 5l2.2.3Z"/><circle cx="12" cy="12" r="3.2"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  trophy:'<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v5m-4 2h8m-6-2h4"/>',
  arrow:'<path d="m9 6 6 6-6 6"/>',
  share:'<path d="M8 10H4v11h16V10h-4M12 15V3m-4 4 4-4 4 4"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  refresh:'<path d="M20 6v5h-5M4 18v-5h5M4 9a8.5 8.5 0 0 1 16-1m0 7a8.5 8.5 0 0 1-16 1"/>'
};
const icon = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (action,label,name,id='') => `<button class="round" data-action="${action}" data-id="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name,21)}</button>`;
const badge = team => `<img class="badge" src="teams/${team.id}.png" alt="" decoding="async">`;
const pages = {home:'Trang chủ', calendar:'Lịch đấu', table:'BXH', news:'Tin tức', image:'Hình nền'};
const main = $('main'), modal = $('dialog');
const tabs = (items,selected,attr) => `<div class="tabs">${Object.entries(items).map(([key,label])=>`<button data-${attr}="${key}" aria-pressed="${key===selected}">${label}</button>`).join('')}</div>`;
const pad = x => String(x).padStart(2,'0');
const vnDate = time => new Date(+new Date(time)+7*3600000);
const date = time => vnDate(time).toISOString().slice(0,10).split('-').reverse().join('/');
const clock = time => vnDate(time).toISOString().slice(11,16);
const day = time => ['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'][vnDate(time).getUTCDay()];
const kick = m => m.status==='tbd' ? 'Chờ lịch' : clock(m.date);
const opponent = m => m.home.id==='360' ? m.away : m.home;
const title = m => m.home.name+' vs '+m.away.name;
const future = () => data.games.items.filter(m=>m.status==='pre' && Date.parse(m.date)>Date.now());
const results = () => data.games.items.filter(m=>m.status==='post').reverse();
let data, page, fixtureTab='next', league='all', lastRead=0, loading=false, toastTimer;
let wallpaperId, design='stadium', photoURL, wallpaperBlob;
let minutes = '30';
try { minutes = localStorage.getItem('minutes') || minutes; } catch {}
if(!['15','30','60'].includes(minutes)) minutes='30';

$('.tools').innerHTML=button('reminders','Thông báo trận đấu','bell')+button('settings','Cài đặt','settings');
$('nav').innerHTML=Object.entries(pages).map(([key,label])=>`<a href="#${key}">${icon(key,21)}${label}</a>`).join('');

function toast(message) {
  $('#toast').textContent=message;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('#toast').textContent='',3500);
}
function heading(titleText,to) {
  return `<div class="heading"><h2>${titleText}</h2>${to?`<a href="#${to}">Xem tất cả ${icon('arrow',16)}</a>`:''}</div>`;
}
function source(section, name='ESPN', updated=data[section].updated) {
  return `<p class="source">${name} · Cập nhật ${clock(updated)} ngày ${date(updated)}${Date.now()-Date.parse(updated)>86400000?' · Dữ liệu có thể đã cũ':''}</p>`;
}
function hero(m) {
  if(!m) return '<div class="panel blank">Chưa có trận mới được ấn định giờ. <a href="#calendar">Xem lịch đấu</a></div>';
  const active=m===activeGame();
  const live=m.status==='in';
  const team = t=>`<div class="club">${badge(t)}<strong>${esc(t.name)}</strong></div>`;
  return `<section class="hero">
    <div class="eyebrow"><i></i> ${live?'ĐANG THI ĐẤU':active?'CHỜ CẬP NHẬT':'TRẬN TIẾP THEO'}</div>
    ${button('share','Chia sẻ trận đấu','share',m.id)}
    <div class="competition">${icon('trophy',18)} ${esc(m.league)}</div>
    <div class="faceoff">${team(m.home)}
      <div class="center"><div class="time">${live&&m.score?esc(m.score.join('–')):kick(m)}</div>
      <div class="date">${live?esc(m.minute||'Đang diễn ra'):day(m.date)+', '+date(m.date).slice(0,5)}</div></div>
      ${team(m.away)}</div>
    <button class="venue" data-action="details" data-id="${m.id}">${icon('pin',16)} ${esc(m.venue || 'Chờ xác nhận sân')} ${icon('arrow',15)}</button>
    ${active?`<div class="liveInfo">${live?'Tỷ số lúc '+clock(m.checked||data.games.updated):'Đang chờ xác nhận từ ESPN'}</div>
    <div class="actions"><button class="primary" data-action="details" data-id="${m.id}">Diễn biến trận đấu</button></div>`:`<div id="countdown" data-start="${m.date}"></div>
    <div class="actions"><button class="primary" data-action="remind" data-id="${m.id}">${icon('bell',18)}Nhắc tôi</button>
    <a href="#image" data-wall="${m.id}" class="secondary">${icon('image',18)}Tạo hình nền</a></div>`}
  </section>`;
}
function tick() {
  const el=$('#countdown');
  if(!el) return;
  const secs=Math.floor((Date.parse(el.dataset.start)-Date.now())/1000);
  if(secs<0){render();pollScore();return;}
  const values=[Math.floor(secs/86400),Math.floor(secs/3600)%24,Math.floor(secs/60)%60,secs%60];
  if(!el.childElementCount) el.innerHTML=['ngày','giờ','phút','giây'].map(x=>`<span><b></b> ${x}</span>`).join('<em>:</em>');
  el.querySelectorAll('b').forEach((b,i)=>{if(b.textContent!==pad(values[i])) b.textContent=pad(values[i]);});
}
function row(m){
  const other=opponent(m);
  const side=m.home.id==='360'?'Sân nhà':'Sân khách';
  const score=m.score ? m.score.join(' - ') : kick(m);
  const upcoming=m.status==='pre' && Date.parse(m.date)>Date.now();
  return `<div class="fixture">
    <button class="match" data-action="details" data-id="${m.id}">
    <span class="when"><strong>${date(m.date).slice(0,5)}</strong><small>${day(m.date)}</small></span>
    ${badge(other)}<span class="vs"><strong>${esc(other.name)}</strong><small>${esc(m.league)} · ${side}</small></span>
    <strong class="hour">${esc(score)}</strong></button>
    ${upcoming ? button('remind','Nhắc trận gặp '+other.name,'bell',m.id) : button('details','Chi tiết trận gặp '+other.name,'arrow',m.id)}
  </div>`;
}
document.addEventListener('error',e=>{
  if(e.target.matches?.('.story img,.reader .cover') && !e.target.src.endsWith('/stands.webp')) e.target.src='assets/stands.webp';
},true);
function home() {
  const current=activeGame();
  const [next,...more]=current?[current,...future()]:future();
  return hero(next)+`<div class="columns"><div>
    ${heading('Lịch thi đấu','calendar')}<section class="panel">${more.slice(0,3).map(row).join('')||'<p class="blank">Chưa có thêm lịch đấu.</p>'}</section>
    ${lastGame()}
    ${heading('Bảng xếp hạng','table')}${standings(true)}
    </div><div>${heading('Tin mới nhất','news')}<div class="stories">${data.news.items.slice(0,4).map(article).join('')}</div></div></div>
    ${source('games','Giờ Việt Nam (UTC+7) · ESPN')}`;
}
function fixtures(){
  const all = data.games.items;
  const choices=[...new Set(all.map(m=>m.league))];
  const games=fixtureTab==='results'?results():all.filter(m=>m.status!=='post');
  let month='';
  const rows=games.filter(m=>league==='all'||league===m.league).map(m=>{
    const key=date(m.date).slice(3);
    const result=(key!==month?`<h3 class="month">Tháng ${key}</h3>`:'')+row(m);
    month=key;
    return result;
  }).join('');
  return `<h1>Lịch thi đấu</h1>
    <div class="filters">${tabs({next:'Sắp tới',results:'Kết quả'},fixtureTab,'tab')}
    <select aria-label="Giải đấu" id="league"><option value="all">Tất cả giải đấu</option>${choices.map(v=>`<option ${v===league?'selected':''}>${esc(v)}</option>`).join('')}</select></div>
    <p class="hint">Giờ Việt Nam (UTC+7)${fixtureTab==='results'?' · Tỷ số theo thứ tự chủ nhà – khách':''}</p>
    <section class="panel">${rows||'<p class="blank">Không có trận nào trong mục này.</p>'}</section>${source('games')}`;
}
function squadButton(){
  return data?.squad?'<button class="secondary squadButton" data-action="squad">Đội hình MU</button>':'';
}
function standings(short=false) {
  const {rows,season}=data.table.items;
  const mu=rows.findIndex(r=>r.team.id==='360');
  const start=Math.min(Math.max(0,mu-1),rows.length-3);
  return (short?'':`<div class="sectionHead"><h1>Bảng xếp hạng</h1>${squadButton()}</div><p class="hint">Premier League · Mùa ${esc(season)}</p>`)+`<div class="panel standings">
  <table><thead><tr><th>#</th><th>${short?'Premier League':'Đội bóng'}</th><th>Tr</th>${short?'':'<th>T</th><th>H</th><th>B</th>'}<th>HS</th><th>Đ</th></tr></thead>
  <tbody>${(short?rows.slice(start,start+3):rows).map(r=>`<tr class="${r.team.id==='360'?'mu':''}"><td>${r.rank}</td><td><span>${badge(r.team)}${esc(r.team.name)}</span></td><td>${r.gamesPlayed}</td>${short?'':`<td>${r.wins}</td><td>${r.ties}</td><td>${r.losses}</td>`}<td>${r.pointDifferential>0?'+':''}${r.pointDifferential}</td><td>${r.points}</td></tr>`).join('')}</tbody></table>
  </div>`+(short?'':'<p class="hint">Tr · Số trận &nbsp; T · Thắng &nbsp; H · Hòa &nbsp; B · Bại<br>HS · Hiệu số bàn thắng &nbsp; Đ · Điểm</p>'+source('table'));
}
function render(){
  page=location.hash.slice(1);
  if(!Object.keys(pages).includes(page)) page='home';
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(!data) return;
  pendingRender=false;
  main.className='wrap '+page;
  main.innerHTML=({home, calendar:fixtures, table:()=>standings(),news:newsPage,image:wallpaper})[page]();
  if(page==='image' && $('#preview')) draw();
  else if(wallpaperBlob){ URL.revokeObjectURL(wallpaperBlob.url);wallpaperBlob=null; }
  tick();
}
function navigate(){
  modal.close();
  league='all'; fixtureTab='next';
  if(location.hash!=='#news'){newsTab='latest';newsSource='all';searchTerm='';}
  pendingRender=false;
  render();
  window.scrollTo(0,0);
  applyPending();
}
window.addEventListener('hashchange',navigate);
function sheet(name,html){
  detailRequest?.abort();
  modal.className=name==='Bản tin'?'reading':'';
  modal.scrollTop=0;
  modal.innerHTML=`<div class="sheetHead"><h2 id="dialog-title">${name}</h2>${button('close','Đóng','close')}</div>${html}`;
  if(!modal.open) modal.showModal();
}
modal.addEventListener('click',e=>{
  if(e.target===modal) {
    const rect=modal.getBoundingClientRect();
    if(e.clientY<rect.top||e.clientY>rect.bottom||e.clientX<rect.left||e.clientX>rect.right) modal.close();
  }
});
function reminders(m){
  const url=new URL(`mu-${minutes}.ics`,location.href).href.replace(/^https?:/,'webcal:');
  sheet(m?'Nhắc trận đấu':'Thông báo trận đấu',`${m?`<h3>${esc(title(m))}</h3><p>${kick(m)} · ${date(m.date)} · Giờ Việt Nam</p>`:''}
    <p>Nhắc trước giờ bóng lăn</p>
    ${tabs({15:'15 phút',30:'30 phút',60:'1 giờ'},minutes,'minutes')}
    <div id="selected-game" data-id="${m?.id||''}"></div>
    ${m?`<a class="primary" href="events/${m.id}-${minutes}.ics">${icon('calendar')}Thêm trận này vào Lịch</a>`:''}
    <a class="${m?'secondary':'primary'}" href="${esc(url)}">${icon('bell')}Đăng ký lịch MU</a>
    <p>Trên iPhone, xác nhận trong ứng dụng Lịch và bật cảnh báo cho lịch MU. Nếu giờ đấu thay đổi, lịch đăng ký sẽ đồng bộ theo chu kỳ của iPhone.</p>
    <p>Chỉ chọn một cách để tránh nhắc trùng. Trận lưu riêng cần được cập nhật thủ công. Kiểm tra giờ cảnh báo sau khi thêm.</p>`);
}
function settings(){
  sheet('United VN',`<h3>Cài trên iPhone</h3><p>Mở trang này bằng Safari, chạm Chia sẻ ${icon('share',16)}, chọn <b>Thêm vào Màn hình chính</b> rồi chạm Thêm.</p>
    <h3>Dữ liệu ứng dụng</h3><p>Giờ Việt Nam (UTC+7) · Máy chủ kiểm tra dữ liệu mỗi 30 phút. Khi có trận, app kiểm tra tỷ số mỗi phút trong lúc mở. Dữ liệu có thể chậm tùy nguồn.</p>
    ${data?['games','table','news','squad'].filter(k=>data[k]).map((k,i)=>k==='news'?sourceDates():source(k,['Lịch đấu','Bảng xếp hạng','Tin tức','Đội hình'][i])).join(''):''}
    ${squadButton()}<button class="secondary" data-action="refresh">${icon('refresh')}Tải lại dữ liệu</button>
    <p>Ứng dụng của người hâm mộ, độc lập với Manchester United. Dữ liệu bóng đá từ ESPN. Tin tóm tắt và ảnh từ 24h và Bóng Đá 24h.</p>`);
}
async function share(m){
  const text=`${title(m)} · ${m.score?.join(' - ') || kick(m)} · ${date(m.date)} (giờ Việt Nam) · ${m.venue}`;
  const url=new URL('./#calendar',location.href).href;
  try {
    if(navigator.share) return await navigator.share({title:title(m),text,url});
    await navigator.clipboard.writeText(text+' '+url);
    modal.close(); toast('Đã sao chép thông tin trận đấu');
  }catch(e){ if(e.name!=='AbortError') sheet('Chia sẻ',`<p>${esc(text)}</p>`); }
}

function wallpaper(){
  const games=future();
  if(!games.length) return '<h1>Hình nền</h1><p>Chưa có lịch trận tiếp theo.</p>';
  if(!games.some(g=>g.id===wallpaperId)) wallpaperId=games[0].id;
  return `<h1>Tạo hình nền</h1>
    <div class="editor"><img id="preview" alt="Xem trước hình nền trận đấu">
    <section><label for="pick">Trận đấu</label><select id="pick">${games.map(m=>`<option value="${m.id}" ${m.id===wallpaperId?'selected':''}>${date(m.date).slice(0,5)} · ${esc(title(m))}</option>`).join('')}</select>
    ${tabs({stadium:'Sân vận động',red:'Đỏ',dark:'Đen'},design,'design')}
    <label class="secondary">${icon('image')}Chọn ảnh cá nhân<input id="photo" type="file" accept="image/*" hidden></label>
    <button class="primary" data-action="save" disabled>${icon('download')}Lưu hình nền</button>
    <p class="hint">Ảnh 1125 × 2436 px cho iPhone XS. Chọn Lưu hình ảnh hoặc nhấn giữ bản xem trước. Mở Cài đặt → Hình nền → Thêm hình nền mới → Ảnh.</p>
    <p class="hint">Ảnh cá nhân chỉ được xử lý trên thiết bị.</p></section></div>`;
}
function loadImage(url){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=reject;
    img.src=url;
  });
}
let drawing=0;
async function draw(){
  const version=++drawing;
  const save=$('[data-action="save"]');
  save.disabled=true;
  const game=data.games.items.find(m=>m.id===wallpaperId);
  try {
    const [left,right,bg]=await Promise.all([
      loadImage('teams/'+game.home.id+'.png'),loadImage('teams/'+game.away.id+'.png'),
      design==='photo'?loadImage(photoURL):design==='stadium'?loadImage('assets/stands.webp'):null,
      document.fonts.load('800 40px Barlow'),document.fonts.ready
    ]);
    if(version!==drawing || !save.isConnected) return;
    const c=document.createElement('canvas');
    const w=c.width=1125,h=c.height=2436,mid=w/2;
    const ctx=c.getContext('2d');
    const gr=ctx.createLinearGradient(0,0,w,h);
    gr.addColorStop(0,design==='red'?'#ed0d26':'#14151b');
    gr.addColorStop(.65,design==='dark'?'#07080a':'#670012');
    gr.addColorStop(1,'#09090b');
    ctx.fillStyle=gr;
    ctx.fillRect(0,0,w,h);
    if(bg){
      const scale=Math.max(w/bg.width,h/bg.height);
      ctx.drawImage(bg,(w-bg.width*scale)/2,(h-bg.height*scale)/2,bg.width*scale,bg.height*scale);
      if(design==='stadium'){
        ctx.drawImage(bg,-w*.64,695,w*2.28,1050);
        const fade=ctx.createLinearGradient(0,680,0,1770);
        for(const [t,a] of [[0,1],[.27,.1],[.72,.25],[1,1]]) fade.addColorStop(t,'rgba(23,0,4,'+a+')');
        ctx.fillStyle=fade;
      }else ctx.fillStyle='rgba(0,0,0,.45)';
      ctx.fillRect(0,0,w,h);
    } else {
      ctx.fillStyle='rgba(255,255,255,.04)';
      ctx.rotate(.42);
      for(let i=0;i<6;i++) ctx.fillRect(65+i*380,-900,170,3600);
      ctx.setTransform(1,0,0,1,0,0);
    }
    ctx.textAlign='center'; ctx.fillStyle='white';
    ctx.shadowColor='#0008';ctx.shadowBlur=20;
    const print=(text,y,size,x=mid,limit=985,font='Inter, sans-serif')=>{
      ctx.font=`800 ${size}px ${font}`;
      ctx.fillText(text,x,y,limit);
    };
    print(game.league.toUpperCase(),800,43);
    for(const [idx,img] of [left,right].entries()){
      const x=idx?846:279;
      ctx.drawImage(img,x-158,916,316,316);
      print([game.home,game.away][idx].name,1322,52,x,470);
    }
    print('VS',1110,74,mid,130,'Barlow');
    print(kick(game),1630,250,mid,935,'Barlow');
    print(day(game.date)+' · '+date(game.date),1740,56);
    print(game.venue,1820,37);
    print('U N I T E D   V N',2080,31);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94));
    c.width=c.height=1;
    if(!blob) throw Error();
    if(!save.isConnected || version!==drawing) return;
    if(wallpaperBlob) URL.revokeObjectURL(wallpaperBlob.url);
    wallpaperBlob={url:URL.createObjectURL(blob),file:new File([blob],'United-VN.jpg',{type:'image/jpeg'})};
    $('#preview').src=wallpaperBlob.url;
    save.disabled=false;
  } catch {
    if(version!==drawing) return;
    if(design==='photo'){design='stadium';render();}
    toast('Không tạo được ảnh. Hãy thử lại với ảnh khác.');
  }
}
async function saveImage(){
  if(!wallpaperBlob) return;
  const {url,file}=wallpaperBlob;
  try {
    if(navigator.canShare?.({files:[file]})) return await navigator.share({files:[file]});
    const a=document.createElement('a');
    a.href=url;a.download=file.name;a.click();
  } catch(e){if(e.name!=='AbortError') toast('Nhấn giữ hình xem trước để lưu ảnh.');}
}
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='league'){league=el.value;render();}
  if(el.id==='pick'){wallpaperId=el.value;draw();}
  if(el.id==='photo'&&el.files.length){
    if(photoURL) URL.revokeObjectURL(photoURL);
    photoURL=URL.createObjectURL(el.files[0]);
    design='photo';render();
  }
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button,a');
  if(!el) return;
  const d=el.dataset;
  if(d.wall){wallpaperId=d.wall;modal.close();}
  if(d.tab){fixtureTab=d.tab;render();}
  if(d.design){design=d.design;render();}
  if(d.minutes){
    minutes=d.minutes;
    try{localStorage.setItem('minutes',minutes);}catch{}
    reminders(data.games.items.find(m=>m.id===$('#selected-game').dataset.id));
  }
  const m=data?.games.items.find(g=>g.id===d.id);
  switch(d.action){
    case 'close': modal.close(); break;
    case 'share': share(m);break;
    case 'settings': settings();break;
    case 'reminders': reminders();break;
    case 'remind': reminders(m);break;
    case 'squad': squadView();break;
    case 'retry': if(m) updateDetail(m);break;
    case 'details': details(m);break;
    case 'refresh': modal.close();refresh(true);break;
    case 'save': saveImage();break;
  }
});
let failed=false, pendingRender=false, timer, snapshot='', versionChange=false;
function connection(isOffline){
  failed=isOffline;
  $('#network').hidden=!failed;
  $('#network').textContent=failed?'Chưa kết nối được máy chủ · Đang dùng dữ liệu đã lưu':'';
}
function validData(d){
  return d?.games?.items?.length && d.games.items.every(m=>m.home?.name&&m.away?.name&&Number.isFinite(Date.parse(m.date))&&/^\d+$/.test(m.id)) &&
    d?.table?.items?.rows?.length===20 && d?.news?.items?.length>0 && d.news.items.every(a=>outlets.includes(a.source)) && ['games','news','table'].every(k=>Number.isFinite(Date.parse(d[k].updated)));
}
function accept(updated){
  if(!validData(updated)) throw Error('Dữ liệu không đầy đủ');
  const next=JSON.stringify(updated);
  if(next===snapshot) return;
  const previous=data;
  applyLive(updated.games.items);
  data=updated;
  snapshot=next;
  if(!previous){render();return;}
  if(modal.open && $('#matchInfo')){
    const match=data.games.items.find(m=>m.id===$('#matchInfo').dataset.match);
    if(match){
      $('#detailScore').textContent=match.score?.join(' – ')||kick(match);
      updateDetail(match);
    }
  }
  if(page==='image'){
    if(JSON.stringify(previous.games.items)!==JSON.stringify(updated.games.items)) render();
  } else if(modal.open||document.activeElement?.matches('input,select')) pendingRender=true;
  else render();
}
function applyPending(){
  if(modal.open) return;
  if(pendingRender && !document.activeElement?.matches('input,select')){
    pendingRender=false;
    render();
  }
  if(versionChange && page!=='image' && !document.querySelector('input:focus')) location.reload();
}
async function refresh(manual=false) {
  if(loading) return;
  loading=true;
  const abort=new AbortController(), stop=setTimeout(()=>abort.abort(),12000);
  try {
    if(!data && 'caches' in window){
      try{
        const cache=await caches.match('data.json');
        if(cache) accept(await cache.json());
      }catch{}
    }
    const response=await fetch('data.json',{cache:'no-store',signal:abort.signal});
    if(!response.ok) throw Error();
    accept(await response.json());
    connection(response.headers.has('X-Offline'));
    if(manual) toast(failed?'Đang dùng dữ liệu đã lưu':'Đã kiểm tra dữ liệu mới nhất');
  } catch(e) {
    connection(true);
    if(!data){
      $('#network').hidden=true;
      main.innerHTML='<div class="blank">Không tải được dữ liệu. <button class="secondary" data-action="refresh">Thử lại</button></div>';
    }
    if(manual) toast('Không thể kết nối. Vui lòng thử lại.');
  } finally {
    loading=false;
    lastRead=Date.now();
    clearTimeout(stop);
    pollScore();
  }
}
function resume(force=false){
  clearInterval(timer);
  if(document.hidden) return;
  function check(){
    if(page==='home' && $('.liveInfo') && !activeGame()) render();
    tick();
    pollScore();
    if(Date.now()-lastRead>(failed?60000:300000)) refresh();
    document.querySelectorAll('[data-time]').forEach(el=>{el.textContent=age(Number(el.dataset.time));});
  }
  if(force||Date.now()-lastRead>60000) refresh();
  check();
  timer=setInterval(check,15000);
}
modal.addEventListener('close',()=>{detailRequest?.abort();applyPending();});
document.addEventListener('focusout',()=>setTimeout(applyPending,100));
document.addEventListener('visibilitychange',()=>resume());
window.addEventListener('online',()=>resume(true));
window.addEventListener('offline',()=>connection(true));
window.addEventListener('pageshow',e=>{if(e.persisted) resume(true);});
if('serviceWorker' in navigator){
  const controlled=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(controlled){versionChange=true;applyPending();}
  });
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    setInterval(()=>{if(!document.hidden) reg.update().catch(()=>{});},3600000);
  }).catch(console.warn);
}
resume();
setInterval(()=>{if(!document.hidden && page==='home') tick();},1000);
