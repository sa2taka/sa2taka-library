#!/usr/bin/env python3
"""data/*.json を統合して library.json と REVIEW.md を作る。"""
import json, glob, re, collections
books=[]
for f in sorted(glob.glob('data/*.json')):
    seg=f.split('/')[-1][:-5]
    for x in json.load(open(f)):
        x['segment']=seg
        x.setdefault('format','kindle' if seg.startswith('k') else 'paper')
        books.append(x)
# 写真確認による修正: img1上段#6 は独立した本ではなく『コード改善の極意』自身の表紙("Fi[ve Lines of Code]"と帯)
books=[b for b in books if not (b['segment']=='a-img1-top' and b['title'].startswith('リファクタリング'))]
def key(b):
    return (re.sub(r'\s+','',b['title']), b.get('edition') or '', b['format'], b['isbn13'] or b['title'])
merged=collections.OrderedDict()
for b in books:
    k=key(b)
    if b['confidence']=='low' and not b.get('isbn13'): k=k+(b['segment'],b['location']['position'])
    if k in merged:
        m=merged[k]; m['copies']+=1; m['locations'].append(b['location'])
    else:
        b['copies']=1; b['locations']=[b.pop('location')]; merged[k]=b
out=list(merged.values())
for i,b in enumerate(out,1): b['id']=f'b{i:03d}'
json.dump(out,open('library.json','w'),ensure_ascii=False,indent=1)
with open('REVIEW.md','w') as f:
    f.write('# 人間に確認してほしい本\n\n')
    for lv,head in (('low','特定できなかった本'),('medium','特定または版が不確かな本')):
        f.write(f'## {head}\n\n')
        for b in out:
            if b['confidence']==lv:
                l=b['locations'][0]
                f.write(f"- **{b['title']}**({l['photo']} / {l['shelf']} / {l['position']}番目): {b.get('note','')}\n")
        f.write('\n')
    f.write('## 複数冊あると判断した本\n\n')
    for b in out:
        if b['copies']>1: f.write(f"- {b['title']} ×{b['copies']}\n")
c=collections.Counter(b['category'] for b in out)
print(len(books),'件 →',len(out),'タイトル'); [print(' ',n,k) for k,n in c.most_common()]
print('conf',collections.Counter(b['confidence'] for b in out)); print('copies>1',[b['title'] for b in out if b['copies']>1])
