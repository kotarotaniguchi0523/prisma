# 記号をでたらめに置き、注意の案（ここから何目減らす、増やす）を順に押して、注意がなくなるかを見る。
#   python3 tools/steps-random.py 種 本数 [何本めか]    3つめを書くと、その1本を1手ずつ見せる
# 開き直した後と、左右を2回反転した後が、元と同じかも見る
import atexit,random,sys,subprocess,tempfile,shutil,re,os
seed=int(sys.argv[1]); n=int(sys.argv[2]); random.seed(seed)
W,H=16,8
d=tempfile.mkdtemp()
# 残った exact を止めてから、写しを消す
@atexit.register
def done(): subprocess.run('exact close',shell=True,cwd=d,capture_output=True); shutil.rmtree(d)
src=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for x in ('chart','modules'): shutil.copytree(f'{src}/app/{x}',f'{d}/{x}')
for x in ('app.json','app.forma'): shutil.copy(f'{src}/app/{x}',d)
used={}
def draw(r,c,s):
    k=f'{r}段{c}目に{s}'; used[k]=(r,c,s); return k
tests=[]
for t in range(n):
    L=[f'test "{seed}-{t}":']
    if random.random()<.5:
        L.append(f'  tap "{draw(random.randint(3,H),random.randint(2,W-4),"RightCross(2, 2, false, false)")}"')
    shape=random.choice([[],[],['  tap "right"'],['  tap "left"'],['  tap "both"']]); L+=shape; lo,hi=(5,W-5) if shape else (2,W-2)
    if not shape and random.random()<.6:
        k=random.randint(2,5); r0=random.choice([3,5]); L.append(f'  tap "rest-{r0}-{k}"')
        if random.random()<.5: L.append(f'  tap "rest-{r0+2}-{k+2}"')
        lo,hi=2,W-9
    for k in range(5):
        r=random.randint(3,H); c=random.randint(lo,hi); s=random.choice(['K2tog','Ssk','YarnOver','YarnOver','K2tog','Cdd','Knit'])
        L.append(f'  tap "{draw(r,c,s)}"')
        L+=['  tap "fix"']*8
        L.append('  expect text "stuck" == ""'); 
    L+=['  tap "check"','  expect text "bad" == ""','  tap "flip"','  expect text "bad" == ""']
    tests.append('\n'.join(L))
cases=',\n'.join(f'  Case(name="{k}", edit=Edit.Draw([At(row={r}, column={c})], Symbol.{s}))' for k,(r,c,s) in used.items())
open(d+'/app.contract','w').write('''use { Symbol } from "./chart/symbol.contract"
use { Row, notices, noticesAt } from "./chart/fabric.contract"
use { At, Block, Fabric, Step, edgeOf, straightEdge } from "./chart/shape.contract"
use { Edit, applied } from "./chart/edit.contract"
use { remedies } from "./chart/remedy.contract"
use { plainFabric, reopened } from "./chart/samples.contract"
type Case = { name: string, edit: Edit }
fn cases() -> Case[] = [
'''+cases+'''
]
fn look(row: Row) -> string = `${row.start}:${row.kinds.join(",")}:${row.stitches.length}.${row.gaps.map(g => `${g}`).join(".")}(${sortBy(row.ledges, n => n).map(g => `${g}`).join(".")})${row.waitsRight.length}${row.waitsLeft.length}`
component App:
  state fabric = plainFabric(%d, %d)
  state stuck = ""
  state other = plainFabric(1, 1)
  state bad = ""
  derive first = range(fabric.rows.length).map(i => i + 1).find(n => !noticesAt(fabric.rows, n).isEmpty()) ?? 0
  derive offers = first == 0 ? [] : remedies(fabric, first).filter(r => r.name.startsWith("ここから"))
  action go(edit: Edit):
    fabric = applied(edit, fabric)
  action fix:
    if first > 0 && stuck == "":
      match offers.at(0):
        case some(remedy)
          fabric = applied(remedy.edit, fabric)
        case none
          stuck = `${first}段め: ${fabric.rows.map(r => look(r)).join(" ")}`
  action flip:
    other = applied(Edit.FlipAll, applied(Edit.FlipAll, fabric))
  action check:
    other = reopened(fabric)
  view:
    column:
      text (first > 0 && stuck == "" ? "" : stuck) testId="stuck"
      text (other.rows.length > 1 && other.rows.map(r => look(r)) != fabric.rows.map(r => look(r)) ? `${fabric.rows.map(r => look(r)).join(" ")} / ${other.rows.map(r => look(r)).join(" ")}` : "") testId="bad"
      text `${notices(fabric.rows).length}` testId="notices"
      text fabric.rows.map(r => look(r)).join(" ") testId="dump"
      button "fix" press=fix testId="fix"
      button "check" press=check testId="check"
      button "right" press=go(Edit.Shape(edgeOf([Step.Narrow(2, 1, 2)], 1), fabric.left, 8)) testId="right"
      button "both" press=go(Edit.Shape(edgeOf([Step.Narrow(2, 1, 2)], 1), edgeOf([Step.Narrow(2, 1, 2)], 1), 8)) testId="both"
      button "left" press=go(Edit.Shape(fabric.right, edgeOf([Step.Narrow(2, 1, 2)], 1), 8)) testId="left"
      for r in [3, 5, 7] key=r:
        for k in range(8) key=k:
          button "rest" press=go(Edit.Rest(Block(row=r, column=17 - k, rows=1, columns=k))) testId=`rest-${r}-${k}`
      button "flip" press=flip testId="flip"
      for c in cases() key=c.name:
        button c.name press=go(c.edit) testId=c.name
'''%(W,H))
open(d+'/app.test.contract','w').write('\n\n'.join(t.replace('  expect text "stuck" == ""','  expect text "stuck" == ""\n  expect text "notices" == "0"') for t in tests)+'\n')
if len(sys.argv)>3:
    t=[x for x in tests if x.startswith(f'test "{seed}-{sys.argv[3]}"')][0]
    out=[]; k=0
    for l in t.split('\n'):
        out.append(l)
        if 'tap' in l: out.append(f'  expect text "dump" == "{k}"'); k+=1
    open(d+'/app.test.contract','w').write('\n'.join(l for l in out if 'stuck' not in l)+'\n')
    o=subprocess.run('timeout 100 exact test',shell=True,cwd=d,capture_output=True,text=True); o=o.stdout+o.stderr
    taps=[l.strip() for l in t.split('\n') if 'tap' in l]; last=''
    for i,m in enumerate(re.findall(r'expected text "dump" to be "\d+", got Some\("(.*?)"\)',o)):
        if m!=last: print(taps[i],'\n    ',m)
        last=m
    sys.exit()
o=subprocess.run('timeout 100 exact test',shell=True,cwd=d,capture_output=True,text=True); o=o.stdout+o.stderr
print(re.findall(r'\d+ tests.*',o)[:1]); 
if 'refused' in o: print(o[:1500])
seen=set()
for m in re.finditer(r'  (\d+-\d+): expected text "(\w+)" to be "[^"]*", got Some\("(.*?)"\)\n.*?\n  actual    (.*?) -> ',o):
    if m[1] in seen: continue
    seen.add(m[1]); print(m[1],m[2],m[3][:420]); print('    ',re.sub(r'press fix; ','',m[4])[:330])
