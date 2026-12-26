import {
    Clutter,
    St,
} from './dependencies/gi.js';

import {
    Docking,
    Utils,
} from './imports.js';

import {easeTowards, edgePath, strokeRimLight, WHITE} from './drawing.js';
import {PointerWatch} from './pointerWatch.js';

const SETTINGS = [
    'highlight-thickness', 'highlight-strength', 'highlight-follows-pointer',
    'highlight-light-strength', 'highlight-light-size',
];
// How far the light goes along the edge, relative to the thickness of the dock.
const LIGHT_REACH = 3;

// Whether to avoid movement; always false before St.ReducedMotion existed.
function prefersReducedMotion() {
    const reduce = St.ReducedMotion?.REDUCE;
    return reduce !== undefined && St.Settings.get().reducedMotion === reduce;
}

/**
 * A line on the edge of the dock, and optionally a light on it that follows the
 * pointer. It only looks for the pointer while that light can be seen.
 */
export class Highlight {
    constructor(dock) {
        this._dock = dock;
        this._background = dock.dash._background;
        this._watch = null;
        // Position of the light in the drawing; null while it is off.
        this._light = null;
        this._target = null;

        this.actor = new St.DrawingArea({name: 'slipdockHighlight', reactive: false});
        this.actor.add_constraint(new Clutter.BindConstraint({
            source: this._background,
            coordinate: Clutter.BindCoordinate.ALL,
        }));
        this.actor.connect('repaint', () => this._draw());
        dock.dash.insert_child_above(this.actor, this._background);

        // Runs only while the light is catching up with the pointer.
        this._timeline = Clutter.Timeline.new_for_actor(this.actor, 1000);
        this._timeline.set_repeat_count(-1);
        this._timeline.connect('new-frame', () => {
            this._light = easeTowards(
                this._light, this._target, this._timeline.get_delta() / 1000);
            if (this._light === this._target)
                this._timeline.stop();
            this.actor.queue_repaint();
        });

        this._signalsHandler = new Utils.GlobalSignalsHandler();
        for (const key of SETTINGS) {
            this._signalsHandler.add(Docking.DockManager.settings, `changed::${key}`, () => {
                this._update();
                this.actor.queue_repaint();
            });
        }
        this._signalsHandler.add([
            dock,
            'notify::dock-state',
            () => this._update(),
        ], [
            this.actor,
            'notify::mapped',
            () => this._update(),
        ], [
            this._background,
            'style-changed',
            () => this.actor.queue_repaint(),
        ]);
        this._update();
    }

    destroy() {
        this._signalsHandler.destroy();
        this._turnOff();
        this._watch?.destroy();
        this._watch = null;
    }

    _update() {
        const {settings} = Docking.DockManager;
        this.actor.visible =
            settings.highlightStrength > 0 || settings.highlightFollowsPointer;
        const isLit = settings.highlightFollowsPointer && this.actor.mapped &&
            this._dock.dockState !== Docking.State.HIDDEN;
        if (isLit) {
            this._watch ??= new PointerWatch((x, y) => this._setPointer(x, y));
        } else {
            this._watch?.destroy();
            this._watch = null;
            this._turnOff();
        }
    }

    _turnOff() {
        this._timeline.stop();
        this._light = null;
        this._target = null;
    }

    get _reach() {
        return Math.min(this.actor.width, this.actor.height) * LIGHT_REACH *
            Docking.DockManager.settings.highlightLightSize;
    }

    _setPointer(stageX, stageY) {
        const [ok, x, y] = this.actor.transform_stage_point(stageX, stageY);
        if (!ok || !Number.isFinite(x) || !Number.isFinite(y))
            return;

        const target = {x, y};
        this._target = target;
        if (!this._light || prefersReducedMotion() ||
            (!this._reaches(this._light) && !this._reaches(target))) {
            const isLit = this._reaches(target) || (this._light && this._reaches(this._light));
            this._timeline.stop();
            this._light = target;
            if (isLit)
                this.actor.queue_repaint();
        } else if (!this._timeline.is_playing()) {
            this._timeline.start();
        }
    }

    _reaches({x, y}) {
        const {width, height} = this.actor;
        const dx = Math.max(-x, 0, x - width);
        const dy = Math.max(-y, 0, y - height);
        return Math.hypot(dx, dy) < this._reach;
    }

    _draw() {
        const cr = this.actor.get_context();
        const [width, height] = this.actor.get_surface_size();
        const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
        const {settings} = Docking.DockManager;
        const lineWidth = settings.highlightThickness * scaleFactor;
        // Panels and straight corners have none on some sides.
        const themeNode = this._background.get_theme_node();
        const radius = Math.min(
            ...[St.Corner.TOPLEFT, St.Corner.TOPRIGHT, St.Corner.BOTTOMLEFT, St.Corner.BOTTOMRIGHT]
                .map(corner => themeNode.get_border_radius(corner)));

        // A panel fills one side of the screen, so only its inner edge can be seen.
        const out = settings.extendHeight ? 2 * lineWidth : 0;
        const side = this._dock.position;
        const [left, top, right, bottom] =
            [St.Side.RIGHT, St.Side.BOTTOM, St.Side.LEFT, St.Side.TOP]
                .map(inner => side === inner ? 0 : out);
        edgePath(cr, -left, -top, width + left + right, height + top + bottom,
            radius, lineWidth);
        cr.setSourceRGBA(...WHITE, settings.highlightStrength);
        cr.strokePreserve();
        if (this._light) {
            strokeRimLight(
                cr, WHITE, this._light, this._reach, settings.highlightLightStrength);
        }
        cr.$dispose();
    }
}
