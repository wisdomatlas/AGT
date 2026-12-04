from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import xml.etree.ElementTree as ET
import sqlite3
root=Path(__file__).resolve().parents[1];out=root/'dist';base='/AGT/'
class Parser(HTMLParser):
 def handle_starttag(self,tag,attrs):
  for k,v in attrs:
   if k in ('href','src') and v and v.startswith(base):
    path=unquote(urlsplit(v).path[len(base):]);target=out/path
    if target.is_dir():target=target/'index.html'
    if not target.is_file():errors.add((str(current.relative_to(out)),v))
errors=set();pages=list(out.rglob('index.html'))
for current in pages:Parser().feed(current.read_text(encoding='utf-8'))
urls=ET.parse(out/'sitemap.xml').getroot();assert len(urls)==len(pages)
with sqlite3.connect(root/'database/agt.sqlite') as db:
 assert db.execute('pragma integrity_check').fetchone()[0]=='ok'
 assert db.execute('select count(*) from books').fetchone()[0]==4
assert (out/'.nojekyll').exists()
print(f'{len(pages)} HTML pages; {len(urls)} sitemap URLs; {len(errors)} missing local links')
for error in sorted(errors)[:30]:print(error)
assert not errors,'Missing local links (run full build including Pagefind)'
print('Release checks passed. Browser tests remain manual.')
