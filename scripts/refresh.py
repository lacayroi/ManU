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
    match = dict(id=str(int(event['id'])), date=event['date'], league=league,
                 venue=comp.get('venue', {}).get('fullName', ''), status=status['state'],
                 home=team_info(teams['home']['team']), away=team_info(teams['away']['team']))
    if not event.get('timeValid', True) or status['name'] in ['STATUS_POSTPONED','STATUS_CANCELED','STATUS_SUSPENDED']:
        match['status'] = 'tbd'
    elif status['state'] in ('post', 'in'):
        match['score'] = [teams[side]['score']['displayValue'] for side in ('home','away')]
    return match


def schedule():
    games = {}
    for query in ('?fixture=true', ''):
        for event in json.loads(get(SCHEDULE + query))['events']:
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
    if len(rows) != 20:
        raise ValueError('Incomplete Premier League table')
    return {'season': result['season']['displayName'].split()[0], 'rows': sorted(rows, key=lambda x: x['rank'])}


class NewsParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.articles = {}
        self.item = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'article' and a.get('data-publishtime', '').isdigit():
            self.item = {'time': int(a['data-publishtime'])}
        if self.item is None:
            return
        if tag == 'a' and a.get('title') and a.get('href', '').startswith('https://vnexpress.net/'):
            self.item.setdefault('title', a['title'])
            self.item.setdefault('url', a['href'])
        if tag == 'img':
            src = a.get('data-src') or a.get('src', '')
            if re.match(r'https://[a-z0-9-]+\.vnecdn\.net/', src):
                self.item.setdefault('image', src)

    def handle_endtag(self, tag):
        if tag == 'article' and self.item:
            if 'url' in self.item and 'image' in self.item:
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


def main():
    data = json.loads(path.read_bytes()) if path.exists() else {}
    if data:
        try:
            previous = json.loads(get(BASE+'data.json'))
            for section in data:
                if previous[section]['updated'] > data[section]['updated']:
                    data[section] = previous[section]
        except Exception as error:
            print('No previous deployment:', error)
    for key, fetch in [('games', schedule), ('table', table), ('news', news)]:
        try:
            data[key] = {'updated': stamp, 'items': fetch()}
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
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')))
    print(len(games), 'matches,', len(data['news']['items']), 'news items')


if __name__ == '__main__':
    main()
