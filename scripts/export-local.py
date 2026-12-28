"""Export the original Replay Companion SQLite databases without changing them."""
import argparse, json, sqlite3
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[2]/'replay-companion')
p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'.local-import'/'workspace.ndjson')
a=p.parse_args()
a.output.parent.mkdir(parents=True,exist_ok=True)
def write(f,kind,data):
    f.write(json.dumps({'type':kind,'data':data},ensure_ascii=False,separators=(',',':'))+'\n')
with a.output.open('w',encoding='utf-8',newline='\n') as f:
    for filename in ('system.sqlite3','journal.sqlite3','gold-history.sqlite3'):
        source=(a.source/filename).resolve()
        if not source.exists():
            print('Skipped missing',filename)
            continue
        with sqlite3.connect(source.as_uri()+'?mode=ro',uri=True) as db:
            db.execute('BEGIN')
            db.row_factory=sqlite3.Row
            if filename=='system.sqlite3':
                for r in db.execute('SELECT * FROM records'):
                    write(f,'record',{**dict(r),'data':json.loads(r['data'])})
            elif filename=='journal.sqlite3':
                for r in db.execute('SELECT * FROM trades'):
                    write(f,'trade',{**json.loads(r['data']),'id':r['id']})
            else:
                for r in db.execute('SELECT * FROM bars'):
                    write(f,'candle',dict(r))
                for r in db.execute('SELECT * FROM days'):
                    write(f,'day',dict(r))
print('Exported to',a.output)
