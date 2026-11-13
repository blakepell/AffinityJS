import { Event } from '../../core.js';
import { Field, Messages, message, fieldTemplate } from '../shared/field.js';

const pad = value => String(value).padStart(2, '0');
const time = minutes => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
const parse = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? +value.slice(0, 2) * 60 + +value.slice(3) : null;
function parseText(text) {
    const parts = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(text.trim());
    if (!parts || +parts[2] > 59) return null;
    let hour = +parts[1];
    if (parts[3]) {
        if (hour < 1 || hour > 12) return null;
        hour = hour % 12 + (parts[3].toLowerCase() === 'pm' ? 12 : 0);
    } else if (hour > 23) return null;
    return time(hour * 60 + +parts[2]);
}

/**
 * A time-only input with an animated preset list. Value is HH:mm or null.
 * Interval defaults to 30 minutes. AllowCustom permits times between presets;
 * set it to false to validate against the list. Times optionally supplies an
 * explicit array of HH:mm presets instead. Min and Max are inclusive, same-day
 * bounds. Format is '12h' (default) or '24h'; stored values never change format.
 *
 * <time-picker label="Start time" interval="15" x-model="Start"></time-picker>
 */
export class TimePicker extends Field {
    static Inputs = { Value: { Type: String }, Min: { Type: String }, Max: { Type: String }, Times: { Type: Array } };
    Interval = 30;
    AllowCustom = true;
    Times = null;
    Min = null;
    Max = null;
    Format = '12h';
    Placeholder = '';
    ShowClear = true;
    IsReadOnly = false;
    ValueCommitted = new Event();
    #value = null;
    #draft = null;
    #committed = null;
    #open = false;
    #active = null;
    #outside = event => { if (!this.Element.contains(event.target)) this.Close(); };

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            this.#committed = this.Value;
            this.RegisterCleanup(() => this.#listen(false));
        });
    }

    get Value() { return this.#value; }
    set Value(value) {
        const next = value || null;
        if (next === this.#value) return;
        this.#value = next; this.#draft = null;
    }
    get Input() { return this.Element?.querySelector('.afx-input') ?? null; }
    get Display() { return this.#draft ?? this.FormatTime(this.Value); }
    get InputPlaceholder() { return this.Placeholder || (this.Format === '24h' ? 'HH:mm' : 'h:mm AM/PM'); }
    get FormValue() { return parse(this.Value) !== null && !this.#invalidDraft ? this.Value : ''; }
    get IsOpen() { return this.#open && this.IsEnabled && !this.IsReadOnly; }
    get CanClear() { return this.ShowClear && this.IsEnabled && !this.IsReadOnly && !!(this.Value || this.#draft); }
    get FieldClass() { return super.FieldClass + (this.IsReadOnly ? ' afx-readonly' : ''); }
    get #invalidDraft() { return this.#draft != null && !!this.#draft.trim() && !parseText(this.#draft); }
    get #minimum() { return parse(this.Min) ?? 0; }
    get #maximum() { return parse(this.Max) ?? 1439; }
    get #interval() { return Number.isInteger(this.Interval) && this.Interval >= 1 && this.Interval <= 1440 ? this.Interval : 30; }

    FormatTime(value) {
        const minutes = parse(value);
        if (minutes === null) return '';
        const hour = Math.floor(minutes / 60);
        return this.Format === '24h' ? value : (hour % 12 || 12) + ':' + pad(minutes % 60) + (hour < 12 ? ' AM' : ' PM');
    }

    get Options() {
        const values = Array.isArray(this.Times) ? [...new Set(this.Times.filter(value => parse(value) !== null))].sort()
            : Array.from({ length: Math.max(0, Math.floor((this.#maximum - this.#minimum) / this.#interval) + 1) }, (_, index) => time(this.#minimum + index * this.#interval));
        return values.filter(value => this.#allowed(value)).map(value => ({ Value: value, Text: this.FormatTime(value), Selected: value === this.Value }));
    }
    get ActiveValue() {
        const options = this.Options;
        if (options.some(option => option.Value === this.#active)) return this.#active;
        const value = parse(this.Value) ?? this.#minimum;
        return (options.find(option => parse(option.Value) >= value) ?? options.at(-1))?.Value ?? null;
    }
    get ActiveId() { return this.IsOpen && this.ActiveValue ? this.Id + '-time-' + this.ActiveValue.replace(':', '') : null; }
    #allowed(value) { const minutes = parse(value); return minutes !== null && minutes >= this.#minimum && minutes <= this.#maximum; }

    Check() {
        if (this.#invalidDraft || (this.Value && parse(this.Value) === null)) return 'Enter a valid time (h:mm AM/PM or HH:mm).';
        if (!this.Value) return this.IsRequired ? message(Messages.Required) : '';
        if (!this.#allowed(this.Value)) return 'Enter a time between ' + this.FormatTime(time(this.#minimum)) + ' and ' + this.FormatTime(time(this.#maximum)) + '.';
        if (!this.AllowCustom && !this.Options.some(option => option.Value === this.Value)) return 'Choose a time from the list.';
        return '';
    }

    Template = fieldTemplate(`
    <div class="afx-anchor" @keydown="_KeyDown($event)" @focusout="_FocusOut($event)">
        <div class="afx-box afx-combo afx-time-box">
            <input type="text" class="afx-input" id="{{Id}}" value="{{Display}}" placeholder="{{InputPlaceholder}}"
                disabled="{{!IsEnabled}}" readonly="{{IsReadOnly}}" required="{{IsRequired}}" autocomplete="off"
                role="combobox" aria-autocomplete="none" aria-haspopup="listbox" aria-expanded="{{IsOpen}}"
                aria-controls="{{IsOpen ? Id + '-popup' : null}}" aria-activedescendant="{{ActiveId}}"
                aria-invalid="{{IsInvalid}}" aria-describedby="{{DescribedBy}}"
                @focus="_Focus()" @blur="_Blur()" @input="_Input($event)">
            <button type="button" class="afx-combo-button afx-combo-clear" x-if="CanClear" tabindex="-1" aria-label="{{Messages.Clear}}"
                @mousedown="_Hold($event)" @click="Clear()">
                <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            </button>
            <button type="button" class="afx-combo-button afx-time-toggle" aria-label="Choose time" aria-haspopup="listbox"
                aria-expanded="{{IsOpen}}" aria-controls="{{IsOpen ? Id + '-popup' : null}}" disabled="{{!IsEnabled || IsReadOnly}}"
                @mousedown="_Hold($event)" @click="_Toggle()">
                <svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M10 5.5V10l3 2"/></g></svg>
            </button>
        </div>
        <div class="afx-popup afx-time-popup" x-if="IsOpen" @mousedown="_Hold($event)">
            <div class="afx-options afx-time-options" id="{{Id}}-popup" role="listbox" aria-label="{{Label ? Label + ' times' : 'Choose time'}}">
                <div x-for="option of Options" x-key="option.Value" role="option" id="{{Id}}-time-{{option.Value.replace(':', '')}}"
                    class="afx-option afx-time-option {{option.Selected ? 'afx-time-selected' : ''}} {{option.Value == ActiveValue ? 'afx-time-active' : ''}}"
                    aria-selected="{{option.Selected}}" data-time="{{option.Value}}" @click="Select(option.Value)">{{option.Text}}</div>
                <p class="afx-empty" x-if="!Options.length" role="status">No available times</p>
            </div>
        </div>
    </div>
    <input type="hidden" x-if="Name" name="{{Name}}" value="{{FormValue}}" disabled="{{!IsEnabled}}">`);

    Focus() { this.Input?.focus(); }
    _Hold(event) { event.preventDefault(); }
    _Focus() { this.#committed = this.Value; }
    _Blur() { this.Commit(); this.Touch(); }
    _Input(event) {
        if (!this.IsEnabled || this.IsReadOnly) return;
        const text = event.target.value;
        this.#change(parseText(text)); this.#draft = text; this.#active = null; this.Invalidate();
    }
    #change(value) {
        if (this.Value === value) return;
        this.Value = value; this.ValueChanged.Raise(this, { Value: value });
    }
    Commit() {
        if (!this.#invalidDraft) this.#draft = null;
        if (this.#committed !== this.Value) {
            this.#committed = this.Value; this.ValueCommitted.Raise(this, { Value: this.Value });
        }
        this.Invalidate();
    }
    Clear() {
        if (!this.IsEnabled || this.IsReadOnly) return;
        this.Close(); this.Focus(); this.#draft = null; this.#change(null); this.Invalidate();
    }
    #listen(enabled) {
        const doc = this.Element?.ownerDocument;
        if (enabled) doc?.addEventListener('pointerdown', this.#outside, true);
        else doc?.removeEventListener('pointerdown', this.#outside, true);
    }
    Open() {
        if (!this.IsEnabled || this.IsReadOnly || !this.Element || this.IsOpen) return;
        this.Commit(); this.Focus(); this.#active = null; this.#open = true; this.#listen(true); this.Invalidate(); this.Flush();
        const popup = this.Element.querySelector('.afx-time-popup'), view = this.Element.ownerDocument.defaultView;
        if (popup && view) {
            const box = popup.parentElement.getBoundingClientRect();
            if (popup.getBoundingClientRect().bottom > view.innerHeight && box.top > view.innerHeight - box.bottom) popup.classList.add('afx-popup-up');
            const overflow = popup.getBoundingClientRect().right - view.innerWidth + 8;
            if (overflow > 0) popup.style.left = -overflow + 'px';
        }
        this.#scroll();
    }
    Close(focus = false) {
        if (!this.#open) return;
        this.#open = false; this.#listen(false); this.Invalidate();
        if (focus) this.Focus();
    }
    _Toggle() { if (this.IsOpen) this.Close(true); else this.Open(); }
    _FocusOut(event) { if (event.relatedTarget && !this.Element.contains(event.relatedTarget)) this.Close(); }
    #scroll() {
        this.Flush();
        const list = this.Element?.querySelector('.afx-time-options'), active = list?.querySelector('.afx-time-active');
        if (!active) return;
        // Scroll only the list; scrollIntoView would also move the containing page.
        const row = active.getBoundingClientRect(), viewport = list.getBoundingClientRect();
        if (row.top < viewport.top) list.scrollTop -= viewport.top - row.top;
        else if (row.bottom > viewport.bottom) list.scrollTop += row.bottom - viewport.bottom;
    }
    Select(value) {
        if (!this.IsOpen || !this.Options.some(option => option.Value === value)) return;
        this.#draft = null; this.#change(value); this.Commit(); this.Close(true);
    }
    _KeyDown(event) {
        if (event.isComposing || !this.IsEnabled || this.IsReadOnly) return;
        const key = event.key;
        if (key === 'Escape' && this.#open) { event.preventDefault(); event.stopPropagation(); this.Close(true); return; }
        if (key === 'Tab') { this.Close(); return; }
        if (event.target !== this.Input) return;
        if (key === 'ArrowUp' && event.altKey) { event.preventDefault(); this.Close(); return; }
        if (key === 'Enter') {
            if (this.IsOpen) { event.preventDefault(); this.Select(this.ActiveValue); }
            else this.Commit();
            return;
        }
        if (!this.IsOpen && key === 'ArrowDown') { event.preventDefault(); this.Open(); return; }
        if (!this.IsOpen || !['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(key)) return;
        event.preventDefault();
        const options = this.Options, index = options.findIndex(option => option.Value === this.ActiveValue);
        const next = key === 'Home' ? 0 : key === 'End' ? options.length - 1
            : index + ({ ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[key]);
        this.#active = options[Math.max(0, Math.min(options.length - 1, next))]?.Value ?? null;
        this.Invalidate(); this.#scroll();
    }
}
