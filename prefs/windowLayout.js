// Fits the tabs and the buttons for help and support into the settings window.
import Adw from 'gi://Adw';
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

/**
 * Add the buttons for help and support to the title bar, where they are always at
 * hand and never cover the settings.
 *
 * @param {Adw.PreferencesWindow} window
 * @param {{report: Function, support: Function, about: Function}} actions
 */
export function addTitleButtons(window, actions) {
    const header = findWidget(window.content, Adw.HeaderBar);
    // Leaves enough room for the title in a narrow window.
    header.centering_policy = Adw.CenteringPolicy.LOOSE;
    const icons = [];
    const add = (icon, label, onClicked) => {
        const button = new Gtk.Button({
            child: icon,
            tooltip_text: label,
            valign: Gtk.Align.CENTER,
            css_classes: ['flat', 'image-button'],
        });
        button.update_property([Gtk.AccessibleProperty.LABEL], [label]);
        button.connect('clicked', onClicked);
        header.pack_end(button);
        // The window is large, so the light would hardly move at its edge.
        icon.lightRange = LIGHT_RANGE;
        icons.push(icon);
    };
    // From the right
    add(createInfoIcon(), __('About'), actions.about);
    add(createHeartIcon(), __('Support my work'), actions.support);
    add(createBugIcon(), __('Suggestions / Bug reports'), actions.report);
    lightIcons(window, icons);
}
