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
h=h.replace('<!doctype html>','<!DOCTYPE html>',1)
h=h.replace('<link rel="stylesheet" href="/src/ui/styles.css" />','<style>\n'+css+'\n</style>')
h=h.replace('<script type="module" src="/src/main.ts"></script>','<script>\n'+js+'\n</script>')
open('../public/castle-kingdom/index.html','w').write(h)
PY
echo "Built public/castle-kingdom/index.html"
