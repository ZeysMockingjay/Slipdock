// Pictures for the welcome guide: small scenes that show what to do, again and again.
import Cairo from 'cairo';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';

import {edgePath, roundedRectangle, WHITE} from '../drawing.js';

const WIDTH = 460;
const HEIGHT = 230;
const LOOP_SECONDS = 4;
const APPS = [
    [0.96, 0.45, 0.32],
    [0.98, 0.76, 0.34],
    [0.42, 0.79, 0.6],
    [0.4, 0.66, 0.96],
    [0.72, 0.55, 0.93],
];
const ACCENT = [0.36, 0.55, 0.96];
const ROWS = {left: 92, top: 76, width: 276, height: 52};

// How far something is between two moments, with a slow start and end.
function between(time, start, end) {
    const x = Math.min(1, Math.max(0, (time - start) / (end - start)));
    return x * x * (3 - 2 * x);
}

const mix = (from, to, share) => from + (to - from) * share;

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

function drawDesktop(cr) {
    roundedRectangle(cr, 0, 0, WIDTH, HEIGHT, 16);
    const desktop = new Cairo.LinearGradient(0, 0, WIDTH * 0.5, HEIGHT);
    desktop.addColorStopRGBA(0, 0.33, 0.3, 0.74, 1);
    desktop.addColorStopRGBA(0.6, 0.23, 0.36, 0.72, 1);
    desktop.addColorStopRGBA(1, 0.15, 0.5, 0.66, 1);
    cr.setSource(desktop);
    cr.fill();
}

// The tip is at the given place.
function drawPointer(cr, x, y, press = 0) {
    if (press) {
        cr.arc(x, y, 6 + 14 * press, 0, 2 * Math.PI);
        cr.setSourceRGBA(...WHITE, 0.5 * (1 - press));
        cr.fill();
    }
    cr.save();
    cr.translate(x, y);
    cr.scale(1.25, 1.25);
    const points = [[0, 0], [0, 16], [4, 12.4], [6.8, 18.4], [9.4, 17.2], [6.7, 11.4], [12, 11]];
    cr.newPath();
    points.forEach(point => cr.lineTo(...point));
    cr.closePath();
    cr.setSourceRGBA(0.08, 0.08, 0.12, 1);
    cr.fillPreserve();
    cr.setSourceRGBA(...WHITE, 1);
    cr.setLineWidth(1.3);
    cr.stroke();
    cr.restore();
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
function drawExtensions(area, cr, time, {title, names, states, target}) {
    drawDesktop(cr);
    const {left, top, width, height} = ROWS;
    const window = [left - 22, 26, width + 44, 178, 14];
    roundedRectangle(cr, ...window);
    cr.setSourceRGBA(0.13, 0.13, 0.16, 1);
    cr.fill();
    edgePath(cr, ...window, 1);
    cr.setSourceRGBA(...WHITE, 0.16);
    cr.stroke();
    drawText(area, cr, title, left, 51, {size: 13, isBold: true});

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

    const open = between(time, 0.3, 0.4) - between(time, 0.88, 0.97);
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

function createPicture(draw, description, stillTime) {
    const area = new Gtk.DrawingArea({
        content_width: WIDTH,
        content_height: HEIGHT,
        halign: Gtk.Align.CENTER,
        accessible_role: Gtk.AccessibleRole.IMG,
    });
    area.update_property([Gtk.AccessibleProperty.LABEL], [description]);
    let start = 0;
    let time = stillTime;
    area.set_draw_func((_area, cr) => {
        draw(area, cr, time);
        cr.$dispose();
    });
    // From the beginning, or just the result for those who don't want movement.
    area.play = () => {
        start = 0;
    };
    area.add_tick_callback((_widget, clock) => {
        if (!Gtk.Settings.get_default().gtk_enable_animations) {
            time = stillTime;
            return true;
        }
        const now = clock.get_frame_time() / 1000000;
        start ||= now;
        time = (now - start) / LOOP_SECONDS % 1;
        area.queue_draw();
        return true;
    });
    return area;
}

/**
 * @param {string} title - of the app for extensions
 * @param {string[]} names - of the old dock and this one
 * @param {boolean} isOff - whether to turn the old one off or this one on
 * @param {string} description - for screen readers
 */
export function createSwitchPicture(title, names, isOff, description) {
    const options = {title, names, states: [isOff ? 1 : 0, 0], target: isOff ? 0 : 1};
    return createPicture(
        (area, cr, time) => drawExtensions(area, cr, time, options), description, 0.7);
}

export function createSlidePicture(description) {
    return createPicture(drawSlide, description, 0.55);
}
