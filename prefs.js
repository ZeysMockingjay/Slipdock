// -*- mode: js; js-indent-level: 4; indent-tabs-mode: nil -*-

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {
    ExtensionPreferences,

    // Use __ () and N__() for the extension gettext domain, and reuse
    // the shell domain with the default _() and N_()
    gettext as __,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {getIssuesUri, showAboutWindow, SUPPORT_URI} from './prefs/aboutWindow.js';
import {createBugIcon, createHeartIcon, createInfoIcon} from './prefs/glowIcons.js';
import {MonitorsConfig} from './prefs/monitors.js';
import {lightIcons} from './prefs/pointerLight.js';
import {showWelcome} from './prefs/welcome.js';
import {
    createChoice, createGlowButtons, createLineDrawing, createScreenDrawing, openUri,
    RowFactory,
} from './prefs/widgets.js';

const ICON_SIZES = [16, 24, 32, 48, 64, 96, 128];
// Distance of the buttons from the corner of the window.
const BUTTON_MARGIN = 11;
// How far away the pointer is when the light is at the rim of an icon, in pixels.
const CORNER_LIGHT_RANGE = 110;
// Keeps the pages above them.
const BUTTON_BAR_HEIGHT = 54;

const Side = Object.freeze({TOP: 0, RIGHT: 1, BOTTOM: 2, LEFT: 3});
const TransparencyMode = Object.freeze({DEFAULT: 0, FIXED: 1, DYNAMIC: 3});

// When the dock is on the screen. Each is a combination of three settings.
const SHOW_MODES = {
    always: {'dock-fixed': true},
    dodge: {'dock-fixed': false, 'intellihide': true, 'autohide': true},
    autohide: {'dock-fixed': false, 'intellihide': false, 'autohide': true},
    overview: {'dock-fixed': false, 'intellihide': false, 'autohide': false},
};

// Looks of the highlight line, which can be changed further.
const LINE_STYLES = {
    none: {strength: 0},
    soft: {thickness: 2, strength: 0.05, lightStrength: 0.22},
    fine: {thickness: 1, strength: 0.16, lightStrength: 0.75},
};

const percent = value => `${Math.round(value * 100)} %`;
const pixels = value => `${Math.round(value)} px`;

function createGroup(title, rows, description = '') {
    const group = new Adw.PreferencesGroup({title, description});
    rows.forEach(row => group.add(row));
    return group;
}

function createChoiceRow(title, {widget}) {
    return new Adw.PreferencesRow({title, child: widget, activatable: false});
}

// First widget of a type, at any depth.
function findWidget(widget, type) {
    if (widget instanceof type)
        return widget;
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        const found = findWidget(child, type);
        if (found)
            return found;
    }
    return null;
}

