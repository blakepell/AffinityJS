import { Component } from '../../core.js';
import { installStyles } from '../shared/styles.js';

const types = ['info', 'warning', 'error', 'critical', 'debug'];

/** A text pill with theme-aware severity colours and optional CSS colour overrides. */
export class Pill extends Component {
    static Inputs = {
        Text: { Type: String },
        Type: { Type: String, Validate: value => types.includes(value.toLowerCase()) },
        Foreground: { Type: String },
        Background: { Type: String }
    };

    Text = '';
    Type = 'Info';
    Foreground = '';
    Background = '';

    get Preset() { return this.Type.toLowerCase(); }

    Template = `<span class="afx-pill afx-pill-{{Preset}}" style="color: {{Foreground || 'var(--afx-pill-foreground)'}}; background-color: {{Background || 'var(--afx-pill-background)'}}">{{Text}}</span>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => installStyles(this.Element.ownerDocument));
    }
}
