#!/usr/bin/env python3
"""Draws the results of run.sh as the graph on the main page."""
import json
import pathlib
import statistics

HERE = pathlib.Path(__file__).parent
MOVEMENTS = ('gentle', 'normal', 'diagonal', 'throw', 'push')
FONT = "-apple-system,'Segoe UI',Ubuntu,Cantarell,'Noto Sans',Helvetica,Arial,sans-serif"
THEMES = {
    'light': {'card': '#f6f7f8', 'track': '#e6e8eb', 'other': '#b9bdc4', 'text': '#1f2328',
              'dim': '#656c76', 'own': '#4b515b'},
    'dark': {'card': '#15181d', 'track': '#23272e', 'other': '#4d535d', 'text': '#f0f2f5',
             'dim': '#9198a1', 'own': '#d5d9e0'},
}
WIDTH, HEIGHT, GAP = 1000, 196, 16
PADDING = 26
CARD_WIDTH = (WIDTH - 2 * GAP) / 3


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
    x = index * (CARD_WIDTH + GAP)
    left, right = x + PADDING, x + CARD_WIDTH - PADDING
    parts = [
        f'<rect x="{x:.1f}" width="{CARD_WIDTH:.1f}" height="{HEIGHT}" '
        f'rx="16" fill="{theme["card"]}"/>',
        f'<text x="{left:.1f}" y="36" font-size="15" '
        f'fill="{theme["dim"]}">{label}</text>',
        f'<text x="{left:.1f}" y="74" font-size="32" font-weight="500" '
        f'letter-spacing="-0.6" fill="{theme["own"]}">{claim}</text>',
    ]
    longest = max(value for _name, value, _text in rows)
    for place, (name, value, text) in enumerate(rows):
        own = place == 1
        line = 116 + place * 38
        look = f'font-size="15" fill="{theme["text" if own else "dim"]}"'
        if own:
            look += ' font-weight="600"'
        parts += [
            f'<text x="{left:.1f}" y="{line}" {look}>{name}</text>',
            f'<text x="{right:.1f}" y="{line}" {look} text-anchor="end">{text}</text>',
            f'<rect x="{left:.1f}" y="{line + 10}" width="{right - left:.1f}" height="4" rx="2" '
            f'fill="{theme["track"]}"/>',
            f'<rect x="{left:.1f}" y="{line + 10}" '
            f'width="{(right - left) * value / longest:.1f}" height="4" rx="2" '
            f'fill="{theme["own" if own else "other"]}"/>',
        ]
    return '\n'.join(parts)


def draw(theme, old, new):
    def entry(label, key, word, digits=0):
        rows = [(name, times[key], f'{times[key]:.{digits}f} ms')
                for name, times in (('Dash to Dock', old), ('Slipdock', new))]
        return label, f'{old[key] / new[key]:.1f}× {word}', rows

    cards = [
        entry('Starts to appear', 'visible', 'sooner'),
        entry('90 % open', 'near', 'faster'),
        entry('Work per frame', 'frame', 'less', 1),
    ]
    body = '\n'.join(card(theme, index, *content) for index, content in enumerate(cards))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" viewBox="0 0 {WIDTH} {HEIGHT}" font-family="{FONT}">
{body}
</svg>
'''


if __name__ == '__main__':
    before, after = measure('dash-to-dock'), measure('slipdock')
    for name, colors in THEMES.items():
        (HERE.parent / 'docs' / f'comparison-{name}.svg').write_text(draw(colors, before, after))
