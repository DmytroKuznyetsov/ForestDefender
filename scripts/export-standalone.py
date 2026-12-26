"""Export the real game as one offline HTML file without changing its mechanics."""
import base64
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
public = root / 'public'
html = (public / 'index.html').read_text()
css = (public / 'src/style.css').read_text()
icon = base64.b64encode((public / 'favicon.svg').read_bytes()).decode()
html = html.replace('./favicon.svg', 'data:image/svg+xml;base64,' + icon)
modules = []
for name in ['storage', 'combat', 'battle-animation', 'entrance', 'snakes', 'platform', 'progress', 'moss', 'passages', 'renderer', 'main']:
    source = (public / f'src/{name}.js').read_text()
    source = re.sub(r'^import .*?;\s*', '', source, flags=re.MULTILINE)
    source = re.sub(r'\bexport (?=(?:function|const|let|class)\b)', '', source)
    if name == 'main':
        start = "const response=await fetch(new URL('../data/game.json',import.meta.url));if(!response.ok)throw Error('config');config=await response.json();"
        if start not in source:
            raise RuntimeError('Update exporter for changed game configuration loader')
        source = source.replace(start, 'config=' + (public / 'data/game.json').read_text().strip() + ';')
    modules.append(source)
script = '\n\n'.join(modules).replace('</script', '<\\/script')
html = html.replace('<link rel="stylesheet" href="./src/style.css">', '<style>\n' + css + '\n</style>')
html = html.replace('<script src="./src/boot.js" defer></script>', '<script type="module">\n' + script + '\n</script>')
(root / 'ForestDefender.html').write_text(html)
print('Exported ForestDefender.html')