export default class DockPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings(
            'org.gnome.shell.extensions.slipdock');
        this._settings = settings;
        const style = new Gtk.CssProvider();
        style.load_from_path(`${this.path}/prefs/style.css`);
        const display = Gdk.Display.get_default();
        Gtk.StyleContext.add_provider_for_display(
            display, style, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

        this._factories = [];
        const addPage = (title, iconName, createGroups) => {
            const rows = new RowFactory(settings);
            this._factories.push(rows);
            const page = new Adw.PreferencesPage({
                title,
                icon_name: iconName,
                margin_bottom: BUTTON_BAR_HEIGHT,
            });
            createGroups(rows).forEach(group => page.add(group));
            page.add(this._createResetGroup(window, title, rows));
            window.add(page);
        };
        addPage(__('Visibility'), 'view-reveal-symbolic', rows => this._createVisibility(rows));
        addPage(__('Position'), 'video-display-symbolic', rows => this._createPosition(rows));
        addPage(__('Apps'), 'view-app-grid-symbolic', rows => this._createApps(rows));
        addPage(__('Look'), 'applications-graphics-symbolic', rows => this._createLook(rows));
        addPage(__('Clicks & Keys'), 'input-mouse-symbolic', rows => this._createInput(rows));

        window.set_default_size(900, 740);
        window.search_enabled = true;
        this._addCornerButtons(window);
        // Once, and only when there is a window to be in front of.
        if (!settings.get_boolean('welcome-shown')) {
            window.connect('map', () => {
                if (settings.get_boolean('welcome-shown'))
                    return;
                settings.set_boolean('welcome-shown', true);
                showWelcome(window, this, settings);
            });
        }

        window.connect('close-request', () => {
            this._factories.forEach(rows => rows.destroy());
            this._settings = null;
            this._factories = null;
            this._monitorsConfig = null;
            this._about = null;
            Gtk.StyleContext.remove_provider_for_display(display, style);
        });
    }

    // Visibility --------------------------------------------------------------

    _createVisibility(rows) {
        const {settings} = rows;
        rows.keys.push('dock-fixed', 'intellihide', 'autohide');
        const covering = [0.12, 0.16, 0.76, 0.76];
        const modes = createChoice([
            {
                value: 'always',
                label: __('Always'),
                child: createScreenDrawing({window: [0.12, 0.14, 0.76, 0.5]}),
            },
            {
                value: 'dodge',
                label: __('Dodge windows'),
                child: createScreenDrawing({window: [0.12, 0.14, 0.5, 0.42]}),
            },
            {
                value: 'autohide',
                label: __('At the screen edge'),
                child: createScreenDrawing({dock: 0.4, window: covering}),
            },
            {
                value: 'overview',
                label: __('Only in the overview'),
                child: createScreenDrawing({dock: 0, window: covering}),
            },
        ], mode => {
            for (const [key, value] of Object.entries(SHOW_MODES[mode]))
                settings.set_boolean(key, value);
        });

        const dodged = rows.choice('intellihide-mode', __('Windows to dodge'), '', [
            __('All windows'),
            __('Only focused application\'s windows'),
            __('Only maximized windows'),
            __('Always on top'),
        ]);
        const edge = new Adw.SwitchRow({
            title: __('Open at the screen edge'),
            subtitle: __('While a window covers the place of the dock'),
        });
        settings.bind('autohide', edge, 'active', Gio.SettingsBindFlags.DEFAULT);

        const push = rows.toggle('require-pressure-to-show', __('Push to open'),
            __('Otherwise, it opens as soon as the pointer touches the edge'));
        const strength = rows.number('pressure-threshold', __('Push strength'),
            __('Also used where another monitor begins at that edge'), {upper: 100, step: 5});
        const showDelay = rows.number('show-delay', __('Wait before opening'),
            __('In milliseconds'), {upper: 1000, step: 50, factor: 1000});
        rows.needs(showDelay, '!require-pressure-to-show');
        const edgeGroup = createGroup(__('At the Screen Edge'), [
            push, strength, showDelay,
            rows.toggle('autohide-in-fullscreen', __('Enable in fullscreen mode')),
            rows.toggle('show-dock-urgent-notify', __('Show dock for urgent notifications')),
        ]);
        const motionGroup = createGroup(__('Movement'), [
            rows.number('hide-delay', __('Stay open'),
                __('In seconds, after the pointer left the dock'),
                {upper: 5, step: 0.1, digits: 1}),
            rows.number('animation-time', __('Animation duration'),
                __('In milliseconds. Less is faster.'),
                {upper: 1000, step: 20, factor: 1000}),
        ]);

        rows.watch(['dock-fixed', 'intellihide', 'autohide'], () => {
            const isFixed = settings.get_boolean('dock-fixed');
            const dodges = !isFixed && settings.get_boolean('intellihide');
            const opens = !isFixed && settings.get_boolean('autohide');
            modes.select(isFixed && 'always' || dodges && 'dodge' ||
                opens && 'autohide' || 'overview');
            dodged.visible = dodges;
            edge.visible = dodges;
            edgeGroup.visible = opens;
            motionGroup.visible = !isFixed;
        });

        return [
            createGroup(__('Show the Dock'), [
                createChoiceRow(__('Show the Dock'), modes), dodged, edge,
            ]),
            edgeGroup,
            motionGroup,
            createGroup(__('When You Log In'), [
                rows.toggle('disable-overview-on-startup', __('Show overview on startup'), '',
                    {isInverted: true}),
            ]),
        ];
    }

    // Position and size -------------------------------------------------------

    _createPosition(rows) {
        const {settings} = rows;
        rows.keys.push('dock-position');
        /* Left is Right in rtl as a setting */
        const isRtl = Gtk.Widget.get_default_direction() === Gtk.TextDirection.RTL;
        const sides = [
            {
                value: isRtl ? Side.RIGHT : Side.LEFT,
                label: __('Left'),
                child: createScreenDrawing({side: 'left'}),
            },
            {
                value: Side.BOTTOM,
                label: __('Bottom'),
                child: createScreenDrawing({side: 'bottom'}),
            },
            {
                value: Side.TOP,
                label: __('Top'),
                child: createScreenDrawing({side: 'top'}),
            },
            {
                value: isRtl ? Side.LEFT : Side.RIGHT,
                label: __('Right'),
                child: createScreenDrawing({side: 'right'}),
            },
        ];
        const position = createChoice(sides, side => settings.set_enum('dock-position', side));
        rows.watch(['dock-position'], () => position.select(settings.get_enum('dock-position')));

        const {settings: {settings_schema: schema}} = rows;
        const iconKey = schema.get_key('dash-max-icon-size');
        return [
            createGroup(__('Position on screen'), [
                createChoiceRow(__('Position on screen'), position),
                this._createMonitorRow(rows),
                rows.toggle('multi-monitor', __('Show on all monitors')),
            ]),
            createGroup(__('Icons'), [
                rows.slider('dash-max-icon-size', __('Icon size limit'),
                    __('Smaller if there isn\'t enough space'), {
                        lower: ICON_SIZES[0],
                        upper: ICON_SIZES.at(-1),
                        step: 1,
                        marks: [iconKey.get_default_value().unpack()],
                        format: pixels,
                    }),
                rows.toggle('icon-size-fixed', __('Fixed icon size'),
                    __('Scroll to reveal other icons')),
                rows.slider('preview-size-scale', __('Preview size scale'), '', {
                    lower: 0,
                    upper: 1,
                    step: 0.01,
                    format: value => value === 0 ? __('Automatic') : percent(value),
                }),
            ]),
            createGroup(__('Length'), [
                rows.needs(rows.slider('height-fraction', __('Dock size limit'), '', {
                    lower: 0.33, upper: 1, step: 0.01, marks: [0.9], format: percent,
                }), '!extend-height'),
                rows.toggle('extend-height', __('Panel mode'), __('Extend to the screen edge')),
                rows.needs(rows.toggle('always-center-icons', __('Place icons to the center')),
                    'extend-height'),
            ]),
        ];
    }

    _createMonitorRow(rows) {
        const {settings} = rows;
        rows.keys.push('preferred-monitor', 'preferred-monitor-by-connector');
        const row = rows.needs(new Adw.ComboRow({title: __('Show the dock on')}), '!multi-monitor');
        const config = new MonitorsConfig();
        this._monitorsConfig = config;
        let monitors = [];
        let isUpdating = false;

        const update = () => {
            const index = settings.get_int('preferred-monitor');
            const connector = settings.get_string('preferred-monitor-by-connector');
            monitors = config.monitors.filter(m => m.active || m.index === index);
            isUpdating = true;
            row.model = Gtk.StringList.new(monitors.map(m => m.isPrimary
                /* TRANSLATORS: This will be followed by Display Name - Connector. */
                ? `${__('Primary monitor: ') + m.displayName} - ${m.connector}`
                /* TRANSLATORS: Followed by monitor index, Display Name - Connector. */
                : `${__('Secondary monitor ') + (m.index + 1)} - ${m.displayName} - ${m.connector}`));
            const chosen = monitors.findIndex(m => m.index === index ||
                (index === -2 && m.connector === connector));
            const selected = chosen < 0 ? monitors.findIndex(m => m.isPrimary) : chosen;
            if (selected >= 0)
                row.selected = selected;
            isUpdating = false;
        };
        config.connect('updated', update);
        rows.watch(['preferred-monitor', 'preferred-monitor-by-connector'], update);
        row.connect('notify::selected', () => {
            const monitor = monitors[row.selected];
            if (isUpdating || !monitor)
                return;
            settings.set_string('preferred-monitor-by-connector', monitor.connector);
            settings.set_int('preferred-monitor', -2);
        });
        return row;
    }

    // Apps --------------------------------------------------------------------

    _createApps(rows) {
        const locations = rows.toggle('isolate-locations',
            __('Isolate volumes, devices and trash windows from file manager'));
        rows.watch(['show-trash', 'show-mounts'], () => {
            locations.sensitive = rows.settings.get_boolean('show-trash') ||
                rows.settings.get_boolean('show-mounts');
        });
        const ownCounter = rows.toggle('application-counter-overrides-notifications',
            __('Application-provided counter overrides the notifications counter'));
        const badges = rows.expander('show-icons-emblems', __('Show icons emblems'),
            __('Notification counters and progress bars on the icons'), [
                rows.toggle('show-icons-notifications-counter',
                    __('Show the number of unread notifications')),
                ownCounter,
            ]);
        rows.watch(['show-icons-emblems', 'show-icons-notifications-counter'], () => {
            ownCounter.sensitive = rows.settings.get_boolean('show-icons-emblems') &&
                rows.settings.get_boolean('show-icons-notifications-counter');
        });

        return [
            createGroup(__('In the Dock'), [
                rows.toggle('show-favorites', __('Show pinned applications')),
                rows.toggle('show-running', __('Show running applications')),
                rows.expander('show-show-apps-button', __('Show Applications icon'), '', [
                    rows.toggle('show-apps-at-top', __('Move at beginning of the dock')),
                    rows.toggle('show-apps-always-in-the-edge',
                        __('Keep it at the edge in panel mode')),
                ]),
                rows.toggle('show-trash', __('Show trash can')),
                rows.expander('show-mounts', __('Show volumes and devices'), '', [
                    rows.toggle('show-mounts-only-mounted', __('Only if mounted')),
                    rows.toggle('show-mounts-network', __('Include network volumes')),
                ]),
                locations,
            ]),
            createGroup(__('Windows'), [
                rows.toggle('show-windows-preview', __('Show open windows\' previews')),
                rows.toggle('default-windows-preview-to-open',
                    __('Open the previews with the menu'),
                    __('Without choosing “All Windows” first')),
                this._createIsolationRow(rows),
                rows.toggle('isolate-monitors', __('Isolate monitors'),
                    __('Only show windows of the same monitor')),
                rows.toggle('workspace-agnostic-urgent-windows',
                    __('Show urgent windows despite current workspace')),
            ]),
            createGroup(__('Icons'), [
                badges,
                rows.toggle('dance-urgent-applications', __('Wiggle urgent applications')),
                rows.toggle('scroll-to-focused-application',
                    __('Keep the focused application always visible in the dash')),
                rows.toggle('hide-tooltip', __('Hide application tooltip')),
            ]),
        ];
    }

    // Follows a setting of GNOME, unless it is changed here.
    _createIsolationRow(rows) {
        const {settings} = rows;
        rows.keys.push('isolate-workspaces');
        const gnome = new Gio.Settings({schema_id: 'org.gnome.shell.app-switcher'});
        const isOwn = () => settings.get_user_value('isolate-workspaces') !== null;
        const getGnome = () => gnome.get_boolean('current-workspace-only');
        const row = new Adw.SwitchRow({title: __('Isolate workspaces')});
        let isUpdating = false;
        const update = () => {
            isUpdating = true;
            row.active = isOwn() ? settings.get_boolean('isolate-workspaces') : getGnome();
            row.subtitle = isOwn()
                ? __('Only show windows of the current workspace')
                : __('Follows GNOME Multitasking\'s Application Switching setting.');
            isUpdating = false;
        };
        row.connect('notify::active', () => {
            if (isUpdating)
                return;
            if (row.active === getGnome())
                settings.reset('isolate-workspaces');
            else
                settings.set_boolean('isolate-workspaces', row.active);
        });
        rows.watch(['isolate-workspaces'], update);
        gnome.connect('changed::current-workspace-only', update);
        // Keeps it alive as long as the row.
        row.gnomeSettings = gnome;
        return row;
    }

    // Look --------------------------------------------------------------------

    _createLook(rows) {
        const {settings} = rows;
        const dots = rows.expander('custom-theme-customize-running-dots',
            __('Customize indicator style'), '', [
                rows.color('custom-theme-running-dots-color', __('Color')),
                rows.color('custom-theme-running-dots-border-color', __('Border color')),
                rows.number('custom-theme-running-dots-border-width', __('Border width'), '',
                    {upper: 10}),
            ]);
        const dominant = rows.toggle('running-indicator-dominant-color',
            __('Use dominant color'), __('The main color of each icon'));
        rows.watch(['running-indicator-style'], () => {
            const hasStyle = settings.get_enum('running-indicator-style') !== 0;
            dots.sensitive = hasStyle;
            dominant.sensitive = hasStyle;
        });

        const fixed = rows.slider('background-opacity', __('Opacity'), '',
            {lower: 0, upper: 1, step: 0.01, format: percent});
        const alphas = rows.expander('customize-alphas',
            __('Customize minimum and maximum opacity values'), '', [
                rows.slider('min-alpha', __('Minimum opacity'), '',
                    {lower: 0, upper: 1, step: 0.01, format: percent}),
                rows.slider('max-alpha', __('Maximum opacity'), '',
                    {lower: 0, upper: 1, step: 0.01, format: percent}),
            ]);
        rows.watch(['transparency-mode'], () => {
            const mode = settings.get_enum('transparency-mode');
            fixed.visible = mode === TransparencyMode.FIXED;
            alphas.visible = mode === TransparencyMode.DYNAMIC;
        });

        const background = createGroup(__('Background'), [
            rows.expander('custom-background-color', __('Customize the dash color'), '', [
                rows.color('background-color', __('Color')),
            ]),
            rows.choice('transparency-mode', __('Customize opacity'),
                __('Dynamic changes it when windows are close'),
                [__('Default'), __('Fixed'), __('Dynamic')],
                [TransparencyMode.DEFAULT, TransparencyMode.FIXED, TransparencyMode.DYNAMIC]),
            fixed,
            alphas,
        ]);
        const corners = rows.toggle('force-straight-corner', __('Force straight corner'));
        rows.needs(corners, '!apply-custom-theme');
        rows.needs(background, '!apply-custom-theme');

        return [
            this._createHighlight(rows),
            createGroup(__('Shape'), [
                rows.toggle('custom-theme-shrink', __('Shrink the dash'),
                    __('Save space reducing padding and border radius.')),
                corners,
                rows.toggle('apply-custom-theme', __('Use built-in theme'),
                    __('Looks like the default GNOME theme, with its own background')),
            ]),
            background,
            createGroup(__('Open Windows'), [
                rows.choice('running-indicator-style',
                    __('Customize windows counter indicators'), '', [
                        __('Default'), __('Dots'), __('Squares'), __('Dashes'),
                        __('Segmented'), __('Solid'), 'Ciliora', 'Metro',
                        __('Binary'), __('Dot'),
                    ]),
                dominant,
                dots,
                rows.expander('unity-backlit-items',
                    __('Enable Unity7 like glossy backlit items'), '', [
                        rows.toggle('apply-glossy-effect', __('Apply glossy effect.')),
                    ]),
            ]),
        ];
    }

    _createHighlight(rows) {
        const {settings} = rows;
        const styles = createChoice([
            ['none', __('None')], ['soft', __('Soft')], ['fine', __('Fine')],
        ].map(([value, label]) => ({
            value, label, child: createLineDrawing(LINE_STYLES[value]),
        })), style => {
            const {thickness, strength, lightStrength} = LINE_STYLES[style];
            settings.set_double('highlight-strength', strength);
            if (thickness) {
                settings.set_int('highlight-thickness', thickness);
                settings.set_double('highlight-light-strength', lightStrength);
            }
        });
        // None of the buttons if the line was changed by hand.
        rows.watch(['highlight-thickness', 'highlight-strength'], () => {
            const thickness = settings.get_int('highlight-thickness');
            const strength = settings.get_double('highlight-strength');
            styles.select(Object.keys(LINE_STYLES).find(name => {
                const style = LINE_STYLES[name];
                return Math.abs(style.strength - strength) < 0.005 &&
                    (style.thickness ?? thickness) === thickness;
            }));
        });

        const share = {lower: 0, upper: 1, step: 0.01, format: percent, isLive: true};
        const lightRows = [
            rows.slider('highlight-light-strength', __('Strength of the light'), '',
                {...share, lower: 0.05}),
            rows.slider('highlight-light-size', __('Size of the light'), '',
                {...share, lower: 0.3, upper: 2, step: 0.05}),
        ];
        return createGroup(__('Highlight Line'), [
            createChoiceRow(__('Style'), styles),
            rows.slider('highlight-thickness', __('Thickness'), '',
                {lower: 1, upper: 8, step: 1, format: pixels, isLive: true}),
            rows.slider('highlight-strength', __('Strength'), '', share),
            rows.toggle('highlight-follows-pointer', __('Light up near the pointer')),
            ...lightRows.map(row => rows.needs(row, 'highlight-follows-pointer')),
        ], __('A subtle bright edge around the dock'));
    }

    // Clicks and keys ---------------------------------------------------------

    _createInput(rows) {
        const {settings} = rows;
        const actions = [
            __('Raise window'), __('Minimize window'), __('Launch new instance'),
            __('Cycle through windows'), __('Minimize or overview'), __('Show window previews'),
            __('Minimize or show previews'), __('Focus or show previews'),
            __('Focus or app spread'), __('Focus, minimize or show previews'),
            __('Focus, minimize or app spread'), __('Quit'),
        ];
        const scroll = rows.choice('scroll-action', __('Scroll action'), '',
            [__('Do nothing'), __('Cycle through windows'), __('Switch workspace')]);
        rows.watch(['icon-size-fixed'], () => {
            scroll.subtitle = settings.get_boolean('icon-size-fixed')
                ? __('Won\'t work over icons because \'Fixed icon size\' is enabled.')
                : __('Behaviour when scrolling on the icon of an application.');
        });

        rows.keys.push('shortcut', 'shortcut-text');
        const shortcut = new Adw.EntryRow({
            title: __('Shortcut for the options above'),
            show_apply_button: true,
        });
        rows.watch(['shortcut-text'], () => {
            shortcut.text = settings.get_string('shortcut-text');
        });
        shortcut.connect('apply', () => {
            const [ok, key, mods] = Gtk.accelerator_parse(shortcut.text);
            const isValid = ok && Gtk.accelerator_valid(key, mods);
            settings.set_string('shortcut-text', shortcut.text);
            settings.set_strv('shortcut', isValid ? [Gtk.accelerator_name(key, mods)] : []);
        });

        return [
            createGroup(__('Click on a Running Application'), [
                // Quitting isn't offered here, as it is too easy to click by mistake.
                rows.choice('click-action', __('Click action'), '', actions.slice(0, -1)),
                rows.choice('shift-click-action', __('Shift+Click action'), '', actions),
                rows.choice('middle-click-action', __('Middle-Click action'), '', actions),
                rows.choice('shift-middle-click-action', __('Shift+Middle-Click action'), '',
                    actions),
            ], __('When set to minimize, double clicking minimizes all the windows of the application.')),
            createGroup(__('Mouse Wheel'), [scroll]),
            createGroup(__('Keyboard'), [
                rows.expander('hot-keys', __('Use keyboard shortcuts to activate apps'),
                    __('Super+(0-9), also together with Shift and Ctrl'), [
                        rows.toggle('hotkeys-overlay', __('Number overlay'),
                            __('Temporarily show the application numbers over the icons, ' +
                                'corresponding to the shortcut.')),
                        rows.toggle('hotkeys-show-dock', __('Show the dock if it is hidden')),
                        shortcut,
                        rows.number('shortcut-timeout', __('Hide timeout (s)'), '',
                            {upper: 10, step: 0.25, digits: 2}),
                    ]),
            ]),
        ];
    }

    // Around the pages --------------------------------------------------------

    _createResetGroup(window, title, rows) {
        const button = new Gtk.Button({
            label: __('Reset to defaults'),
            halign: Gtk.Align.CENTER,
            css_classes: ['pill'],
        });
        button.connect('clicked', () => {
            const undo = rows.reset();
            const toast = new Adw.Toast({
                title: __('“%s” is back to its defaults').format(title),
                button_label: __('Undo'),
            });
            toast.connect('button-clicked', undo);
            window.add_toast(toast);
        });
        const group = new Adw.PreferencesGroup();
        group.add(button);
        return group;
    }

    // In the corner, on top of the window's content.
    _addCornerButtons(window) {
        const icons = [createBugIcon(), createHeartIcon(), createInfoIcon()];
        const buttons = createGlowButtons([
            {
                icon: icons[0],
                label: __('Suggestions / Bug reports'),
                onClicked: () => openUri(window, getIssuesUri(this.metadata)),
            },
            {
                icon: icons[1],
                label: __('Support my work'),
                onClicked: () => openUri(window, SUPPORT_URI),
            },
            {
                icon: icons[2],
                label: __('About'),
                onClicked: () => this._showAbout(window),
            },
        ]);
        buttons.set({
            halign: Gtk.Align.END,
            valign: Gtk.Align.END,
            margin_end: BUTTON_MARGIN,
            margin_bottom: BUTTON_MARGIN,
        });
        const overlay = new Gtk.Overlay();
        const {content} = window;
        window.content = overlay;
        overlay.child = content;
        overlay.add_overlay(buttons);
        // The window is large, so the light would hardly move in its corner.
        icons.forEach(icon => {
            icon.lightRange = CORNER_LIGHT_RANGE;
        });
        lightIcons(window, icons);

        // In a narrow window, the pages are chosen in a bar at the bottom.
        const bar = findWidget(content, Adw.ViewSwitcherBar);
        const update = () => {
            buttons.margin_bottom = BUTTON_MARGIN + (bar?.reveal ? BUTTON_BAR_HEIGHT : 0);
        };
        bar?.connect('notify::reveal', update);
        update();
    }

    _showAbout(window) {
        if (!this._about) {
            this._about = showAboutWindow(window, this,
                () => showWelcome(window, this, this._settings));
            this._about.connect('close-request', () => {
                this._about = null;
                return false;
            });
        }
        this._about.present();
    }
}
