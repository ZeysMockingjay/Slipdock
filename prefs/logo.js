// The logo, drawn in code so that it can react to the pointer: a screen in
// silver with a dock at its lower edge, and one golden app.
import Cairo from 'cairo';

import {edgePath, radialGradient, roundedRectangle, strokeRimLight, WHITE} from '../drawing.js';
import {createGlowArea} from './glowIcons.js';

// Coordinates below are for a logo of this size.
const DESIGN_SIZE = 128;
const TILE = [6, 6, 116, 116, 30];
const LINE_WIDTH = 7;
const SCREEN = [31.5, 35.5, 65, 57, 14];
// The dock: three apps, and the one in the middle is open.
const APPS = [43.5, 58, 72.5];
const APPS_TOP = 69;
const APP_SIZE = 12;
const OPEN_APP = 1;

// Silver that is bright where the light comes from.
function createSilver() {
    const silver = new Cairo.LinearGradient(34, 28, 94, 102);
    silver.addColorStopRGBA(0, 0.99, 0.99, 1, 1);
    silver.addColorStopRGBA(0.45, 0.8, 0.81, 0.84, 1);
    silver.addColorStopRGBA(1, 0.52, 0.53, 0.57, 1);
    return silver;
}

function createGold(x, y, radius) {
    const gold = new Cairo.LinearGradient(x - radius, y - radius, x + radius, y + radius);
    gold.addColorStopRGBA(0, 1, 0.88, 0.58, 1);
    gold.addColorStopRGBA(1, 0.83, 0.59, 0.2, 1);
    return gold;
}

function drawTile(cr, light) {
    roundedRectangle(cr, ...TILE);
    const tile = new Cairo.LinearGradient(0, 6, 0, 122);
    tile.addColorStopRGBA(0, 0.15, 0.155, 0.175, 1);
    tile.addColorStopRGBA(1, 0.035, 0.035, 0.045, 1);
    cr.setSource(tile);
    cr.fillPreserve();
    // Light that falls in from the corner, and the one of the pointer
    cr.setSource(radialGradient(30, 14, 96, [
        [0, 0.72, 0.78, 0.9, 0.26], [0.5, 0.72, 0.78, 0.9, 0.07], [1, 0.72, 0.78, 0.9, 0],
    ]));
    cr.fillPreserve();
    cr.setSource(radialGradient(light.x, light.y, DESIGN_SIZE * 0.6, [
        [0, ...WHITE, 0.14], [1, ...WHITE, 0],
    ]));
    cr.fill();
    edgePath(cr, ...TILE, 1.5);
    cr.setSourceRGBA(...WHITE, 0.13);
    cr.strokePreserve();
    strokeRimLight(cr, WHITE, light, DESIGN_SIZE * 0.6);
}

function drawMark(cr) {
    const silver = createSilver();
    cr.setSource(silver);
    cr.setLineWidth(LINE_WIDTH);
    roundedRectangle(cr, ...SCREEN);
    cr.stroke();
    APPS.forEach((x, i) => {
        const half = APP_SIZE / 2;
        roundedRectangle(cr, x, APPS_TOP, APP_SIZE, APP_SIZE, 3.6);
        cr.setSource(i === OPEN_APP ? createGold(x + half, APPS_TOP + half, half) : silver);
        cr.fill();
    });
}

// Draw the logo with a light at a place.
export function drawLogo(cr, size, {x, y}) {
    const scale = size / DESIGN_SIZE;
    cr.save();
    cr.scale(scale, scale);
    drawTile(cr, {x: x / scale, y: y / scale});
    drawMark(cr);
    cr.restore();
}

export function createLogo(size) {
    const logo = createGlowArea(size, (cr, light) => drawLogo(cr, size, light));
    // Keep the light exactly under the pointer.
    logo.lightRange = size / 2;
    return logo;
}
