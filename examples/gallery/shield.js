import { App } from '/src/affinity.js';

// The XAML defaults: #555 label, CornflowerBlue value, white text on both sides.
const defaults = { LabelBackground: '#555555', LabelForeground: '#ffffff', ValueBackground: '#6495ed', ValueForeground: '#ffffff' };

class ShieldApp extends App {
    Label = 'Mosaic.UI.Wpf';
    Value = '1.4.2';
    CornerRadius = 2;
    LabelBackground = defaults.LabelBackground;
    LabelForeground = defaults.LabelForeground;
    ValueBackground = defaults.ValueBackground;
    ValueForeground = defaults.ValueForeground;
    Version = '2.0.0';
    Online = true;
    Clicks = 0;

    // The tag for the live shield, leaving out anything still at its default.
    get Markup() {
        const attributes = [['label', this.Label], ['value', this.Value]];
        for (const [name, attribute] of [['LabelBackground', 'label-background'], ['LabelForeground', 'label-foreground'], ['ValueBackground', 'value-background'], ['ValueForeground', 'value-foreground']])
            if (this[name] !== defaults[name]) attributes.push([attribute, this[name]]);
        if (this.CornerRadius !== 2) attributes.push(['corner-radius', this.CornerRadius ?? 0]);
        return '<shield-badge' + attributes.filter(([, value]) => value !== '').map(([name, value]) => ` ${name}="${value}"`).join('') + '></shield-badge>';
    }

    ResetColours() { Object.assign(this, defaults); }
    Bump() {
        const [major, minor, patch] = this.Version.split('.').map(Number);
        this.Version = `${major}.${minor}.${patch + 1}`;
    }
}

new ShieldApp().Mount('#app');
