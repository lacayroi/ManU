from datetime import datetime, timedelta, timezone
from unittest import TestCase

from scripts.news_feed import PAGES, allowed, combine, refresh_news

NOW = datetime(2026, 12, 31, 10, tzinfo=timezone.utc)
FIRST, SECOND = PAGES
URL_A = 'https://www.24h.com.vn/bong-da/mu-1.html'
URL_B = 'https://bongda24h.vn/bong-da-anh/tin-2.html'


def metadata(title, kind, when):
    return (f'<meta property="og:title" content="{title}">'
            f'<meta name="description" content="Người hâm mộ theo dõi thông tin từ đội bóng.">'
            f'<meta property="{kind}" content="{when}">').encode()


class NewsTest(TestCase):
    def setUp(self):
        self.pages = {
            PAGES[FIRST]: (f'<article class="tgdb-24h-latest-news-big"><a href="{URL_A}?ref=test">'
                           '<img data-original="https://cdn.24h.com.vn/upload/1.jpg"></a></article>').encode(),
            PAGES[SECOND]: b'<article class=post-list><a href=/bong-da-anh/tin-2.html>MU</a></article>',
            URL_A: metadata('MU chuẩn bị cho trận đấu', 'pubdate', '2026-12-31T13:00:00+07:00'),
            URL_B: metadata('Bàn thắng của Rashford', 'article:published_time', '2026-12-31T07:00:00+00:00')
        }

    def get(self, url, limit=None, *, with_headers=False):
        content = self.pages[url][:limit]
        headers = {'x-frame-options':'SAMEORIGIN'} if url==URL_B else {}
        return (content, headers, url) if with_headers else content

    def test_frame_restrictions_and_recheck(self):
        news = refresh_news({}, [], self.get, NOW)
        self.assertEqual({a['url']:a['embed'] for a in news['items']}, {URL_A:True,URL_B:False})
        def locked(url, limit=None, *, with_headers=False):
            result = self.get(url,limit,with_headers=with_headers)
            if url==URL_A:
                result[1]['content-security-policy'] = "frame-ancestors 'self'"
            return result
        updated = refresh_news(news, [], locked, NOW+timedelta(days=1))
        self.assertFalse(any(a['embed'] for a in updated['items']))

    def test_times_filter_and_cache(self):
        news = refresh_news({}, [], self.get, NOW)
        self.assertEqual([a['url'] for a in news['items']], [URL_B,URL_A])
        self.assertEqual(news['items'][1]['image'],'https://cdn.24h.com.vn/upload/1.jpg')
        self.assertEqual(news['items'][1]['time'], (NOW-timedelta(hours=4)).timestamp())
        del self.pages[URL_A], self.pages[URL_B]
        later = NOW+timedelta(minutes=30)
        cached = refresh_news(news, [], self.get, later)
        self.assertEqual(cached['items'], news['items'])
        self.assertEqual(cached['sources'][FIRST],later.isoformat())

    def test_outage_keeps_each_source_and_rejects_legacy(self):
        for source in PAGES:
            with self.subTest(source=source):
                news = refresh_news({}, [], self.get, NOW)
                news['items'].append({'url':'https://other.example/invalid.html'})
                def fail_one(url, limit=None, *, with_headers=False):
                    if url == PAGES[source]:
                        raise TimeoutError('test')
                    return self.get(url, limit, with_headers=with_headers)
                result = refresh_news(news, [], fail_one, NOW+timedelta(minutes=30))
                self.assertEqual(result['sources'][source],NOW.isoformat())
                self.assertNotEqual(result['updated'],NOW.isoformat())
                self.assertEqual(len(result['items']),2)

    def test_duplicate_and_unrelated_content(self):
        old = {'title':'Man Utd trước trận derby','time':1,'url':URL_A}
        new = {'title':'MU trước trận derby!','time':2,'url':URL_B}
        self.assertEqual(combine([old,new,new]),[new])
        self.assertFalse(allowed('https://other.example/1.html',FIRST))
        self.assertFalse(allowed('https://www.24h.com.vn/bong-da/video-mu.html',FIRST))
        self.pages[URL_A] = metadata('Tin về đội khác','pubdate','2026-12-31T12:00:00+07:00')
        self.assertEqual([a['url'] for a in refresh_news({},[],self.get,NOW)['items']],[URL_B])
