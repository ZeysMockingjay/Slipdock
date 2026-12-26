// Parts of the settings, and controls that show what a setting does.
import Cairo from 'cairo';
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {edgePath, roundedRectangle, WHITE} from '../drawing.js';

const DRAWING_WIDTH = 54;
const DRAWING_HEIGHT = 36;
// The dock follows a slider with this delay, as it is built anew for some.
const SLIDER_DELAY_MS = 150;
// For those that only change how it is drawn.
const LIVE_DELAY_MS = 40;

const {DEFAULT, GET, INVERT_BOOLEAN} = Gio.SettingsBindFlags;

/**
 * Small drawing of a screen in the text color, with a dock and maybe a window.
 *
 * @param {object} params
 * @param {string} params.side - where the dock is
 * @param {number} params.dock - how visible the dock is, 0 to 1
 * @param {number[]} [params.window] - x, y, width and height of a window, 0 to 1
 */
export function createScreenDrawing({side = 'bottom', dock = 1, window = null}) {
    const area = new Gtk.DrawingArea({
        content_width: DRAWING_WIDTH,
        content_height: DRAWING_HEIGHT,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
        accessible_role: Gtk.AccessibleRole.PRESENTATION,
    });
    const [width, height] = [DRAWING_WIDTH, DRAWING_HEIGHT];
    area.set_draw_func((_area, cr) => {
        const {red, green, blue, alpha} = area.get_color();
        const setOpacity = opacity => cr.setSourceRGBA(red, green, blue, alpha * opacity);
        cr.setLineWidth(1.5);
        setOpacity(0.75);
        roundedRectangle(cr, 1, 1, width - 2, height - 2, 5);
        cr.stroke();
        if (window) {
            const [x, y, windowWidth, windowHeight] = window;
            setOpacity(0.28);
            roundedRectangle(cr, x * width, y * height,
                windowWidth * width, windowHeight * height, 3);
            cr.fill();
        }
        if (dock) {
            const isUpright = side === 'left' || side === 'right';
            const [dockWidth, dockHeight] = isUpright ? [5, 20] : [28, 5];
            const x = {left: 4, right: width - 4 - dockWidth}[side] ?? (width - dockWidth) / 2;
            const y = {top: 4, bottom: height - 4 - dockHeight}[side] ?? (height - dockHeight) / 2;
            setOpacity(dock);
            roundedRectangle(cr, x, y, dockWidth, dockHeight, 2.5);
            cr.fill();
        }
        cr.$dispose();
    });
    return area;
}

// Small dock with a highlight line, exaggerated to be seen at this size.
export function createLineDrawing({thickness = 0, strength = 0}) {
    const area = new Gtk.DrawingArea({
        content_width: DRAWING_WIDTH,
        content_height: DRAWING_HEIGHT,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
        accessible_role: Gtk.AccessibleRole.PRESENTATION,
    });
    area.set_draw_func((_area, cr, width, height) => {
        const box = [2, 6, width - 4, height - 12, 9];
        const dock = new Cairo.LinearGradient(0, 6, 0, height - 6);
        dock.addColorStopRGBA(0, 0.27, 0.27, 0.32, 1);
        dock.addColorStopRGBA(1, 0.2, 0.2, 0.24, 1);
        roundedRectangle(cr, ...box);
        cr.setSource(dock);
        cr.fill();
        if (strength) {
            edgePath(cr, ...box, thickness * 1.5);
            cr.setSourceRGBA(...WHITE, Math.min(1, strength * 5));
            cr.stroke();
        }
        cr.$dispose();
    });
    return area;
}

/**
 * Row of buttons of which one is selected.
 *
 * @param {{value: *, label: string, child: Gtk.Widget}[]} options
 * @param {Function} onChosen - called with the value of a clicked button
 */
export function createChoice(options, onChosen) {
    const box = new Gtk.Box({
        spacing: 8,
        homogeneous: true,
        margin_top: 10,
        margin_bottom: 10,
        margin_start: 10,
        margin_end: 10,
    });
    const buttons = options.map(({value, label, child}) => {
        const content = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 8,
            valign: Gtk.Align.CENTER,
        });
        content.append(child);
        content.append(new Gtk.Label({
            label,
            wrap: true,
            justify: Gtk.Justification.CENTER,
            css_classes: ['caption'],
        }));
        const button = new Gtk.ToggleButton({child: content, css_classes: ['choice-button']});
        button.connect('clicked', () => {
            // Clicking the selected one changes nothing, and doesn't turn it off.
            if (button.active)
                onChosen(value);
            button.active = true;
        });
        box.append(button);
        return [value, button];
    });
    // Mark a value; none of the buttons if it isn't one of the options.
    const select = selected => {
        for (const [value, button] of buttons)
            button.active = value === selected;
    };
    return {widget: box, select};
}

