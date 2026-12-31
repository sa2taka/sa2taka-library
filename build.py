#!/usr/bin/env python3
"""library.json + graph/* から site/data.json を作る。"""
import json, math, collections, itertools, os
lib=json.load(open('library.json'))
tax=json.load(open('graph/taxonomy.json'))
fmap={}
for i in range(1,5): fmap.update(json.load(open(f'graph/map{i}.json')))
fields={f['id']:dict(f,realm=r['id']) for r in tax for f in r['fields']}
# 持ち主の回答による修正
DROP={'b170','b235'}  # 書名不明のまま。一覧から外す
lib=[b for b in lib if b['id'] not in DROP]
for b in lib:
    if b['id']=='b171':
        b.update(title='浜村渚の計算ノート',subtitle=None,authors=['青柳碧人'],translators=[],publisher='講談社',published_year=None,edition=None,
                 category='小説・エンタメ',level='入門',confidence='medium',topics=['数学','ミステリ'],
                 summary='数学が得意な中学生の浜村渚が、数学を使ったテロ事件を解いていくミステリ小説のシリーズ。',
                 note='持ち主の記憶による特定(「なぎさの数学ノートみたいなやつ」)。背の文字は読めておらず、巻と版は不明。')
byid={b['id']:b for b in lib}
def T(prefix): return next(b['id'] for b in lib if b['title'].startswith(prefix))
# 人手による補正(割り当て担当の報告に基づく)
EXCLUDE=set(b['id'] for b in lib if b['confidence']=='low' and b['title'].startswith('(書名不明'))  # 内容不明の2冊
EXCLUDE.add(T('Software Design'))  # 号不明の雑誌
for b in lib:
    if b['title'].startswith('仕事は楽しいかね'): fmap[b['id']]={'fields':[{'id':'psy.motiv','w':3},{'id':'org.career','w':1}],'depth':1}
fmap['b171']={'fields':[{'id':'fun.mystery','w':3},{'id':'sci.math','w':1}],'depth':1}
fmap[T('PDFインフラ')]={'fields':[{'id':'fe.visual','w':1},{'id':'sec.crypto','w':1}],'depth':2}
DEPTH={1:0.6,2:1.0,3:1.5}
K=4.0
score=collections.defaultdict(float); fbooks=collections.defaultdict(list)
for b in lib:
    m=fmap[b['id']]; b['fields']=m['fields']; b['depth']=m['depth']
    if b['id'] in EXCLUDE: b['excluded']=True; continue
    for f in m['fields']:
        s=f['w']/3*DEPTH[m['depth']]
        score[f['id']]+=s; fbooks[f['id']].append((s,b['id'],f['w']))
def level(c):  # 0 空白 / 1 かすかに / 2 基礎 / 3 厚い / 4 核
    return 0 if c==0 else 1 if c<0.8 else 2 if c<2.5 else 3 if c<6 else 4
out_f=[]
for fid,f in fields.items():
    s=score[fid]; c=1-math.exp(-s/K)
    bs=sorted(fbooks[fid],reverse=True)
    out_f.append(dict(id=fid,name=f['name'],desc=f['desc'],realm=f['realm'],score=round(s,2),cov=round(c,3),level=level(s),
        books=[x[1] for x in bs], primary=sum(1 for x in bs if x[2]==3)))
GROUP={'se':'tech','pl':'tech','cs':'tech','ops':'tech','data':'tech','sec':'tech','ai':'tech','fe':'tech',
       'org':'people','biz':'people','think':'mind','psy':'mind','hum':'world','sci':'world','fun':'fun'}
realms=[]
for r in tax:
    fs=[f for f in out_f if f['realm']==r['id']]
    realms.append(dict(id=r['id'],name=r['name'],group=GROUP[r['id']],cov=round(sum(f['cov'] for f in fs)/len(fs),3),
        filled=sum(1 for f in fs if f['level']>=2),n=len(fs),books=len({b for f in fs for b in f['books']})))
