import { Event } from '../../core.js';
import { Field, Messages, message, fieldTemplate } from '../shared/field.js';

const isObject = item => item !== null && typeof item === 'object';
/** An image URL as a quoted CSS string, for `url(...)`. */
const cssUrl = url => '"' + String(url).replace(/[\\"]/g, '\\$&').replace(/[\r\n]/g, ' ') + '"';
/** A bare number is pixels; anything else is passed to CSS as written. */
const cssSize = size => typeof size === 'number' || /^\d+(\.\d+)?$/.test(size) ? size + 'px' : size;

/**
 * A combo box whose dropdown is a grid: type to filter, pick one row.
 *
 *     <multi-column-combo-box label="Person" items="{{People}}" columns="{{Columns}}" x-model="Person"></multi-column-combo-box>
 *     <multi-column-combo-box label="Person" source="/api/people" columns="{{Columns}}" bind="value" x-model="PersonId"></multi-column-combo-box>
 *
 * `Columns` are `{ Field, Title, Width, Type }`. A numeric `Width` is a fixed pixel width;
 * a string is any CSS grid track size, such as "1.5fr"; without one the column flexes.
 * `Type: 'icon'` shows the field, an image URL (such as an SVG data URL), as an icon drawn
 * in the text color instead of as text; icon columns are not searched by typing.
 *
 * The rows come from one of two places:
 *
 *   items    an array supplied by the page. Typing filters it in the browser at once.
 *   source   a URL asked for matches once typing pauses for `delay` milliseconds:
 *            GET {source}?q={text}, answering a JSON array (or `{ Items: [...] }`).
 *            `load`, a function `(text, signal) => items`, replaces the request.
 *
 * With both, `items` is the list shown before anything is typed.
 *
 * As in multi-select, `bind` decides whether `Value` holds the selected item object
 * (default) or only its `value-field`, and an item is identified by its `value-field`.
 */
export class MultiColumnComboBox extends Field {
    static Inputs = {
        Items: { Type: Array }, Columns: { Type: Array }, FilterFields: { Type: Array },
        Load: { Type: Function },
        Bind: { Type: String, Validate: value => value === 'object' || value === 'value' }
    };

    Items = [];
    Value = null;
    Columns = [];
    ValueField = 'Id';
    TextField = 'Name';
    Bind = 'object';
    /** The fields typing searches in `items`. Empty means every column's field. */
    FilterFields = [];
    /** A URL that returns the rows matching the typed text. */
    Source = '';
    /** A function `(text, signal) => items | Promise<items>` used instead of requesting `Source`. */
    Load = null;
    /** The query string parameter that carries the typed text to `Source`. */
    QueryParam = 'q';
    /** Milliseconds typing must pause before `Source` or `Load` is asked. */
    Delay = 250;
    /** Characters required before any rows are listed. */
    MinLength = 0;
    /** Shown for a `bind="value"` value whose item has not been loaded, such as one rendered by the server. */
    Text = '';
    Placeholder = '';
    /** A CSS width for the dropdown, such as "36em". By default it is as wide as the box. */
    PopupWidth = '';
    /** The most rows rendered at once; the footer says when there are more. 0 renders all. */
    MaxRows = 100;
    ShowClear = true;
    ShowFooter = true;
    /** Raised with `{ Value, Item }` after the selection changes. `Item` is null when cleared. */
    SelectionChanged = new Event();
    /** Raised with `{ Error, Text }` when `Source` or `Load` fails. */
    LoadFailed = new Event();
    #open = false;
    #editing = false;
    #text = '';
    #active = -1;
    #picked = null;
    #results = null;
    #resultsFor;
    #loading = false;
    #failed = false;
    #timer = 0;
    #abort = null;
    #memo = null;
    #up = false;
    #outside = event => { if (!this.Element.contains(event.target)) this.Close(); };

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => this.RegisterCleanup(() => { this.#listen(false); this.#cancel(); }));
    }

    Template = fieldTemplate(`
    <div class="afx-anchor {{IsOpen ? 'afx-open' : ''}}" @keydown="_KeyDown($event)" @focusout="_FocusOut($event)">
        <div class="afx-box afx-combo">
            <input type="text" class="afx-input" id="{{Id}}" role="combobox" value="{{Display}}" placeholder="{{Placeholder || null}}"
                autocomplete="off" autocapitalize="none" spellcheck="false" disabled="{{!IsEnabled}}" required="{{IsRequired}}"
                aria-autocomplete="list" aria-expanded="{{IsOpen}}" aria-controls="{{Id}}-list" aria-activedescendant="{{ActiveId}}"
                aria-invalid="{{IsInvalid}}" aria-describedby="{{DescribedBy}}" @input="_Input($event)" @compositionend="_Input($event)">
            <button type="button" class="afx-combo-button afx-combo-clear" x-if="CanClear" tabindex="-1" aria-label="{{Messages.Clear}}"
                @mousedown="_Hold($event)" @click="_Clear()">
                <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            </button>
            <button type="button" class="afx-combo-button afx-combo-toggle" tabindex="-1" aria-label="{{Messages.ShowOptions}}" disabled="{{!IsEnabled}}"
                @mousedown="_Hold($event)" @click="_Toggle()">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
        </div>
        <div class="afx-popup {{PopupClass}}" id="{{Id}}-popup" x-if="IsOpen" style="{{PopupStyle}}" @mousedown="_Hold($event)">
            <div class="afx-grid {{HasHeader ? 'afx-grid-headed' : ''}}">
                <div class="afx-grid-body">
                    <div class="afx-grid-head" x-if="HasHeader" aria-hidden="true">
                        <span class="afx-grid-cell" x-for="column of Grid" x-key="column.Key">{{column.Title}}</span>
                    </div>
                    <div role="listbox" id="{{Id}}-list" aria-label="{{Label || Placeholder || Messages.ShowOptions}}" aria-busy="{{IsLoading}}">
                        <div class="afx-grid-row {{row.Class}}" role="option" id="{{Id}}-option-{{row.Index}}" aria-selected="{{row.IsSelected}}"
                            x-for="row of Rows" x-key="row.Key" @click="_Pick(row.Key)">
                            <span class="afx-grid-cell" x-for="cell of row.Cells" x-key="cell.Key"><span class="afx-grid-icon" x-if="cell.Icon" style="{{cell.Icon}}" aria-hidden="true"></span>{{cell.Text}}</span>
                        </div>
                    </div>
                </div>
                <div class="afx-empty" x-if="StatusText" role="status">{{StatusText}}</div>
            </div>
            <div class="afx-grid-foot" x-if="FooterText">{{FooterText}}</div>
        </div>
    </div>
    <input type="hidden" x-if="Name && Key != null" name="{{Name}}" value="{{Key}}">`);

    /** An item's identity: its `ValueField`, or the item itself for strings and numbers. */
    KeyOf(item) { return isObject(item) ? item[this.ValueField] : item; }
    TextOf(item) { return String((isObject(item) ? item[this.TextField] : item) ?? ''); }

    get IsOpen() { return this.#open; }
    get IsLoading() { return this.#loading; }
    /** True when typing asks `Source` or `Load` rather than filtering `Items`. */
    get IsRemote() { return !!(this.Load || this.Source); }
    /** The text rows are being filtered by: what was typed, or nothing while a selection is on display. */
    get Filter() { return this.#editing ? this.#text.trim() : ''; }

    /** The selected item's key, whichever way `Value` is bound; null for none. */
    get Key() {
        const value = this.Value;
        return value == null ? null : this.Bind === 'value' ? value : this.KeyOf(value);
    }

    /** The selected item object, whichever way `Value` is bound; null when none is selected or it is not loaded. */
    get SelectedItem() {
        const key = this.Key;
        if (key == null) return null;
        const find = rows => (rows ?? []).find(item => this.KeyOf(item) === key);
        return find(this.#results) ?? find(this.Items)
            ?? (this.#picked != null && this.KeyOf(this.#picked) === key ? this.#picked : null)
            ?? (this.Bind === 'object' ? this.Value : null);
    }

    /** The text in the box: what is being typed, or the selected item's `TextField`. */
    get Display() {
        if (this.#editing) return this.#text;
        const item = this.SelectedItem;
        if (item != null) return this.TextOf(item);
        const key = this.Key;
        return key == null ? '' : this.Text || String(key);
    }

    get CanClear() { return this.ShowClear && this.IsEnabled && (this.Key != null || (this.#editing && this.#text !== '')); }
    get ActiveId() { return this.#open && this.#active >= 0 ? `${this.Id}-option-${this.#active}` : null; }
    get HasHeader() { return (this.Columns ?? []).length > 0; }

    /** The columns on display. Without `Columns` there is one, showing `TextField`. */
    get Grid() {
        const columns = this.HasHeader ? this.Columns : [{ Field: this.TextField }];
        return columns.map((column, index) => {
            const definition = isObject(column) ? column : { Field: column };
            return { Key: index, Field: definition.Field, Title: String(definition.Title ?? definition.Field ?? ''), Width: definition.Width, Type: definition.Type ?? 'text' };
        });
    }

    get PopupClass() { return (this.PopupWidth ? 'afx-popup-sized' : '') + (this.#up ? ' afx-popup-up' : ''); }

    get PopupStyle() {
        const grid = this.Grid;
        const tracks = grid.map(column => column.Width == null || column.Width === '' ? 'minmax(0, 1fr)' : cssSize(column.Width)).join(' ');
        // Fixed-width columns keep their width; the grid scrolls sideways when they do not fit.
        const fixed = grid.reduce((sum, column) => sum + (typeof column.Width === 'number' ? column.Width : 0), 0);
        return `--afx-columns: ${tracks}; --afx-grid-min: ${fixed}px;` + (this.PopupWidth ? ` width: ${cssSize(this.PopupWidth)};` : '');
    }

    /** The rows on display, each with one cell per column. */
    get Rows() {
        const key = this.Key;
        const grid = this.Grid;
        return this.#visible().map((item, index) => {
            const isSelected = key != null && this.KeyOf(item) === key;
            return {
                Key: this.KeyOf(item), Index: index, Item: item, IsSelected: isSelected,
                Class: (index === this.#active ? 'afx-grid-active' : '') + (isSelected ? ' afx-grid-selected' : ''),
                Cells: grid.map(column => {
                    const value = (isObject(item) ? item[column.Field] : item) ?? '';
                    return column.Type === 'icon'
                        ? { Key: column.Key, Text: '', Icon: value === '' ? '' : `--afx-icon: url(${cssUrl(value)});` }
                        : { Key: column.Key, Text: String(value), Icon: '' };
                })
            };
        });
    }

    /** The message that stands in for the rows when there are none. */
    get StatusText() {
        if (this.#matches().length) return '';
        if (this.Filter.length < this.MinLength) return message(Messages.TypeMore, this.MinLength);
        if (this.#failed) return message(Messages.LoadFailed);
        return message(this.#loading ? Messages.Loading : Messages.NoMatches);
    }

    get FooterText() {
        const total = this.#matches().length;
        if (!this.ShowFooter || !total) return '';
        if (this.#loading) return message(Messages.Loading);
        const shown = this.#visible().length;
        return shown < total ? message(Messages.ItemsOf, shown, total) : message(Messages.Items, total);
    }

    Check() { return this.IsRequired && this.Key == null ? message(Messages.Required) : ''; }

    /** Select an item, or pass null to clear the selection. Closes the dropdown. */
    Select(item) {
        if (!this.IsEnabled) return;
        const key = item == null ? null : this.KeyOf(item);
        const changed = key !== this.Key;
        this.#editing = false;
        this.Close();
        this.#picked = item ?? null;
        if (changed) this.#change(key == null ? null : this.Bind === 'value' ? key : item, item ?? null);
        else this.Invalidate();
    }

    Clear() { this.Select(null); }

    Open() {
        if (this.#open || !this.IsEnabled || !this.Element) return;
        this.Focus();
        this.#show();
        this.#request(true);
        this.#reset();
        this.#reveal();
    }

    /** Close the dropdown. Text that was typed without picking a row is discarded; emptying the box clears the value. */
    Close() {
        if (!this.#open) return;
        this.#open = false;
        this.#listen(false);
        this.#cancel();
        const cleared = this.#editing && !this.#text.trim() && this.Key != null;
        this.#editing = false;
        this.#text = '';
        this.#active = -1;
        this.Touch();
        this.Invalidate();
        if (cleared) this.#change(null, null);
    }

    Focus() { this.Element?.querySelector('.afx-input')?.focus(); }

    /** Forget the rows already received from `Source` or `Load`, and ask again if the dropdown is open. */
    Refresh() {
        this.#results = null;
        this.#resultsFor = undefined;
        this.#failed = false;
        if (this.#open) this.#request(true);
        this.Invalidate();
    }

    /** Every row that matches. Shared by the bindings of one render, then recomputed. */
    #matches() {
        const remote = this.IsRemote;
        const source = (remote ? this.#results ?? this.Items : this.Items) ?? [];
        const filter = this.Filter.toLowerCase();
        const memo = this.#memo;
        if (memo && memo.source === source && memo.filter === filter && memo.remote === remote) return memo.matches;
        let matches = source;
        if (filter.length < this.MinLength) matches = [];
        else if (!remote && filter) {
            // A remote source has already done the filtering.
            const fields = (this.FilterFields ?? []).length ? this.FilterFields : this.Grid.filter(column => column.Type !== 'icon').map(column => column.Field);
            matches = source.filter(item => isObject(item)
                ? fields.some(field => String(item[field] ?? '').toLowerCase().includes(filter))
                : String(item).toLowerCase().includes(filter));
        }
        this.#memo = { source, filter, remote, matches };
        queueMicrotask(() => { this.#memo = null; });
        return matches;
    }

    #visible() {
        const matches = this.#matches();
        return this.MaxRows > 0 && matches.length > this.MaxRows ? matches.slice(0, this.MaxRows) : matches;
    }

    /** Highlight the best match for typed text, otherwise the selected row. */
    #reset() {
        const rows = this.#visible();
        if (this.Filter) this.#active = rows.length && !this.#loading ? 0 : -1;
        else {
            const key = this.Key;
            this.#active = key == null ? -1 : rows.findIndex(item => this.KeyOf(item) === key);
        }
        this.Invalidate();
    }

    #show() {
        this.#open = true;
        this.#up = false;
        this.#listen(true);
        this.Invalidate();
        this.Flush();
        const popup = this.Element.querySelector('.afx-popup');
        // Open upward when the popup would run off the bottom of the viewport.
        const view = this.Element.ownerDocument.defaultView;
        const box = popup?.parentElement.getBoundingClientRect();
        this.#up = !!(view && box && popup.getBoundingClientRect().bottom > view.innerHeight && box.top > view.innerHeight - box.bottom);
        if (this.#up) this.Invalidate();
    }

    #reveal() {
        this.Flush();
        this.Element?.querySelector('.afx-grid-active')?.scrollIntoView?.({ block: 'nearest' });
    }

    #listen(enabled) {
        const document = this.Element?.ownerDocument;
        if (enabled) document?.addEventListener('pointerdown', this.#outside, true);
        else document?.removeEventListener('pointerdown', this.#outside, true);
    }

    #change(value, item) {
        this.#picked = item;
        this.Value = value;
        this.ValueChanged.Raise(this, { Value: value });
        this.SelectionChanged.Raise(this, { Value: value, Item: item });
    }

    /** Stop a pending or running request. */
    #cancel() {
        clearTimeout(this.#timer);
        this.#abort?.abort();
        this.#abort = null;
        this.#loading = false;
    }

    /** Ask the remote source for the current filter text: at once, or after typing pauses. */
    #request(immediate) {
        if (!this.IsRemote) return;
        this.#cancel();
        const text = this.Filter;
        if (text.length < this.MinLength) return;
        if (text === this.#resultsFor) return;
        // `Items` supplied alongside a source is the list for an empty box.
        if (text === '' && this.#results === null && (this.Items ?? []).length) return;
        this.#loading = true;
        this.Invalidate();
        if (immediate || !(this.Delay > 0)) this.#query(text);
        else this.#timer = setTimeout(() => this.#query(text), this.Delay);
    }

    async #query(text) {
        const controller = this.#abort = new AbortController();
        let rows;
        let error;
        try {
            rows = await (this.Load ? this.Load(text, controller.signal) : this.#fetch(text, controller.signal));
            if (!Array.isArray(rows)) rows = rows?.Items;
            if (!Array.isArray(rows)) throw new TypeError('A combo box source must supply an array of items.');
        } catch (reason) { error = reason ?? new Error('The combo box source failed.'); }
        if (controller !== this.#abort) return; // superseded by newer text, closed, or disposed
        this.#abort = null;
        this.#loading = false;
        this.#failed = !!error;
        this.#results = error ? [] : rows;
        this.#resultsFor = error ? undefined : text;
        this.#reset();
        this.#reveal();
        if (!error) return;
        if (this.LoadFailed.Count) this.LoadFailed.Raise(this, { Error: error, Text: text });
        else console.error('[AffinityJS]', error);
    }

    async #fetch(text, signal) {
        const url = new URL(this.Source, this.Element.ownerDocument.baseURI);
        url.searchParams.set(this.QueryParam, text);
        const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`${url.pathname} responded with ${response.status}.`);
        return response.json();
    }

    _Input(event) {
        if (!this.IsEnabled) return;
        this.#text = event.target.value;
        this.#editing = true;
        if (!this.#open) this.#show();
        this.#request(false);
        this.#reset();
        this.#reveal();
    }

    _Pick(key) {
        const item = this.#visible().find(candidate => this.KeyOf(candidate) === key);
        if (item !== undefined) this.Select(item);
    }

    _Toggle() {
        if (this.#open) this.Close();
        else this.Open();
        this.Focus();
    }

    _Clear() {
        this.Clear();
        this.Focus();
    }

    /** Pressing the buttons or the dropdown must not take focus from the input. */
    _Hold(event) { event.preventDefault(); }

    _KeyDown(event) {
        const key = event.key;
        if (key === 'Escape') {
            if (!this.#open) return;
            event.preventDefault();
            event.stopPropagation();
            this.#editing = false; // Escape cancels: the typed text is not applied
            this.Close();
        } else if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            if (!this.#open) { this.Open(); return; }
            const count = this.#visible().length;
            if (!count) return;
            this.#active = key === 'ArrowDown' ? Math.min(this.#active + 1, count - 1) : Math.max(this.#active - 1, 0);
            this.Invalidate();
            this.#reveal();
        } else if (key === 'Enter' && this.#open && !event.isComposing) {
            // Enter picks the highlighted row; it never submits a form while the dropdown is open.
            event.preventDefault();
            const item = this.#visible()[this.#active];
            if (item !== undefined) this.Select(item);
        }
    }

    _FocusOut(event) {
        const next = event.relatedTarget;
        if (next && this.Element.contains(next)) return;
        // A press outside is handled by the pointer listener; leaving the window keeps the dropdown.
        if (!this.#open) this.Touch();
        else if (next) this.Close();
    }
}
