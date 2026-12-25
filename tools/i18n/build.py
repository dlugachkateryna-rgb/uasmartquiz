import sys,json,re,os,posixpath
D=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,D)
from seg import *
import seo
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))+'/'
segs=json.load(open(D+'/segments.json'))
MAP={'index.html':'index','round.html':'round','sponsors.html':'sponsors','register/index.html':'register','game/index.html':'hub','game/shared.js':'shared',
 'game/marsel-jumping/index.html':'marsel','game/kuzya-running/index.html':'kuzya','game/ponchyk-sudoku/index.html':'ponchyk','game/varenyk-guessing/index.html':'varenyk',
 'game/pampushka-memory/index.html':'pampushka','game/bublyk-stacking/index.html':'bublyk','game/keksyk-sledding/index.html':'keksyk','game/halushka-swimming/index.html':'halushka'}
TR={}
for f,k in MAP.items():
    tl=json.load(open(f'{D}/tr_{k}.json'))
    for a,b in zip(segs[f],tl):TR.setdefault(a,b)
if os.path.exists(D+'/tr_extra.json'):TR.update(json.load(open(D+'/tr_extra.json')))
SERV=sorted(os.path.relpath(p,R) for p in __import__('glob').glob(R+'services/**/index.html',recursive=True))
PAGES=[f for f in MAP if f.endswith('.html')]+SERV
EN_SET=set(PAGES)
missing={}
OWN={}
for f_,k_ in MAP.items():
    OWN[f_]=dict(zip(segs[f_],json.load(open(f'{D}/tr_{k_}.json'))))
HE=json.load(open(D+'/tr_he.json'))
missing_he={}
for _f,_d in seo.PAGE.items():
    for _i in (0,1):
        TR[_d['uk'][_i]]=_d['en'][_i];HE[_d['uk'][_i]]=_d['he'][_i]
def tr(t,f,lang='en'):
    if lang=='he':
        if len(t)<=1:return HE.get(t,t) if t in OWN.get(f,{}) else t
        if t in HE:return HE[t]
        missing_he.setdefault(t,f)
    if t in OWN.get(f,{}):return OWN[f][t]
    if len(t)<=1:return t
    if t in TR:return TR[t]
    missing.setdefault(t,f);return t
FLAG_GB='<svg viewBox="0 0 60 30" width="34" height="18" aria-hidden="true"><clipPath id="gbc"><path d="M0,0 v30 h60 v-30 z"/></clipPath><clipPath id="gbt"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath><g clip-path="url(#gbc)"><path d="M0,0 v30 h60 v-30 z" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#gbt)" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/></g></svg>'
FLAG_UA='<svg viewBox="0 0 60 40" width="30" height="20" aria-hidden="true"><rect width="60" height="20" fill="#0057B7"/><rect y="20" width="60" height="20" fill="#FFD700"/></svg>'
STY='display:inline-flex;align-items:center;justify-content:center;width:40px;height:28px;border-radius:9px;overflow:hidden;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);flex:none;vertical-align:middle'
FLAG_IL='<svg viewBox="0 0 66 48" width="30" height="22" aria-hidden="true"><rect width="66" height="48" fill="#fff"/><rect y="5" width="66" height="7" fill="#0038b8"/><rect y="36" width="66" height="7" fill="#0038b8"/><path d="M33 13.5 L41.5 28.5 H24.5 Z M33 34.5 L24.5 19.5 H41.5 Z" fill="none" stroke="#0038b8" stroke-width="2.4"/></svg>'
LANGS=[('uk','',FLAG_UA,'Українська','🇺🇦 Українська'),('en','/en',FLAG_GB,'English','🇬🇧 English'),('he','/he',FLAG_IL,'עברית','🇮🇱 עברית')]
def url_of(f):
    d=f[:-len('index.html')] if f.endswith('index.html') else f
    return '/'+d
