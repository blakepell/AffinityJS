/*
 * Tab control and tab item: a row of tabs styled like the HTML / JavaScript tabs of the example
 * studio, with room at the right of the same line for status text, buttons or a menu.
 */
import { App, Component } from '../../core.js';
import { Event } from '../../events.js';
import { installStyles } from '../shared/styles.js';

let sequence = 0;
const text = value => value == null ? '' : String(value);

/**
 * One tab of a `<tab-control>`: its label in the control's strip, and the markup between its tags
 * as the panel shown while it is selected.
 *
 *     <tab-item label="JavaScript" name="js" accent="#eab308">...</tab-item>
 *
 * - `Label` is the text of the tab.
 * - `Name` identifies the tab in the control's `Value`. Blank uses the label; give tabs a name
 *   when their labels change or repeat.
 * - `Accent` colours this tab's text and underline while it is selected, in place of the
 *   control's accent. Any CSS colour or theme variable; blank uses the control's.
 * - `IsEnabled` set to `false` dims the tab and stops it being selected.
 *
 * Unselected panels are hidden, not removed, so their fields and controls keep their state.
 */
export class TabItem extends Component {
    static Inputs = {
        Label: { Type: String },
        Name: { Type: String },
        Accent: { Type: String },
        IsEnabled: { Type: Boolean }
    };

    #state = { Label: '', Name: '', Accent: '', IsEnabled: true };
    #owner = null;
    #id = 'afx-tab-' + ++sequence;

