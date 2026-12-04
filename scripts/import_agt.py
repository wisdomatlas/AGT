from pathlib import Path
import argparse, sqlite3, json, re, hashlib, unicodedata
import fitz

def norm(s):
    return ''.join(x for x in unicodedata.normalize('NFKD',s.casefold().replace('ı','i')) if x.isalnum())
def main():
    p=argparse.ArgumentParser(); p.add_argument('--source',type=Path,default=Path('.')); p.add_argument('--output',type=Path,default=Path('.')); a=p.parse_args()
    root=a.output
    for folder in ['database','reports','public/covers']: (root/folder).mkdir(parents=True,exist_ok=True)
    files=[]
    for n in range(1,5):
        matches=[f for f in a.source.glob('*.pdf') if norm(f.stem).startswith('asringetirdigitereddutler'+str(n))]
        if len(matches)!=1: raise SystemExit(f'Cilt {n}: tek PDF gerekli: {matches}')
        files.append(matches[0])
    tmp=root/'database/agt.tmp.sqlite'; tmp.unlink(missing_ok=True)
    c=sqlite3.connect(tmp)
    c.executescript('''CREATE TABLE books(id INTEGER PRIMARY KEY,filename TEXT,pages INTEGER,sha256 TEXT); CREATE TABLE pages(book_id INTEGER,pdf_page INTEGER,printed_page INTEGER,raw_text TEXT,clean_text TEXT,PRIMARY KEY(book_id,pdf_page)); CREATE TABLE sections(id TEXT PRIMARY KEY,book_id INTEGER,level INTEGER,title TEXT,start_page INTEGER,end_page INTEGER,parent_id TEXT,kind TEXT,body TEXT); CREATE TABLE questions(section_id TEXT PRIMARY KEY,number INTEGER);''')
    report=[]
    try:
        for n,f in enumerate(files,1):
            with fitz.open(f) as d:
                toc=d.get_toc(); texts=[]; rawtexts=[]; review=[]
                c.execute('INSERT INTO books VALUES(?,?,?,?)',(n,f.name,len(d),hashlib.sha256(f.read_bytes()).hexdigest()))
                for i,page in enumerate(d,1):
                    raw=page.get_text(); rawtexts.append(raw)
                    lines=raw.splitlines(); clean='\n'.join(l for l in lines if not re.fullmatch(r'\s*(?:\d+\s*)?Asrın Getirdiği Tereddütler\s*-\s*\d+(?:\s+\d+)?\s*',l) and not (l.strip()==str(i-1) and i>11)).strip()
                    texts.append(clean); c.execute('INSERT INTO pages VALUES(?,?,?,?,?)',(n,i,i-1 if i>=2 else None,raw,clean))
                front='\n'.join(rawtexts[5:9]); ends=[]
                for label in ['Karma İndeks','Kaynakların Tespitinde Faydalanılan Eserler']:
                    m=re.search(re.escape(label)+r'\s*\.+\s*(\d+)',front)
                    if not m: raise ValueError(f'Cilt {n}: {label} bulunamadı')
                    ends.append(int(m.group(1))+1)
                assert len(toc)==[35,35,36,36][n-1]
                entries=[(title,start,'front' if j<2 else 'preface' if j==2 else 'question') for j,(_,title,start) in enumerate(toc)]
                entries.extend(zip(['Karma İndeks','Kaynakların Tespitinde Faydalanılan Eserler'],ends,['index','sources']))
                assert all(1<=e[1]<=len(d) for e in entries) and all(x[1]<y[1] for x,y in zip(entries,entries[1:]))
                counts={}
                for j,(title,start,kind) in enumerate(entries):
                    end=entries[j+1][1]-1 if j+1<len(entries) else len(d)
                    sid=f'agt-{n}-{j+1:03}'
                    if kind=='question':
                        # Match the actual heading lines against the bookmark, ignoring spacing.
                        lines=rawtexts[start-1].splitlines(); target=norm(title); found=False
                        for k in range(1,min(15,len(lines))+1):
                            candidate=' '.join(lines[:k]).strip()
                            if norm(candidate)==target:
                                title=candidate; found=True; break
                        if not found: review.append({'id':sid,'page':start,'issue':'heading_needs_review'})
                        c.execute('INSERT INTO questions VALUES(?,?)',(sid,j-2))
                    body='\n\n'.join(texts[start-1:end]) if kind!='front' else ''
                    c.execute('INSERT INTO sections VALUES(?,?,?,?,?,?,?,?,?)',(sid,n,1,title,start,end,None,kind,body)); counts[kind]=counts.get(kind,0)+1
                d[0].get_pixmap(matrix=fitz.Matrix(1.2,1.2),alpha=False).save(root/f'public/covers/{n}.png')
                report.append({'volume':n,'pages':len(d),'types':counts,'index_pdf_page':ends[0],'sources_pdf_page':ends[1],'empty_pages':sum(not t.strip() for t in rawtexts),'review':review})
        c.commit(); assert c.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
        assert c.execute('SELECT count(*) FROM questions').fetchone()[0]==130
    finally: c.close()
    tmp.replace(root/'database/agt.sqlite')
    (root/'reports/import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps([{**r,'review':len(r['review'])} for r in report],ensure_ascii=False,indent=2)); print('OK: 130 questions; SQLite integrity_check passed')
if __name__=='__main__': main()
