"""Build the Cloudflare Pages site and the matching unpacked Chrome package."""
from pathlib import Path
import json
import shutil
import sys
import zipfile

root=Path(__file__).resolve().parents[1]
src=root/'extensions'/'chrome'
dist=root/'dist'
manifest=json.loads((src/'manifest.json').read_text(encoding='utf-8'))
version=manifest['version']
assert version==json.loads((root/'package.json').read_text())['version']

def pack(path,folder,files):
    with zipfile.ZipFile(path,'w') as archive:
        for f in sorted(files):
            if f.is_file() and not f.is_symlink() and f.name!='.DS_Store' and '__pycache__' not in f.parts and 'node_modules' not in f.parts:
                info=zipfile.ZipInfo(f.relative_to(folder).as_posix(),(2026,12,20,0,0,0))
                info.external_attr=0o100644<<16
                archive.writestr(info,f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None

if dist.exists():
    shutil.rmtree(dist)
shutil.copytree(root/'web',dist)
shutil.copytree(src/'assets',dist/'assets')
for filename in ('core.js','app.js','icons.js','styles.css'):
    shutil.copyfile(src/filename,dist/filename)
html=(src/'index.html').read_text(encoding='utf-8')
html=html.replace('class="index"','class="index portal"').replace('<head>','<head><meta name="social-clipper" content="portal-v1"><meta name="robots" content="noindex">')
for f in ('capture','manager'):
    html=html.replace('<script src="'+f+'.js"></script>','')
(dist/'workspace.html').write_text(html,encoding='utf-8')
chrome=dist/f'SocialClipper-{version}-Chrome.zip'
pack(chrome,src,src.rglob('*'))
assert chrome.name in (dist/'index.html').read_text()
print(f'Built Cloudflare Pages website in dist/ and {chrome.name}')
if '--package' in sys.argv:
    out=root/'artifacts'
    out.mkdir(exist_ok=True)
    name='LKNZMZD-SocialClipper-'+version
    shutil.copyfile(chrome,out/(name+'-Chrome.zip'))
    pack(out/(name+'-Cloudflare.zip'),dist,dist.rglob('*'))
    files=[root/f for f in ('.gitignore','README.md','PRIVACY.md','package.json')]
    files+=[f for d in ('docs','web','scripts','extensions','tests') for f in (root/d).rglob('*')]
    pack(out/(name+'-Source.zip'),root,files)
    shutil.copyfile(root/'docs'/'cloudflare.html',out/(name+'-Cloudflare-Guide.html'))
