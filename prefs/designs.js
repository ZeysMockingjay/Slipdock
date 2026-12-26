// The two looks to choose from in the welcome guide, as settings.

/** Name of a design and what it sets. The first one is the default in the schema. */
export const DESIGNS = {
    // The dock of GNOME: a plain surface
    gnome: {'highlight-strength': 0, 'highlight-follows-pointer': false},
    highlight: {
        'highlight-thickness': 2,
        'highlight-strength': 0.05,
        'highlight-follows-pointer': true,
        'highlight-light-strength': 0.22,
        'highlight-light-size': 1,
    },
};

export function getDesign(settings) {
    const isPlain = settings.get_double('highlight-strength') === 0 &&
        !settings.get_boolean('highlight-follows-pointer');
    return isPlain ? 'gnome' : 'highlight';
}

export function applyDesign(settings, design) {
    for (const [key, value] of Object.entries(DESIGNS[design])) {
        if (typeof value === 'boolean')
            settings.set_boolean(key, value);
        else if (settings.get_default_value(key).get_type_string() === 'i')
            settings.set_int(key, value);
        else
            settings.set_double(key, value);
    }
}
