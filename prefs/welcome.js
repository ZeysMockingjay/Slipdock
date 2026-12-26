// The welcome guide: from the old dock to this one in a few pictures.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {gettext as __} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {applyDesign, getDesign} from './designs.js';
import {createDesignPage, createPage, showGuide} from './guide.js';
import {createLogo} from './logo.js';
import {createDesignPicture, createSlidePicture, createSwitchPicture} from './welcomePictures.js';

const OTHER_DOCKS = {
    'ubuntu-dock@ubuntu.com': 'Ubuntu Dock',
    'dash-to-dock@micxgx.gmail.com': 'Dash to Dock',
};
const EXTENSION_APPS =
    ['org.gnome.Extensions.desktop', 'com.mattjakeman.ExtensionManager.desktop'];

// Tells which extensions are on. It only looks, and changes nothing.
class ExtensionStates {
    constructor(uuids, onChanged) {
        this._bus = Gio.DBus.session;
        this._cancellable = new Gio.Cancellable();
        this._onChanged = onChanged;
        this._enabled = new Map();
        this._subscriptionId = this._bus.signal_subscribe(
            'org.gnome.Shell', 'org.gnome.Shell.Extensions', 'ExtensionStateChanged',
            '/org/gnome/Shell', null, Gio.DBusSignalFlags.NONE,
            (_bus, _sender, _path, _interface, _signal, parameters) => {
                const [uuid, info] = parameters.recursiveUnpack();
                if (uuids.includes(uuid))
                    this._set(uuid, info);
            });
        uuids.forEach(uuid => this._ask(uuid));
    }

    destroy() {
        this._cancellable.cancel();
        this._bus.signal_unsubscribe(this._subscriptionId);
    }

    // Undefined if it isn't known, or not installed.
    isEnabled(uuid) {
        return this._enabled.get(uuid);
    }

    _ask(uuid) {
        this._bus.call('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell.Extensions',
            'GetExtensionInfo', new GLib.Variant('(s)', [uuid]), null,
            Gio.DBusCallFlags.NONE, -1, this._cancellable, (bus, result) => {
                try {
                    this._set(uuid, bus.call_finish(result).recursiveUnpack()[0]);
                } catch (error) {
                    if (!error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        console.warn(`Slipdock can't tell whether ${uuid} is on: ${error}`);
                }
            });
    }

    _set(uuid, info) {
        if (info.uuid)
            this._enabled.set(uuid, info.enabled);
        this._onChanged();
    }
}

// A check mark once a step is done.
function createStatus() {
    const icon = new Gtk.Image({icon_name: 'object-select-symbolic'});
    const label = new Gtk.Label();
    const box = new Gtk.Box({spacing: 8, halign: Gtk.Align.CENTER, margin_top: 14});
    box.append(icon);
    box.append(label);
    box.update = (isDone, text) => {
        icon.visible = isDone;
        label.label = text;
        box.css_classes = isDone ? ['success'] : ['dim-label'];
    };
    return box;
}

// Opens the app for extensions, or shows a command if there is none.
function createAction(window, app, command) {
    if (app) {
        const button = new Gtk.Button({
            label: __('Open %s').format(app.get_name()),
            halign: Gtk.Align.CENTER,
            margin_top: 14,
            css_classes: ['pill'],
        });
        button.connect('clicked', () => {
            try {
                app.launch([], window.get_display().get_app_launch_context());
            } catch (error) {
                logError(error, `Slipdock can't open ${app.get_id()}`);
            }
        });
        return button;
    }
    const box = new Gtk.Box({spacing: 6, halign: Gtk.Align.CENTER, margin_top: 14});
    box.append(new Gtk.Label({label: command, selectable: true, css_classes: ['monospace']}));
    const copy = new Gtk.Button({
        icon_name: 'edit-copy-symbolic',
        tooltip_text: __('Copy this command for the terminal'),
        css_classes: ['flat'],
    });
    copy.connect('clicked', () => window.get_clipboard().set(command));
    box.append(copy);
    return box;
}

export function showWelcome(parent, {uuid}, settings) {
    const app = Gio.AppInfo.get_all().find(info => EXTENSION_APPS.includes(info.get_id()));
    const appName = app?.get_name() ?? __('Extensions');
    const appIcon = app?.get_icon() ?? null;
    const [ubuntuDock] = Object.keys(OTHER_DOCKS);
    const docks = [OTHER_DOCKS[ubuntuDock], 'Slipdock'];

    const logo = createLogo(150);
    logo.set({margin_top: 56, margin_bottom: 44});
    const offStatus = createStatus();
    const onStatus = createStatus();
    const pages = [
        createPage(logo, __('Welcome to Slipdock'),
            __('Your dock slips in when you need it, and out of the way when you don\'t.\n' +
                'Choose a look, turn two switches, and it is ready.')),
        createDesignPage([
            {
                value: 'gnome',
                label: __('GNOME'),
                text: __('Plain and calm, like the rest of your desktop'),
                picture: createDesignPicture(false, __('A dock with a plain surface')),
            },
            {
                value: 'highlight',
                label: __('Highlight'),
                text: __('A fine line on the edge lights up near your pointer'),
                picture: createDesignPicture(true, __('A dock with a bright line on its edge')),
            },
        ], getDesign(settings), design => applyDesign(settings, design)),
        createPage(
            createSwitchPicture(appName, appIcon, docks, true,
                __('The switch of Ubuntu Dock is turned off')),
            __('Turn off the old dock'),
            __('Switch off “Ubuntu Dock”, so that you don\'t get two docks. ' +
                'It is among the extensions that came with your system.'),
            offStatus,
            createAction(parent, app, `gnome-extensions disable ${ubuntuDock}`)),
        createPage(
            createSwitchPicture(appName, appIcon, docks, false,
                __('The switch of Slipdock is turned on')),
            __('Turn on Slipdock'),
            __('Switch on “Slipdock” in the same list.'), onStatus,
            createAction(parent, app, `gnome-extensions enable ${uuid}`)),
        createPage(
            createSlidePicture(
                __('The pointer touches the bottom of the screen, and the dock slides in')),
            __('Slide it open'),
            __('Move the pointer to the bottom of the screen. The dock closes again a moment ' +
                'after you leave it. You can change that, and much more, in the settings.')),
    ];

    const states = new ExtensionStates([...Object.keys(OTHER_DOCKS), uuid], () => {
        const other = Object.keys(OTHER_DOCKS).find(dock => states.isEnabled(dock));
        offStatus.update(!other, other
            ? __('%s is still on').format(OTHER_DOCKS[other])
            : __('Already off'));
        const isOn = !!states.isEnabled(uuid);
        onStatus.update(isOn, isOn ? __('Slipdock is on') : __('Slipdock is still off'));
    });
    return showGuide(parent, __('Welcome to Slipdock'), pages, () => states.destroy());
}
