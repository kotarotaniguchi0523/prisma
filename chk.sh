#!/bin/bash
# exact check を ios と linux で同時に回し、エラーだけを出す
cd /root/amizu/app
for h in ios linux; do (exact check $h > /tmp/chk.$h 2>&1; true) & done; wait
for h in ios linux; do echo "== $h  warnings: $(grep -c '^warning' /tmp/chk.$h)  errors: $(grep -c '^error' /tmp/chk.$h)"; python3 - $h ${1:-12} <<'P'
import sys,re
s=open('/tmp/chk.'+sys.argv[1]).read()
for b in [x for x in re.split(r'\n\n',s) if x.startswith('error')][:int(sys.argv[2])]:
    print('\n'.join(l[:300] for l in b.split('\n')[1:] if not l.strip().startswith(('doc','expected','fix'))))
P
done
