"""Read only club indexes and short public metadata, never the article body."""
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from difflib import SequenceMatcher
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

PAGES = {
    '24h': 'https://www.24h.com.vn/manchester-united-c48e1521.html',
    'Bóng Đá 24h': 'https://bongda24h.vn/clubs/manchester-united-1.html',
}
LIMIT = 12
TOPIC = re.compile(r'\b(?:mu|man(?:chester)? (?:utd|united)|quỷ đỏ|old trafford)\b', re.I)
EXCLUDE = re.compile(r'/(?:video|truc-tiep|lich-thi-dau|ket-qua-bong-da|bang-xep-hang)[-/]')


def allowed(url, source, image=False):
    parts = urlsplit(url)
    if parts.scheme != 'https' or source not in PAGES:
        return False
    if image:
        hosts = ('icdn.24h.com.vn','cdn.24h.com.vn') if source=='24h' else ('image.bongda24h.vn','static.bongda24h.vn')
        return parts.netloc in hosts
    return (parts.netloc == urlsplit(PAGES[source]).netloc and
            parts.path.endswith('.html') and not EXCLUDE.search(parts.path))


class ClubIndex(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.cards = {}
        self.current = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'article':
            kinds = (a.get('class') or '').split()
            accepted = ('tgdb-24h-latest-news-big','tgdb-24h-latest-news-sma',
                        'cate-24h-foot-home-latest-list__box','article-list','post-list')
            self.current = {} if any(k in accepted for k in kinds) else None
        if self.current is None:
            return
        if tag == 'a' and a.get('href'):
            url = urljoin(PAGES[self.source], a['href']).split('#')[0].split('?')[0]
            if allowed(url, self.source):
                self.current.setdefault('url', url)
        if tag in ('source','img'):
            for attr in ('data-srcset','srcset','data-original','data-src','src'):
                src = (a.get(attr) or '').strip()
                if src.startswith('https://') and allowed(src.split()[0], self.source, image=True):
                    self.current.setdefault('image', src.split()[0])
                    break

    def handle_endtag(self, tag):
        if tag == 'article':
            if self.current and 'url' in self.current:
                self.cards.setdefault(self.current['url'], self.current.get('image'))
            self.current = None


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = {}

    def handle_starttag(self, tag, attrs):
        if tag == 'meta':
            a = dict(attrs)
            key = a.get('property') or a.get('name')
            if key and a.get('content'):
                self.values[key] = ' '.join(a['content'].split())


def read_item(source, url, thumbnail, get, now, names):
    parser = Metadata()
    raw, headers, final_url = get(url, limit=16384, with_headers=True)
    if not allowed(final_url, source):
        return None
    # Leave articles subject to framing restrictions in the brief news section.
    embed = (not headers.get('x-frame-options') and
             'frame-ancestors' not in headers.get('content-security-policy','').lower())
    parser.feed(raw.decode('utf-8', errors='replace'))
    meta = parser.values
    published = datetime.fromisoformat(meta.get('article:published_time') or meta['pubdate'])
    title = meta['og:title']
    intro = meta.get('description') or meta.get('og:description','')
    if not published.tzinfo or published > now or len(intro)<30 or title==intro:
        return None
    text = (title+' '+intro).casefold()
    if not TOPIC.search(text) and not names.search(text):
        return None
    image = thumbnail or meta.get('og:image','')
    return dict(source=source, time=int(published.timestamp()), url=url, title=title,
                embed=embed, checked=int(now.timestamp()),
                intro=intro[:500], image=image if allowed(image,source,image=True) else '')


def channel(source, get, saved, now, names):
    parser = ClubIndex(source)
    parser.feed(get(PAGES[source]).decode('utf-8'))
    candidates = list(parser.cards.items())[:LIMIT]
    failures = []

    def load(pair):
        url, thumbnail = pair
        if url in saved and now.timestamp()-saved[url].get('checked',0) < 86400:
            return saved[url]
        try:
            return read_item(source,url,thumbnail,get,now,names)
        except Exception as error:
            failures.append(url)
            print('Skipped news item',url,error)
            return None

    with ThreadPoolExecutor(max_workers=3) as pool:
        articles = [a for a in pool.map(load,candidates) if a]
    if not articles or (failures and all(a['url'] in saved for a in articles)):
        raise ValueError('No fresh metadata available')
    return articles


def headline(title):
    title = re.sub(r'\b(?:man(?:chester)? (?:united|utd)|quỷ đỏ)\b','mu',title.casefold())
    return ' '.join(re.findall(r'\w+',title))


def combine(items):
    selected, titles, urls = [], [], set()
    for a in sorted(items,key=lambda x:x['time'],reverse=True):
        key = headline(a['title'])
        if a['url'] in urls or any(SequenceMatcher(None,key,t).ratio()>=0.88 for t in titles):
            continue
        titles.append(key)
        urls.add(a['url'])
        selected.append(a)
    return selected


def refresh_news(previous, players, get, now):
    surnames = {p['name'].split()[-1].casefold() for p in players if p.get('name')}
    terms = {n for n in surnames if len(n)>=5} | {'rashford','fernandes'}
    names = re.compile(r'\b(?:'+'|'.join(map(re.escape,sorted(terms)))+r')\b')
    times, pool_items = {}, []
    with ThreadPoolExecutor(max_workers=len(PAGES)) as pool:
        tasks = {}
        for source in PAGES:
            saved = {a['url']:a for a in previous.get('items',[]) if a.get('source')==source and allowed(a['url'],source)}
            tasks[source] = (pool.submit(channel,source,get,saved,now,names),saved)
        for source,(task,saved) in tasks.items():
            try:
                incoming = task.result()
                times[source] = now.isoformat()
                print(source, len(incoming),'club stories')
            except Exception as error:
                print(f'::warning::{source}: {error}')
                incoming = []
                if saved:
                    times[source] = previous.get('sources',{}).get(source,previous['updated'])
            pool_items.extend(combine(incoming+list(saved.values()))[:LIMIT])
    if not times:
        raise ValueError('No supported news source available')
    return {'updated':max(times.values()), 'sources':times, 'items':combine(pool_items)}
