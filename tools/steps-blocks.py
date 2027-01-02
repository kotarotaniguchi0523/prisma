# 囲んだ所の移す、写す、くり返す、反転と、段の出し入れをでたらめに続け、マスを並べただけの別の計算と、同じ図になるかを見る。
#   python3 tools/steps-blocks.py 種 本数
# くり返した模様は、1か所を直すと全部が直る。段を足しても消しても、どの模様も同じ中身のままになるはず。
# 1本ごとに、開き直した後、全部取り消した後、全部やり直した後が、元と同じかも見る
import random,sys,re
from steps_app import exact_test,finish,folder
seed=int(sys.argv[1]); n=int(sys.argv[2]); random.seed(seed); W,H,STEPS=9,9,14
K,P,T,A,S=SYMBOLS=['Knit','Purl','TwistedKnit','K2tog','Ssk']
MIRROR={A:S,S:A}
# app/chart/symbol.contract の codeOf と同じ
CODE={'CastOn':'co',K:'k',P:'p',T:'ktbl',A:'k2tog',S:'ssk'}

# マスは [記号, 糸, つながり]。つながりは (くり返し, 下から何段め, 右から何目) か None。段と目は1から数える
def fresh(): return [[['CastOn' if r==0 else K,1,None] for _ in range(W)] for r in range(H)]
def copied(g): return [[x[:] for x in r] for r in g]
def same(g,cells):
    links={g[r][c][2] for r,c in cells}-{None}
    return set(cells)|{(r,c) for r,row in enumerate(g) for c,x in enumerate(row) if x[2] in links}
def write(g,r,c,s,y):
    for a,b in same(g,[(r,c)]):
        if s: g[a][b][0]=s
        if y: g[a][b][1]=y
def cells(b): return [(b[0]-1+i,b[1]-1+j) for i in range(b[2]) for j in range(b[3])]
def inside(g,b): return b[0]+b[2]-1<=len(g) and b[1]+b[3]-1<=len(g[0])
def twice(g,b): links=[g[r][c][2] for r,c in cells(b) if g[r][c][2]]; return len(links)!=len(set(links))
def stamped(g,b,to,flip=False,clear=False):
    old=copied(g)
    if clear:
        for r,c in cells(b): write(g,r,c,K,1)
    for i in range(b[2]):
        for j in range(b[3]):
            s,y,_=old[b[0]-1+i][b[1]-1+(b[3]-1-j if flip else j)]
            write(g,to[0]-1+i,to[1]-1+j,MIRROR.get(s,s) if flip else s,y)
# number 段めと、同じ模様の段を、もう増えなくなるまで集める
def behind(g,number):
    rows={number-1}
    while True:
        marks={x[2][:2] for r in rows for x in g[r] if x[2]}
        more=rows|{r for r in range(len(g)) if any(x[2] and x[2][:2] in marks for x in g[r])}
        if more==rows: return sorted(rows),marks
        rows=more
def moved(x,marks,by): return (x[0],x[1]+by*sum(1 for m in marks if m[0]==x[0] and m[1]<x[1]),x[2]) if x else None

def block(rows,columns):
    h,w=random.randint(1,min(4,rows-2)),random.randint(1,4); return (random.randint(2,rows+1-h),random.randint(1,columns+1-w),h,w)
