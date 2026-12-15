"""Bundle the existing frontend into a dependency-free Sites Worker."""
import base64, hashlib, json, pathlib, re, shutil, io
from fontTools import subset
from fontTools.ttLib import TTFont
from PIL import Image
root=pathlib.Path(__file__).resolve().parents[1]
assets={}
for path in sorted((root/'web').rglob('*')):
    if not path.is_file(): continue
    data=path.read_bytes()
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
target.write_text(template+'\nconst assets = '+json.dumps(assets,separators=(',',':'))+';\n')
if (root/'.openai/hosting.json').is_file():
    (root/'dist/.openai').mkdir(exist_ok=True)
    shutil.copyfile(root/'.openai/hosting.json',root/'dist/.openai/hosting.json')
