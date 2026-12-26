// The welcome guide: from the old dock to this one in a few pictures.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {gettext as __} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {createLogo} from './logo.js';
import {createSlidePicture, createSwitchPicture} from './welcomePictures.js';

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

function createPage(picture, title, text, ...more) {
    const page = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        hexpand: true,
        margin_start: 24,
        margin_end: 24,
    });
    page.append(picture);
    page.append(new Gtk.Label({
        label: title,
        margin_top: 24,
        wrap: true,
        justify: Gtk.Justification.CENTER,
        css_classes: ['title-2'],
    }));
    page.append(new Gtk.Label({
        label: text,
        margin_top: 10,
        wrap: true,
        max_width_chars: 52,
        justify: Gtk.Justification.CENTER,
    }));
    more.forEach(widget => page.append(widget));
    return page;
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

export function showWelcome(parent, {uuid}) {
    const window = new Adw.Window({
        title: __('Welcome to Slipdock'),
        transient_for: parent,
        modal: true,
        resizable: false,
        default_width: 560,
    });
    const app = Gio.AppInfo.get_all().find(info => EXTENSION_APPS.includes(info.get_id()));
    const appName = app?.get_name() ?? __('Extensions');
    const [ubuntuDock] = Object.keys(OTHER_DOCKS);

    const logo = createLogo(120);
    logo.set({margin_top: 48, margin_bottom: 38});
    const offStatus = createStatus();
    const onStatus = createStatus();
    const offPicture = createSwitchPicture(appName, [OTHER_DOCKS[ubuntuDock], 'Slipdock'], true,
        __('The switch of Ubuntu Dock is turned off'));
    const onPicture = createSwitchPicture(appName, [OTHER_DOCKS[ubuntuDock], 'Slipdock'], false,
        __('The switch of Slipdock is turned on'));
    const slidePicture = createSlidePicture(
        __('The pointer touches the bottom of the screen, and the dock slides in'));
    const pages = [
        createPage(logo, __('Welcome to Slipdock'),
            __('Your dock slips in when you need it, and out of the way when you don\'t.\n' +
                'Two switches, and it is ready.')),
        createPage(offPicture, __('Turn off the old dock'),
            __('Switch off “Ubuntu Dock”, so that you don\'t get two docks. ' +
                'It is among the extensions that came with your system.'),
            offStatus,
            createAction(window, app, `gnome-extensions disable ${ubuntuDock}`)),
        createPage(onPicture, __('Turn on Slipdock'),
            __('Switch on “Slipdock” in the same list.'), onStatus,
            createAction(window, app, `gnome-extensions enable ${uuid}`)),
        createPage(slidePicture, __('Slide it open'),
            __('Move the pointer to the bottom of the screen. The dock closes again a moment ' +
                'after you leave it. You can change that, and much more, in the settings.')),
    ];
    const pictures = [null, offPicture, onPicture, slidePicture];

    const carousel = new Adw.Carousel({allow_scroll_wheel: false, spacing: 24});
    pages.forEach(page => carousel.append(page));
    const skip = new Gtk.Button({label: __('Skip')});
    skip.connect('clicked', () => window.close());
    const header = new Adw.HeaderBar({show_title: false, show_end_title_buttons: false});
    header.pack_end(skip);

    const back = new Gtk.Button({label: __('Back'), css_classes: ['pill']});
    const next = new Gtk.Button({css_classes: ['pill', 'suggested-action']});
    let index = 0;
    const go = step => {
        index += step;
        if (index === pages.length) {
            window.close();
            return;
        }
        carousel.scroll_to(pages[index], true);
    };
    const update = () => {
        const isLast = index === pages.length - 1;
        // Keeps its place, so that the other buttons don't move.
        back.opacity = index ? 1 : 0;
        back.sensitive = index > 0;
        skip.visible = !isLast;
        next.label = isLast ? __('Done') : __('Next');
        pictures[index]?.play();
    };
    back.connect('clicked', () => {
        go(-1);
        update();
    });
    next.connect('clicked', () => {
        go(1);
        if (index < pages.length)
            update();
    });
    // Also moved by touch.
    carousel.connect('page-changed', (_carousel, page) => {
        if (page === index)
            return;
        index = page;
        update();
    });
    update();

    const footer = new Gtk.CenterBox({
        start_widget: back,
        center_widget: new Adw.CarouselIndicatorDots({carousel}),
        end_widget: next,
        margin_top: 18,
        margin_bottom: 18,
        margin_start: 24,
        margin_end: 24,
    });
    const view = new Adw.ToolbarView({content: carousel});
    view.add_top_bar(header);
    view.add_bottom_bar(footer);
    window.content = view;
    window.default_widget = next;
    next.grab_focus();

    const states = new ExtensionStates([...Object.keys(OTHER_DOCKS), uuid], () => {
        const other = Object.keys(OTHER_DOCKS).find(dock => states.isEnabled(dock));
        offStatus.update(!other, other
            ? __('%s is still on').format(OTHER_DOCKS[other])
            : __('Already off'));
        const isOn = !!states.isEnabled(uuid);
        onStatus.update(isOn, isOn ? __('Slipdock is on') : __('Slipdock is still off'));
    });

    const keys = new Gtk.EventControllerKey();
    keys.connect('key-pressed', (_controller, key) => {
        if (key !== Gdk.KEY_Escape)
            return Gdk.EVENT_PROPAGATE;
        window.close();
        return Gdk.EVENT_STOP;
    });
    window.add_controller(keys);
    window.connect('close-request', () => {
        states.destroy();
        return false;
    });
    window.present();
    return window;
}
