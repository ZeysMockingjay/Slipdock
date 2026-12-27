# Benchmark

Compares how [Dash to Dock](https://github.com/ubuntu/dash-to-dock) and Slipdock react to the pointer. Both docks run the same script with the same simulated movements.

## Repeat it

1. Install both docks for your user. They don't have to be turned on.
2. Close other programs, plug in your laptop, and run:

```sh
benchmark/run.sh
```

This takes about ten minutes. The docks run in hidden GNOME sessions of their own, so your desktop and your settings are not touched. You need `gnome-shell`, `dbus-run-session` and `python3`.

The movements are the same in every run. The times depend on your computer, so expect other numbers, but a similar difference.

- `benchmark/run.sh 10` runs ten rounds instead of four.
- `BENCH_TRIALS=20 benchmark/run.sh` repeats every movement 20 times in a round instead of 5.
- `python3 benchmark/summary.py benchmark/results` prints the tables again.
- `python3 benchmark/graph.py` draws the graph on the main page again.

The measurements behind the graph on the main page are in [`results`](results), one line for each.

## Results

Slipdock 0.5 and Dash to Dock 111 on GNOME 51, Ubuntu 26.10 and an Intel Core i7-6500U, in 4 rounds on 26 December 2026.

| Test | Dash to Dock | Dash to Dock, no push | Slipdock |
|---|---|---|---|
| gentle: worked | 0 of 20 | 20 of 20 | 20 of 20 |
| normal: worked | 16 of 20 | 16 of 20 | 20 of 20 |
| diagonal: worked | 4 of 20 | 16 of 20 | 20 of 20 |
| throw: worked | 20 of 20 | 20 of 20 | 20 of 20 |
| push: worked | 20 of 20 | 20 of 20 | 20 of 20 |
| return: worked | 20 of 20 | 19 of 19 | 20 of 20 |
| recovery: worked | 0 of 4 | 0 of 4 | 4 of 4 |
| gentle: visible after, ms | – | 158 (117–183) | 31 (23–38) |
| normal: visible after, ms | 110 (96–121) | 185 (155–216) | 28 (20–35) |
| diagonal: visible after, ms | 104 (102–104) | 175 (166–207) | 27 (20–30) |
| throw: visible after, ms | 69 (68–77) | 135 (125–216) | 19 (17–27) |
| push: visible after, ms | 256 (255–272) | 205 (204–206) | 22 (19–31) |
| gentle: 90 % open after, ms | – | 292 (250–317) | 131 (123–138) |
| normal: 90 % open after, ms | 244 (230–254) | 328 (288–349) | 128 (120–139) |
| diagonal: 90 % open after, ms | 237 (235–237) | 309 (299–342) | 127 (120–131) |
| throw: 90 % open after, ms | 202 (201–211) | 268 (259–349) | 119 (117–127) |
| push: 90 % open after, ms | 389 (388–406) | 338 (337–339) | 122 (120–131) |
| gentle: at rest after, ms | – | 342 (301–367) | 315 (306–322) |
| normal: at rest after, ms | 294 (280–304) | 373 (342–399) | 312 (304–325) |
| diagonal: at rest after, ms | 287 (286–304) | 359 (350–392) | 311 (304–318) |
| throw: at rest after, ms | 252 (251–269) | 319 (309–400) | 303 (301–318) |
| push: at rest after, ms | 443 (438–472) | 389 (387–389) | 305 (304–318) |
| return: at rest after, ms | 217 (216–217) | 217 (216–232) | 167 (166–184) |
| layouts for one opening | 12 (10–13) | 12 (12–12) | 1 (1–1) |
| work for one frame, ms | 1.2 (0.7–2.1) | 1.1 (0.7–2.0) | 0.7 (0.4–1.8) |

Median, and the range of the middle 90 % in brackets.
Left out, as they did not start properly: Dash to Dock, no push return: 1

## What is measured

A window covers the place of the dock, so the dock is hidden. The pointer then moves to the lower edge of the screen, like a hand does: slow at the start and at the end.

| Movement | What happens |
|---|---|
| gentle | Stops just after it reaches the edge |
| normal | Goes on for about 100 pixels after the edge |
| diagonal | Like normal, but as far to the side as down |
| throw | Fast, and goes on for about 500 pixels after the edge |
| push | Gentle, then pushes against the edge once more |
| return | The pointer comes back while the dock is half closed |
| recovery | One check for windows fails with an error on purpose. Does the dock still notice windows afterwards? |

- All times start when the pointer touches the edge. **Visible** is when the dock has moved by 2 %, **90 % open** is when it is nearly in its place and easy to click, and **at rest** is when it has stopped moving.
- An opening counts as failed if the dock is not open 0.7 seconds after the movement.
- Every round starts new sessions, and the order of the docks changes from round to round.
- The first three openings after a start are left out, as they are slower with every dock.

## What to keep in mind

- Both docks use the settings they come with. *Dash to Dock, no push* has "Require pressure to show the dock" turned off and no delay before showing.
- The slide is part of these times. By default it takes 200 ms in Dash to Dock and 300 ms in Slipdock, which starts faster and slows down more at the end.
- Dash to Dock asks for a push on purpose, so that it doesn't open by accident. In Slipdock, you can turn that on.
- The error in *recovery* is made by the benchmark. It shows what happens after an error, not how often there is one.
- The sessions have no real screen, so the times don't include the delay of your mouse and monitor.
