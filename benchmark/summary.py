#!/usr/bin/env python3
"""Prints the results of run.sh as tables."""
import collections
import json
import pathlib
import statistics
import sys

DOCKS = {
    'dash-to-dock': 'Dash to Dock',
    'dash-to-dock-direct': 'Dash to Dock, no push',
    'slipdock': 'Slipdock',
}
TESTS = ['gentle', 'normal', 'diagonal', 'throw', 'push', 'return', 'recovery']


def percentile(values, share):
    values = sorted(values)
    return values[min(len(values) - 1, round(share * (len(values) - 1)))]


def describe(values):
    if not values:
        return '–'
    return (f'{statistics.median(values):.0f} '
            f'({percentile(values, 0.05):.0f}–{percentile(values, 0.95):.0f})')


folder = pathlib.Path(sys.argv[1])
data = collections.defaultdict(lambda: collections.defaultdict(list))
invalid = collections.Counter()
for dock in DOCKS:
    for file in sorted(folder.glob(f'{dock}-[0-9]*.jsonl')):
        for line in file.read_text().splitlines():
            result = json.loads(line)
            if 'error' in result:
                sys.exit(f'{file.name}: {result["error"]}\n{result.get("stack")}')
            if result['valid']:
                data[dock][result['test']].append(result)
            else:
                invalid[dock, result['test']] += 1

print('| Test | ' + ' | '.join(DOCKS.values()) + ' |')
print('|---' * (len(DOCKS) + 1) + '|')
for test in TESTS:
    cells = []
    for dock in DOCKS:
        results = data[dock][test]
        cells.append(f'{sum(r["opened"] for r in results)} of {len(results)}')
    print(f'| {test}: worked | ' + ' | '.join(cells) + ' |')
for key, label in (('visibleMs', 'visible after'), ('nearMs', '90 % open after'), ('openMs', 'at rest after')):
    for test in TESTS[:-1]:
        cells = [describe([r[key] for r in data[dock][test] if r.get(key) is not None])
                 for dock in DOCKS]
        if any(cell != '–' for cell in cells):
            print(f'| {test}: {label}, ms | ' + ' | '.join(cells) + ' |')
opened = {dock: [r for test in TESTS[:5] for r in data[dock][test] if r['opened']]
          for dock in DOCKS}
print('| layouts for one opening | ' + ' | '.join(
    describe([r['layouts'] for r in opened[dock]]) for dock in DOCKS) + ' |')
frames = {dock: [ms for r in opened[dock] for ms in r['frameMs']] for dock in DOCKS}
print('| work for one frame, ms | ' + ' | '.join(
    f'{statistics.median(frames[dock]):.1f} ({percentile(frames[dock], 0.05):.1f}–'
    f'{percentile(frames[dock], 0.95):.1f})' if frames[dock] else '–'
    for dock in DOCKS) + ' |')
print('\nMedian, and the range of the middle 90 % in brackets.')
if invalid:
    print('Left out, as they did not start properly:',
          ', '.join(f'{DOCKS[dock]} {test}: {count}' for (dock, test), count in invalid.items()))
