/*
 * Settings item, row and group: an AffinityJS port of the SettingsItem control from Mosaic
 * (Mosaic.UI.Wpf), in the style of the Windows 11 Settings app, with an expandable mode that
 * Mosaic does not have.
 */
import { App, Component } from '../../core.js';
import { Event } from '../../events.js';
import { installStyles } from '../shared/styles.js';

let sequence = 0;

// Form controls that take their name from a label. Buttons and links are named by their own text.
const labellable = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]),select,textarea,[role=switch],[role=checkbox],[role=slider],[role=spinbutton],[role=combobox]';

const chevron = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * Give each control in `container` that has no label of its own the row's label as its name and
 * the row's description as its description, so a screen reader announces "Dark mode, switch"
 * rather than "switch". Controls with aria-label, aria-labelledby or a <label> are left alone.
 * Runs again whenever the container's contents change (an x-if, an x-for).
 */
function labelControls(app, container, labelId, descriptionId) {
    if (!container) return;
    const apply = () => {
        for (const control of container.querySelectorAll(labellable)) {
            if (control.hasAttribute('aria-label') || control.hasAttribute('aria-labelledby')) continue;
            const wrapper = control.closest('label');
            if (control.labels?.length || (wrapper && container.contains(wrapper))) continue;
            control.setAttribute('aria-labelledby', labelId);
            if (!control.hasAttribute('aria-describedby')) control.setAttribute('aria-describedby', descriptionId);
        }
    };
    apply();
    const Observer = container.ownerDocument.defaultView?.MutationObserver;
    if (!Observer) return;
    const observer = new Observer(apply);
    observer.observe(container, { childList: true, subtree: true });
    app.RegisterCleanup(() => observer.disconnect());
}

// The icon, label, description and control, shared by the item's header and a row.
// No whitespace inside the spans, so :empty can hide a missing icon, description or control.
const line = `<span class="afx-settings-icon"><slot name="icon"><img x-if="Icon" src="{{Icon}}" alt=""></slot></span><span class="afx-settings-text"><span class="afx-settings-label" id="{{LabelId}}"><slot name="label">{{Label}}</slot></span><span class="afx-settings-description" id="{{DescriptionId}}"><slot name="description">{{Description}}</slot></span></span><span class="afx-settings-control"><slot name="control"></slot></span>`;

const iconSize = { Type: Number, Validate: value => value > 0 };

/**
 * One row of a settings page: an icon, a label with a description under it, and the setting's
 * control on the right. With `expandable` it also holds a group of rows that open under it.
 *
 *     <settings-item label="Dark mode" description="Use a dark colour scheme." icon="/img/moon.svg">
 *         <input type="checkbox" slot="control" x-model="Dark">
 *     </settings-item>
 *
 *     <settings-item label="Notifications" description="Choose which alerts you receive" expandable x-model="Open">
 *         <span slot="control">{{Enabled}} of 5 enabled</span>
 *         <settings-row label="Email alerts"><input type="checkbox" slot="control" x-model="Email"></settings-row>
 *         <settings-row label="Desktop banners"><input type="checkbox" slot="control" x-model="Banners"></settings-row>
 *     </settings-item>
 *
 * - `Label` and `Description` are text. `slot="label"` and `slot="description"` replace them with markup.
 * - `Icon` is an image URL, drawn `IconSize` pixels square (24). `slot="icon"` takes an inline SVG
 *   or other markup instead. With no icon, the icon's column takes no space.
 * - `slot="control"` is the setting's control, on the right. It is given the label as its name
 *   when it has no label of its own.
 * - `slot="footer"` is full-width content under a separator, hidden while it is empty or hidden.
 * - `Expandable` adds a chevron and puts the default slot (usually `<settings-row>`s) in a body
 *   that opens under the header. `Value` is whether it is open, so `x-model` binds it; `expanded`
 *   in the markup opens it from the start.
 * - `IsEnabled` set to `false` dims the label and stops the user opening or closing it. The
 *   slotted controls are the caller's to disable.
 */
