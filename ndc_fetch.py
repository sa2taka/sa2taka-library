"""国立国会図書館サーチ (SRU) から各本の NDC を取って graph/ndc.json に書く。"""
import json, re, time, html, urllib.parse, urllib.request
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
def sru(q):
    u = 'https://ndlsearch.ndl.go.jp/api/sru?operation=searchRetrieve&recordSchema=dcndl&maximumRecords=5&query=' + urllib.parse.quote(q)
    for i in range(2):
        try:
            return html.unescape(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=20).read().decode('utf8'))
        except Exception as e:
            print('ERR', type(e).__name__, str(e)[:60], flush=True); time.sleep(4 * (i + 1))
    return ''
def parse(x):
    out = []
    for rec in x.split('<recordData>')[1:]:
        t = re.search(r'<dcterms:title>(.*?)</dcterms:title>', rec, re.S)
        codes = re.findall(r'ndlsh|rdf:resource="http://id\.ndl\.go\.jp/class/(ndc\d+)/([\d.]+)"', rec)
        codes = [(a, b) for a, b in codes if a]
        if codes: out.append({'title': t.group(1).strip() if t else '', 'codes': codes})
    return out
from concurrent.futures import ThreadPoolExecutor
import os, sys
books = json.load(open('library.json'))
res = json.load(open('graph/ndc_raw.json')) if os.path.exists('graph/ndc_raw.json') else {}
def one(b):
    hit, how = [], None
    if b.get('isbn13'):
        hit, how = parse(sru('isbn=' + b['isbn13'].replace('-', ''))), 'isbn'
    if not hit:
        t = re.sub(r'[\((].*?[\))]', '', b['title']).strip()
        a = (b.get('authors') or [''])[0].split(' ')[0].split('・')[0]
        q = f'title="{t}"' + (f' AND creator="{a}"' if a and re.search(r'[ぁ-んァ-ヶ一-龥]', a) else '')
        hit, how = parse(sru(q)), 'title'
    return b['id'], {'title': b['title'], 'how': how, 'hits': hit[:3]}
todo = [b for b in books if not res.get(b['id'], {}).get('hits')]
with ThreadPoolExecutor(2) as ex:
    for i, (k, v) in enumerate(ex.map(one, todo)):
        res[k] = v
        if i % 10 == 9:
            json.dump(res, open('graph/ndc_raw.json', 'w'), ensure_ascii=False, indent=1); print(i + 1, flush=True)
json.dump(res, open('graph/ndc_raw.json', 'w'), ensure_ascii=False, indent=1)
print(sum(1 for v in res.values() if v['hits']), len(res))
