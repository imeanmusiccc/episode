"""Bundle the existing frontend into a dependency-free Sites Worker."""
import base64, hashlib, json, pathlib, re, shutil, io
from fontTools import subset
from fontTools.ttLib import TTFont
from PIL import Image
root=pathlib.Path(__file__).resolve().parents[1]
import sys
sys.dont_write_bytecode=True
from locale_ui import exclude,translate
def compact(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':'))
translations=json.loads((root/'scripts/english.json').read_text())
catalog=root/'catalog'
snapshot=[r for f in sorted(catalog.glob('tv*.json')) for r in json.loads(f.read_text())]
assert len(snapshot)==len({r[0] for r in snapshot})>=3850
featured=[r for f in sorted(catalog.glob('featured-*.json')) for r in json.loads(f.read_text())]
assert len({r['i'] for r in featured})==len(featured) and any(r['i']=='tt23649128' for r in featured)
assets={}
for path in sorted((root/'web').rglob('*')):
    if not path.is_file(): continue
    if path.parent.name=="img" and re.fullmatch(r'tt\d+\.webp',path.name): continue
    data=path.read_bytes()
    if path.name=='expansion.js':
        data=(data.decode().replace('/*CATALOG*/ []',compact(snapshot))
              .replace('/*FEATURED*/ []',compact(featured))
              .replace('/*LOS_ANGELES*/ null',(catalog/'la.json').read_text().strip())
              .replace('/*LEGACY*/ {}',(catalog/'legacy.json').read_text().strip())).encode()
    if path.suffix=='.webp':
        image=Image.open(io.BytesIO(data)).convert('RGB')
        hero=path.stem in {'tt8014982b','tt18224594b','tt14452776b','tt11280740b'}
        image.thumbnail((1440,810) if hero else (600,338) if path.stem.endswith('b') else (270,405))
        stream=io.BytesIO()
        image.save(stream,'WEBP',quality=82 if hero else 61,method=4)
        data=stream.getvalue()
    if path.suffix=='.ttf':
        font=TTFont(path); tool=subset.Subsetter()
        tool.populate(unicodes=list(range(32,384))+list(range(0x400,0x530))+list(range(0x2000,0x2070)))
        tool.subset(font); stream=io.BytesIO(); font.save(stream); data=stream.getvalue()
    assets['/'+str(path.relative_to(root/'web'))]=base64.b64encode(data).decode()
# Keep the separate authoring files, but load one versioned JS file and one
# stylesheet in production. A stale HTML response cannot omit a new dependency.
def read_asset(key):
    return base64.b64decode(assets[key])

def set_asset(key, data):
    assets[key] = base64.b64encode(data).decode()

def versioned(key):
    return key + "?v=" + hashlib.sha256(read_asset(key)).hexdigest()[:16]

html = read_asset("/index.html").decode()
scripts = r'<script defer src="/?([^"]+\.js)"></script>'
styles = r'<link rel="stylesheet" href="/?([^"]+\.css)"\s*/?>'
for pattern, name, separator, replacement in [
    (scripts, "/epizod.js", b"\n;\n", '<script defer src="{}"></script>'),
    (styles, "/epizod.css", b"\n", '<link rel="stylesheet" href="{}" />'),
]:
    paths = ["/" + path for path in re.findall(pattern, html)]
    if not paths or len(paths) != len(set(paths)):
        raise ValueError(f"Check linked files for {name}")
    if name.endswith(".js"):
        sources=[read_asset(p).decode() for p in paths]
        localized={i:translate(s,translations) for i,s in enumerate(sources) if paths[i][1:] not in exclude and translate(s,translations)!=s}
    set_asset(name, separator.join(read_asset(path) for path in paths))
    html = re.sub(pattern, replacement.format(versioned(name)), html, count=1)
    html = re.sub(pattern, "", html)
    if name.endswith(".js"):
        # Older cached index pages also finish by requesting app.js.
        # The worker maps that path to the full bundle for them.
        for path in paths:
            set_asset(path, b"/* now included in app.js */")
set_asset("/index.html", re.sub(r"\n( +\n)+", "\n", html).encode())
for page, files in [
    ("/access.html", ["/access.js", "/entrance.css"]),
    ("/mail.html", ["/mail.js", "/style.css", "/studio.css"]),
]:
    html = read_asset(page).decode()
    for key in files:
        html = html.replace('"' + key + '"', '"' + versioned(key) + '"')
    set_asset(page, html.encode())

template=(root/'web/artwork.js').read_text()+(root/'server/artwork.mjs').read_text()+(root/'server/brevo.mjs').read_text()+(root/'server/mail.mjs').read_text()+(root/'server/auth.mjs').read_text()+(root/'server/profile.mjs').read_text()+(root/'server/community.mjs').read_text()+(root/'server/catalog.mjs').read_text()+(root/'server/social.mjs').read_text()+(root/'server/serve.mjs').read_text()
target=root/'dist/server/index.js'
target.parent.mkdir(parents=True,exist_ok=True)
# Reuse byte-identical catalog and artwork across locales without duplicating them.
english={}
set_asset('/epizod.js',b'')
for key in ['/access.js','/mail.js','/index.html','/access.html','/mail.html']:
    text=translate(read_asset(key).decode(),translations)
    if key.endswith('.html'):
        for path in ['/epizod.js','/access.js','/mail.js']:
            if path not in text:continue
            data='\n;\n'.join(localized.get(i,v) for i,v in enumerate(sources)).encode() if path=='/epizod.js' else base64.b64decode(english[path])
            text=re.sub(re.escape(path)+r'\?v=[0-9a-f]+',path+'?v='+hashlib.sha256(data).hexdigest()[:16],text)
    english[key]=base64.b64encode(text.encode()).decode()
target.write_text(template+'\nconst assets = '+compact(assets)+';\nconst sources = '+compact(sources)+';\nconst localized = '+compact(localized)+';\nconst englishAssets = '+compact(english)+';\n')
if (root/'.openai/hosting.json').is_file():
    (root/'dist/.openai').mkdir(exist_ok=True)
    shutil.copyfile(root/'.openai/hosting.json',root/'dist/.openai/hosting.json')
