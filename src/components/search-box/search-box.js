import { Event } from '../../core.js';
import { Messages } from '../shared/field.js';
import { InputField, inputAttributes, inputTemplate } from '../shared/input-field.js';

const searchAttributes = `${inputAttributes.replace('{{Placeholder || null}}', '{{Watermark || null}}')}
    type="text" name="{{Name || null}}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
    aria-label="{{AriaLabel || Watermark || null}}" role="searchbox" enterkeyhint="search"`;

/**
 * A search input: a magnifier on the left, a watermark while empty, and a clear
 * button once there is text.
 *
 *     <search-box watermark="Find an example…" x-model="Query" @searched="Run($args.Value)"></search-box>
 *
 * - `Value` follows every keystroke (this is what `x-model` binds to).
 * - `Searched` is raised with `{ Value }` when the user pauses typing (after
 *   `Debounce` milliseconds, 0 by default for "immediately"), presses Enter, or clears the box.
 * - Escape clears the box and raises `Searched` and `Cleared`; with nothing to clear it
 *   does nothing, so a dialog or page handler for Escape still works.
 * - The clear button clears the box and returns focus to the input.
 * - `Clear()`, `Search()` and `Focus()` are available from code.
 */
export class SearchBox extends InputField {
    static Inputs = {
        Value: { Type: String },
        Watermark: { Type: String },
        AriaLabel: { Type: String },
        Debounce: { Type: Number, Validate: value => Number.isInteger(value) && value >= 0 },
        ShowClear: { Type: Boolean }
    };

    Value = '';
    /** The text shown while the box is empty. */
    Watermark = 'Search…';
    /** The accessible name when there is no visible `Label`; defaults to the watermark. */
    AriaLabel = '';
    /** Milliseconds to wait after the last keystroke before `Searched` is raised. */
    Debounce = 0;
    /** Show the clear button when there is text. */
    ShowClear = true;
    /** Raised with `{ Value }` when a search should run. */
    Searched = new Event();
    /** Raised when the box is emptied with the clear button, Escape or `Clear()`. */
    Cleared = new Event();
    #timer = null;

    Template = inputTemplate(`
        <span class="afx-search-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16"><circle cx="6.75" cy="6.75" r="4.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 10.5L14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </span>
        <input ${searchAttributes}>
        <button type="button" class="afx-combo-button afx-search-clear" x-if="CanClear" tabindex="-1" aria-label="{{Messages.Clear}}"
            @mousedown="_Hold($event)" @click="Clear()">
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </button>`);

    get FieldClass() { return super.FieldClass + ' afx-search'; }
    get CanClear() { return this.ShowClear && this.IsEnabled && !this.IsReadOnly && !!this.Value; }

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => this.RegisterCleanup(() => clearTimeout(this.#timer)));
    }

    /** Run the search now, ignoring any pending delay. */
    Search() {
        clearTimeout(this.#timer);
        this.#timer = null;
        this.Searched.Raise(this, { Value: this.Value ?? '' });
    }

    /** Empty the box, keep focus in it, and search for nothing. */
    Clear() {
        if (this.Value) {
            this.SetValue('');
            this.Cleared.Raise(this, { Value: '' });
            this.Search();
        }
        this.Focus();
    }

    // Keep focus in the input when the clear button is pressed.
    _Hold(event) { event.preventDefault(); }

    _Input(event) {
        super._Input(event);
        if (event.isComposing) return;
        clearTimeout(this.#timer);
        if (!(this.Debounce > 0)) return this.Search();
        this.#timer = setTimeout(() => this.Search(), this.Debounce);
    }

    _KeyDown(event) {
        super._KeyDown(event);
        if (event.isComposing) return;
        if (event.key === 'Escape' && this.Value) {
            event.preventDefault();
            event.stopPropagation();
            this.Clear();
        } else if (event.key === 'Enter') {
            event.preventDefault();
            this.Search();
        }
    }
}
