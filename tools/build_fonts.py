#!/usr/bin/env python3
"""Build two compact, self-hosted webfonts for 《晴雨之间》.

Instead of shipping dozens of unicode-range chunks, subset the full LXGW WenKai
files down to the glyphs actually used by the project and emit one 400/regular
file and one 700/bold file.  This cuts the first-screen font payload from
~4.2 MB across ~90 requests to ~0.5 MB across two requests.

Dependencies (build-time only):
    pip install fonttools brotli

Run after editing UI text: python tools/build_fonts.py
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'fonts'
LX_DIR = OUT / 'lxgw-wenkai'
CG_DIR = OUT / 'cormorant-garamond'
LX_DIR.mkdir(parents=True, exist_ok=True)
CG_DIR.mkdir(parents=True, exist_ok=True)

try:
    from fontTools import subset
    from fontTools.ttLib import TTFont
except ImportError:
    print('缺少 fonttools。请先运行: pip install fonttools brotli', file=sys.stderr)
    raise SystemExit(1)


def collect_text() -> str:
    """All human-written project text: UI, source comments, scripts and docs."""
    text = ''
    files = []
    for pat in ('*.html', 'js/*.js', 'css/*.css', 'tools/*.py', 'tools/*.mjs',
                'README.md', 'CHANGELOG.md', 'ANNOUNCEMENTS.md'):
        files += sorted(ROOT.glob(pat))
    for f in files:
        if f.is_file():
            text += f.read_text(encoding='utf-8', errors='ignore')
    needed = set(text) | set('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz '
                              '，。！？、；：“”‘’（）《》【】…—·～→←↑↓↖↗↘↙♡♥°′″×÷+-=/:;,.!?()[]{}<>|&%$#@*_')
    return ''.join(sorted(c for c in needed if ord(c) > 0x1F))


def build_weight(weight: int, src_name: str, out_name: str, chars: str) -> int:
    """Subset full LXGW WenKai source into a single WOFF2 file."""
    src = ROOT / 'node_modules' / '@fontsource' / 'lxgw-wenkai' / 'files' / src_name
    if not src.exists():
        raise FileNotFoundError(f'font source missing: {src}')
    dst = LX_DIR / out_name
    font = TTFont(src)
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.with_zopfli = False
    opts.layout_features = ['kern', 'liga', 'clig', 'calt', 'ccmp', 'locl', 'vert']
    opts.name_IDs = ['*']
    opts.name_languages = ['*']
    opts.notdef_outline = True
    opts.recalc_timestamp = False
    subsetter = subset.Subsetter(opts)
    subsetter.populate(text=chars)
    subsetter.subset(font)
    font.flavor = 'woff2'
    font.save(dst)
    return dst.stat().st_size


def main() -> None:
    needed = collect_text()
    print(f'受用字形: {len(needed)} 个字符 -> {LX_DIR}')
    # fontsource labels these appearance weights 500 / 700.  Map 500 to our
    # regular (400) role to preserve the original LXGW "regular" stroke weight.
    regular = build_weight(400, 'lxgw-wenkai-latin-500-normal.woff2', 'lxgw-wenkai-regular.woff2', needed)
    bold = build_weight(700, 'lxgw-wenkai-latin-700-normal.woff2', 'lxgw-wenkai-bold.woff2', needed)
    print(f'LXGW WenKai regular {regular // 1024} KB, bold {bold // 1024} KB')
    # Drop the old chunked builds so only the two compact files are deployed.
    for old in LX_DIR.glob('lxgwwenkai-*-subset-*.woff2'):
        old.unlink()

    cg_rules = []
    cg_src_dir = ROOT / 'node_modules' / '@fontsource-variable' / 'cormorant-garamond' / 'files'
    for style, suffix in [('normal', 'normal'), ('italic', 'italic')]:
        fn = f'cormorant-garamond-latin-wght-{suffix}.woff2'
        src = cg_src_dir / fn
        if src.exists():
            (CG_DIR / fn).write_bytes(src.read_bytes())
            cg_rules.append(
                "@font-face { font-family: 'Cormorant Garamond'; font-style: " + style +
                "; font-weight: 300 700; font-display: swap; src: url('../assets/fonts/cormorant-garamond/" +
                fn + "') format('woff2'); }"
            )

    css = [
        '/* Self-hosted fonts. LXGW WenKai © LXGW (SIL OFL 1.1); Cormorant Garamond (SIL OFL 1.1). See assets/fonts/ for licenses. */',
        "@font-face { font-family: 'LXGW WenKai'; font-style: normal; font-weight: 400; font-display: swap; src: url('../assets/fonts/lxgw-wenkai/lxgw-wenkai-regular.woff2') format('woff2'); }",
        "@font-face { font-family: 'LXGW WenKai'; font-style: normal; font-weight: 700; font-display: swap; src: url('../assets/fonts/lxgw-wenkai/lxgw-wenkai-bold.woff2') format('woff2'); }",
        *cg_rules,
        '',
    ]
    css_text = '\n'.join(css)
    (ROOT / 'css' / 'fonts.css').write_text(css_text, encoding='utf-8')
    for src, dst in [
        (ROOT / 'node_modules' / 'lxgw-wenkai-webfont' / 'OFL.txt', OUT / 'LICENSE-lxgw-wenkai.txt'),
        (ROOT / 'node_modules' / '@fontsource-variable' / 'cormorant-garamond' / 'LICENSE', OUT / 'LICENSE-cormorant-garamond.txt'),
    ]:
        if src.exists():
            dst.write_bytes(src.read_bytes())
    print('wrote css/fonts.css', len(css_text), 'bytes')


if __name__ == '__main__':
    main()
