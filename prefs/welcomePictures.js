// Pictures for the welcome guide of this dock.
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';

import {edgePath, roundedRectangle, WHITE} from '../drawing.js';
import {
    between, CARD_HEIGHT, CARD_WIDTH, createCardPicture, createPicture, drawDesktop,
    drawHighlight, drawPointer, HEIGHT, land, mix, WIDTH
} from './guidePictures.js';

const APP_ICON_SIZE = 24;
const APPS = [
    [0.96, 0.45, 0.32],
    [0.98, 0.76, 0.34],
    [0.42, 0.79, 0.6],
    [0.4, 0.66, 0.96],
    [0.72, 0.55, 0.93],
];
const ACCENT = [0.36, 0.55, 0.96];
const ROWS = {left: 92, top: 76, width: 276, height: 52};

function drawText(area, cr, text, x, y, {size = 11, isBold = false, opacity = 1} = {}) {
    const layout = area.create_pango_layout(text);
    const font = area.get_pango_context().get_font_description().copy();
    font.set_absolute_size(size * Pango.SCALE);
    font.set_weight(isBold ? Pango.Weight.BOLD : Pango.Weight.NORMAL);
    layout.set_font_description(font);
    layout.set_width((ROWS.width - 90) * Pango.SCALE);
    layout.set_ellipsize(Pango.EllipsizeMode.END);
    const [, height] = layout.get_pixel_size();
    cr.setSourceRGBA(...WHITE, opacity);
    cr.moveTo(x, y - height / 2);
    PangoCairo.show_layout(cr, layout);
}

// The icon of an app, in the style of the user's desktop.
function drawIcon(area, cr, icon, size) {
    // Loaded larger, to be sharp on every screen
    const paintable = Gtk.IconTheme.get_for_display(area.get_display()).lookup_by_gicon(
        icon, size * 2, area.get_scale_factor(), area.get_direction(), 0);
    const snapshot = new Gtk.Snapshot();
    paintable.snapshot(snapshot, size, size);
    snapshot.to_node()?.draw(cr);
}

function drawSwitch(cr, x, y, share) {
    roundedRectangle(cr, x, y, 40, 22, 11);
    cr.setSourceRGBA(...ACCENT.map(value => mix(0.42, value, share)), 1);
    cr.fill();
    cr.arc(x + 11 + 18 * share, y + 11, 8.5, 0, 2 * Math.PI);
    cr.setSourceRGBA(...WHITE, 1);
    cr.fill();
}

// The Extensions app with two docks, of which one is switched.
function drawExtensions(area, cr, time, {title, icon, names, states, target}) {
    drawDesktop(cr);
    const {left, top, width, height} = ROWS;
    const window = [left - 22, 26, width + 44, 178, 14];
    roundedRectangle(cr, ...window);
    cr.setSourceRGBA(0.13, 0.13, 0.16, 1);
    cr.fill();
    edgePath(cr, ...window, 1);
    cr.setSourceRGBA(...WHITE, 0.16);
    cr.stroke();
    if (icon) {
        cr.save();
        cr.translate(left, 51 - APP_ICON_SIZE / 2);
        drawIcon(area, cr, icon, APP_ICON_SIZE);
        cr.restore();
    }
    drawText(area, cr, title, left + (icon ? APP_ICON_SIZE + 9 : 0), 51, {size: 13, isBold: true});

    const press = between(time, 0.42, 0.5);
    const change = between(time, 0.46, 0.56);
    names.forEach((name, i) => {
        const y = top + i * (height + 6);
        roundedRectangle(cr, left, y, width, height, 9);
        cr.setSourceRGBA(...WHITE, i === target ? 0.13 : 0.06);
        cr.fill();
        drawText(area, cr, name, left + 16, y + height / 2,
            {size: 14, opacity: i === target ? 1 : 0.6});
        const state = i === target ? mix(states[i], 1 - states[i], change) : states[i];
        drawSwitch(cr, left + width - 56, y + (height - 22) / 2, state);
    });

    const way = between(time, 0.08, 0.4);
    const targetX = left + width - 36;
    const targetY = top + target * (height + 6) + height / 2 + 2;
    drawPointer(cr, mix(210, targetX, way), mix(214, targetY, way), press < 1 ? press : 0);
}