def lang_links(f,cur):
    out=''
    for code,pre,flag,lab,_ in LANGS:
        if code==cur:continue
        out+=f'<a class="langsw" href="{pre}{url_of(f)}" hreflang="{code}" lang="{code}" title="{lab}" aria-label="{lab}" style="{STY}">{flag}</a>'
    return out
def insert_switch(s,f,cur):
    s=re.sub(r'<a class="langsw"[^>]*>.*?</svg></a>','',s,flags=re.S)
    s=re.sub(r'\s*<a class="langsw-m"[^>]*>[^<]*</a>','',s)
    L='<span class="langbox" style="display:inline-flex;gap:6px;align-items:center">'+lang_links(f,cur)+'</span>'
    s=re.sub(r'<span class="langbox"[^>]*>\s*</span>','',s)
    if '<nav>' in s and 'class="btn btn-yellow"' in s and not f.startswith('game/'):
        i=s.index('<nav>');j=s.index('<a class="btn btn-yellow"',i);s=s[:j].rstrip()+'\n    '+L+'\n    '+s[j:]
        if '<div id="mobileMenu">' in s:
            mm=''.join(f'\n  <a class="langsw-m" href="{pre}{url_of(f)}" lang="{code}">{ml}</a>' for code,pre,_,_,ml in LANGS if code!=cur)
            s=s.replace('<div id="mobileMenu">','<div id="mobileMenu">'+mm,1)
    elif f=='game/index.html':
        s=re.sub(r'(<div class="top"><a class="pill brand"[^>]*>.*?</a>)',lambda m:m.group(1)+L,s,count=1,flags=re.S)
    elif '<nav class="gnav">' in s:
        s=s.replace('<nav class="gnav">','<nav class="gnav">'+L,1)
    elif re.search(r'<div class="bar">(?:<span class="langbox"[^>]*>\s*</span>)?<a class="pill" href="',s):
        s=re.sub(r'<div class="bar">(?:<span class="langbox"[^>]*>\s*</span>)?(<a class="pill" href=")',lambda m:'<div class="bar">'+L+m.group(1),s,count=1)
        if '.bar{flex-wrap:wrap' not in s:s=s.replace('</style>','.bar{flex-wrap:wrap;row-gap:8px}.bar .langbox{flex:none}\n</style>',1)
    else:
        side='left' if cur=='he' else 'right'
        s=re.sub(r'<body>\s*','<body>\n',s,count=1).replace('<body>\n','<body>\n'+L.replace('style="display:inline-flex',f'style="position:fixed;top:12px;{side}:12px;z-index:9999;display:inline-flex',1),1)
    s=re.sub(r'\s*<link rel="alternate" hreflang="[^"]*"[^>]*>','',s)
    alt=''.join(f'\n<link rel="alternate" hreflang="{code}" href="https://uasmartquiz.com{pre}{url_of(f)}">' for code,pre,_,_,_ in LANGS)
    s=s.replace('</title>','</title>'+alt,1)
    return s