export class SettingsItem extends Component {
    static Inputs = {
        Label: { Type: String },
        Description: { Type: String },
        Icon: { Type: String },
        IconSize: iconSize,
        Expandable: { Type: Boolean },
        Value: { Type: Boolean },
        Expanded: { Type: Boolean },
        IsEnabled: { Type: Boolean }
    };

    /** Raised with `{ Value }` after the item opens or closes. This is what `x-model` listens to. */
    ValueChanged = new Event();
    /**
     * Raised with `{ Value, Cancel }` before the item opens (`Value` true) or closes. A handler
     * that sets `$args.Cancel = true` before it returns keeps it as it is.
     */
    Expanding = new Event();

    Label = '';
    Description = '';
    /** An image URL for the icon. Blank for none, or use `slot="icon"`. */
    Icon = '';
    /** The icon's width and height in pixels. */
    IconSize = 24;
    /** Show a chevron and the default slot's rows in a body that opens and closes. */
    Expandable = false;
    IsEnabled = true;

    #expanded = false;
    #loaded = false;
    #id = 'afx-settings-' + ++sequence;

    get LabelId() { return this.#id + '-label'; }
    get DescriptionId() { return this.#id + '-description'; }
    get BodyId() { return this.#id + '-body'; }

    /** Whether the item is open. Assigning it opens or closes it, raising `Expanding` first. */
    get Value() { return this.#expanded; }
    set Value(value) { this.#set(!!value); }
    get Expanded() { return this.Value; }
    set Expanded(value) { this.Value = value; }

    get Classes() {
        return 'afx-settings-item'
            + (this.Expandable ? ' afx-settings-expandable' : '')
            + (this.Expandable && this.#expanded ? ' afx-settings-open' : '')
            + (this.IsEnabled ? '' : ' afx-settings-disabled');
    }

    Template = `<div class="{{Classes}}" style="--afx-settings-icon-size: {{IconSize}}px"><div class="afx-settings-header afx-settings-line" @click="_HeaderClick($event)">${line}<button type="button" class="afx-settings-toggle" x-if="Expandable" aria-expanded="{{String(Value)}}" aria-controls="{{BodyId}}" aria-labelledby="{{LabelId}}" aria-describedby="{{DescriptionId}}" disabled="{{!IsEnabled}}">${chevron}</button></div><div class="afx-settings-body" x-if="Expandable" id="{{BodyId}}" role="region" aria-labelledby="{{LabelId}}"><div class="afx-settings-body-inner" inert="{{Value ? null : ''}}"><slot></slot></div></div><div class="afx-settings-footer"><slot name="footer"></slot></div></div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.#loaded = true;
            labelControls(this, this.Element.querySelector('.afx-settings-header > .afx-settings-control'), this.LabelId, this.DescriptionId);
        });
    }

    /** Open or close the item. Returns `false` if a handler of `Expanding` cancelled it. */
    Toggle() { return this.#set(!this.#expanded); }
    /** Open the item. Returns `false` if it was cancelled. */
    Expand() { return this.#set(true); }
    /** Close the item. Returns `false` if it was cancelled. */
    Collapse() { return this.#set(false); }

    // A click anywhere on the header toggles it, except on the header's own control (a switch
    // that turns the whole group on, say), which keeps its click to itself.
    _HeaderClick(event) {
        if (!this.Expandable || !this.IsEnabled) return;
        const header = event.currentTarget;
        const control = header.querySelector(':scope > .afx-settings-control');
        if (control?.contains(event.target)) return;
        this.Toggle();
    }

    #set(value) {
        if (value === this.#expanded) return true;
        // Before mounting, `expanded` in the markup simply starts it open: no events.
        if (!this.#loaded) { this.#expanded = value; return true; }
        const args = { Value: value, Cancel: false };
        this.Expanding.Raise(this, args);
        if (args.Cancel) {
            // Put a bound field back if it was the one that asked.
            this.ValueChanged.Raise(this, { Value: this.#expanded });
            return false;
        }
        this.#expanded = value;
        this.Invalidate();
        this.ValueChanged.Raise(this, { Value: value });
        return true;
    }
}

/**
 * A line inside an expandable `<settings-item>`: a label and description on the left and a
 * control on the right, lined up under the item's label. It has no card of its own, so it also
 * works on its own in a list.
 *
 *     <settings-row label="Email alerts" description="Sent to your primary address">
 *         <input type="checkbox" slot="control" x-model="Email">
 *     </settings-row>
 *
 * `slot="control"` is the control. The default slot is full-width content under the label, such
 * as a slider or a row of buttons. `Icon`, `IconSize`, `slot="icon"`, `slot="label"`,
 * `slot="description"` and `IsEnabled` work as on `<settings-item>`.
 */
export class SettingsRow extends Component {
    static Inputs = {
        Label: { Type: String },
        Description: { Type: String },
        Icon: { Type: String },
        IconSize: iconSize,
        IsEnabled: { Type: Boolean }
    };

    Label = '';
    Description = '';
    Icon = '';
    IconSize = 24;
    IsEnabled = true;

    #id = 'afx-settings-' + ++sequence;
    get LabelId() { return this.#id + '-label'; }
    get DescriptionId() { return this.#id + '-description'; }

    Template = `<div class="afx-settings-row{{IsEnabled ? '' : ' afx-settings-disabled'}}" style="--afx-settings-icon-size: {{IconSize}}px"><div class="afx-settings-line">${line}</div><div class="afx-settings-extra"><slot></slot></div></div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            labelControls(this, this.Element.querySelector('.afx-settings-line > .afx-settings-control'), this.LabelId, this.DescriptionId);
        });
    }
}

/**
 * A titled stack of `<settings-item>`s, such as "Appearance" or "Privacy".
 *
 *     <settings-group label="Privacy" accordion>
 *         <settings-item label="Location" expandable>...</settings-item>
 *         <settings-item label="Camera" expandable>...</settings-item>
 *     </settings-group>
 *
 * - `Label` is the heading above the items, and names the group. `HeadingLevel` is its level (3).
 * - `Accordion` keeps only one item open: opening one closes the others.
 */
export class SettingsGroup extends Component {
    static Inputs = {
        Label: { Type: String },
        HeadingLevel: { Type: Number, Validate: value => Number.isInteger(value) && value >= 1 && value <= 6 },
        Accordion: { Type: Boolean }
    };

    Label = '';
    HeadingLevel = 3;
    /** Opening one item closes the others. */
    Accordion = false;

    #id = 'afx-settings-' + ++sequence;
    #items = new Map();
    get LabelId() { return this.#id + '-label'; }
    get LabelledBy() { return this.Label ? this.LabelId : null; }

    Template = `<section class="afx-settings-group" aria-labelledby="{{LabelledBy}}"><div class="afx-settings-group-label" role="heading" aria-level="{{HeadingLevel}}" id="{{LabelId}}" x-if="Label">{{Label}}</div><div class="afx-settings-group-items"><slot></slot></div></section>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            const items = this.Element.querySelector('.afx-settings-group-items');
            this.#watch(items);
            const Observer = this.Element.ownerDocument.defaultView?.MutationObserver;
            if (Observer) {
                const observer = new Observer(() => this.#watch(items));
                observer.observe(items, { childList: true });
                this.RegisterCleanup(() => observer.disconnect());
            }
            this.RegisterCleanup(() => { for (const unsubscribe of this.#items.values()) unsubscribe(); this.#items.clear(); });
        });
    }

    // Follow the items directly inside the group, as they come and go.
    #watch(container) {
        const current = new Set();
        for (const element of container.children) {
            const item = App.GetInstance(element);
            if (!(item instanceof SettingsItem)) continue;
            current.add(item);
            if (!this.#items.has(item)) this.#items.set(item, item.ValueChanged.Subscribe((sender, args) => this.#opened(sender, args.Value)));
        }
        for (const [item, unsubscribe] of this.#items) if (!current.has(item)) { unsubscribe(); this.#items.delete(item); }
    }

    #opened(item, value) {
        if (!this.Accordion || !value) return;
        for (const other of this.#items.keys()) if (other !== item && other.Value) other.Collapse();
    }
}
