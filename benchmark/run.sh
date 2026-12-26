#!/bin/bash
# Compares docks in GNOME sessions of their own. Your desktop and settings are not touched.
# Usage: benchmark/run.sh [rounds]
# Both docks have to be installed for your user. See benchmark/README.md.
set -e
rounds=${1:-4}
here=$(cd "$(dirname "$0")" && pwd)
output=${BENCH_RESULTS:-$here/results}
installed=${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions
mkdir -p "$output"

measure() {
    local name=$1 uuid=$2 settings=$3 round=$4
    local home result
    home=$(mktemp -d)
    result=$output/$name-$round.jsonl
    rm -f "$result"
    mkdir -p "$home"/{config/glib-2.0/settings,cache,run} "$home/data/gnome-shell/extensions"
    chmod 700 "$home/run"
    cp -r "$installed/$uuid" "$here/bench@slipdock" "$home/data/gnome-shell/extensions/"
    printf '%b' "[org/gnome/shell]\nenabled-extensions=['$uuid', 'bench@slipdock']\n" \
        "welcome-dialog-last-shown-version='999'\n\n$settings\n" \
        > "$home/config/glib-2.0/settings/keyfile"
    env -u WAYLAND_DISPLAY -u DISPLAY \
        XDG_CONFIG_HOME="$home/config" XDG_DATA_HOME="$home/data" \
        XDG_CACHE_HOME="$home/cache" XDG_RUNTIME_DIR="$home/run" \
        GSETTINGS_BACKEND=keyfile BENCH_DOCK="$uuid" BENCH_OUTPUT="$result" \
        timeout 240 dbus-run-session -- gnome-shell --headless --no-x11 \
        --wayland-display "bench-$$" --virtual-monitor 1280x800@60 --unsafe-mode \
        --force-animations > "$home/log" 2>&1 || true
    if [ ! -s "$result" ]; then
        echo "$name, round $round: nothing measured, see $home/log" >&2
        return 1
    fi
    echo "$name, round $round: $(wc -l < "$result") measurements"
    rm -rf "$home" 2>/dev/null || true
}

# With the settings it comes with
slipdock() {
    measure slipdock slipdock@zeysmockingjay.github.io \
        "[org/gnome/shell/extensions/slipdock]\nwelcome-shown=true" "$1"
}
dash_to_dock() {
    measure dash-to-dock dash-to-dock@micxgx.gmail.com "" "$1"
}
# Without the push against the edge, and without a delay
dash_to_dock_direct() {
    measure dash-to-dock-direct dash-to-dock@micxgx.gmail.com \
        "[org/gnome/shell/extensions/dash-to-dock]\nrequire-pressure-to-show=false\nshow-delay=0.0" "$1"
}

for ((round = 1; round <= rounds; round++)); do
    # The other way round every second time
    if ((round % 2)); then
        slipdock "$round"; dash_to_dock "$round"; dash_to_dock_direct "$round"
    else
        dash_to_dock_direct "$round"; dash_to_dock "$round"; slipdock "$round"
    fi
done
python3 -I "$here/summary.py" "$output"
