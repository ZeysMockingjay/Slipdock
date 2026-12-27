<div align="center">

<img src="icon.png" alt="" width="96" />

# Slipdock

**A faster, simpler and more modern dock for GNOME.**<br />
Touch the edge of the screen, and it's there.

<sub>Based on <a href="https://github.com/ubuntu/dash-to-dock">Dash to Dock</a> by Michele and its contributors</sub>

<img src="docs/slipdock.gif" alt="The pointer touches the lower edge of the screen, the dock slides in, a light on its edge follows the pointer, and the dock slides away again" width="760" />

<sub>Shown with the Highlight look and its light turned up. The plain look of GNOME is the default.</sub>

<br />

<a href="https://extensions.gnome.org/accounts/profile/ZeysMockingjay"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/gnome-extensions_logo.svg" /><img src="docs/gnome-extensions_logo-dark.svg" alt="My extensions on GNOME Extensions" height="130" /></picture></a>

<sub>Uploaded, and waiting for GNOME's review. Until then, <a href="#installation">install it from a file</a>.</sub>

<a href="https://buymeacoffee.com/MaximilianRosenbaum"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/coffee-dark.svg" /><img src="docs/coffee-light.svg" alt="Buy me a coffee" height="48" /></picture></a>

<sub>I build Slipdock in my free time. If it makes your day a little smoother, a coffee keeps me going.</sub>

</div>

## Features

- Opens the moment you touch the edge, and slides away softly when you leave
- Makes room for your windows, stays visible, or shows only in the overview
- Works on any side of the screen, on one monitor or on all of them
- Keeps every setting of Dash to Dock, sorted into five clear pages
- Looks plain like the rest of GNOME, or has a fine line that lights up near your pointer
- Does nothing while it is hidden

## Compared with Dash to Dock

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/comparison-dark.svg" /><img src="docs/comparison-light.svg" alt="Slipdock starts to appear after 28 ms, Dash to Dock after 110 ms. Slipdock is 90 % open after 128 ms, Dash to Dock after 244 ms. Each frame takes Slipdock 0.7 ms of work, and Dash to Dock 1.2 ms." width="1000" /></picture>

<sub>Both with their standard settings. Dash to Dock waits for a push on purpose, so that it doesn't open by accident. Slipdock lands softly and comes to rest 18 ms later. [All numbers, and how to repeat the test](benchmark/README.md)</sub>

## Installation

For GNOME Shell 45 to 51. [Download Slipdock](https://github.com/ZeysMockingjay/Slipdock/raw/main/slipdock@zeysmockingjay.github.io.zip), open a terminal in that folder, and run:

```sh
gnome-extensions install --force slipdock@zeysmockingjay.github.io.zip
```

Log out and back in. In the Extensions app, turn off Ubuntu Dock or Dash to Dock, then turn on Slipdock. A short guide helps you with the rest.

<details>
<summary>Build it yourself</summary>

Only needed if you want to change the code. You need `make`, `gettext` and `sassc`.

```sh
git clone https://github.com/ZeysMockingjay/Slipdock.git
make -C Slipdock install
```

</details>

## Credits

Slipdock is made by Maximilian Rosenbaum and based on **[Dash to Dock](https://github.com/ubuntu/dash-to-dock)**, created by Michele ([micheleg](https://github.com/micheleg)) and built over many years by [its contributors](https://github.com/ubuntu/dash-to-dock/graphs/contributors) and translators. If you like the dock itself, they deserve your thanks first.

Found a bug? Please [report it here](https://github.com/ZeysMockingjay/Slipdock/issues), not to Dash to Dock.

[GPL-2.0-or-later](COPYING), like Dash to Dock
