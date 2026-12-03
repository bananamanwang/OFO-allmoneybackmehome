"""Read-only repository risk screening. Never print content or potentially personal filenames."""
import re, subprocess, pathlib, hashlib
files=subprocess.check_output(["git","ls-files","-z"]).decode("utf-8","replace").split("\0")
patterns=[re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),re.compile(rb"(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_\-]{25,}")]
name_pattern=re.compile(r"(?i)(?:^|[/_. -])(?:\.env|credentials|secrets?|private[-_]?key|id_rsa)(?:$|[/_. -])|真實個案|個案名冊|身分證|薪資明細|印章原檔")
text_ext={".js",".mjs",".json",".html",".css",".txt",".md",".py",".yml",".yaml",".csv",".xml",".env",".ini"}
binary_ext={".xlsx",".xlsm",".xls",".docx",".pdf",".zip",".png",".jpg",".jpeg",".webp",".ttf",".woff",".woff2"}
hits=[];binaries=0;skipped=0
for name in files:
    if not name: continue
    p=pathlib.Path(name)
    if not p.is_file():continue
    digest=hashlib.sha256(name.encode()).hexdigest()[:12]
    if name_pattern.search(name):hits.append(("filename",digest))
    if p.suffix.lower() in binary_ext:binaries+=1
    if p.suffix.lower() not in text_ext:continue
    if p.stat().st_size>5*1024*1024:skipped+=1;continue
    data=p.read_bytes()
    # Skip this scanner itself, which contains pattern literals, not actual credentials.
    if name=="tools/audit_public_repo.py":continue
    if any(pat.search(data) for pat in patterns):hits.append(("credential-pattern",digest))
print(f"Tracked files: {len([f for f in files if f])}; potential filename/credential flags: {len(hits)}; binary assets requiring human review: {binaries}; large text files skipped: {skipped}")
for category,digest in hits:print(f"Review candidate: {category}, path hash {digest}")
print("Heuristic only; does not certify absence of personal data, document metadata or historic commits. No files changed.")
