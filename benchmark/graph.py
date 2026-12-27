#!/usr/bin/env python3
"""Draws the results of run.sh as the graph on the main page."""
import json
import pathlib
import statistics

HERE = pathlib.Path(__file__).parent
MOVEMENTS = ('gentle', 'normal', 'diagonal', 'throw', 'push')
FONT = "-apple-system,'Segoe UI',Ubuntu,Cantarell,'Noto Sans',Helvetica,Arial,sans-serif"
THEMES = {
    'light': {'panel': '#f7f8fb', 'glow': '#4f74e8', 'glow-opacity': 0.16, 'card': '#ffffff',
              'edge': '#e6e9f0', 'track': '#eceff5', 'other': '#b4bac6',
              'text': '#1b1e25', 'dim': '#666d7a', 'own': '#3563e0'},
    'dark': {'panel': '#0b0c11', 'glow': '#7da2ff', 'glow-opacity': 0.2, 'card': '#13141b',
             'edge': '#1d1f29', 'track': '#1e202a', 'other': '#474b59',
             'text': '#f2f3f7', 'dim': '#8e93a1', 'own': '#82aaff'},
}
WIDTH, HEIGHT, MARGIN, GAP = 1000, 424, 28, 16
CARD_TOP, CARD_HEIGHT, PADDING = 186, 210, 26
CARD_WIDTH = (WIDTH - 2 * MARGIN - 2 * GAP) / 3
# The bars grow once, one after the other. Without animations, they are just there.
STYLE = '''
.bar { transform-box: fill-box; animation: grow 1.1s cubic-bezier(0.16, 1, 0.3, 1) backwards; }
@keyframes grow { from { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) { .bar { animation: none; } }
'''


def measure(dock):
    results = []
    for file in sorted((HERE / 'results').glob(f'{dock}-[0-9]*.jsonl')):
        results += map(json.loads, file.read_text().splitlines())
    opened = [r for r in results if r['valid'] and r['opened'] and r['test'] in MOVEMENTS]
    normal = [r for r in opened if r['test'] == 'normal']
    return {
        'visible': statistics.median(r['visibleMs'] for r in normal),
        'near': statistics.median(r['nearMs'] for r in normal),
        'frame': statistics.median(ms for r in opened for ms in r['frameMs']),
    }


def card(theme, index, label, claim, rows):
    x = MARGIN + index * (CARD_WIDTH + GAP)
    left, right = x + PADDING, x + CARD_WIDTH - PADDING
    parts = [
        f'<rect x="{x:.1f}" y="{CARD_TOP}" width="{CARD_WIDTH:.1f}" height="{CARD_HEIGHT}" '
        f'rx="18" fill="{theme["card"]}" stroke="{theme["edge"]}"/>',
        f'<text x="{left:.1f}" y="{CARD_TOP + 39}" font-size="12" letter-spacing="2.2" '
        f'fill="{theme["dim"]}">{label}</text>',
        f'<text x="{left:.1f}" y="{CARD_TOP + 80}" font-size="34" font-weight="500" '
        f'letter-spacing="-0.8" fill="{theme["own"]}">{claim}</text>',
    ]
    longest = max(value for _name, value, _text in rows)
    for place, (name, value, text) in enumerate(rows):
        own = place == 1
        line = CARD_TOP + 126 + place * 40
        look = f'font-size="15" fill="{theme["text" if own else "dim"]}"'
        if own:
            look += ' font-weight="600"'
        delay = 0.15 + index * 0.12 + place * 0.1
        parts += [
            f'<text x="{left:.1f}" y="{line}" {look}>{name}</text>',
            f'<text x="{right:.1f}" y="{line}" {look} text-anchor="end">{text}</text>',
            f'<rect x="{left:.1f}" y="{line + 11}" width="{right - left:.1f}" height="4" rx="2" '
            f'fill="{theme["track"]}"/>',
            f'<rect class="bar" style="animation-delay: {delay:.2f}s" x="{left:.1f}" '
            f'y="{line + 11}" width="{(right - left) * value / longest:.1f}" height="4" rx="2" '
            f'fill="{theme["own" if own else "other"]}"/>',
        ]
    return '\n'.join(parts)


def draw(theme, old, new):
    def entry(label, key, word, digits=0):
        rows = [(name, times[key], f'{times[key]:.{digits}f} ms')
                for name, times in (('Dash to Dock', old), ('Slipdock', new))]
        return label, f'{old[key] / new[key]:.1f}× {word}', rows

    cards = [
        entry('STARTS TO APPEAR', 'visible', 'sooner'),
        entry('90 % OPEN', 'near', 'faster'),
        entry('WORK PER FRAME', 'frame', 'less', 1),
    ]
    body = '\n'.join(card(theme, index, *content) for index, content in enumerate(cards))
    center = WIDTH / 2
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" viewBox="0 0 {WIDTH} {HEIGHT}" font-family="{FONT}">
<style>{STYLE}</style>
<defs>
<radialGradient id="glow" cx="0.5" cy="0" r="0.5" gradientTransform="matrix(1 0 0 1.25 0 0)">
<stop offset="0" stop-color="{theme["glow"]}" stop-opacity="{theme["glow-opacity"]}"/>
<stop offset="0.5" stop-color="{theme["glow"]}" stop-opacity="{theme["glow-opacity"] * 0.32:.3f}"/>
<stop offset="1" stop-color="{theme["glow"]}" stop-opacity="0"/>
</radialGradient>
</defs>
<rect width="{WIDTH}" height="{HEIGHT}" rx="28" fill="{theme["panel"]}"/>
<rect width="{WIDTH}" height="{HEIGHT}" rx="28" fill="url(#glow)"/>
<text x="{center}" y="82" font-size="33" font-weight="300" letter-spacing="5" text-anchor="middle" fill="{theme["text"]}">TOUCH THE EDGE. IT’S THERE.</text>
<text x="{center}" y="124" font-size="18" text-anchor="middle" fill="{theme["dim"]}">{new["visible"]:.0f} ms after your pointer arrives, Slipdock is on its way.</text>
{body}
</svg>
'''


if __name__ == '__main__':
    before, after = measure('dash-to-dock'), measure('slipdock')
    for name, colors in THEMES.items():
        (HERE.parent / 'docs' / f'comparison-{name}.svg').write_text(draw(colors, before, after))
