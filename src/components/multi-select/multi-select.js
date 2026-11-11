import { Event } from '../../core.js';
import { Field, Messages, message, fieldTemplate } from '../shared/field.js';

const isObject = item => item !== null && typeof item === 'object';

/**
 * A dropdown of checkboxes. Selected items appear as removable chips in the box.
 *
 *     <multi-select label="Team" items="{{People}}" x-model="Team"></multi-select>
 *     <multi-select label="Team" items="{{People}}" bind="value" x-model="TeamIds"></multi-select>
 *
 * `Items` are objects read through `value-field` (default "Id") and `text-field`
 * (default "Name"), or plain strings and numbers. `bind` decides what `Value` holds:
 *
 *   bind="object"  the selected item objects (default)
 *   bind="value"   only each selected item's `value-field`, such as an array of IDs
 *
 * Either way an item is identified by its `value-field`, compared with ===, so a
 * selection survives the items being reloaded as new objects.
 */
export class MultiSelect extends Field {
    static Inputs = {
        Items: { Type: Array }, Value: { Type: Array },
        Bind: { Type: String, Validate: value => value === 'object' || value === 'value' }
    };

    Items = [];
    Value = [];
    ValueField = 'Id';
    TextField = 'Name';
    Bind = 'object';
    Placeholder = 'Select…';
    /** Show a text filter above the options. */
    Filterable = false;
    /** Show the "Select all" and "Clear" actions above the options. */
    ShowSelectAll = true;
    /** Raised with `{ Value, Items, Item, IsSelected }` after the selection changes. */
    SelectionChanged = new Event();
    #open = false;
    #filter = '';
    #outside = event => { if (!this.Element.contains(event.target)) this.Close(); };

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => this.RegisterCleanup(() => this.#listen(false)));
    }

    Template = fieldTemplate(`
    <div class="afx-anchor {{IsOpen ? 'afx-open' : ''}}" @keydown="_KeyDown($event)" @focusout="_FocusOut($event)">
        <div class="afx-box afx-select" @click.self="_Toggle()">
            <span class="afx-chip" x-for="chip of Chips" x-key="chip.Key">
                <span class="afx-chip-text">{{chip.Text}}</span>
                <button type="button" class="afx-chip-remove" aria-label="{{RemoveLabel(chip)}}" disabled="{{!IsEnabled}}" @click="_Remove(chip.Key)">
                    <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                </button>
            </span>
            <button type="button" class="afx-toggle" id="{{Id}}" aria-haspopup="true" aria-expanded="{{IsOpen}}" aria-controls="{{Id}}-popup"
                aria-label="{{Label ? null : Placeholder}}" aria-describedby="{{DescribedBy}}" disabled="{{!IsEnabled}}" @click="_Toggle()">
                <span class="afx-placeholder" x-if="Chips.length == 0">{{Placeholder}}</span>
            </button>
            <svg class="afx-caret" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </div>
        <div class="afx-popup" id="{{Id}}-popup" x-if="IsOpen">
            <input type="text" class="afx-filter" x-if="Filterable" value="{{Filter}}" placeholder="{{Messages.Filter}}"
                aria-label="{{Messages.Filter}}" autocomplete="off" @input="_Filter($event.target.value)">
            <div class="afx-actions" x-if="ShowSelectAll">
                <button type="button" class="afx-link" @click="SelectAll()">{{Messages.SelectAll}}</button>
                <button type="button" class="afx-link" @click="Clear()">{{Messages.Clear}}</button>
            </div>
            <div class="afx-options" role="group" aria-label="{{Label || Placeholder}}">
                <label class="afx-option" x-for="option of Options" x-key="option.Key">
                    <input type="checkbox" class="afx-check" checked="{{option.IsSelected}}" @change="Toggle(option.Item)">
                    <span>{{option.Text}}</span>
                </label>
                <div class="afx-empty" x-if="Options.length == 0">{{Messages.NoMatches}}</div>
            </div>
        </div>
    </div>
    <input type="hidden" x-for="key of FormKeys" x-key="key" name="{{Name}}" value="{{key}}">`);

    /** An item's identity: its `ValueField`, or the item itself for strings and numbers. */
    KeyOf(item) { return isObject(item) ? item[this.ValueField] : item; }
    TextOf(item) { return String((isObject(item) ? item[this.TextField] : item) ?? ''); }

