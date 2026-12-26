// Measures how a dock reacts to the pointer. Runs in a session of its own, see run.sh.
// Dash to Dock and Slipdock have the same names inside, so both get the same treatment.
/* global global */
/* eslint no-await-in-loop: 0 */
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const State = Object.freeze({HIDDEN: 0, SHOWING: 1, SHOWN: 2, HIDING: 3});
// A mouse with 125 reports in a second
const REPORT_MS = 8;
const TRIALS = Number(GLib.getenv('BENCH_TRIALS') ?? 5);
const GIVE_UP_MS = 700;

const now = () => GLib.get_monotonic_time() / 1000;
const sleep = ms => new Promise(resolve => {
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
        resolve();
        return GLib.SOURCE_REMOVE;
    });
});

// The same "random" numbers in every run (mulberry32).
function createRandom(seed) {
    return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

/**
 * How a hand moves to a target: slow at the start and at the end ("minimum jerk",
 * Flash and Hogan 1985). Returns [x, y] steps, one for each report of the mouse.
 *
 * @param {number} x - way to the side in pixels
 * @param {number} y - way down in pixels
 * @param {number} duration - in milliseconds
 */
function reach(x, y, duration) {
    const count = Math.round(duration / REPORT_MS);
    const getShare = i => {
        const time = i / count;
        return time ** 3 * (10 - 15 * time + 6 * time ** 2);
    };
    return Array.from({length: count}, (_value, i) => {
        const share = getShare(i + 1) - getShare(i);
        return [x * share, y * share];
    });
}

// Movements to the lower edge of the screen. `distance` is the way to the edge, and
// what comes on top of it is how far the hand goes on after the pointer has arrived.
// `vary` returns 0.85 to 1.15.
const MOVEMENTS = {
    gentle: (distance, vary) => reach(0, distance + 15 * vary(), 500 * vary()),
    normal: (distance, vary) => reach(0, distance + 100 * vary(), 350 * vary()),
    diagonal: (distance, vary) =>
        reach(distance * vary(), distance + 100 * vary(), 350 * vary()),
    throw: (distance, vary) => reach(0, distance + 500 * vary(), 200 * vary()),
    // Arrives, and pushes against the edge once more after a moment.
    push: (distance, vary) => [
        ...reach(0, distance + 15, 400), ...Array(12).fill([0, 0]),
        ...reach(0, 200 * vary(), 150 * vary()),
    ],
};

export default class Benchmark {
    enable() {
        this._run()
            .catch(error => this._write({error: `${error}`, stack: error.stack}))
            .finally(() => global.context.terminate());
    }

    disable() {}

    _write(result) {
        const file = Gio.File.new_for_path(GLib.getenv('BENCH_OUTPUT'));
        const stream = file.append_to(Gio.FileCreateFlags.NONE, null);
        stream.write_all(`${JSON.stringify(result)}\n`, null);
        stream.close(null);
    }

    async _run() {
        if (Main.layoutManager._startingUp) {
            await new Promise(resolve => {
                Main.layoutManager.connect('startup-complete', () => resolve());
            });
        }
        await sleep(1500);
        Main.overview.hide();
        await sleep(1000);

        const uuid = GLib.getenv('BENCH_DOCK');
        const extension = Main.extensionManager.lookup(uuid);
        if (extension.error)
            throw new Error(extension.error);
        const {dockManager} = await import(`file://${extension.path}/extension.js`);
        this._dock = dockManager.mainDock ?? dockManager._allDocks[0];
        const backend = Clutter.get_default_backend?.() ??
            global.stage.get_context().get_backend();
        this._mouse = backend.get_default_seat().create_virtual_device(
            Clutter.InputDeviceType.POINTER_DEVICE);
        // As if a window was in the place of the dock.
        this._dock._intellihide.getOverlapStatus = () => true;
        this._dock.updateDashVisibility();

        // The first time is slower for every dock, and not what is measured here.
        for (let i = 0; i < 3; i++) {
            await this._close();
            await this._move(MOVEMENTS.throw(600, () => 1));
            await sleep(500);
        }
        const random = createRandom(1);
        const vary = () => 0.85 + 0.3 * random();
        // In turns, so that nothing gets an advantage from its place in the order.
        for (let trial = 0; trial < TRIALS; trial++) {
            for (const name of Object.keys(MOVEMENTS))
                await this._measureOpening(name, vary);
            await this._measureReturn();
        }
        await this._measureRecovery();
    }

    _point(x, y) {
        this._mouse.notify_absolute_motion(GLib.get_monotonic_time(), x, y);
    }

    async _move(steps) {
        for (const [x, y] of steps) {
            this._mouse.notify_relative_motion(GLib.get_monotonic_time(), x, y);
            await sleep(REPORT_MS);
        }
    }

    // Close it at once, whatever its settings are.
    async _close() {
        const {width, height} = global.stage;
        this._point(width * 0.4, height * 0.25);
        await sleep(60);
        this._dock._removeAnimations();
        this._dock._animateOut(0, 0);
        for (let i = 0; i < 50 && this._dock.dockState !== State.HIDDEN; i++)
            await sleep(10);
        // Time for the barrier at the edge, and for checks that come later
        await sleep(250);
    }

    // Moves the pointer, and tells when the dock moved, was open, and what it took.
    async _observe(steps) {
        const {stage} = global;
        const {_slider: slider} = this._dock;
        const result = {edge: null, visible: null, near: null, open: null, layouts: 0, frames: []};
        let frameStart = 0;
        const watch = GLib.timeout_add(GLib.PRIORITY_HIGH, 1, () => {
            result.edge ??= global.get_pointer()[1] >= stage.height - 2 ? now() : null;
            return GLib.SOURCE_CONTINUE;
        });
        const slideId = slider.connect('notify::slide-x', () => {
            if (slider.slideX > 0.02)
                result.visible ??= now();
            if (slider.slideX >= 0.9)
                result.near ??= now();
        });
        const stateId = this._dock.connect('notify::dock-state', () => {
            if (this._dock.dockState === State.SHOWN)
                result.open ??= now();
        });
        const layoutId = this._dock.connect('notify::allocation', () => result.layouts++);
        const beforeId = stage.connect('before-update', () => {
            frameStart = now();
        });
        const afterId = stage.connect('after-paint', () => {
            const isSliding = result.visible && !result.open;
            if (frameStart && isSliding)
                result.frames.push(now() - frameStart);
        });

        await this._move(steps);
        const end = now() + GIVE_UP_MS;
        while (!result.open && now() < end)
            await sleep(5);

        GLib.source_remove(watch);
        slider.disconnect(slideId);
        this._dock.disconnect(stateId);
        this._dock.disconnect(layoutId);
        stage.disconnect(beforeId);
        stage.disconnect(afterId);
        return result;
    }

    async _measureOpening(name, vary) {
        await this._close();
        const start = this._dock.dockState;
        const distance = global.stage.height * 0.75;
        const {edge, visible, near, open, layouts, frames} =
            await this._observe(MOVEMENTS[name](distance, vary));
        this._write({
            test: name,
            valid: start === State.HIDDEN && edge !== null,
            opened: open !== null,
            visibleMs: visible && edge ? visible - edge : null,
            nearMs: near && edge ? near - edge : null,
            openMs: open && edge ? open - edge : null,
            layouts: open ? layouts : null,
            frameMs: open ? frames : [],
        });
    }

    // The pointer comes back while the dock is closing.
    async _measureReturn() {
        await this._close();
        await this._move(MOVEMENTS.throw(600, () => 1));
        await sleep(400);
        const {width, height} = global.stage;
        this._point(width * 0.4, height * 0.4);
        const end = now() + 3000;
        while (this._dock.dockState !== State.HIDING && now() < end)
            await sleep(2);
        while (this._dock._slider.slideX > 0.5 && now() < end)
            await sleep(2);
        const start = now();
        const isClosing = this._dock.dockState === State.HIDING;
        await this._move([[0, height]]);
        while (this._dock.dockState !== State.SHOWN && now() - start < GIVE_UP_MS)
            await sleep(2);
        const opened = this._dock.dockState === State.SHOWN;
        this._write({
            test: 'return', valid: isClosing, opened, openMs: opened ? now() - start : null,
        });
    }

    // Whether windows are still noticed after one check of them has failed.
    async _measureRecovery() {
        const intellihide = this._dock._intellihide;
        const check = intellihide._doCheckOverlap;
        let calls = 0;
        intellihide._doCheckOverlap = function (...args) {
            calls++;
            // The first one is immediate, the second one comes from a timeout.
            if (calls === 2)
                throw new Error('Error on purpose, from the benchmark');
            return check.apply(this, args);
        };
        intellihide._checkOverlap();
        await sleep(300);
        const callsBefore = calls;
        for (let i = 0; i < 5; i++) {
            intellihide._checkOverlap();
            await sleep(150);
        }
        intellihide._doCheckOverlap = check;
        this._write({test: 'recovery', valid: callsBefore === 2, opened: calls > callsBefore});
    }
}
