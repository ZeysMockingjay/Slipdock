# Slipdock

A dock for the GNOME desktop: launch apps and switch between windows without opening the overview.

**Slipdock is based on [Dash to Dock](https://github.com/ubuntu/dash-to-dock)**, created by Michele and built over many years by its contributors. Slipdock would not exist without their work, and their full history is part of this repository.

Slipdock is an independent project, so please don't report its bugs to Dash to Dock.

## What it is for

- The dock opens as soon as the pointer touches the screen edge. Pushing against the edge is still available as an option.
- It stays open for a second after you leave it, or for as long as you like
- A smooth animation that speeds up and slows down, and turns around at once when you change your mind
- Auto-hide that keeps working after an error
- A subtle highlight line around the dock. It lights up near the pointer, which you can turn off, and you choose its thickness and strength.
- All settings of Dash to Dock, sorted into five pages

This is early work.

## Install from source

You need `make`, `gettext` and `sassc`.

```bash
git clone https://github.com/ZeysMockingjay/Slipdock.git
make -C Slipdock install
```

Log out and back in. Then use the Extensions app or Extension Manager:

| 1. Turn off Ubuntu Dock | 2. Turn on Slipdock |
|---|---|
| ![The switch of Ubuntu Dock is turned off](docs/turn-off-ubuntu-dock.png) | ![The switch of Slipdock is turned on](docs/turn-on-slipdock.png) |

If you use Dash to Dock, turn that off as well. A short guide opens the first time and shows the same steps. Slipdock keeps its own settings, so your Dash to Dock settings stay as they are.

## Bugs and ideas

[Open an issue](https://github.com/ZeysMockingjay/Slipdock/issues).

## License

Slipdock is distributed under the terms of the GNU General Public License, version 2 or later, like Dash to Dock. See [COPYING](COPYING) for details.

<sub>[Support Slipdock's development](https://buymeacoffee.com/MaximilianRosenbaum)</sub>
