"""Read-only repository risk screening. Never print content or potentially personal filenames."""
import re, subprocess, pathlib, hashlib, zipfile, shutil, xml.etree.ElementTree as ET
files=subprocess.check_output(["git","ls-files","-z"]).decode("utf-8","replace").split("\0")
patterns=[re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),re.compile(rb"(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_\-]{25,}")]
name_pattern=re.compile(r"(?i)(?:^|[/_. -])(?:\.env|credentials|secrets?|private[-_]?key|id_rsa)(?:$|[/_. -])|真實個案|個案名冊|身分證|薪資明細|印章原檔")
text_ext={".js",".mjs",".json",".html",".css",".txt",".md",".py",".yml",".yaml",".csv",".xml",".env",".ini"}
binary_ext={".xlsx",".xlsm",".xls",".docx",".pdf",".zip",".png",".jpg",".jpeg",".webp",".ttf",".woff",".woff2"}
hits=[];binaries=0;skipped=0
office_scanned=0;pdf_scanned=0;binary_unread=0
id_codes="ABCDEFGHJKLMNPQRSTUVXYWZIO"
def valid_twid(value):
    code=10+id_codes.index(value[0])
    digits=[int(x) for x in value[1:]]
    return (code//10+(code%10)*9+sum(v*w for v,w in zip(digits,[8,7,6,5,4,3,2,1,1])))%10==0
def screen_text(data,digest):
    candidates=re.findall(r"(?<![A-Za-z0-9])[A-Z][12][0-9]{8}(?![A-Za-z0-9])",data)
    if any(valid_twid(v) for v in candidates):hits.append(("possible-ID-checksum",digest))
def screen_office(p,digest):
    with zipfile.ZipFile(p) as z:
        items=[i for i in z.infolist() if i.filename.endswith(".xml") and not i.filename.startswith(("xl/styles","xl/theme","word/theme","word/fontTable"))]
        if sum(i.file_size for i in items)>40*1024*1024:raise ValueError("too much XML")
        for item in items:
            root=ET.fromstring(z.read(item))
            text=" ".join(root.itertext())
            screen_text(text,digest)

for name in files:
    if not name: continue
    p=pathlib.Path(name)
    if not p.is_file():continue
    digest=hashlib.sha256(name.encode()).hexdigest()[:12]
    if name_pattern.search(name):hits.append(("filename",digest))
    if p.suffix.lower() in binary_ext:
        binaries+=1
        try:
            if p.suffix.lower() in {".xlsx",".xlsm",".docx"}:
                screen_office(p,digest);office_scanned+=1
            elif p.suffix.lower()==".pdf" and shutil.which("pdftotext"):
                result=subprocess.run(["pdftotext","-layout",str(p),"-"],capture_output=True,timeout=30,check=True)
                screen_text(result.stdout.decode("utf-8","replace"),digest);pdf_scanned+=1
            else:binary_unread+=1
        except Exception:binary_unread+=1
    if p.suffix.lower() not in text_ext:continue
    if p.stat().st_size>5*1024*1024:skipped+=1;continue
    data=p.read_bytes()
    # Skip this scanner itself, which contains pattern literals, not actual credentials.
    if name=="tools/audit_public_repo.py":continue
    if any(pat.search(data) for pat in patterns):hits.append(("credential-pattern",digest))
    # Screen human-authored textual sources; avoid minified vendors and font/program tables.
    if p.suffix.lower() in {".html",".csv",".txt",".md",".json",".xml"} and not any(x in name for x in ("/vendor/","THIRD_PARTY","LICENSE","template.json")):screen_text(data.decode("utf-8","replace"),digest)
print(f"Tracked files: {len([f for f in files if f])}; potential filename/credential flags: {len(hits)}; binary assets requiring human review: {binaries}; large text files skipped: {skipped}")
print(f"Office files XML screened: {office_scanned}; PDFs text screened: {pdf_scanned}; other/unreadable binaries: {binary_unread}")
for category,digest in sorted(set(hits)):print(f"Review candidate: {category}, path hash {digest}")
print("Heuristic only; checksum hits may be fictional examples. Names, addresses, scanned images, embedded binaries and historical commits require separate authorized review. No file contents or personal values printed.")
