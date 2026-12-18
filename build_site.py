"""Bundle the public files only. Keep game builds and local working files out."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED

root = Path(__file__).resolve().parent
pages = ['index.html', 'wallpaper.html', 'app.js', 'space.js', 'worlds.js', 'data.js', 'links.js', 'style.css', 'atlas.css', 'CREDITS.txt']
assets = [
    'identity.png', 'SourceHanSerifCN-Regular.otf', 'SourceHanSerif-LICENSE.txt',
    'milkyway.js', 'levels.js', 'unarrived-light.mp3',
    'island/poster.png', 'island/trailer.mp4', 'lion/trailer.mp4',
    *(f'island/shot-{i}.jpg' for i in range(1, 5)),
    'lion/poster.png',
    *(f'lion/shot-{i}.jpg' for i in range(1, 7)),
    'refrain/selection.png', 'refrain/preview_combat.jpg',
    'refrain/preview_gameplay.jpg', 'refrain/preview_upgrade.jpg',
]
files = pages + ['assets/' + asset for asset in assets]
draft = root / 'portfolio.tmp.zip'
with ZipFile(draft, 'w') as z:
    for name in files:
        method = ZIP_DEFLATED if name.endswith(('.js', '.html', '.css', '.otf')) else ZIP_STORED
        z.write(root / name, name, compress_type=method)

with ZipFile(draft) as z:
    if z.testzip() is not None or sorted(z.namelist()) != sorted(files):
        raise ValueError('Archive verification failed')
    if any(name.startswith('downloads/') or name.endswith(('.zip', '.exe', '.webm', '.mov')) for name in z.namelist()):
        raise ValueError('Unexpected game or video file in web build')

archive = root / 'portfolio.zip'
draft.replace(archive)
print(f'{archive.name}   {len(files)} files   {archive.stat().st_size/1_000_000:.2f} MB')