    // Accessors rather than fields, so the control's strip hears about a change made by a binding.
    get Label() { return this.#state.Label; }
    set Label(value) { this.#set('Label', text(value)); }
    get Name() { return this.#state.Name; }
    set Name(value) { this.#set('Name', text(value)); }
    get Accent() { return this.#state.Accent; }
    set Accent(value) { this.#set('Accent', text(value).trim()); }
    get IsEnabled() { return this.#state.IsEnabled; }
    set IsEnabled(value) { this.#set('IsEnabled', value !== false); }

    /** The name the control's `Value` uses for this tab: `Name`, or else `Label`. */
    get Key() { return this.Name || this.Label; }
    /** The `<tab-control>` this tab belongs to, or null. */
    get Owner() { return this.#owner; }
    get IsSelected() { return !!this.#owner && this.#owner.SelectedTab === this; }
    get TabId() { return this.#id + '-tab'; }
    get PanelId() { return this.#id + '-panel'; }
    /** The tab's own accent, set only when it has one so the control's shows through otherwise. */
    get TabStyle() { return this.Accent ? `--afx-tab-accent: ${this.Accent}` : null; }

    Template = `<div class="afx-tab-panel" role="tabpanel" id="{{PanelId}}" aria-labelledby="{{Owner ? TabId : null}}" tabindex="0" hidden="{{!!Owner && !IsSelected}}"><slot></slot></div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => installStyles(this.Element.ownerDocument));
    }

    /** Called by the control that finds this tab among its children. */
    _Attach(owner) {
        if (this.#owner === owner) return;
        this.#owner = owner;
        this.Invalidate();
    }

    #set(key, value) {
        if (this.#state[key] === value) return;
        this.#state[key] = value;
        // The strip is drawn before the panels in the same update, so ask the control to redraw it.
        this.#owner?._TabChanged();
    }
}

/**
 * Tabs along a line with their panels underneath, and room at the right of the line for other
 * content, like the source tabs and Copy button of the example studio.
 *
 *     <tab-control accent="#6d28d9" x-model="Selected" aria-label="Source files">
 *         <tab-item label="HTML">...</tab-item>
 *         <tab-item label="JavaScript" accent="#eab308">...</tab-item>
 *         <span slot="end">Saved</span>
 *         <button slot="end" class="afx-tabs-action" @click="Copy()">Copy</button>
 *     </tab-control>
 *
 * - The `<tab-item>`s directly inside are the tabs, in order. Add, remove and reorder them with
 *   `x-for` and `x-if` like any other markup.
 * - `Value` is the selected tab's `Key` (its `name`, or else its label), so `x-model` binds it.
 *   When the control loads, a blank or unknown name selects the first enabled tab. Afterwards, a
 *   name no enabled tab has keeps the current tab and sets a bound field back. When the selected
 *   tab is removed or disabled, the one that takes its place is selected.
 * - `Accent` colours the selected tab's text and underline. Blank uses `--afx-tabs-accent` if a
 *   page sets it, and otherwise `--afx-accent`. A tab's own `accent` overrides it.
 * - `slot="end"` elements sit at the right of the tab line. The `afx-tabs-action` class draws a
 *   button like the studio's Copy button, and a `<dropdown-button>` there is made compact.
 * - `Bordered` draws the control as a card: a border, rounded corners and padded panels.
 * - `AriaLabel` names the list of tabs for screen readers.
 *
 * The arrow keys move between tabs, and Home and End go to the first and last.
 */
export class TabControl extends Component {
    static Inputs = {
        Value: { Type: String },
        Accent: { Type: String },
        AriaLabel: { Type: String },
        Bordered: { Type: Boolean }
    };

    /** Raised with `{ Value, Tab, Index }` after the selected tab changes. This is what `x-model` listens to. */
    ValueChanged = new Event();

    /** The selected tab's colour. Blank uses `--afx-tabs-accent`, then `--afx-accent`. */
    Accent = '';
    /** The accessible name of the list of tabs. */
    AriaLabel = '';
    /** Draw a border around the tabs and panels, with padding inside. */
    Bordered = false;

    #value = '';
    #items = [];
    #selected = null;
    #index = 0;
    #loaded = false;

    /** The selected tab's `Key`. Assigning a key selects that tab. */
    get Value() { return this.#value; }
    set Value(value) {
        value = text(value);
        if (!this.#loaded) { this.#value = value; return; }
        if (value === this.#value && this.#selected?.Key === value) return;
        this.#value = value;
        const tab = this.#find(value);
        if (tab) return this.#commit(tab);
        // The tab may be one the same update is adding (push a tab and select it together), so look
        // again once the update is over. An unknown or disabled tab then keeps the current one, and
        // ValueChanged puts a bound field back.
        queueMicrotask(() => { if (this.#value === value) this._TabChanged(); });
    }

    /** The `<tab-item>` components, in order. */
    get Tabs() { return [...this.#items]; }
    /** The selected `<tab-item>`, or null when there is no enabled tab. */
    get SelectedTab() { return this.#selected; }
    /** The position of the selected tab in `Tabs`, or -1. */
    get SelectedIndex() { return this.#items.indexOf(this.#selected); }

    get Classes() { return 'afx-tabs' + (this.Bordered ? ' afx-tabs-bordered' : ''); }
    get Style() {
        const accent = text(this.Accent).trim();
        // --afx-tabs-current is the selected tab's colour, for the end slot's buttons to follow.
        const current = this.#selected?.Accent || 'var(--afx-tabs-accent, var(--afx-accent))';
        return (accent ? `--afx-tabs-accent: ${accent}; ` : '') + `--afx-tabs-current: ${current}`;
    }

    // No whitespace inside the end wrapper, so :empty hides it when nothing is slotted.
    Template = `<div class="{{Classes}}" style="{{Style}}"><div class="afx-tabs-bar"><div class="afx-tabs-list" role="tablist" aria-label="{{AriaLabel || null}}" @keydown="_Key($event)"><button type="button" class="afx-tab" x-for="tab of Tabs" x-key="tab.TabId" role="tab" id="{{tab.TabId}}" aria-controls="{{tab.PanelId}}" aria-selected="{{String(tab.IsSelected)}}" tabindex="{{tab.IsSelected ? 0 : -1}}" disabled="{{!tab.IsEnabled}}" style="{{tab.TabStyle}}" @click="_Choose(tab)">{{tab.Label}}</button></div><div class="afx-tabs-end"><slot name="end"></slot></div></div><div class="afx-tabs-panels"><slot></slot></div></div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.#loaded = true;
            const panels = this.Element.querySelector('.afx-tabs-panels');
            this.#sync(panels);
            const Observer = this.Element.ownerDocument.defaultView?.MutationObserver;
            if (Observer) {
                const observer = new Observer(() => this.#sync(panels));
                observer.observe(panels, { childList: true });
                this.RegisterCleanup(() => observer.disconnect());
            }
            this.RegisterCleanup(() => { for (const item of this.#items) item._Attach(null); this.#items = []; });
            // Show the selected panel before the first paint.
            this.Flush();
        });
    }

    /**
     * Select a tab, given as a `<tab-item>`, its position in `Tabs`, or its key. Returns `false`
     * if there is no such tab or it is disabled.
     */
    Select(tab) {
        const item = tab instanceof TabItem ? tab : typeof tab === 'number' ? this.#items[tab] : this.#find(text(tab));
        if (!item || !this.#items.includes(item) || !item.IsEnabled) return false;
        this.#commit(item);
        return true;
    }

    _Choose(tab) { this.Select(tab); }

    // A tab's label, name, accent or enabled state changed.
    _TabChanged() {
        if (!this.#loaded) return;
        this.#sync(this.Element.querySelector('.afx-tabs-panels'));
        this.Invalidate();
    }

    // Arrow keys move to the next or previous enabled tab, selecting it; Home and End go to the ends.
    _Key(event) {
        const enabled = this.#items.filter(item => item.IsEnabled);
        const button = event.target.closest?.('[role=tab]');
        const current = enabled.findIndex(item => item.TabId === button?.id);
        if (!enabled.length || current < 0) return;
        const rtl = this.Element.ownerDocument.defaultView?.getComputedStyle(this.Element).direction === 'rtl';
        const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
        let next;
        if (step) next = enabled[(current + step + enabled.length) % enabled.length];
        else if (event.key === 'Home') next = enabled[0];
        else if (event.key === 'End') next = enabled.at(-1);
        else return;
        event.preventDefault();
        this.#commit(next);
        this.Flush();
        this.Element.ownerDocument.getElementById(next.TabId)?.focus();
    }

    // Follow the tabs directly inside the panel container, as they come, go and change.
    #sync(container) {
        if (!container) return;
        const items = [...container.children].map(element => App.GetInstance(element)).filter(item => item instanceof TabItem);
        for (const item of this.#items) if (!items.includes(item)) item._Attach(null);
        for (const item of items) item._Attach(this);
        if (items.length !== this.#items.length || items.some((item, i) => item !== this.#items[i])) this.Invalidate();
        this.#items = items;
        // The tab named by Value; else the selected tab while it is still here and enabled, even if
        // its key changed; else the one that takes the old one's place.
        // A kept tab whose key still matches wins, so of two tabs with the same label the second stays selected.
        const kept = items.includes(this.#selected) && this.#selected.IsEnabled ? this.#selected : null;
        this.#commit(kept && kept.Key === this.#value ? kept : this.#find(this.#value) ?? kept ?? this.#fallback());
    }

    // Scroll only the strip, never the page, so a tab added off the end of a full strip is seen.
    #reveal(tab) {
        const list = this.Element?.querySelector('.afx-tabs-list');
        const button = this.Element?.ownerDocument.getElementById(tab.TabId);
        if (!list || !button || list.scrollWidth <= list.clientWidth) return;
        const outer = list.getBoundingClientRect();
        const inner = button.getBoundingClientRect();
        if (inner.left < outer.left) list.scrollLeft -= outer.left - inner.left;
        else if (inner.right > outer.right) list.scrollLeft += inner.right - outer.right;
    }

    #find(key) { return key ? this.#items.find(item => item.IsEnabled && item.Key === key) ?? null : null; }

    // The enabled tab nearest the position of the last selected one, looking forward first.
    #fallback() {
        const items = this.#items;
        const start = Math.min(this.#index, items.length - 1);
        for (let i = start; i < items.length; i++) if (items[i].IsEnabled) return items[i];
        for (let i = start - 1; i >= 0; i--) if (items[i].IsEnabled) return items[i];
        return null;
    }

    #commit(tab) {
        const previous = this.#selected;
        this.#selected = tab;
        if (tab) this.#index = this.#items.indexOf(tab);
        const value = tab ? tab.Key : '';
        // The panels are flushed with the control, so redrawing it shows and hides them too.
        if (tab !== previous) {
            this.Invalidate();
            // After the redraw (queued just above), scroll the strip to the tab if it is out of sight.
            if (tab) queueMicrotask(() => this.#reveal(tab));
        }
        if (value === this.#value) return;
        this.#value = value;
        this.Invalidate();
        this.ValueChanged.Raise(this, { Value: value, Tab: tab, Index: this.SelectedIndex });
    }
}
