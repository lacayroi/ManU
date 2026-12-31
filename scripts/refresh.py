"""Fetch public sports data, keep independent last-known-good sections and build iCal feeds."""
import io
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

BASE = 'https://lacayroi.github.io/ManU/'
API = 'https://site.api.espn.com/apis/'
SCHEDULE = API + 'site/v2/sports/soccer/all/teams/360/schedule'
STANDINGS = API + 'v2/sports/soccer/eng.1/standings'
SQUAD = API + 'site/v2/sports/soccer/eng.1/teams/360/roster'
NEWS = 'https://vnexpress.net/chu-de/manchester-united-116'
now = datetime.now(timezone.utc).replace(microsecond=0)
stamp = now.isoformat()
path = Path('data.json')


def get(url):
    request = Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; UnitedVN/1.0; +'+BASE+')'})
    with urlopen(request, timeout=20) as response:
        return response.read()


def team_info(team):
    team_id = str(int(team['id']))
    short = team.get('shortDisplayName') or team['displayName']
    short = {'360': 'Man United', '367': 'Tottenham'}.get(team_id, short)
    return {'id': team_id, 'name': short}


def parse_match(event):
    comp = event['competitions'][0]
    teams = {t['homeAway']: t for t in comp['competitors']}
    status = comp['status']['type']
    league = re.sub(r'^\d{4}(-\d+)?\s+|English |UEFA ', '', event['season']['displayName'])
    match = dict(id=str(int(event['id'])), date=event['date'], league=league, slug=event['league']['slug'],
                 venue=comp.get('venue', {}).get('fullName', ''), status=status['state'],
                 home=team_info(teams['home']['team']), away=team_info(teams['away']['team']))
    if not event.get('timeValid', True) or status['name'] in ['STATUS_POSTPONED','STATUS_CANCELED','STATUS_SUSPENDED']:
        match['status'] = 'tbd'
    elif status['state'] in ('post', 'in'):
        if status['state']=='in':
            match['minute']=comp['status'].get('displayClock','')
        match['score'] = [teams[side]['score']['displayValue'] for side in ('home','away')]
    return match


def schedule():
    games = {}
    for query in ('?fixture=true', ''):
        events = json.loads(get(SCHEDULE + query))['events']
        for event in events:
            match = parse_match(event)
            games[match['id']] = match
    if not games:
        raise ValueError('No games')
    return sorted(games.values(), key=lambda x: x['date'])


def table():
    result = json.loads(get(STANDINGS))
    rows = []
    for entry in result['children'][0]['standings']['entries']:
        stats = {s['name']: s.get('value') for s in entry['stats']}
        rows.append(dict(team=team_info(entry['team']), **{
            k: int(stats[k]) for k in ('rank','gamesPlayed','wins','ties','losses','pointDifferential','points')
        }))
    if len(rows) != 20 or len({r['team']['id'] for r in rows}) != 20:
        raise ValueError('Incomplete Premier League table')
    return {'season': result['season']['displayName'].split()[0], 'rows': sorted(rows, key=lambda x: x['rank'])}


def squad():
    result = json.loads(get(SQUAD))
    players = []
    for p in result['athletes']:
        categories = p.get('statistics', {}).get('splits', {}).get('categories', [])
        stats = {s['name']: s.get('value') for c in categories for s in c['stats']}
        players.append(dict(name=p['displayName'], number=p.get('jersey','–'),
                            role=p.get('position', {}).get('abbreviation','?'),
                            games=stats.get('appearances'), goals=stats.get('totalGoals'),
                            assists=stats.get('goalAssists')))
    if len(players) < 11:
        raise ValueError('Incomplete squad')
    return {'season':result['season']['displayName'].split()[0], 'players':players}


class NewsParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.articles = {}
        self.item = None
        self.description = self.skip = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'article' and a.get('data-publishtime', '').isdigit():
            self.item = {'time': int(a['data-publishtime'])}
            self.description = self.skip = False
        if self.item is None:
            return
        if tag == 'a' and a.get('title') and a.get('href', '').startswith('https://vnexpress.net/'):
            self.item.setdefault('title', a['title'])
            self.item.setdefault('url', a['href'])
        if tag == 'img':
            src = a.get('data-src') or a.get('src', '')
            if re.match(r'https://[a-z0-9-]+\.vnecdn\.net/', src):
                self.item.setdefault('image', src)
        if tag == 'p' and 'description' in a.get('class','').split():
            self.description = True
        if tag == 'span' and self.description:
            if 'meta-news' in a.get('class',''):
                self.description = False
            elif 'location-stamp' in a.get('class',''):
                self.skip = True

    def handle_data(self, text):
        if self.item and self.description and not self.skip:
            self.item['intro'] = self.item.get('intro','') + text

    def handle_endtag(self, tag):
        if tag == 'span':
            self.skip = False
        if tag == 'p':
            self.description = False
        if tag == 'article' and self.item:
            self.item['intro'] = ' '.join(self.item.get('intro','').split())
            if 'url' in self.item and 'image' in self.item and self.item['intro']:
                self.articles[self.item['url']] = self.item
            self.item = None


def news():
    parser = NewsParser()
    parser.feed(get(NEWS).decode())
    articles = sorted(parser.articles.values(), key=lambda a: -a['time'])
    if not articles:
        raise ValueError('Empty news feed')
    return articles[:18]


def logo(team_id):
    target = Path('teams', team_id+'.png')
    if target.exists():
        return
    try:
        data = get('https://a.espncdn.com/i/teamlogos/soccer/500/'+team_id+'.png')
        img = Image.open(io.BytesIO(data)).convert('RGBA')
        img.thumbnail((300, 300), Image.Resampling.LANCZOS)
        img.quantize(256).save(target, optimize=True)
    except Exception as error:
        print('Logo unavailable', team_id, error)


def ical(text):
    return re.sub(r'[\r\n]+', ' ', text).replace('\\', '\\\\').replace(',', '\\,').replace(';', '\\;')


def feed(games, minutes):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//United VN//ManU//VI',
             'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Man United • '+str(minutes)+' phút',
             'X-PUBLISHED-TTL:PT2H', 'REFRESH-INTERVAL;VALUE=DURATION:PT2H']
    Path('events').mkdir(exist_ok=True)
    header = lines.copy()
    for m in games:
        offset = len(lines)
        if m['status'] == 'tbd':
            continue
        start = datetime.fromisoformat(m['date'].replace('Z','+00:00'))
        title = ical(m['home']['name']+' vs '+m['away']['name'])
        lines += ['BEGIN:VEVENT', 'UID:'+m['id']+'@lacayroi.github.io',
                  'DTSTAMP:'+now.strftime('%Y%m%dT%H%M%SZ'), 'DTSTART:'+start.strftime('%Y%m%dT%H%M%SZ'),
                  'DTEND:'+(start+timedelta(minutes=120)).strftime('%Y%m%dT%H%M%SZ'),
                  'SUMMARY:'+title, 'LOCATION:'+ical(m['venue']), 'DESCRIPTION:'+ical(m['league'])]
        if start > now:
            lines += ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:'+title,
                      f'TRIGGER:-PT{minutes}M', 'END:VALARM']
        lines += ['END:VEVENT']
        if start > now:
            single = header + lines[offset:] + ['END:VCALENDAR','']
            Path('events',f"{m['id']}-{minutes}.ics").write_bytes('\r\n'.join(single).encode())
    lines += ['END:VCALENDAR', '']
    Path(f'mu-{minutes}.ics').write_bytes('\r\n'.join(lines).encode())


