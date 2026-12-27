# steps-random.py と steps-undo.py が使う、確かめる用のアプリの置き場所
import atexit,os,re,shutil,subprocess,tempfile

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

def exact_test(d):
    run=subprocess.run(['exact','test'],cwd=d,capture_output=True,text=True,timeout=100)
    return run.stdout+run.stderr

# 確かめられなかった物があると、「0 failed」の後に続きが付く
def all_passed(output): return re.search(r'^\d+ tests, 0 failed$',output,re.M) is not None
