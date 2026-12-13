"""Publish each release under a content-addressed URL to avoid stale modules."""
from hashlib import sha256
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[1]
source = root / 'public'
output = root / '_site'
digest = sha256()
for path in sorted(source.rglob('*')):
    if path.is_file():
        digest.update(path.relative_to(source).as_posix().encode())
        digest.update(b'\0')
        digest.update(path.read_bytes())
        digest.update(b'\0')
version = digest.hexdigest()[:16]
if output.exists():
    shutil.rmtree(output)
release = output / 'releases' / version
shutil.copytree(source, release)
html = (source / 'index.html').read_text()
for asset in ('src/style.css', 'src/boot.js', 'favicon.svg'):
    original = f'./{asset}'
    if original not in html:
        raise RuntimeError(f'Missing entry asset: {original}')
    html = html.replace(original, f'./releases/{version}/{asset}')
html = html.replace('<html ', f'<html data-build="{version}" ', 1)
(output / 'index.html').write_text(html)
(output / '.nojekyll').touch()
print(f'Prepared Pages release {version}')