def at(b): return f'Block(row={b[0]}, column={b[1]}, rows={b[2]}, columns={b[3]})'
def step(g,repeats,done):
    # 直しの式と、直した後の図。断られるはずなら None。初めの3つは、図に中身を入れる
    kind='draw' if done<3 else random.choice(['draw','dye','clear','move','copy','flip','insert','insert','remove','remove','repeat','repeat','repeat','turn','all'])
    g=copied(g)
    if kind in('draw','dye'):
        spots={(random.randint(2,len(g)),random.randint(1,len(g[0]))) for _ in range(random.randint(1,6))}
        ats='['+', '.join(f'At(row={r}, column={c})' for r,c in sorted(spots))+']'
        if kind=='draw':
            s=random.choice(SYMBOLS)
            for r,c in spots: write(g,r-1,c-1,s,0)
            return f'Edit.Draw({ats}, Symbol.{s})',g
        y=random.randint(1,4)
        for r,c in spots: write(g,r-1,c-1,None,y)
        return f'Edit.Dye({ats}, {y})',g
    if kind=='turn': return f'Edit.TurnRow({random.randint(2,len(g))})',g
    if kind=='all':
        return 'Edit.FlipAll',[[[MIRROR.get(x[0],x[0]),x[1],mirrored(x[2],repeats)] for x in r[::-1]] for r in g]
    if kind=='insert':
        n=random.randint(1,len(g)); rows,marks=behind(g,n); out=[]
        if len(g)+len(rows)>26: return None
        for r,row in enumerate(g):
            row=[[x[0],x[1],moved(x[2],marks,1)] for x in row]; out.append(row)
            if r in rows: out.append([[K,1,(x[2][0],x[2][1]+1,x[2][2]) if x[2] else None] for x in row])
        for m in marks: repeats[m[0]][0]+=1
        return f'insertAbove({n})',out
    if kind=='remove':
        n=random.randint(2,len(g)); rows,marks=behind(g,n)
        if any(sum(1 for m in marks if m[0]==k)>=v[0] for k,v in repeats.items()):
            # 1模様の段が全部なくなるので、選んだ段だけを消し、2段以上の模様は、くり返しを外す
            loose={x[2][0] for x in g[n-1] if x[2] and repeats[x[2][0]][0]>1}; rows,marks=[n-1],set()
            for r in g:
                for x in r:
                    if x[2] and x[2][0] in loose: x[2]=None
        if len(g)-len(rows)<4: return None
        for m in marks: repeats[m[0]][0]-=1
        return f'removeAt({n})',[[[x[0],x[1],moved(x[2],marks,-1)] for x in row] for r,row in enumerate(g) if r not in rows]
    b=block(len(g),len(g[0])); to=(random.randint(1,len(g)),random.randint(1,len(g[0]))); there=(to[0],to[1],b[2],b[3])
    if kind=='clear':
        if not inside(g,b): return None
        for r,c in cells(b): write(g,r,c,K,1)
        return f'Edit.Clear({at(b)})',g
    if kind=='repeat':
        across,up=random.randint(1,3),random.randint(1,4); whole=(b[0],b[1],b[2]*up,b[3]*across); text=f'Edit.RepeatBlock({at(b)}, {across}, {up})'
        # 図の外までくり返すと、足りない段と目が先に増える。単色の段だけ、端の糸を引き継ぐ
        width=max(len(g[0]),whole[1]+whole[3]-1)
        while len(g)<whole[0]+whole[2]-1:
            g.append([[K,1,None] for _ in range(width)])
        for row in g:
            symbol=row[-1][0] if row[-1][0] in ('CastOn',P) else K
            yarn=row[-1][1] if len({x[1] for x in row})==1 else 1
            row.extend([symbol,yarn,None] for _ in range(width-len(row)))
        old=copied(g); k=max(repeats,default=0)+1; repeats[k]=[b[2],b[3]]
        for i,(r,c) in enumerate(cells(whole)):
            v,u=(i//(b[3]*across))%b[2],(i%(b[3]*across))%b[3]; g[r][c]=old[b[0]-1+v][b[1]-1+u][:2]+[(k,v+1,u+1)]
        return text,g
    if kind=='flip': text,to,there=f'Edit.FlipBlock({at(b)})',b[:2],b
    else: text=f'Edit.{kind.title()}({at(b)}, At(row={to[0]}, column={to[1]}))'
    if not inside(g,b) or not inside(g,there) or to[0]<2 or twice(g,there): return text,None
    if to==b[:2] and kind!='flip': return text,g
    stamped(g,b,to,flip=kind=='flip',clear=kind=='move')
    return text,g
def mirrored(link,repeats): return (link[0],link[1],repeats[link[0]][1]+1-link[2]) if link else None
def seen(g): return ' '.join(''.join(CODE[x[0]]+str(x[1]) for x in r) for r in g)

tests,edits=[],[]
for t in range(n):
    g=fresh(); repeats={}; L=[f'test "{seed}-{t}":']; done=0
    while done<STEPS:
        made=step(g,repeats,done)
        if not made: continue
        text,after=made; name=f'{seed}-{t}-{done}'; edits.append((name,text)); L.append(f'  tap "{name}"'); done+=1
        if after is None: L.append('  expect text "stopped" == "yes"'); continue
        g=after
        # 目が残っていない模様は、番号ごと無くなる
        live={x[2][0] for r in g for x in r if x[2]}; repeats={k:v for k,v in repeats.items() if k in live}
        L+=['  clock +60','  expect text "stopped" == ""',f'  expect text "look" == "{seen(g)}"']
    L+=['  tap "check"','  expect text "bad" == ""']
    tests.append('\n'.join(L))
d=folder()
cases=',\n'.join(f'  Case(name="{k}", edit={v})' for k,v in edits)
open(d+'/app.contract','w').write('''use { Symbol, codeOf } from "./chart/symbol.contract"
use { At, Block, Fabric } from "./chart/shape.contract"
use { Edit, Job, advanced, finished, insertAbove, refusalOf, removeAt, result, started } from "./chart/edit.contract"
use { Canvas, Version, canvasOf, edited, stepped } from "./chart/work.contract"
use { plainFabric, reopened } from "./chart/samples.contract"
type Case = { name: string, edit: Edit }
fn cases() -> Case[] = [
'''+cases+'''
]
fn lookOf(f: Fabric) -> string = f.rows.map(r => r.stitches.map(s => `${codeOf(s.symbol)}${s.yarn}`).join("")).join(" ")
fn wholeLook(f: Fabric) -> string = f.rows.map(r => `${r.side}${r.direction}${r.start}${r.gaps.length}${r.stitches.map(s => `${codeOf(s.symbol)}${s.yarn}.${s.spot.mark}.${s.spot.column}`).join(" ")}`).join("/")
component App:
  state canvas = canvasOf(1, 1, plainFabric(%d, %d))
  state refused = ""
  state job: Job? = none
  state bad = ""
  derive f = canvas.now.fabric
  action go(edit: Edit):
    let isRefused = refusalOf(f, edit) != ""
    refused = isRefused ? "yes" : ""
    if !isRefused:
      job = some(started(edit, f))
  // アプリと同じに、1こまずつ進める
  action work:
    match job:
      case some(current)
        let next = advanced(current, 0)
        if finished(next):
          job = none
          canvas = edited(canvas, Version(fabric=result(next), sketch=""))
        else:
          job = some(next)
      case none
        job = none
  task working when job != none key=job?.next ?? 0:
    every(1, work)
  action check:
    let back = undoneAll(canvas)
    let again = redoneAll(back)
    bad = wholeLook(reopened(f)) != wholeLook(f) ? "開き直すと違う" : back.now.fabric != plainFabric(%d, %d) ? "取り消しても戻らない" : again.now != canvas.now ? "やり直しても戻らない" : ""
  view:
    column:
      text refused testId="stopped"
      text lookOf(f) testId="look"
      text bad testId="bad"
      button "check" press=check testId="check"
      for c in cases() key=c.name:
        button c.name press=go(c.edit) testId=c.name
fn undoneAll(c: Canvas) -> Canvas = %sc%s
fn redoneAll(c: Canvas) -> Canvas = %sc%s
'''%(W,H,W,H,'stepped('*STEPS,', -1)'*STEPS,'stepped('*STEPS,', 1)'*STEPS))
open(d+'/app.test.contract','w').write('\n\n'.join(tests)+'\n')
o=exact_test(d)
text=dict(edits)
seen_=set()
for m in re.finditer(r'\] (\d+-\d+): (.*?)\n.*?\n  actual    (.*?) -> ',o):
    if m[1] in seen_: continue
    seen_.add(m[1]); print(m[1],m[2][:900])
    for k in re.findall(r'press ([\d-]+)',m[3]): print('    ',text[k])
finish(o)
