#!/usr/bin/env bash
# Rebuilds public/castle-kingdom/index.html from this folder's source.
# Needs esbuild (npx esbuild) and python3. Run from anywhere: bash castle-kingdom/build.sh
set -e
cd "$(dirname "$0")"
npx --yes esbuild src/main.ts --bundle --format=iife --target=es2020 --outfile=/tmp/castle-kingdom.js --log-level=warning
python3 - <<'PY'
h=open('index.html').read()
css=open('src/ui/styles.css').read()
js=open('/tmp/castle-kingdom.js').read().replace('</script','<\\/script')
# Shown if three.js fails to load from the CDN.
THREE_CHECK='if(!window.THREE){document.body.insertAdjacentHTML("beforeend","<p style=\\"position:fixed;inset:40% 0 auto;text-align:center\\">Could not load the 3D library.</p>")}\n'
META='<meta name="claude:search" content="A medieval city-builder played around 3D low-poly castles, against 1 to 4 rival houses. Place cottages, farms, quarries, wells, markets, smithies and watermills on a grid, manage gold, stone, food, iron, silver and knowledge, and advance from Village to Town to Kingdom as your lands grow. Blender-style 3D scene you can pan, rotate and zoom, similar to a colony or settlement builder." />'
h=h.replace('<!doctype html>','<!DOCTYPE html>',1)
h=h.replace('<link rel="stylesheet" href="/src/ui/styles.css" />','<style>\n'+css+'\n</style>')
h=h.replace('<script type="module" src="/src/main.ts"></script>','<script>\n'+THREE_CHECK+js+'\n</script>')
h=h.replace('<title>Castle Kingdom</title>','<title>Castle Kingdom</title>\n    '+META,1)
import os
os.makedirs('../public/castle-kingdom', exist_ok=True)
open('../public/castle-kingdom/index.html','w').write(h)
# The site root currently serves Castle Kingdom too (the root index.html is this page); keep it in step.
open('../index.html','w').write(h)
PY
echo "Built public/castle-kingdom/index.html and index.html"
