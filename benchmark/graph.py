#!/usr/bin/env python3
"""Draws the results of run.sh as the graph on the main page."""
import json
import pathlib
import statistics

HERE = pathlib.Path(__file__).parent
FIRST_TRY = ('gentle', 'normal', 'diagonal', 'throw')
FONT = "-apple-system,'Segoe UI',Ubuntu,Cantarell,'Noto Sans',Helvetica,Arial,sans-serif"
THEMES = {
    'light': {'card': '#f6f8fa', 'track': '#e4e8ec', 'text': '#1f2328', 'dim': '#59636e',
              'other': '#8c959f', 'own': '#257de0'},
    'dark': {'card': '#151b23', 'track': '#262c36', 'text': '#f0f6fc', 'dim': '#9198a1',
             'other': '#6e7681', 'own': '#4c9df3'},
}
WIDTH, HEIGHT, GAP = 490, 196, 20


def load(dock):
    results = []
    for file in sorted((HERE / 'results').glob(f'{dock}-[0-9]*.jsonl')):
        results += map(json.loads, file.read_text().splitlines())
    return [result for result in results if result['valid']]


def measure(dock):
    results = load(dock)
    normal = [r for r in results if r['test'] == 'normal' and r['opened']]
    tries = [r['opened'] for r in results if r['test'] in FIRST_TRY]
    frames = [ms for r in results if r['test'] in (*FIRST_TRY, 'push') and r['opened']
              for ms in r['frameMs']]
    return {
        'visible': statistics.median(r['visibleMs'] for r in normal),
        'near': statistics.median(r['nearMs'] for r in normal),
        'opened': sum(tries), 'tries': len(tries),
        'frame': statistics.median(frames),
    }


def card(theme, x, y, title, claim, rows):
    left, right = x + 28, x + WIDTH - 28
    parts = [
        f'<rect x="{x}" y="{y}" width="{WIDTH}" height="{HEIGHT}" rx="16" fill="{theme["card"]}"/>',
        f'<text x="{left}" y="{y + 38}" font-size="17" fill="{theme["dim"]}">{title}</text>',
        f'<text x="{left}" y="{y + 78}" font-size="33" font-weight="600" '
        f'fill="{theme["own"]}">{claim}</text>',
    ]
    longest = max(value for _name, value, _label in rows)
    for index, (name, value, label) in enumerate(rows):
        own = index == 1
        line = y + 116 + index * 38
        style = f'font-size="17" fill="{theme["text" if own else "dim"]}"'
        if own:
            style += ' font-weight="600"'
        parts += [
            f'<text x="{left}" y="{line}" {style}>{name}</text>',
            f'<text x="{right}" y="{line}" {style} text-anchor="end">{label}</text>',
            f'<rect x="{left}" y="{line + 9}" width="{right - left}" height="6" rx="3" '
            f'fill="{theme["track"]}"/>',
            f'<rect x="{left}" y="{line + 9}" width="{(right - left) * value / longest:.1f}" '
            f'height="6" rx="3" fill="{theme["own" if own else "other"]}"/>',
        ]
    return '\n'.join(parts)


def draw(theme, old, new):
    def times(key):
        return f'{old[key] / new[key]:.1f}×'

    def rows(key, form):
        return [('Dash to Dock', old[key], form(old)), ('Slipdock', new[key], form(new))]

    cards = [
        ('Starts to appear', f'{times("visible")} sooner',
         rows('visible', lambda r: f'{r["visible"]:.0f} ms')),
        ('90 % open', f'{times("near")} faster', rows('near', lambda r: f'{r["near"]:.0f} ms')),
        ('Opens at the first try', 'Every time' if new['opened'] == new['tries']
         else f'{new["opened"] / new["tries"]:.0%}',
         rows('opened', lambda r: f'{r["opened"]} of {r["tries"]}')),
        ('Work for each frame', f'{times("frame")} less',
         rows('frame', lambda r: f'{r["frame"]:.1f} ms')),
    ]
    width, height = WIDTH * 2 + GAP, HEIGHT * 2 + GAP
    body = '\n'.join(card(theme, index % 2 * (WIDTH + GAP), index // 2 * (HEIGHT + GAP), *entry)
                     for index, entry in enumerate(cards))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}" font-family="{FONT}">\n{body}\n</svg>\n')


if __name__ == '__main__':
    before, after = measure('dash-to-dock'), measure('slipdock')
    for name, colors in THEMES.items():
        (HERE.parent / 'docs' / f'comparison-{name}.svg').write_text(draw(colors, before, after))
