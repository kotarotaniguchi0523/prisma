# steps-*.py が使う、確かめる用のアプリの置き場所
import atexit,os,re,shutil,subprocess,sys,tempfile

# app/chart などを写した、使い終わったら消えるフォルダー
def folder():
    d=tempfile.mkdtemp()
    # 残った exact を止めてから、写しを消す
    @atexit.register
    def done(): subprocess.run(['exact','close'],cwd=d,capture_output=True); shutil.rmtree(d)
    app=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'app')
    for x in ('chart','modules'): shutil.copytree(f'{app}/{x}',f'{d}/{x}')
    for x in ('app.json','app.forma'): shutil.copy(f'{app}/{x}',d)
    return d

# テストを走らせ、本数を書いて、答えを返す。組み立てられない時と、途中で断られた時は、その理由も書く
def exact_test(d):
    run=subprocess.run(['exact','test'],cwd=d,capture_output=True,text=True,timeout=100); output=run.stdout+run.stderr
    counts=re.findall(r'^\d+ tests.*',output,re.M); print(counts[:1])
    if not counts or 'unknown' in counts[0] or 'refused' in output: print(output[:3000])
    return output
# 確かめられなかった物があると、「0 failed」の後に続きが付く
def finish(output): sys.exit(0 if re.search(r'^\d+ tests, 0 failed$',output,re.M) else 1)