/**
 * Row of round buttons with glowing icons. The label of a button appears next to
 * the row right away when the pointer or keyboard focus is on it.
 *
 * @param {{icon: Gtk.Widget, label: string, onClicked: Function}[]} buttons
 */
export function createGlowButtons(buttons) {
    const text = new Gtk.Label({css_classes: ['glow-button-label']});
    const revealer = new Gtk.Revealer({
        child: text,
        transition_type: Gtk.RevealerTransitionType.CROSSFADE,
        transition_duration: 120,
        valign: Gtk.Align.CENTER,
        can_target: false,
    });
    const row = new Gtk.Box({spacing: 6});
    row.append(revealer);
    for (const {icon, label, onClicked} of buttons) {
        const button = new Gtk.Button({
            child: icon,
            css_classes: ['round-button', 'glow-button'],
        });
        button.update_property([Gtk.AccessibleProperty.LABEL], [label]);
        button.connect('clicked', onClicked);
        button.connect('state-flags-changed', () => {
            const active = Gtk.StateFlags.PRELIGHT | Gtk.StateFlags.FOCUS_VISIBLE;
            if (button.get_state_flags() & active) {
                text.label = label;
                revealer.reveal_child = true;
            } else if (text.label === label) {
                revealer.reveal_child = false;
            }
        });
        row.append(button);
    }
    return row;
}

// Let the mouse wheel scroll the page instead of changing what it passes.
function ignoreWheel(widget) {
    const controllers = widget.observe_controllers();
    for (let i = controllers.get_n_items() - 1; i >= 0; i--) {
        const controller = controllers.get_item(i);
        if (controller instanceof Gtk.EventControllerScroll)
            controller.propagation_phase = Gtk.PropagationPhase.NONE;
    }
}

export function openUri(window, uri) {
    new Gtk.UriLauncher({uri}).launch(window, null, null);
}

/**
 * Creates rows for settings, and remembers which settings are on the same page,
 * so that they can be reset together.
 */
export class RowFactory {
    constructor(settings) {
        this.settings = settings;
        this.keys = [];
        this._handlers = [];
        this._pending = new Map();
    }

    destroy() {
        for (const save of [...this._pending.values()])
            save();
        this._handlers.forEach(id => this.settings.disconnect(id));
        this._handlers = [];
    }

    // Returns a function that brings the settings back.
    reset() {
        for (const save of [...this._pending.values()])
            save();
        const values = this.keys.map(key => [key, this.settings.get_user_value(key)]);
        this.keys.forEach(key => this.settings.reset(key));
        return () => values.forEach(([key, value]) => {
            if (value)
                this.settings.set_value(key, value);
        });
    }

    // Call now, and whenever one of the settings changes.
    watch(keys, update) {
        for (const key of keys)
            this._handlers.push(this.settings.connect(`changed::${key}`, update));
        update();
    }

    // Only usable while a switch is on (or off, with a "!" in front of the key).
    needs(widget, key) {
        if (key.startsWith('!'))
            this.settings.bind(key.slice(1), widget, 'sensitive', GET | INVERT_BOOLEAN);
        else
            this.settings.bind(key, widget, 'sensitive', GET);
        return widget;
    }

    toggle(key, title, subtitle = '', {isInverted = false} = {}) {
        this.keys.push(key);
        const row = new Adw.SwitchRow({title, subtitle});
        this.settings.bind(key, row, 'active', isInverted ? INVERT_BOOLEAN : DEFAULT);
        return row;
    }

    // A switch with more settings below, which can be opened at any time.
    expander(key, title, subtitle, rows) {
        this.keys.push(key);
        const row = new Adw.ExpanderRow({title, subtitle});
        const toggle = new Gtk.Switch({valign: Gtk.Align.CENTER});
        this.settings.bind(key, toggle, 'active', DEFAULT);
        toggle.update_property([Gtk.AccessibleProperty.LABEL], [title]);
        row.add_suffix(toggle);
        for (const child of rows) {
            row.add_row(child);
            this.needs(child, key);
        }
        return row;
    }

