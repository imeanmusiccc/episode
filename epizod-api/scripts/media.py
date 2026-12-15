"""Restore the media snapshot locally without downloading any third-party files."""
from hashlib import sha256
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import json

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "media/manifest.json").read_text())
count = 0
for item in manifest:
    name = PurePosixPath(item["path"])
    if str(name.parent) != "media" or name.suffix != ".zip":
        raise RuntimeError(f"Unknown package {name}")
    package = root / name
    if sha256(package.read_bytes()).hexdigest() != item["sha256"]:
        raise RuntimeError(f"Checksum mismatch for {name}")
    with ZipFile(package) as archive:
        if len(archive.infolist()) != item["count"]:
            raise RuntimeError(f"Unexpected number of files in {name}")
        for member in archive.infolist():
            dest = (root / member.filename).resolve()
            if dest.parent not in (root/"dist/client/art",root/"dist/client/thumbs",root/"web/img",root/"web"):
                raise RuntimeError(f"Unexpected file {member.filename}")
            if dest.suffix not in (".ttf", ".jpg", ".png", ".webp"):
                raise RuntimeError(f"Unexpected media type in {member.filename}")
            dest.parent.mkdir(parents=True, exist_ok=True)
            data = archive.read(member)
            if not dest.exists():
                dest.write_bytes(data)
            elif dest.read_bytes() != data:
                raise RuntimeError(f"Existing file differs, keep local file {dest}")
            count += 1
print(f"Verified {count} media files.")