# 概念グラフ
concepts=[];links=[]
if os.path.exists('graph/concepts.json'):
    cj=json.load(open('graph/concepts.json')); cdef={c['id']:c for c in cj['concepts']}
    cb=collections.defaultdict(set)
    for b in lib:
        cs=sorted({cj['map'].get(t) for t in b['topics']}-{None}); b['concepts']=cs
        if b.get('excluded'): continue
        for c in cs: cb[c].add(b['id'])
    co=collections.Counter()
    for b in lib:
        if b.get('excluded'): continue
        for a,c in itertools.combinations(b.get('concepts',[]),2): co[(a,c)]+=1
    keep={c for c,s in cb.items() if len(s)>=2}
    concepts=[dict(id=c,name=cdef[c]['name'],field=cdef[c]['field'],realm=cdef[c]['field'].split('.')[0],
                   group=GROUP[cdef[c]['field'].split('.')[0]],n=len(cb[c]),books=sorted(cb[c])) for c in sorted(keep)]
    links=[dict(s=a,t=c,w=w) for (a,c),w in co.items() if w>=2 and a in keep and c in keep]
    for b in lib: b['concepts']=[cdef[c]['name'] for c in b.get('concepts',[])]
books=[]
for b in lib:
    prim=max(b['fields'],key=lambda f:f['w'])['id']
    books.append(dict(id=b['id'],title=b['title'],subtitle=b.get('subtitle'),authors=b['authors'],translators=b.get('translators') or [],
        publisher=b.get('publisher'),year=b.get('published_year'),edition=b.get('edition'),format=b['format'],copies=b['copies'],
        category=b['category'],summary=b['summary'],level=b['level'],confidence=b['confidence'],note=b.get('note') if b['confidence']!='high' else None,
        read=b.get('read_badge'),volumes=b.get('volumes_owned'),fields=b['fields'],depth=b['depth'],primary=prim,
        group=GROUP[prim.split('.')[0]],concepts=b.get('concepts',[]),excluded=b.get('excluded',False),
        loc=b['locations'][0],crop=os.path.exists(f"site/review/{b['id']}.jpg")))
# 一般的な分類: 日本十進分類法 (NDC) と ACM CCS 2012
ndc=json.load(open('graph/ndc.json')) if os.path.exists('graph/ndc.json') else {}
nn=json.load(open('graph/ndc_names.json')); ccs=json.load(open('graph/acm_ccs.json'))
for b in books:
    n=ndc.get(b['id']); b['ndc']=n['code'] if n else None; b['ndcSrc']=n['src'] if n else None
    c=ccs['map'].get(b['primary']); b['ccs']=c
ndc_div=[dict(code=k,name=v,books=sorted(b['id'] for b in books if b['ndc'] and b['ndc'][:2]==k)) for k,v in sorted(nn['div'].items())]
ccs_cat=[dict(i=i,en=c['en'],ja=c['ja'],books=sorted(b['id'] for b in books if b['ccs']==i and not b['excluded'])) for i,c in enumerate(ccs['categories'])]
data=dict(ndcMain=nn['main'],ndcDiv=ndc_div,ccs=ccs_cat,books=books,fields=out_f,realms=realms,concepts=concepts,links=links,
          stats=dict(titles=len(books),paper=sum(b['format']=='paper' for b in books),kindle=sum(b['format']=='kindle' for b in books)))
os.makedirs('site',exist_ok=True)
json.dump(data,open('site/data.json','w'),ensure_ascii=False,separators=(',',':'))
if __name__=='__main__':
    print('fields by level',collections.Counter(f['level'] for f in out_f))
    for r in realms: print(f"{r['name']:<16} cov {r['cov']:.2f} filled {r['filled']}/{r['n']} books {r['books']}")
    print('TOP',[(f['name'],f['score']) for f in sorted(out_f,key=lambda f:-f['score'])[:20]])
    print('EMPTY',[f['name'] for f in out_f if f['level']==0])
    print('FAINT',[f['name'] for f in out_f if f['level']==1])
    print('concepts',len(concepts),'links',len(links), os.path.getsize('site/data.json'))
