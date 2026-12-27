// Fits the tabs and the buttons for help and support into the settings window.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {gettext as __} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {createBugIcon, createHeartIcon, createInfoIcon} from './glowIcons.js';
import {lightIcons} from './pointerLight.js';

// How far away the pointer is when the light is at the rim of an icon, in pixels.
const LIGHT_RANGE = 110;

// First widget of a type, at any depth.
export function findWidget(widget, type) {
    if (widget instanceof type)
        return widget;
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        const found = findWidget(child, type);
        if (found)
            return found;
    }
    return null;
}

/**
 * Move the tabs from the title bar into a row of their own below it, so that the
 * window can be grabbed anywhere along its top edge.
 */
export function moveTabsBelowTitle(window) {
    const header = findWidget(window.content, Adw.HeaderBar);
    const oldTabs = findWidget(header, Adw.ViewSwitcher);
    const bottomTabs = findWidget(window.content, Adw.ViewSwitcherBar);
    // Leaves room for buttons next to the title in a narrow window.
    header.centering_policy = Adw.CenteringPolicy.LOOSE;
    const titleStack = oldTabs.get_parent();
    const headerStack = titleStack.get_parent();
    const title = findWidget(titleStack, Adw.WindowTitle);

    const tabs = new Adw.ViewSwitcher({
        stack: oldTabs.stack,
        policy: Adw.ViewSwitcherPolicy.WIDE,
        halign: Gtk.Align.CENTER,
        margin_bottom: 6,
    });
    header.get_ancestor(Adw.ToolbarView).add_top_bar(tabs);
    const update = () => {
        if (titleStack.visible_child !== title)
            titleStack.visible_child = title;
        // A narrow window has its tabs at the bottom, and a search has none.
        tabs.visible = !bottomTabs.reveal && headerStack.visible_child_name === 'pages';
    };
    titleStack.connect('notify::visible-child', update);
    headerStack.connect('notify::visible-child', update);
    bottomTabs.connect('notify::reveal', update);
    update();
}

function createButton(icon, label, onClicked) {
    const button = new Gtk.Button({
        child: icon,
        tooltip_text: label,
        valign: Gtk.Align.CENTER,
        css_classes: ['flat', 'image-button'],
    });
    button.update_property([Gtk.AccessibleProperty.LABEL], [label]);
    button.connect('clicked', onClicked);
    return button;
}

// 1: three buttons in the title bar
function addTitleButtons(window, actions) {
    const icons = [createInfoIcon(), createHeartIcon(), createBugIcon()];
    const header = findWidget(window.content, Adw.HeaderBar);
    const buttons = [
        createButton(icons[0], __('About'), actions.about),
        createButton(icons[1], __('Support my work'), actions.support),
        createButton(icons[2], __('Suggestions / Bug reports'), actions.report),
    ];
    buttons.forEach(button => header.pack_end(button));
    return {icons, widgets: buttons};
}

// 2: the main menu of GNOME's apps, and a heart next to it
function addMenu(window, actions) {
    const group = new Gio.SimpleActionGroup();
    for (const name of ['welcome', 'report', 'about']) {
        const action = new Gio.SimpleAction({name});
        action.connect('activate', () => actions[name]());
        group.add_action(action);
    }
    window.insert_action_group('slipdock', group);
    const menu = new Gio.Menu();
    menu.append(__('Welcome Guide'), 'slipdock.welcome');
    menu.append(__('Report a Bug'), 'slipdock.report');
    menu.append(__('About Slipdock'), 'slipdock.about');
    const menuButton = new Gtk.MenuButton({
        icon_name: 'open-menu-symbolic',
        menu_model: menu,
        primary: true,
        tooltip_text: __('Main Menu'),
        valign: Gtk.Align.CENTER,
    });
    const icons = [createHeartIcon()];
    const heart = createButton(icons[0], __('Support my work'), actions.support);
    const header = findWidget(window.content, Adw.HeaderBar);
    header.pack_end(menuButton);
    header.pack_end(heart);
    return {icons, widgets: [menuButton, heart]};
}

// 3: a list at the end of every page
function addLists(window, actions, pages) {
    const icons = [];
    const widgets = pages.map(page => {
        const group = new Adw.PreferencesGroup({title: __('Help and Support')});
        const addRow = (icon, title, suffix, onActivated) => {
            icon.add_css_class('about-badge');
            icons.push(icon);
            const row = new Adw.ActionRow({title, activatable: true});
            row.add_prefix(icon);
            row.add_suffix(new Gtk.Image({icon_name: suffix}));
            row.connect('activated', onActivated);
            group.add(row);
        };
        addRow(createBugIcon(), __('Report a Bug'), 'adw-external-link-symbolic', actions.report);
        addRow(createHeartIcon(), __('Support my work'), 'adw-external-link-symbolic',
            actions.support);
        addRow(createInfoIcon(), __('About Slipdock'), 'go-next-symbolic', actions.about);
        page.add(group);
        return group;
    });
    return {icons, widgets};
}

// 4: a toolbar below the pages, with the names next to the icons
function addToolbar(window, actions) {
    const icons = [createBugIcon(), createHeartIcon(), createInfoIcon()];
    const box = new Gtk.Box({spacing: 6, halign: Gtk.Align.CENTER, css_classes: ['toolbar']});
    const add = (icon, label, onClicked) => {
        const content = new Gtk.Box({spacing: 8});
        content.append(icon);
        content.append(new Gtk.Label({label}));
        const button = new Gtk.Button({child: content, css_classes: ['flat']});
        button.connect('clicked', onClicked);
        box.append(button);
    };
    add(icons[0], __('Report a Bug'), actions.report);
    add(icons[1], __('Support'), actions.support);
    add(icons[2], __('About'), actions.about);
    findWidget(window.content, Adw.ToolbarView).add_bottom_bar(box);
    return {icons, widgets: [box]};
}

/** Try the places for the buttons, with a switch in the title bar. For testing only. */
export function addButtonsToTry(window, actions, pages) {
    const places = [
        addTitleButtons(window, actions),
        addMenu(window, actions),
        addLists(window, actions, pages),
        addToolbar(window, actions),
    ];
    const show = chosen => places.forEach(({widgets}, index) =>
        widgets.forEach(widget => {
            widget.visible = index === chosen;
        }));
    const names = ['Title bar', 'Menu and heart', 'List on every page', 'Bottom toolbar'];
    const switcher = new Gtk.Box({
        css_classes: ['linked'], halign: Gtk.Align.CENTER, margin_bottom: 6,
    });
    let first = null;
    names.forEach((name, index) => {
        const button = new Gtk.ToggleButton({
            label: `${index + 1}`, tooltip_text: name, group: first, active: index === 0,
        });
        first ??= button;
        button.connect('toggled', () => button.active && show(index));
        switcher.append(button);
    });
    findWidget(window.content, Adw.ToolbarView).add_top_bar(switcher);
    show(0);

    const icons = places.flatMap(place => place.icons);
    icons.forEach(icon => {
        icon.lightRange = LIGHT_RANGE;
    });
    lightIcons(window, icons);
}
