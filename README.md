# Slipdock

A dock for the GNOME desktop: launch apps and switch between windows without opening the overview.

**Slipdock is based on [Dash to Dock](https://github.com/ubuntu/dash-to-dock)**, created by Michele and built over many years by its contributors. Slipdock would not exist without their work, and their full history is part of this repository.

Slipdock is an independent project, so please don't report its bugs to Dash to Dock.

## What it is for

- A dock that opens and hides without delay
- Fewer stuck states
- The same settings as Dash to Dock, in a clearer window

This is early work. For now it behaves like Dash to Dock.

## Install from source

You need `make`, `gettext` and `sassc`.

```bash
git clone https://github.com/ZeysMockingjay/Slipdock.git
make -C Slipdock install
```

Log out and back in, turn off Dash to Dock or Ubuntu Dock, then turn on **Slipdock** in the Extensions app. Run only one dock at a time. Slipdock keeps its own settings, so your Dash to Dock settings stay as they are.

## Bugs and ideas

[Open an issue](https://github.com/ZeysMockingjay/Slipdock/issues).

## License

Slipdock is distributed under the terms of the GNU General Public License, version 2 or later, like Dash to Dock. See [COPYING](COPYING) for details.

<sub>[Support Slipdock's development](https://buymeacoffee.com/MaximilianRosenbaum)</sub>