RTL_CSS="""
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@300;400;500;700;800;900&family=Amatic+SC:wght@700&display=swap" rel="stylesheet">
<style id="rtl-he">
html[dir=rtl] body, html[dir=rtl] body *:not(svg):not(svg *):not(canvas){font-family:'Rubik',system-ui,-apple-system,'Segoe UI',Arial,sans-serif!important;letter-spacing:0!important}
html[dir=rtl] .sec-label, html[dir=rtl] .scribble, html[dir=rtl] .script, html[dir=rtl] .kick, html[dir=rtl] .tag, html[dir=rtl] .tag-badge, html[dir=rtl] .hand, html[dir=rtl] .caveat{font-family:'Amatic SC','Rubik',sans-serif!important;font-weight:700!important}
html[dir=rtl] input[type=tel], html[dir=rtl] input[type=email], html[dir=rtl] input[type=url], html[dir=rtl] #uName, html[dir=rtl] #uPin, html[dir=rtl] input[name=phone], html[dir=rtl] input[name=email], html[dir=rtl] input[name=telegram], html[dir=rtl] input[name=instagram]{direction:ltr;text-align:right}
html[dir=rtl] input::placeholder{direction:rtl}
html[dir=rtl] .arr{display:inline-block;transform:scaleX(-1)}
html[dir=rtl] #home h1 span{margin-left:0!important;margin-right:.25em}
html[dir=rtl] a[href*="instagram.com"], html[dir=rtl] a[href*="t.me"], html[dir=rtl] a[href^="mailto"], html[dir=rtl] a[href*="facebook"]{unicode-bidi:plaintext}
html[dir=rtl] select{background-position:left 16px center!important;padding-left:40px!important;padding-right:16px!important}
</style>
"""
def make(f,s,lang):
    spans=find_segments(s)
    # determine quote char for spans inside scripts
    scripts=[(m.start(1),m.end(1)) for m in re.finditer(r'<script\b[^>]*>(.*?)</script>',s,re.S)]
    lits=[]
    for a,b in scripts:
        for m in re.finditer(r"'((?:\\.|[^'\\\n])*)'|\"((?:\\.|[^\"\\\n])*)\"|`((?:\\.|[^`\\])*)`",s[a:b]):
            q=m.group(0)[0];lits.append((a+m.start(),a+m.end(),q))
    def quote_for(p):
        for x,y,q in lits:
            if x<p<y:return q
        return None
    out=[];last=0
    for a,b in spans:
        t=s[a:b];e=tr(t,f,lang)
        q=quote_for(a)
        if q=="'":e=e.replace("\\","\\\\").replace("'","\\'")
        elif q=='"':e=e.replace('"','\\"')
        elif q is None:
            # html attribute or text
            pass
        out.append(s[last:a]);out.append(e);last=b
    out.append(s[last:]);s=''.join(out)
    s=s.replace('<html lang="uk">','<html lang="he" dir="rtl">' if lang=='he' else '<html lang="en">',1)
    P='/'+lang
    base=url_of(f)
    # links
    def fix(m):
        attr,q,u=m.group(1),m.group(2),m.group(3)
        if re.match(r'^(https?:|mailto:|tel:|javascript:|data:|//|\$\{|/en/|/he/)',u) or u=='':return m.group(0)
        if u.startswith('#'):return f'{attr}={q}{P}{base}{u}{q}'
        path,_,frag=u.partition('#')
        bdir=base if base.endswith('/') else posixpath.dirname(base)+'/'
        abs_=posixpath.normpath(posixpath.join(bdir,path)) if not path.startswith('/') else path
        if path.endswith('/') and not abs_.endswith('/'):abs_+='/'
        if abs_=='.':abs_='/'
        ext=posixpath.splitext(abs_)[1]
        if ext not in ('','.html'):return m.group(0)
        key=abs_.lstrip('/');key=key+'index.html' if key.endswith('/') or key=='' else key
        if key in EN_SET:return f'{attr}={q}{P}{abs_}{("#"+frag) if frag else ""}{q}'
        return m.group(0)
    s=re.sub(r'\b(href)=(["\'])([^"\']*)\2',fix,s)
    s=re.sub(r'(<head>)',lambda m:m.group(1)+f'\n<base href="{base}">',s,count=1)
    return s