def summary(match):
    slug = match['slug']
    if not re.fullmatch(r'[\w.]+',slug):
        raise ValueError('Unexpected league')
    result = json.loads(get(API+'site/v2/sports/soccer/'+slug+'/summary?event='+match['id']))
    if result['header']['id'] != match['id']:
        raise ValueError('Mismatched event')
    keys = ('possessionPct','totalShots','shotsOnTarget','wonCorners','offsides',
            'foulsCommitted','yellowCards','redCards','saves')
    stats = {}
    for t in result.get('boxscore',{}).get('teams',[]):
        stats[t['team']['id']] = {s['name']:s['displayValue'] for s in t.get('statistics',[]) if s['name'] in keys}
    events = []
    for e in result.get('keyEvents',[]):
        if e.get('participants') and (e.get('scoringPlay') or 'red-card' in e['type']['type']):
            events.append([e['clock']['displayValue'],e['participants'][0]['athlete']['displayName'],
                           e.get('team',{}).get('id'),bool(e.get('scoringPlay'))])
    lineup = {}
    for t in result.get('rosters',[]):
        players = [[p.get('jersey',''),p['athlete']['displayName']] for p in t.get('roster',[]) if p.get('starter')]
        if players:
            lineup[t['team']['id']] = [t.get('formation',''), players]
    form = {t['team']['id']:[e.get('gameResult','') for e in sorted(t.get('events',[]),key=lambda g:g.get('gameDate',''))[-5:]]
            for t in result.get('lastFiveGames',[])}
    h2h = []
    for series in result.get('seasonseries',[]):
        if series.get('type') != 'head-to-head':
            continue
        for e in series.get('events',[]):
            if e.get('status')=='post' and e['date'][:10]<match['date'][:10]:
                sides = {c['homeAway']:c for c in e['competitors']}
                h2h.append([e['date'],sides['home']['team']['id'],sides['home']['score'],sides['away']['score']])
    if not any([events,lineup,any(form.values()),h2h,any(stats.values())]):
        return None
    return dict(updated=stamp,status=match['status'],stats=stats,events=events,lineup=lineup,form=form,h2h=h2h[:5])


def match_details(games):
    target = Path('details.json')
    previous = json.loads(target.read_bytes()) if target.exists() else {}
    try:
        deployed = json.loads(get(BASE+'details.json'))
        for key,value in deployed.items():
            if value['updated'] > previous.get(key,{}).get('updated',''):
                previous[key] = value
    except Exception as error:
        print('No deployed match details:',error)

    def update(m):
        old=previous.get(m['id'])
        start=datetime.fromisoformat(m['date'].replace('Z','+00:00'))
        if old and old['status']==m['status']:
            age=now-datetime.fromisoformat(old['updated'])
            if m['status']=='post' and now-start>timedelta(days=2):
                return old
            if m['status']=='pre' and start-now>timedelta(hours=2) and age<timedelta(hours=24):
                return old
            if m['status']=='post' and age<timedelta(hours=2):
                return old
        try:
            return summary(m) or old
        except Exception as error:
            print('Match detail unavailable',m['id'],error)
            return old

    with ThreadPoolExecutor(max_workers=4) as pool:
        details = {m['id']:d for m,d in zip(games,pool.map(update,games)) if d}
    target.write_text(json.dumps(details,ensure_ascii=False,separators=(',',':')))
    print(len(details),'match details')



def main():
    data = json.loads(path.read_bytes()) if path.exists() else {}
    if data:
        try:
            previous = json.loads(get(BASE+'data.json'))
            for section in ('games','table','news','squad'):
                if section in previous and previous[section]['updated'] > data.get(section,{}).get('updated',''):
                    data[section] = previous[section]
        except Exception as error:
            print('No previous deployment:', error)
    sources = {'games':schedule,'table':table,'news':news,'squad':squad}
    with ThreadPoolExecutor(max_workers=4) as pool:
        requests = {key:pool.submit(fetch) for key,fetch in sources.items()}
        for key, task in requests.items():
            try:
                items = task.result()
                if key == 'games':
                    old = data.get(key,{}).get('items',[])
                    if any(m['date'] > stamp and m['status']=='pre' for m in old) and not any(m['status']=='pre' for m in items):
                        raise ValueError('Missing future fixtures')
                data[key] = {'updated': stamp, 'items': items}
            except Exception as error:
                print(f'::warning::{key}: {error}')
                if key not in data:
                    raise
    games = data['games']['items']
    ids = {game[side]['id'] for game in games for side in ('home','away')}
    ids.update(r['team']['id'] for r in data['table']['items']['rows'])
    with ThreadPoolExecutor(max_workers=5) as pool:
        list(pool.map(logo, sorted(ids)))
    for minutes in (15, 30, 60):
        feed(games, minutes)
    match_details(games)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')))
    print(len(games), 'matches,', len(data['news']['items']), 'news items')


if __name__ == '__main__':
    main()
