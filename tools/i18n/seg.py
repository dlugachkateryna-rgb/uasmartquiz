import re
CYR=re.compile(r'[А-Яа-яІіЇїЄєҐґ]')
ATTRS=('alt','title','placeholder','aria-label','content','data-label','data-tip','label')
def split_pieces(t):
    # split text by inline tags and ${...}; yield (start,end) of pieces with Cyrillic
    out=[];pos=0
    for m in re.finditer(r'\$\{[^}]*\}|<[^>]+>|&[a-z#0-9]+;',t):
        out.append((pos,m.start()));pos=m.end()
    out.append((pos,len(t)))
    res=[]
    for a,b in out:
        seg=t[a:b]
        if CYR.search(seg):
            # trim whitespace
            l=len(seg)-len(seg.lstrip());r=len(seg)-len(seg.rstrip())
            res.append((a+l,b-r))
    return res
def find_segments(s,skip_value=True,js_skip=None):
    """return list of (start,end) spans in s that are translatable."""
    spans=[]
    # scripts/styles
    blocks=[]
    for m in re.finditer(r'<script\b[^>]*>(.*?)</script>',s,re.S):blocks.append(('js',m.start(1),m.end(1)))
    for m in re.finditer(r'<style\b[^>]*>(.*?)</style>',s,re.S):blocks.append(('css',m.start(1),m.end(1)))
    blocks.sort(key=lambda x:x[1])
    def in_block(i):
        for k,a,b in blocks:
            if a<=i<b:return k
        return None
    # HTML part: text nodes
    for m in re.finditer(r'>([^<>]+)<',s):
        if in_block(m.start(1)):continue
        t=m.group(1)
        if CYR.search(t):
            for a,b in split_pieces(t):spans.append((m.start(1)+a,m.start(1)+b))
    # attributes
    for m in re.finditer(r'\s([a-zA-Z-]+)="([^"]*)"',s):
        if in_block(m.start()) :continue
        if m.group(1) in ATTRS and CYR.search(m.group(2)):
            spans.append((m.start(2),m.end(2)))
    # JS string literals
    for k,a,b in blocks:
        if k!='js':continue
        js=s[a:b]
        for m in re.finditer(r"'((?:\\.|[^'\\\n])*)'|\"((?:\\.|[^\"\\\n])*)\"|`((?:\\.|[^`\\])*)`",js):
            gi=1 if m.group(1) is not None else 2 if m.group(2) is not None else 3
            t=m.group(gi)
            if not CYR.search(t):continue
            if js_skip and js_skip(js,m.start()):continue
            base=a+m.start(gi)
            for x,y in split_pieces(t):spans.append((base+x,base+y))
    spans=sorted(set(spans))
    # drop nested
    out=[]
    for sp in spans:
        if out and sp[0]<out[-1][1]:continue
        out.append(sp)
    return out
def find_js_file(s):
    spans=[]
    for m in re.finditer(r"'((?:\\.|[^'\\\n])*)'|\"((?:\\.|[^\"\\\n])*)\"|`((?:\\.|[^`\\])*)`",s):
        gi=1 if m.group(1) is not None else 2 if m.group(2) is not None else 3
        t=m.group(gi)
        if not CYR.search(t):continue
        base=m.start(gi)
        for x,y in split_pieces(t):spans.append((base+x,base+y))
    return spans
