// The logo, drawn in code so that it can react to the pointer: a desktop with a
// dock that slips in from below.
import Cairo from 'cairo';

import {edgePath, radialGradient, roundedRectangle, strokeRimLight, WHITE} from '../drawing.js';
import {createGlowArea} from './glowIcons.js';

// Coordinates below are for a logo of this size.
const DESIGN_SIZE = 128;
const DESKTOP = [6, 6, 116, 116, 30];
const DOCK = [20, 76, 88, 32, 13];
const APPS = [
    [0.96, 0.45, 0.32],
    [0.98, 0.76, 0.34],
    [0.42, 0.79, 0.6],
    [0.4, 0.66, 0.96],
];
const APP_SIZE = 15;
const APP_GAP = 5;

function drawLight(cr, x, y, strength) {
    cr.setSource(radialGradient(x, y, DESIGN_SIZE * 0.6, [
        [0, ...WHITE, strength],
        [1, ...WHITE, 0],
    ]));
}

function drawEdge(cr, box, light, opacity) {
    edgePath(cr, ...box, 1.5);
    cr.setSourceRGBA(...WHITE, opacity);
    cr.strokePreserve();
    strokeRimLight(cr, WHITE, light, DESIGN_SIZE * 0.6);
}

// Draw the logo with a light at a place.
export function drawLogo(cr, size, {x: lightX, y: lightY}) {
    const scale = size / DESIGN_SIZE;
    const light = {x: lightX / scale, y: lightY / scale};
    cr.save();
    cr.scale(scale, scale);

    roundedRectangle(cr, ...DESKTOP);
    const desktop = new Cairo.LinearGradient(0, 6, 40, 122);
    desktop.addColorStopRGBA(0, 0.33, 0.3, 0.74, 1);
    desktop.addColorStopRGBA(0.6, 0.23, 0.36, 0.72, 1);
    desktop.addColorStopRGBA(1, 0.15, 0.5, 0.66, 1);
    cr.setSource(desktop);
    cr.fillPreserve();
    drawLight(cr, light.x, light.y, 0.24);
    cr.fill();
    drawEdge(cr, DESKTOP, light, 0.3);

    roundedRectangle(cr, ...DOCK);
    cr.setSourceRGBA(0.07, 0.09, 0.2, 0.62);
    cr.fill();
    const [dockX, dockY, dockWidth, dockHeight] = DOCK;
    const appsWidth = APPS.length * APP_SIZE + (APPS.length - 1) * APP_GAP;
    APPS.forEach((color, i) => {
        roundedRectangle(cr,
            dockX + (dockWidth - appsWidth) / 2 + i * (APP_SIZE + APP_GAP),
            dockY + (dockHeight - APP_SIZE) / 2, APP_SIZE, APP_SIZE, 4.5);
        cr.setSourceRGBA(...color, 1);
        cr.fillPreserve();
        drawLight(cr, light.x, light.y, 0.3);
        cr.fill();
    });
    drawEdge(cr, DOCK, light, 0.35);
    cr.restore();
}

export function createLogo(size) {
    const logo = createGlowArea(size, (cr, light) => drawLogo(cr, size, light));
    // Keep the light exactly under the pointer.
    logo.lightRange = size / 2;
    return logo;
}
