import { Component } from '../../core.js';
import { installStyles } from '../shared/styles.js';

const positions = ['top-right', 'right'];
const counts = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Formats a count with thousands separators and no decimals: 1234.9 becomes "1,234". */
export const formatBadgeCount = count => counts.format(Math.trunc(count));

/**
 * A line of text with a numeric notification badge.
 *
 *     <badge-label text="Inbox" count="{{Unread}}"></badge-label>
 *     <badge-label text="Tasks" count="1200" badge-color="#2563eb" badge-position="right"></badge-label>
 *
 * - `Text` is the label, shown as text (never parsed as HTML).
 * - `Count` is the number in the badge, shown with commas and no decimals (1,234). The badge is
 *   hidden while `Count` is `null` or `0`, unless `ShowZero` is set.
 * - `BadgeColor` is the badge's background: any CSS colour or theme variable. Blank uses
 *   `--afx-badge-background` (red). The number is drawn in `--afx-badge-foreground` (white).
 * - `BadgePosition` is `top-right` (the default), raised over the label's top-right corner like a
 *   phone's notification badge, or `right`, vertically centred after the text.
 */
export class BadgeLabel extends Component {
    static Inputs = {
        Text: { Type: String },
        Count: { Type: Number },
        BadgeColor: { Type: String },
        BadgePosition: { Type: String, Validate: value => positions.includes(value) },
        ShowZero: { Type: Boolean }
    };

    Text = '';
    /** The number in the badge, or `null` for no badge. */
    Count = null;
    /** The badge's background colour. Blank uses `--afx-badge-background`. */
    BadgeColor = '';
    /** `top-right` (raised over the corner) or `right` (vertically centred after the text). */
    BadgePosition = 'top-right';
    /** Show the badge when `Count` is 0. */
    ShowZero = false;

    get HasBadge() { return this.Count != null && (this.Count !== 0 || this.ShowZero); }
    get CountText() { return this.Count == null ? '' : formatBadgeCount(this.Count); }

    Template = `<span class="afx-badge-label afx-badge-{{BadgePosition}}"><span class="afx-badge-label-text">{{Text}}</span><span class="afx-badge" x-if="HasBadge" style="background-color: {{BadgeColor || 'var(--afx-badge-background)'}}">{{CountText}}</span></span>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => installStyles(this.Element.ownerDocument));
    }
}
