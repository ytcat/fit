"""Generate same-origin, versioned cache inputs from the shipped app shell."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parent.parent
html=(root/'index.html').read_text()
urls=['./index.html','./fight-iq-content.json','./adventure/free-walk/lion-motion.json?v=20261214PATCH22243']
urls+=re.findall(r'(?:src|href)=[\"\'](\./[^\"\']+)[\"\']',html)
urls+=re.findall(r"(?:fetch|required)\('(\./assets/models/[^']+)'",html)
# the same skins packed (surface-pack.js), which is what the page asks for wherever gzip can be unpacked
urls+=re.findall(r"'(\./assets/models/[\w-]+\.bin\.gz[^']*)'",(root/'surface-pack.js').read_text())
urls += ['./'+str(p.relative_to(root))+'?v=79' for p in sorted((root/'assets/audio').glob('*.wav'))]
urls += ['./'+str(p.relative_to(root)) for ext in ('opus','m4a') for p in sorted((root/'assets/audio/approved').glob('*.'+ext))]
urls += ['./assets/club/lion.svg','./assets/club/rabbit.svg','./assets/brand/logo-gloves.svg?v=2026111101','./assets/brand/logo-square.svg?v=2026112304']
urls+=['./'+str(p.relative_to(root))+'?v=2026111130' for p in sorted((root/'assets/shop').glob('*.webp'))]
urls+=['./assets/venues/'+name+'.png?v=2026110905' for name in ['default','neon_strip','harbor_dome','street','boxing_club','underground','docks','regional','championship']]
# authored character heads (< 1 MB each, unlike the ~19 MB street models): offline play keeps them; same URL as the page requests
urls+=['./assets/characters/fang/fang-head.glb?v=2026112402','./assets/characters/hazel/hazel-head.glb?v=2026112502','./assets/characters/bruno/bruno-head.glb?v=2026112604','./assets/characters/brick/brick-head.glb?v=20261130brick1']
# The full Market cast is fetched only at its scene; use the stock cast on a cold offline visit.
urls+=['./assets/characters/rourke/rourke-fit.bin.gz?v=2026120303','./assets/adventure/delivery/lion-stocktake-cartons.webp','./assets/adventure/champion-gallery.webp?v=20261201ChampionGallery1','./assets/adventure/kai-roo-campaign.webp?v=20261201Kai1']
# Compact Blender-baked Fair controls use the same URLs as the game UI.
urls+=['./assets/adventure/fair-controls/boxing-back.webp','./assets/adventure/fair-controls/boxing-power.webp','./assets/fair/high-striker-medallion.webp']
# Approved stalls are part of the optional offline pack. Larger city assets stay on-demand.
urls+=['./'+str(p.relative_to(root)) for p in sorted((root/'assets/street/city-review/market-stalls-v1').glob('*.glb'))]
urls+=['./assets/adventure/dock-weathered-pine.webp']
# The Blender route destination marker is also for offline maps.
urls+=['./assets/ui/route-destination.webp']
urls+=['./assets/brand/first-menu-option-3.png?v=20261212plainhome1']
# First frame of the approved Home clip, even when video is unavailable offline.
urls+=['./assets/brand/menu-lion-owner-poster.jpg','./assets/brand/menu-lion-owner-fallback.webp']
# The Docks crew atlas (dock-crew.js): same URL as the page requests.
urls+=['./assets/dock-crew/crew.webp?v=20261209FLOW']
urls+=['./'+str(p.relative_to(root))+'?v=20261209TOWN' for p in sorted((root/'assets/town-crew').glob('*.webp'))]
# The approved Blender notebook remains available during offline play.
urls+=['./'+str(p.relative_to(root))+('?v=22238father1' if p.name.startswith('father-letter-') else '?v=22237book3' if p.name.startswith(('notebook-cover-', 'notebook-hinge-', 'notebook-icon-')) else '?v=22237book2') for p in sorted((root/'assets/adventure/journal').glob('*.webp'))]
# The clue journal: the things stuck to its pages (clue-journal.js, V) and its handwriting.
urls+=['./'+str(p.relative_to(root))+'?v=20261225J1' for p in sorted((root/'assets/adventure/journal/clues').glob('*.webp'))]
urls+=['./'+str(p.relative_to(root)) for p in sorted((root/'assets/fonts').glob('*.woff2'))]
# The two 3D mini-games of Chapter 2 (adventure/minigames/host.js fetches them when they are played): every file with the mark it is asked for with.
import re as _re
_host=(root/'adventure/minigames/host.js').read_text();_mark=_re.search(r"cast-body\.js(\?v=\w+)",_host).group(1)
urls+=[u for u in _re.findall(r"'(\./(?:adventure|assets)/[^'`$]+\.\w+(?:\?v=\w+)?)'",_host)]
urls+=['./'+str(p.relative_to(root))+_mark for p in sorted((root/'assets/models/cast').rglob('*')) if p.is_file()]
urls=list(dict.fromkeys(urls))
for url in urls:
    if not (root/url.split('?')[0]).is_file():
        raise SystemExit('Missing offline asset: '+url)
(root/'offline-manifest.json').write_text(json.dumps({'version':'v22265-20261225DEV22265','urls':urls},indent=2)+'\n')
print(len(urls),'offline assets',sum((root/x.split('?')[0]).stat().st_size for x in urls),'bytes')
