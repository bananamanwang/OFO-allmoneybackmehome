"""Install only verified public static files from the user's 115.12.02 migration package.
Usage: python tools/migrate_newcase.py --zip <original-export.zip>
Or download the matching public release: python tools/migrate_newcase.py
No credentials, personal records, source/ directory, or server secrets are copied.
"""
import argparse, hashlib, re, shutil, tempfile, zipfile
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit

BASE = "https://ofo-newcase-assistant.bananamanwang.chatgpt.site/"
MANIFEST = """020ef3b8c2d4974608a6eb01d6b6f0fc371a5de8e1b763050a4d04f0c4503415 71473 assets/THIRD_PARTY_NOTICES.txt
14aa7779c046ae77ee3131963373beb01ed489e1499752beb205cf87a746f53c 10667408 assets/document-font.woff
a011a499016a269eb048b8558a3eefc94bc33568ef434235943948ff24a40005 74315 assets/docx-preview.min.js
1478c6ec976a201c6388eaeae0694d78e9cfe00c5abde6a2117e15683ebfcfd0 48572 assets/field-map.js
fa683f2369786af07f5dd90a741659118f183dd69e10e9f33906b96ed2b67119 21293644 assets/fill-font-final.ttf
d8df561b9fba98e24f2e5130e40948809281bbbc55a20c412359f1a0a5eb35a6 758440 assets/fontkit.min.js
072583bdf65df31a64c42bfe9cda45f2941cbd9d7c06427a5ccd5acc81c34b39 678759 assets/home.pdf
acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e 97630 assets/jszip.min.js
c586073e60b870c1dbdd10d615e267c7f6ca38245207681e318be528c7ad5d02 26861 assets/ofo-official-logo.png
0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f 525099 assets/pdf-lib.min.js
2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685 430304 assets/pdf.min.mjs
51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1 1244253 assets/pdf.worker.min.mjs
6f3897a90f0e49d5a6d7b4873b52a1134e86bb747bd8231810ae54450100755b 534838 assets/respite.pdf
69ef761ea49e6febf3243bc083c8c38b45a8bd66dc5b16d4303e49d809115653 12583 contract-core.js
c70199fa230dae524fd45ad88cc09cff74dea25c5f2facddd6526177b30079e7 2065 demo-referral.html
e6d2e59b7b5bbb0342e0fb496dfc262decbfe4426bbb7b047aec8d467d1dc6f7 712 favicon.svg
e31c2c8607bebc0c83c4ab7aa2dc02e566c9cecd5117306021ca1603b103fa28 3137 index.html
50d526dc4209e153eb51f6783f1c8cdf31decbf9fc256d5b100e837b77bec384 34071 intake-app.js
0bd2000cfe276193c665392d1eaab1e5b581be3f59e42a2c125ba6f6f4a27ac8 8733 intake-brand.css
18303942090ebbdfdf7e7eb0eb220222b7a57956125d449dec6e8345134de4d6 4781 intake-checks.js
7adf6b0fadf4eaff171603d9deb43b00c29d9b2ef3eeea09a9ff83813cf48500 22032 intake-core.js
28aff508d087c057727e07efd6628d44f775a9788bcbec3ac9ab7cced6d1406a 3261 intake-documents.js
257f81b591e2942fc7db184174be17e8baf2f7e7b229cf0b8df761c52468e0a7 10386 intake-layout.js
e4937784ec0622e5fb40da0d45efaea5f6220c7e9a9af86d5cfc8af2bfe205e2 18772 intake.css
e31c2c8607bebc0c83c4ab7aa2dc02e566c9cecd5117306021ca1603b103fa28 3137 intake.html
d4d96f9016989388ae44d54fbc975f130ae32dfa83dc28db648d8f7a4c8fdbdb 81030 templates/basic.docx
698a95df2dd6a926e9005d8a5c10e2767fcbd4bdfa8315db02a8992376f0c2d8 17263 templates/cover.docx
727d72831108aecd1d678f33c6259e8b033300bfdc586f1f3403d735d28d88e0 17518 templates/dispatch.docx"""
ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "admin-tools" / "newcase"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", type=Path, help="Original export ZIP (recommended for exact source)")
    args = parser.parse_args()
    records = [line.split(" ", 2) for line in MANIFEST.splitlines()]
    with tempfile.TemporaryDirectory() as tmp:
        staging = Path(tmp) / "newcase"
        archive = zipfile.ZipFile(args.zip) if args.zip else None
        try:
            for sha, size, rel in records:
                size = int(size)
                if archive:
                    matches = [x for x in archive.namelist() if x.endswith("/deploy-static/" + rel)]
                    if len(matches) != 1:
                        raise ValueError("Missing or ambiguous ZIP asset: " + rel)
                    info = archive.getinfo(matches[0])
                    if info.file_size != size:
                        raise ValueError("ZIP size mismatch: " + rel)
                    data = archive.read(info)
                else:
                    remote = "intake.html" if rel == "index.html" else rel
                    req = Request(BASE + remote, headers={"User-Agent":"OFO-static-release-migration/1.0"})
                    with urlopen(req, timeout=60) as response:
                        if urlsplit(response.url).netloc != urlsplit(BASE).netloc or urlsplit(response.url).scheme != "https":
                            raise ValueError("Unexpected redirect: " + rel)
                        data = response.read(size + 1)
                if len(data) != size or hashlib.sha256(data).hexdigest() != sha:
                    raise ValueError("Asset does not match provided 115.12.02 ZIP: " + rel)
                out = staging / rel
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(data)
                print("Verified", rel)
        finally:
            if archive:
                archive.close()
        # Change only the page chrome and navigation; keep all document generation code byte-identical.
        for page in ("index.html", "intake.html"):
            p = staging / page
            s = p.read_text(encoding="utf-8")
            s = s.replace("</head>", '<link rel="icon" type="image/png" href="assets/ofo-official-logo.png"></head>', 1)
            s = re.sub(r'<nav class="ofo-platform-nav"[\s\S]*?</nav>', '<nav class="ofo-platform-nav" aria-label="行政工具平台導覽"><a href="../">平台首頁</a><a href="../../excel-checker/">算薪</a><a href="./" aria-current="page">新案</a><a href="../#billing">收費與收據</a></nav>', s, count=1)
            s = s.replace("獨立網站・不影響契約填寫助手", "行政工具平台・新案作業")
            p.write_text(s, encoding="utf-8")
        (staging / "MIGRATION-RELEASE.txt").write_text("Verified static export 115.12.02, original release 16.\nOnly navigation and official favicon updated.\n", encoding="utf-8")
        DEST.mkdir(parents=True, exist_ok=True)
        shutil.copytree(staging, DEST, dirs_exist_ok=True)
        # The old fallback is overwritten only after every file passes verification.
        print("Installed", len(records), "verified static assets into", DEST)

if __name__ == "__main__":
    main()
