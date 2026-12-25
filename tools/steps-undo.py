# 減らし目を描いて、案で列を空け、また元の記号に戻した時に、図が元と同じになるかを見る。
#   python3 tools/steps-undo.py 種 本数
# 編み地は、表目、裏目、ガーター、2目ゴム、ねじりゴム、ゴムの上の表目、交差のある図
import atexit,os,random,sys,subprocess,tempfile,shutil,re
seed=int(sys.argv[1]); n=int(sys.argv[2]); random.seed(seed); W=20;H=7
def pat(name,r,c):
    k,p='Knit','Purl'
    if name=='plain': return k
    if name=='purl': return p
    if name=='garter': return p if r%2==0 else k
    rib=k if (c-1)%4<2 else p
    if name=='rib': return rib
    if name=='twist': return 'TwistedKnit' if rib==k and r%2==1 else rib
    if name=='hem': return rib if r<=3 else k
    if name=='gutter': return p if c in(1,2,7,8,13,14,19,20) else k
d=tempfile.mkdtemp()
# 残った exact を止めてから、写しを消す
@atexit.register
def done(): subprocess.run('exact close',shell=True,cwd=d,capture_output=True); shutil.rmtree(d)
src=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for x in ('chart','modules'): shutil.copytree(f'{src}/app/{x}',f'{d}/{x}')
for x in ('app.json','app.forma'): shutil.copy(f'{src}/app/{x}',d)
names=['plain','purl','garter','rib','twist','hem','gutter']
tests=[]
for t in range(n):
    nm=names[t%len(names)]; r=random.randint(3,6); m=random.randint(1,4)
    base=[[pat(nm,rr,c) for c in range(1,W+1)] for rr in range(2,H+1)]
    cols=sorted(random.sample(range(3,W-2,random.choice([1,2,3])),m))
    dec=[]
    for c in cols:
        s=base[r-2][c-1]; dec.append((c,random.choice(['P2tog','Ssp'] if 'Purl' in s else ['K2tog','Ssk']),s))
    cable = nm=='gutter' and random.random()<.7
    cr=random.choice([x for x in range(3,H+1) if x!=r]) if cable else 0
    tests.append((t,nm,r,dec,cr))
open(d+'/app.contract','w').write('''use { Symbol } from "./chart/symbol.contract"
use { Row, addRow, castOn, notices, noticesAt } from "./chart/fabric.contract"
use { At, Fabric, fabricOf } from "./chart/shape.contract"
use { Edit, applied } from "./chart/edit.contract"
use { remedies } from "./chart/remedy.contract"
fn face(name: string, r: number, c: number) -> Symbol:
  let rib = (c - 1) % 4 < 2 ? Symbol.Knit : Symbol.Purl
  name == "plain" ? Symbol.Knit : name == "purl" ? Symbol.Purl : name == "garter" ? (r % 2 == 0 ? Symbol.Purl : Symbol.Knit) : name == "rib" ? rib : name == "twist" ? (rib == Symbol.Knit && r % 2 == 1 ? Symbol.TwistedKnit : rib) : name == "hem" ? (r <= 3 ? rib : Symbol.Knit) : [1, 2, 7, 8, 13, 14, 19, 20].includes(c) ? Symbol.Purl : Symbol.Knit
component App:
  state f = fabricOf([castOn(20, 1)], 1000)
  state before = ""
  state name = "plain"
  derive look = f.rows.map(r => r.stitches.map(s => s.symbol == Symbol.Purl ? "-" : s.symbol == Symbol.Knit ? "|" : s.symbol == Symbol.TwistedKnit ? "t" : s.symbol == Symbol.TwistedPurl ? "T" : "o").join("")).join(" ")
  derive first = range(f.rows.length).map(i => i + 1).find(n => !noticesAt(f.rows, n).isEmpty()) ?? 0
  action begin(kind: string):
    name = kind
    f = fabricOf([castOn(20, 1)], 1000)
  action knit:
    let below = f.rows.at(-1) ?? castOn(20, 1)
    f = fabricOf(f.rows.concat([addRow(below, range(20).map(i => face(name, f.rows.length + 1, i + 1)), f.rows.length * 1000)]), 20000)
  action cable(row: number):
    f = applied(Edit.Draw([3, 9, 15].map(c => At(row=row, column=c)), Symbol.RightCross(2, 2, false, false)), f)
  action keep:
    before = look
  action draw(row: number, column: number, symbol: Symbol):
    f = applied(Edit.Draw([At(row=row, column=column)], symbol), f)
  action fix:
    match (first == 0 ? [] : remedies(f, first).filter(r => r.name.startsWith("ここから"))).at(0):
      case some(remedy)
        f = applied(remedy.edit, f)
      case none
        name = name
  view:
    column:
      text (look == before ? "" : look) testId="bad"
      text `${notices(f.rows).length}` testId="notices"
      for k in ["plain", "purl", "garter", "rib", "twist", "hem", "gutter"] key=k:
        button k press=begin(k) testId=k
      button "knit" press=knit testId="knit"
      button "keep" press=keep testId="keep"
      button "fix" press=fix testId="fix"
      for r in [3, 4, 5, 6, 7] key=r:
        button "cable" press=cable(r) testId=`cable-${r}`
      for r in [3, 4, 5, 6] key=r:
        for c in range(20) key=c:
          button "c" press=draw(r, c + 1, Symbol.K2tog) testId=`${r}-${c + 1}-K2tog`
          button "c" press=draw(r, c + 1, Symbol.Ssk) testId=`${r}-${c + 1}-Ssk`
          button "c" press=draw(r, c + 1, Symbol.P2tog) testId=`${r}-${c + 1}-P2tog`
          button "c" press=draw(r, c + 1, Symbol.Ssp) testId=`${r}-${c + 1}-Ssp`
          button "c" press=draw(r, c + 1, Symbol.Knit) testId=`${r}-${c + 1}-Knit`
          button "c" press=draw(r, c + 1, Symbol.Purl) testId=`${r}-${c + 1}-Purl`
          button "c" press=draw(r, c + 1, Symbol.TwistedKnit) testId=`${r}-${c + 1}-TwistedKnit`
''')
out=[]
for t,nm,r,dec,cr in tests:
    L=[f'test "{seed}-{t}-{nm}-{r}-{"_".join(f"{c}{a}" for c,a,b in dec)}-cable{cr}":',f'  tap "{nm}"']+['  tap "knit"']*(H-1)
    if cr: L.append(f'  tap "cable-{cr}"')
    L.append('  tap "keep"')
    L+=[f'  tap "{r}-{c}-{a}"' for c,a,b in dec]+['  tap "fix"']*4+['  expect text "notices" == "0"']
    L+=[f'  tap "{r}-{c}-{b}"' for c,a,b in dec]+['  tap "fix"']*4+['  expect text "notices" == "0"','  expect text "bad" == ""']
    out.append('\n'.join(L))
open(d+'/app.test.contract','w').write('\n\n'.join(out)+'\n')
o=subprocess.run('timeout 100 exact test',shell=True,cwd=d,capture_output=True,text=True); o=o.stdout+o.stderr
print(re.findall(r'\d+ tests.*',o)[:1]); 
if 'refused' in o: print(o[:1200])
for m in re.finditer(r'  (\d+-\d+-\S+): expected text "(\w+)" to be "[^"]*", got Some\("(.*?)"\)',o): print(m[1],m[2],m[3])
