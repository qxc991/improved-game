#!/usr/bin/env python3
"""Build a tiny, self-hosted webfont bundle for 《晴雨之间》.

Only the glyph subset chunks that intersect the characters actually used in project text are copied.
Run after editing text: python tools/build_fonts.py
"""
from __future__ import annotations
import re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LX = ROOT / 'node_modules' / 'lxgw-wenkai-webfont'
CG = ROOT / 'node_modules' / '@fontsource-variable' / 'cormorant-garamond' / 'files'
OUT = ROOT / 'assets' / 'fonts'
(OUT / 'lxgw-wenkai').mkdir(parents=True, exist_ok=True)
(OUT / 'cormorant-garamond').mkdir(parents=True, exist_ok=True)

# all human-written text in the project
text = ''
files = []
for pat in ('*.html', 'js/*.js', 'css/*.css', 'tools/*.py', 'tools/*.mjs', 'README.md', 'CHANGELOG.md', 'ANNOUNCEMENTS.md'):
    files += sorted(ROOT.glob(pat))
for f in files:
    if f.is_file():
        text += f.read_text(encoding='utf-8', errors='ignore')
needed = set(text) | set('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz ，。！？、；：“”‘’（）《》【】…—·～→←↑↓↖↗↘↙♡♥°′″×÷+-=/:;,.!?()[]{}<>|&%$#@*_')
needed = {c for c in needed if ord(c) > 0x1f}

BLOCK = re.compile(r"@font-face\s*\{([^}]+)\}", re.S)
def parse_ranges(s: str):
    ranges = []
    for part in s.split(','):
        part = part.strip().lower()
        if not part.startswith('u+'): continue
        bit = part[2:]
        try:
            if '-' in bit:
                a, b = bit.split('-'); ranges.append((int(a, 16), int(b, 16)))
            else:
                v = int(bit, 16); ranges.append((v, v))
        except ValueError:
            pass
    return ranges

def covers(ranges, ch):
    cp = ord(ch)
    return any(a <= cp <= b for a, b in ranges)

def select_css(css_text: str, prefix: str):
    selected = []; covered = set(); chosen_blocks = []
    for m in BLOCK.finditer(css_text):
        body = m.group(1)
        src_m = re.search(r"url\('\./files/([^']+)'\)", body)
        range_m = re.search(r"unicode-range:\s*([^;}\r\n]+)", body)
        if not src_m or not range_m: continue
        ranges = parse_ranges(range_m.group(1)); hit = [c for c in needed if covers(ranges, c)]
        if hit:
            file_name = src_m.group(1); chosen_blocks.append((file_name, body, hit))
            for c in hit: covered.add(c)
    return chosen_blocks, covered

def build_weight(weight: int, source_css: str):
    css = (LX / source_css).read_text(encoding='utf-8')
    blocks, covered = select_css(css, str(weight))
    rules = []
    for file_name, body, hit in blocks:
        src = LX / 'files' / file_name; dst = OUT / 'lxgw-wenkai' / file_name
        if not src.exists():
            print('missing chunk', src); continue
        shutil.copyfile(src, dst)
        # normalise url relative to css/fonts.css
        new_body = re.sub(r"url\('\./files/([^']+)'\)", r"url('../assets/fonts/lxgw-wenkai/\1')", body)
        # keep font-weight explicit
        if 'font-weight:' not in new_body:
            new_body += f'\n  font-weight: {weight};'
        rules.append('@font-face {' + new_body + '\n}')
    print(f'weight {weight}: copied {len(blocks)} chunks, covers {len(covered)} needed characters')
    return '\n'.join(rules), covered

def main():
    regular, cov_reg = build_weight(400, 'lxgwwenkai-regular.css')
    bold, cov_bold = build_weight(700, 'lxgwwenkai-bold.css')
    missing = sorted(c for c in needed if c not in cov_reg and not c.isascii() and c not in '→←↑↓↖↗↘↙♡♥°′″×÷')
    if missing:
        print('glyphs not covered by LXGW bundle (will use system fallback):', ''.join(missing[:120]), f'... total {len(missing)}')
    cg_rules = []
    for style, suffix in [('normal', 'normal'), ('italic', 'italic')]:
        fn = f'cormorant-garamond-latin-wght-{suffix}.woff2'
        src = CG / fn
        if src.exists():
            shutil.copyfile(src, OUT / 'cormorant-garamond' / fn)
            cg_rules.append(f"@font-face {{ font-family: 'Cormorant Garamond'; font-style: {style}; font-weight: 300 700; font-display: swap; src: url('../assets/fonts/cormorant-garamond/{fn}') format('woff2'); }}")
    css_out = "/* Self-hosted fonts. LXGW WenKai © LXGW (SIL OFL 1.1); Cormorant Garamond (SIL OFL 1.1). See assets/fonts/ for licenses. */\n" + regular + '\n' + bold + '\n' + '\n'.join(cg_rules) + '\n'
    (ROOT / 'css' / 'fonts.css').write_text(css_out, encoding='utf-8')
    for src, dst in [(LX / 'OFL.txt', OUT / 'LICENSE-lxgw-wenkai.txt'), (ROOT / 'node_modules' / '@fontsource-variable' / 'cormorant-garamond' / 'LICENSE', OUT / 'LICENSE-cormorant-garamond.txt')]:
        if src.exists(): shutil.copyfile(src, dst)
    print('wrote css/fonts.css', len(css_out), 'bytes')

if __name__ == '__main__':
    main()
