import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import {gettext as __} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {createBugIcon, createHeartIcon, createInfoIcon} from './glowIcons.js';
import {createLogo} from './logo.js';
import {lightIcons} from './pointerLight.js';
import {openUri} from './widgets.js';

export const SUPPORT_URI = 'https://buymeacoffee.com/MaximilianRosenbaum';
export const getIssuesUri = metadata => `${metadata.url}/issues`;
const ORIGINAL_URI = 'https://github.com/ubuntu/dash-to-dock';

function createRow(icon, title, subtitle, suffixIcon, onActivated) {
    icon.add_css_class('about-badge');
    const row = new Adw.ActionRow({title, subtitle, activatable: true});
    row.add_prefix(icon);
    row.add_suffix(new Gtk.Image({
        icon_name: suffixIcon,
        accessible_role: Gtk.AccessibleRole.PRESENTATION,
    }));
    row.connect('activated', onActivated);
    return row;
}

// List row that opens a web page.
function createLinkRow(window, icon, title, subtitle, uri) {
    return createRow(
        icon, title, subtitle, 'adw-external-link-symbolic', () => openUri(window, uri));
}

// Show version, credits and links, laid out like GNOME's own About dialogs.
export function showAboutWindow(parent, {metadata}, onWelcome) {
    const view = new Adw.ToolbarView();
    view.add_top_bar(new Adw.HeaderBar({show_title: false}));
    const window = new Adw.Window({
        title: __('About'),
        transient_for: parent,
        resizable: false,
        default_width: 400,
        content: view,
    });
    const escape = new Gtk.ShortcutController();
    escape.add_shortcut(Gtk.Shortcut.new(
        Gtk.ShortcutTrigger.parse_string('Escape'),
        Gtk.NamedAction.new('window.close')));
    window.add_controller(escape);

    const content = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        margin_bottom: 24,
        margin_start: 24,
        margin_end: 24,
    });
    const logo = createLogo(96);
    content.append(logo);
    content.append(new Gtk.Label({
        label: 'Slipdock',
        margin_top: 18,
        css_classes: ['title-1'],
    }));
    content.append(new Gtk.Label({
        label: __('by %s').format('Maximilian Rosenbaum'),
        margin_top: 6,
    }));
    content.append(new Gtk.Label({
        label: metadata['version-name'] ?? `${metadata.version}`,
        halign: Gtk.Align.CENTER,
        margin_top: 18,
        css_classes: ['about-version'],
    }));
    content.append(new Gtk.Label({
        label: __('Based on %s, created by Michele\n' +
            'and built over many years by its contributors.\nThank you!')
            .format(`<a href="${ORIGINAL_URI}">Dash to Dock</a>`),
        use_markup: true,
        wrap: true,
        justify: Gtk.Justification.CENTER,
        margin_top: 18,
    }));

    const icons = [createBugIcon(), createHeartIcon(), createInfoIcon()];
    const links = new Gtk.ListBox({
        selection_mode: Gtk.SelectionMode.NONE,
        margin_top: 24,
        css_classes: ['boxed-list'],
    });
    links.append(createLinkRow(
        window, icons[0], __('Report a Bug'), __('Tell me what went wrong on GitHub'),
        getIssuesUri(metadata)));
    links.append(createLinkRow(
        window, icons[1], __('Buy Me a Coffee'),
        __('Built in my free time, fuelled by coffee'),
        SUPPORT_URI));
    links.append(createRow(
        icons[2], __('Welcome Guide'), __('How to switch to this dock'), 'go-next-symbolic',
        () => {
            window.close();
            onWelcome();
        }));
    content.append(links);
    content.append(new Gtk.Label({
        label: __('Free software under the GNU GPL, version 2 or later.\n' +
            'It comes with absolutely no warranty.'),
        wrap: true,
        justify: Gtk.Justification.CENTER,
        margin_top: 18,
        css_classes: ['caption', 'dim-label'],
    }));
    view.content = content;

    lightIcons(window, [logo, ...icons]);
    window.present();
    return window;
}