POST={'index.html':[('alt="Фото з квізу UA Smart Quiz"','alt="UA Smart Quiz photo"')],
 'game/index.html':[('data-href="${g.slug}/"','data-href="/en/game/${g.slug}/"'),('href="${g.slug}/"','href="/en/game/${g.slug}/"'),(': опис (двічі — відкрити гру)',': description (double-tap to open the game)'),("'<span class=\"newb\">нова!</span>'","'<span class=\"newb\">new!</span>'"),('твій рекорд: <b>','your best: <b>')],
'game/pampushka-memory/index.html':[('`${d} з ${','`${d} of ${'),('${secs(i)} с`','${secs(i)} s`'),('aria-label="картка"','aria-label="card"')],
'game/ponchyk-sudoku/index.html':[('`${d} з ${','`${d} of ${'),('alt="качка"','alt="duck"')],
'game/varenyk-guessing/index.html':[('`${d} з ${','`${d} of ${'),("' · підказка'","' · hint'")]}
POST_HE={'index.html':[('alt="Фото з квізу UA Smart Quiz"','alt="תמונה מחידון UA Smart Quiz"'),("Let's quiz it up!",'יאללה, לחידון!'),('>Roma<','>רומה<'),('>Katya<','>קטיה<'),('>Kate<','>קייט<'),('>Email <','>אימייל <')],
 'game/index.html':[('data-href="${g.slug}/"','data-href="/he/game/${g.slug}/"'),('href="${g.slug}/"','href="/he/game/${g.slug}/"'),(': опис (двічі — відкрити гру)',': תיאור (הקשה כפולה לפתיחת המשחק)'),("'<span class=\"newb\">нова!</span>'","'<span class=\"newb\">חדש!</span>'"),('твій рекорд: <b>','השיא שלך: <b>')],
 'game/pampushka-memory/index.html':[("(UASQ.SEASON.label||'')+' משחק'","'משחק של '+(UASQ.SEASON.label||'')"),('`${d} з ${','`${d} מתוך ${'),('${secs(i)} с`','${secs(i)} שנ׳`'),('aria-label="картка"','aria-label="קלף"')],
 'game/ponchyk-sudoku/index.html':[("(UASQ.SEASON.label||'')+' סודוקו'","'סודוקו של '+(UASQ.SEASON.label||'')"),('`${d} з ${','`${d} מתוך ${'),('alt="качка"','alt="ברווז"')],
 'game/varenyk-guessing/index.html':[("(UASQ.SEASON.label||'')+' משחק'","'משחק של '+(UASQ.SEASON.label||'')"),('`${d} з ${','`${d} מתוך ${'),("' · підказка'","' · רמז'")]}
VAR_EN=json.load(open(D+'/varenyk_words_en.json'))
def varenyk_en(s):
    s=re.sub(r'const LEVELS=\[[^\]]*\];','const LEVELS='+json.dumps(VAR_EN)+';',s,count=1)
    s=re.sub(r"const KB=\[\[.*?\]\];","const KB=[['q','w','e','r','t','y','u','i','o','p'],['a','s','d','f','g','h','j','k','l'],['enter','z','x','c','v','b','n','m','back']];",s,count=1,flags=re.S)
    s=re.sub(r"const CODE2UA=\{[^}]*\};","const CODE2UA=Object.fromEntries('qwertyuiopasdfghjklzxcvbnm'.split('').map(c=>['Key'+c.toUpperCase(),c]));",s,count=1)
    s=s.replace("const VOW=new Set('аеєиіїоуюя');","const VOW=new Set('aeiouy');",1)
    return s
if __name__=='__main__':
    for f in PAGES:
        p=R+f;s=open(p).read()
        s=insert_switch(s,f,'uk');s=seo.apply(s,f,'uk');open(p,'w').write(s)
        src=seo.strip(s)
        for lang in ('en','he'):
            e=make(f,src,lang);e=insert_switch(e,f,lang)
            if f=='game/varenyk-guessing/index.html':
                e=varenyk_en(e)
                if lang=='he':e=e.replace('</style>','.wgrid,.kb,.krow{direction:ltr}\n</style>',1)
            for a_,b_ in (POST_HE if lang=='he' else POST).get(f,[]):
                assert a_ in e,(f,a_);e=e.replace(a_,b_)
            if lang=='he':
                e=e.replace('</head>',RTL_CSS+'</head>',1)
            e=seo.apply(e,f,lang)
            out=R+lang+'/'+f
            os.makedirs(os.path.dirname(out),exist_ok=True);open(out,'w').write(e)
    seo.sitemap(PAGES,R)
    json.dump(missing,open(D+'/missing.json','w'),ensure_ascii=False,indent=0)
    json.dump(missing_he,open(D+'/missing_he.json','w'),ensure_ascii=False,indent=0)
    print('pages',len(PAGES),'missing en',len(missing),'missing he',len(missing_he))
