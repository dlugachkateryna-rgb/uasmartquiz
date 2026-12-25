import sys,json,re,os
sys.path.insert(0,os.path.dirname(__file__))
from seg import *
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))+'/'
FILES=['index.html','round.html','sponsors.html','register/index.html','game/index.html','game/marsel-jumping/index.html','game/kuzya-running/index.html','game/ponchyk-sudoku/index.html','game/varenyk-guessing/index.html','game/pampushka-memory/index.html','game/bublyk-stacking/index.html','game/keksyk-sledding/index.html','game/halushka-swimming/index.html']
seen=set();order={}
for f in FILES:
    s=open(R+f).read()
    lst=[]
    for a,b in find_segments(s):
        t=s[a:b]
        if t in seen:continue
        seen.add(t);lst.append(t)
    order[f]=lst
s=open(R+'game/shared.js').read();lst=[]
for a,b in find_js_file(s):
    t=s[a:b]
    if t not in seen:seen.add(t);lst.append(t)
order['game/shared.js']=lst
json.dump(order,open(os.path.dirname(__file__)+'/segments.json','w'),ensure_ascii=False,indent=0)
for f,l in order.items():print(f,len(l),sum(len(x) for x in l))
