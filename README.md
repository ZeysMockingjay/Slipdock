<div align="center">

<img src="icon.png" alt="" width="96" />

# Slipdock

**The faster, simpler and more modern dock for your GNOME desktop.**

Touch the edge of the screen and it is there, without a second push.<br />
A short guide sets it up, and the settings show you what they do.

<a href="https://extensions.gnome.org/accounts/profile/ZeysMockingjay"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/gnome-extensions_logo.svg" /><img src="docs/gnome-extensions_logo-dark.svg" alt="My extensions on GNOME Extensions" height="130" /></picture></a>

<sub>Slipdock is coming to GNOME Extensions. Until then, <a href="#installation">install it from source</a>.</sub>

<br />

<a href="https://buymeacoffee.com/MaximilianRosenbaum"><img src="docs/Buy-me-a-coffee.svg" alt="Buy Me a Coffee" height="48" /></a>

<sub>I build Slipdock in my free time, because I wanted a dock that is simply there when I reach for it.<br />
If it makes your day a little smoother, a coffee keeps me going. Thank you!</sub>

<br />

<img src="docs/screenshot.png" alt="The dock at the bottom of an Ubuntu desktop, with its settings above" width="1022" />

Based on **[Dash to Dock](https://github.com/ubuntu/dash-to-dock)** by Michele and its contributors

</div>

## Features

**There when you need it**
- Opens as soon as the pointer touches the screen edge, without a second push
- Stays open for a second after you leave it, or for as long as you like
- Slides smoothly in both directions, and turns around at once when you change your mind
- Dodges your windows, stays visible all the time, or shows only in the overview

**Make it yours**
- All settings of Dash to Dock, sorted into five pages
- Two designs to choose from: plain like the rest of GNOME, or with a fine line that lights up near your pointer. You can change its thickness and strength.
- On any side of the screen, on one monitor or on all of them
- Your apps, open windows, trash and drives, with badges and previews

**Light on your computer**
- Does nothing at all while it is hidden
- Keeps working after an error, instead of getting stuck

## Compared with Dash to Dock

<div align="center">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/comparison-dark.svg" /><img src="docs/comparison-light.svg" alt="Slipdock starts to appear after 28 ms, Dash to Dock after 110 ms. Slipdock is 90 % open after 128 ms, Dash to Dock after 244 ms. Each frame takes Slipdock 0.7 ms of work, and Dash to Dock 1.2 ms." width="1000" /></picture>

**[How it was measured, all the numbers, and how to repeat it →](benchmark/README.md)**

<sub>Same simulated mouse movements for both, with the settings they come with. Dash to Dock waits for a push on purpose, so that it doesn't open by accident.<br />
Slipdock lands softly, so it comes to a complete rest slightly later: after 312 ms instead of 294 ms.</sub>

</div>

## Installation

Works with GNOME Shell 45 to 51. You need `make`, `gettext` and `sassc`.

```sh
git clone https://github.com/ZeysMockingjay/Slipdock.git
make -C Slipdock install
```

Log out and back in. Then use the Extensions app or Extension Manager:

| 1. Turn off Ubuntu Dock | 2. Turn on Slipdock |
|---|---|
| ![The switch of Ubuntu Dock is turned off](docs/turn-off-ubuntu-dock.png) | ![The switch of Slipdock is turned on](docs/turn-on-slipdock.png) |

If you use Dash to Dock, turn that off as well. A short guide opens the first time and shows the same steps. Slipdock keeps its own settings, so those of your old dock stay as they are.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/ZeysMockingjay/Slipdock/issues). Slipdock is an independent project, so please don't report its bugs to Dash to Dock.

## Credits

Slipdock is made by Maximilian Rosenbaum, and would not exist without **[Dash to Dock](https://github.com/ubuntu/dash-to-dock)**. It was created by Michele ([micheleg](https://github.com/micheleg)) and built over many years by [its contributors](https://github.com/ubuntu/dash-to-dock/graphs/contributors) and translators. Their full history is part of this repository.

If you like the dock itself, they deserve your thanks first.

## License

[GPL-2.0-or-later](COPYING), like Dash to Dock
