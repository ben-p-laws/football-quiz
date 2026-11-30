import re,sys
L=open(sys.argv[1]).read().splitlines()
def sc(s):
    m=re.search(r'\b(\d+) (UP|DN)\b',s)
    if m: return int(m[1])*(1 if m[2]=='UP' else -1)
    return 0 if ' AS ' in s else None
def hole(s):
    m=re.search(r'Hole (\d+)',s); return m and m[1]
rnd='';bad=0;n=0
for i,l in enumerate(L):
    m=re.match(r'(round\d) tick',l)
    if m: rnd=m[1]
    if l.startswith('  A hud:') and i+1<len(L) and L[i+1].startswith('  B hud:'):
        a,b=l,L[i+1]
        if hole(a) and hole(a)==hole(b) and sc(a) is not None and sc(b) is not None:
            n+=1
            if sc(a)!=-sc(b): bad+=1; print('MISMATCH',rnd,a[:90],'|',b[:90])
print(sys.argv[1],'compared',n,'same-hole ticks, mismatches',bad)
