"""Build Sam's Scramble into one self-contained web page.

    python3 tools/build.py            -> dist/  (release: index.html + game.json + thumbnail.webp)
    python3 tools/build.py --test     -> dist/  with the developer test hook (window.__dd) left in

Everything (three.js, fonts, game code) is inlined into dist/index.html, so the game needs no
network and works from any sub-folder. Run from the repository root.
"""
import base64, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, DIST = os.path.join(ROOT, 'src'), os.path.join(ROOT, 'dist')
test = '--test' in sys.argv


def read(*p):
    with open(os.path.join(ROOT, *p), encoding='utf-8') as f:
        return f.read()


def inc(text):
    # resolve "//#include file.js" lines (recursively) against src/
    return re.sub(r'^//#include (\S+)$', lambda m: inc(read('src', m.group(1))), text, flags=re.M)


def font(family, weight, name):
    data = base64.b64encode(open(os.path.join(ROOT, 'fonts', name), 'rb').read()).decode()
    return ("@font-face{font-family:'%s';font-weight:%d;font-style:normal;font-display:block;"
            "src:url(data:font/woff2;base64,%s) format('woff2')}" % (family, weight, data))


game = inc(read('src', 'game.js'))
if not test:
    game = game.split('// test hook')[0] + '})();\n'   # drop the developer test hook from releases
if '</script' in game.lower() or '<!--' in game:
    sys.exit('game code contains </script or <!-- and would break the page')

fonts = (font('Lilita One', 400, 'lilita-one-latin-400-normal.woff2')
         + font('Nunito', 800, 'nunito-latin-800-normal.woff2')
         + font('Nunito', 900, 'nunito-latin-900-normal.woff2'))
three = read('vendor', 'three.min.js').replace('</script', '<\\/script')
page = read('src', 'shell.html').replace('/*FONTS*/', fonts).replace('/*THREE*/', three).replace('/*GAME*/', game)

if os.path.isdir(DIST):
    shutil.rmtree(DIST)
os.makedirs(DIST)
with open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(page)
for extra in ('game.json', 'thumbnail.webp'):
    shutil.copy(os.path.join(ROOT, extra), DIST)
print('built dist/ (%d KB)%s' % (os.path.getsize(os.path.join(DIST, 'index.html')) // 1024, ' [test hook]' if test else ''))