    // `labels` in the order of the values.
    choice(key, title, subtitle, labels, values = labels.map((_label, i) => i)) {
        this.keys.push(key);
        const row = new Adw.ComboRow({
            title, subtitle, model: Gtk.StringList.new(labels),
        });
        this.watch([key], () => {
            row.selected = Math.max(0, values.indexOf(this.settings.get_enum(key)));
        });
        row.connect('notify::selected', () => {
            const value = values[row.selected];
            if (value !== undefined && value !== this.settings.get_enum(key))
                this.settings.set_enum(key, value);
        });
        return row;
    }

    /**
     * @param {string} key
     * @param {string} title
     * @param {string} subtitle
     * @param {object} range - lower, upper, step, digits, and what the setting is
     *     multiplied with, like 1000 to show seconds as milliseconds
     */
    number(key, title, subtitle, {lower = 0, upper, step = 1, digits = 0, factor = 1}) {
        this.keys.push(key);
        const isInteger = this.settings.get_value(key).get_type_string() === 'i';
        const get = () => factor *
            (isInteger ? this.settings.get_int(key) : this.settings.get_double(key));
        const row = new Adw.SpinRow({
            title,
            subtitle,
            digits,
            adjustment: new Gtk.Adjustment({
                lower, upper, step_increment: step, page_increment: step * 5,
            }),
        });
        this.watch([key], () => {
            row.value = get();
        });
        row.connect('notify::value', () => {
            if (Math.abs(row.value - get()) < step / 1000)
                return;
            if (isInteger)
                this.settings.set_int(key, Math.round(row.value / factor));
            else
                this.settings.set_double(key, row.value / factor);
        });
        return row;
    }

    // `format` turns a value into its label. The dock follows a live slider at once.
    slider(key, title, subtitle,
        {lower, upper, step, marks = [], format, isLive = false}) {
        this.keys.push(key);
        const isInteger = this.settings.get_value(key).get_type_string() === 'i';
        const get = () =>
            isInteger ? this.settings.get_int(key) : this.settings.get_double(key);
        const scale = new Gtk.Scale({
            adjustment: new Gtk.Adjustment({
                lower, upper, step_increment: step, page_increment: step * 5,
            }),
            digits: isInteger ? 0 : 2,
            draw_value: true,
            value_pos: Gtk.PositionType.LEFT,
            width_request: 260,
            valign: Gtk.Align.CENTER,
        });
        ignoreWheel(scale);
        scale.set_format_value_func((_scale, value) => format(value));
        marks.forEach(mark => scale.add_mark(mark, Gtk.PositionType.BOTTOM, null));
        scale.update_property([Gtk.AccessibleProperty.LABEL], [title]);
        this.watch([key], () => {
            if (!this._pending.has(key))
                scale.set_value(get());
        });
        scale.connect('value-changed', () => {
            if (scale.get_value() !== get())
                this._saveSoon(key, isInteger, () => scale.get_value(), isLive);
        });
        const row = new Adw.ActionRow({title, subtitle});
        row.add_suffix(scale);
        return row;
    }

    _saveSoon(key, isInteger, getValue, isLive) {
        // That one will save the latest value.
        if (isLive && this._pending.has(key))
            return;
        this._pending.get(key)?.cancel();
        const cancel = () => {
            GLib.Source.remove(id);
            this._pending.delete(key);
        };
        const save = () => {
            cancel();
            if (isInteger)
                this.settings.set_int(key, Math.round(getValue()));
            else
                this.settings.set_double(key, getValue());
        };
        const delay = isLive ? LIVE_DELAY_MS : SLIDER_DELAY_MS;
        const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
            save();
            return GLib.SOURCE_REMOVE;
        });
        save.cancel = cancel;
        this._pending.set(key, save);
    }

    color(key, title, subtitle = '') {
        this.keys.push(key);
        const button = new Gtk.ColorDialogButton({
            dialog: new Gtk.ColorDialog({title, with_alpha: false}),
            valign: Gtk.Align.CENTER,
        });
        const get = () => {
            const rgba = new Gdk.RGBA();
            rgba.parse(this.settings.get_string(key));
            return rgba;
        };
        this.watch([key], () => {
            button.rgba = get();
        });
        button.connect('notify::rgba', () => {
            if (!button.rgba.equal(get()))
                this.settings.set_string(key, button.rgba.to_string());
        });
        const row = new Adw.ActionRow({title, subtitle, activatable_widget: button});
        row.add_suffix(button);
        return row;
    }
}