// The dock slips in when the pointer touches the edge, and out some time later.
function drawSlide(area, cr, time) {
    drawDesktop(cr);
    roundedRectangle(cr, 0, 0, WIDTH, HEIGHT, 16);
    cr.clip();
    roundedRectangle(cr, 70, 30, 320, 180, 12);
    cr.setSourceRGBA(...WHITE, 0.13);
    cr.fill();
    roundedRectangle(cr, 70, 30, 320, 26, 12);
    cr.setSourceRGBA(...WHITE, 0.1);
    cr.fill();

    const open = land(time, 0.3, 0.42) - between(time, 0.88, 0.97);
    const dockWidth = 236;
    const x = (WIDTH - dockWidth) / 2;
    const y = HEIGHT - 60 * open;
    roundedRectangle(cr, x, y, dockWidth, 52, 16);
    cr.setSourceRGBA(0.09, 0.09, 0.14, 0.92);
    cr.fill();
    edgePath(cr, x, y, dockWidth, 52, 16, 1.5);
    cr.setSourceRGBA(...WHITE, 0.25);
    cr.stroke();
    APPS.forEach((color, i) => {
        roundedRectangle(cr, x + 14 + i * 43, y + 9, 34, 34, 9);
        cr.setSourceRGBA(...color, 1);
        cr.fill();
    });

    const down = between(time, 0.06, 0.3);
    const up = between(time, 0.4, 0.5);
    const away = between(time, 0.6, 0.76);
    const pointerY = mix(mix(mix(70, HEIGHT - 3, down), HEIGHT - 34, up), 96, away);
    drawPointer(cr, mix(mix(280, 236, down), 300, away), pointerY);
}

/**
 * @param {string} title - of the app for extensions
 * @param {Gio.Icon?} icon - of this app, if there is one
 * @param {string[]} names - of the old dock and this one
 * @param {boolean} isOff - whether to turn the old one off or this one on
 * @param {string} description - for screen readers
 */
export function createSwitchPicture(title, icon, names, isOff, description) {
    const options = {title, icon, names, states: [isOff ? 1 : 0, 0], target: isOff ? 0 : 1};
    return createPicture(
        (area, cr, time) => drawExtensions(area, cr, time, options), description,
        {stillTime: 0.7});
}

export function createSlidePicture(description) {
    return createPicture(drawSlide, description, {stillTime: 0.55});
}

// The dock on the card of a design, with the pointer moving along it
function drawDesign(cr, time, isHighlighted) {
    drawDesktop(cr, CARD_WIDTH, CARD_HEIGHT);
    const [x, y, width, height] = [38, CARD_HEIGHT - 74, 224, 56];
    roundedRectangle(cr, x, y, width, height, 18);
    cr.setSourceRGBA(0.22, 0.22, 0.23, 1);
    cr.fill();
    APPS.forEach((color, i) => {
        roundedRectangle(cr, x + 13 + i * 41, y + 11, 34, 34, 9);
        cr.setSourceRGBA(...color, 1);
        cr.fill();
    });
    const way = between(time, 0, 0.5) - between(time, 0.5, 1);
    const pointer = {x: mix(52, 236, way), y: y - 12 + 10 * Math.sin(4 * Math.PI * time)};
    if (isHighlighted)
        drawHighlight(cr, [x, y, width, height, 18], pointer, 120);
    drawPointer(cr, pointer.x, pointer.y);
}

export function createDesignPicture(isHighlighted, description) {
    return createCardPicture(
        (_area, cr, time) => drawDesign(cr, time, isHighlighted), description);
}
