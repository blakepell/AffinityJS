/*
 * Shield: an AffinityJS port of the Shield control from Mosaic (Mosaic.UI.Wpf), a GitHub-style
 * badge with a grey label on the left and a coloured value on the right.
 */
import { Component } from '../../core.js';
import { installStyles } from '../shared/styles.js';

const positive = value => value >= 0;

/**
 * A two-part badge, like the shields at the top of a GitHub README.
 *
 *     <shield-badge label="build" value="passing" value-background="#16a34a"></shield-badge>
 *     <shield-badge label="version">v{{Version}}</shield-badge>
 *
 * - `Label` is the text on the left, `Value` the text on the right. Both are text, never HTML.
 *   Markup between the tags (an icon, a link, a bound value) replaces `Value`, as content does
 *   in the XAML control.
 * - `LabelBackground` and `LabelForeground` colour the left side (#555 and white),
 *   `ValueBackground` and `ValueForeground` the right side (CornflowerBlue and white). Each takes
 *   any CSS colour or theme variable; blank uses the matching `--afx-shield-*` variable.
 * - `CornerRadius` rounds the outer corners only, in pixels (2). The join stays square.
 */
export class Shield extends Component {
    static Inputs = {
        Label: { Type: String },
        Value: { Type: String },
        LabelBackground: { Type: String },
        LabelForeground: { Type: String },
        ValueBackground: { Type: String },
        ValueForeground: { Type: String },
        CornerRadius: { Type: Number, Validate: positive }
    };

    Label = '';
    Value = '';
    /** The left side's background. Blank uses `--afx-shield-label-background` (#555). */
    LabelBackground = '';
    /** The left side's text colour. Blank uses `--afx-shield-label-foreground` (white). */
    LabelForeground = '';
    /** The right side's background. Blank uses `--afx-shield-value-background` (CornflowerBlue). */
    ValueBackground = '';
    /** The right side's text colour. Blank uses `--afx-shield-value-foreground` (white). */
    ValueForeground = '';
    /** The radius of the four outer corners, in pixels. */
    CornerRadius = 2;

    get LabelStyle() {
        return `background-color: ${this.LabelBackground || 'var(--afx-shield-label-background)'}; color: ${this.LabelForeground || 'var(--afx-shield-label-foreground)'}`;
    }
    get ValueStyle() {
        return `background-color: ${this.ValueBackground || 'var(--afx-shield-value-background)'}; color: ${this.ValueForeground || 'var(--afx-shield-value-foreground)'}`;
    }

    // No whitespace inside the spans, so :empty hides a side with nothing in it.
    Template = `<span class="afx-shield" style="--afx-shield-radius: {{CornerRadius}}px"><span class="afx-shield-label" style="{{LabelStyle}}">{{Label}}</span><span class="afx-shield-value" style="{{ValueStyle}}"><slot>{{Value}}</slot></span></span>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => installStyles(this.Element.ownerDocument));
    }
}