    get IsOpen() { return this.#open; }
    get Filter() { return this.#filter; }
    /** The keys of the selected items, whichever way `Value` is bound. */
    get Keys() { return (this.Value ?? []).map(entry => this.KeyOf(entry)); }
    /** The selected item objects, whichever way `Value` is bound. */
    get SelectedItems() { return this.Chips.map(chip => chip.Item); }
    get FormKeys() { return this.Name ? this.Keys : []; }

    get Chips() {
        const items = new Map((this.Items ?? []).map(item => [this.KeyOf(item), item]));
        return (this.Value ?? []).map(entry => {
            const key = this.KeyOf(entry);
            const item = items.has(key) ? items.get(key) : entry;
            return { Key: key, Text: this.TextOf(item), Item: item };
        });
    }

    /** The options on display: every item, narrowed by the filter text. */
    get Options() {
        const selected = new Set(this.Keys);
        const filter = this.#filter.trim().toLowerCase();
        const options = [];
        for (const item of this.Items ?? []) {
            const text = this.TextOf(item);
            if (filter && !text.toLowerCase().includes(filter)) continue;
            const key = this.KeyOf(item);
            options.push({ Key: key, Text: text, Item: item, IsSelected: selected.has(key) });
        }
        return options;
    }

    get Meta() {
        const count = (this.Value ?? []).length;
        return count ? message(Messages.Selected, count) : '';
    }

    Check() { return this.IsRequired && !(this.Value ?? []).length ? message(Messages.Required) : ''; }
    RemoveLabel(chip) { return message(Messages.Remove, chip.Text); }

    /** Select or deselect one item. */
    Toggle(item) {
        if (!this.IsEnabled) return;
        const key = this.KeyOf(item);
        const selected = this.Keys.includes(key);
        const value = selected
            ? this.Value.filter(entry => this.KeyOf(entry) !== key)
            : [...(this.Value ?? []), this.Bind === 'value' ? key : item];
        this.#change(value, item, !selected);
    }

    /** Select every option on display, keeping what is already selected. */
    SelectAll() {
        if (!this.IsEnabled) return;
        const added = this.Options.filter(option => !option.IsSelected);
        if (!added.length) return;
        this.#change([...(this.Value ?? []), ...added.map(option => this.Bind === 'value' ? option.Key : option.Item)], null, null);
    }

    Clear() {
        if (this.IsEnabled && (this.Value ?? []).length) this.#change([], null, null);
    }

    Open() {
        if (this.#open || !this.IsEnabled || !this.Element) return;
        this.#open = true;
        this.#listen(true);
        this.Invalidate();
        this.Flush();
        const popup = this.Element.querySelector('.afx-popup');
        if (!popup) return;
        // Open upward when the popup would run off the bottom of the viewport.
        const view = this.Element.ownerDocument.defaultView;
        const box = popup.parentElement.getBoundingClientRect();
        if (view && popup.getBoundingClientRect().bottom > view.innerHeight && box.top > view.innerHeight - box.bottom) popup.classList.add('afx-popup-up');
        popup.querySelector('input')?.focus();
    }

    /** Close the popup, optionally returning focus to the box. */
    Close(focus = false) {
        if (!this.#open) return;
        this.#open = false;
        this.#filter = '';
        this.#listen(false);
        this.Touch();
        this.Invalidate();
        if (focus) this.Focus();
    }

    Focus() {
        this.Flush();
        this.Element?.querySelector('.afx-toggle')?.focus();
    }

    #listen(enabled) {
        const document = this.Element?.ownerDocument;
        if (enabled) document?.addEventListener('pointerdown', this.#outside, true);
        else document?.removeEventListener('pointerdown', this.#outside, true);
    }

    #change(value, item, isSelected) {
        this.Value = value;
        this.ValueChanged.Raise(this, { Value: value });
        this.SelectionChanged.Raise(this, { Value: value, Items: this.SelectedItems, Item: item, IsSelected: isSelected });
    }

    _Toggle() {
        if (this.#open) this.Close(true);
        else this.Open();
    }

    _Remove(key) {
        const chip = this.Chips.find(candidate => candidate.Key === key);
        if (!this.IsEnabled || !chip) return;
        this.#change(this.Value.filter(entry => this.KeyOf(entry) !== key), chip.Item, false);
        // The chip that had focus is about to disappear; keep focus in the control.
        this.Focus();
    }

    _Filter(text) {
        this.#filter = text;
        this.Invalidate();
    }

    _KeyDown(event) {
        if (event.key === 'Escape' && this.#open) {
            event.preventDefault();
            event.stopPropagation();
            this.Close(true);
            return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        if (!this.#open) {
            if (event.key.startsWith('Arrow')) { event.preventDefault(); this.Open(); }
            return;
        }
        if (event.target.type === 'text' && !event.key.startsWith('Arrow')) return; // Home / End move the caret
        const inputs = [...this.Element.querySelectorAll('.afx-popup input')];
        const index = inputs.indexOf(event.target);
        const last = inputs.length - 1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
            : event.key === 'ArrowDown' ? Math.min(index + 1, last) : Math.max(index - 1, 0);
        event.preventDefault();
        inputs[next]?.focus();
    }

    _FocusOut(event) {
        const next = event.relatedTarget;
        if (this.#open && next && !this.Element.contains(next)) this.Close();
    }
}
