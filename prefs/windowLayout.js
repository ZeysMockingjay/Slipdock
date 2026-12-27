// Fits the tabs and the About button into the settings window.
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import {gettext as __} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {createInfoIcon} from './glowIcons.js';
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

/** Add the About button to the title bar. Help and support are in its window. */
export function addAboutButton(window, onClicked) {
    const icon = createInfoIcon();
    // The window is large, so the light would hardly move at its edge.
    icon.lightRange = LIGHT_RANGE;
    const label = __('About');
    const button = new Gtk.Button({
        child: icon,
        tooltip_text: label,
        valign: Gtk.Align.CENTER,
        css_classes: ['flat', 'image-button'],
    });
    button.update_property([Gtk.AccessibleProperty.LABEL], [label]);
    button.connect('clicked', onClicked);
    findWidget(window.content, Adw.HeaderBar).pack_end(button);
    lightIcons(window, [icon]);
}
