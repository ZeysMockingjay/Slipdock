// Lets the light on the glowing icons follow the pointer.
import Gtk from 'gi://Gtk';

// Point the light on some icons at the pointer while it is in their window.
export function lightIcons(window, icons) {
    const motion = new Gtk.EventControllerMotion();
    motion.connect('motion', (_controller, x, y) => {
        for (const icon of icons) {
            const [ok, bounds] = icon.compute_bounds(window);
            if (!ok)
                continue;
            const centerX = bounds.get_x() + bounds.get_width() / 2;
            const centerY = bounds.get_y() + bounds.get_height() / 2;
            // Without a range of its own, the light's way is spread over the whole window.
            const rangeX = icon.lightRange ??
                Math.max(centerX, window.get_width() - centerX);
            const rangeY = icon.lightRange ??
                Math.max(centerY, window.get_height() - centerY);
            icon.setLight((x - centerX) / rangeX, (y - centerY) / rangeY);
            icon.setDistance?.(Math.hypot(x - centerX, y - centerY));
        }
    });
    motion.connect('leave', () => icons.forEach(icon => icon.setDistance?.(Infinity)));
    window.add_controller(motion);
}
