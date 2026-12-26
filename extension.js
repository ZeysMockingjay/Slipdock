// -*- mode: js; js-indent-level: 4; indent-tabs-mode: nil -*-

import {DockManager} from './docking.js';
import {Extension} from './dependencies/shell/extensions/extension.js';
import {Main} from './dependencies/shell/ui.js';
import {PointerService} from './pointerService.js';

// We export this so it can be accessed by other extensions
export let dockManager;

export default class DashToDockExtension extends Extension.Extension {
    enable() {
        // TODO: Remove this when upstream will disable extensions on shutdown
        // See: https://gitlab.gnome.org/GNOME/gnome-shell/-/merge_requests/4214
        this._shutdownID = global.connect('shutdown', () => this.disable());
        dockManager = new DockManager(this);
        this._pointerService = new PointerService();

        if (!DockManager.settings.welcomeShown)
            this._showWelcome();
    }

    // The settings open the welcome guide when they are shown for the first time.
    _showWelcome() {
        if (Main.layoutManager._startingUp) {
            Main.layoutManager.connectObject(
                'startup-complete', () => this.openPreferences(), this);
        } else {
            this.openPreferences();
        }
    }

    disable() {
        Main.layoutManager.disconnectObject(this);
        global.disconnect(this._shutdownID);
        delete this._shutdownID;
        this._pointerService?.destroy();
        this._pointerService = null;
        dockManager?.destroy();
        dockManager = null;
    }
}
