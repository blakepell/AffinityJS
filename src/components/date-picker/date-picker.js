import { Event } from '../../core.js';
import { Field, Messages, message, fieldTemplate } from '../shared/field.js';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad = value => String(value).padStart(2, '0');
// Local calendar arithmetic avoids UTC / daylight-saving shifts in date-only values.
const date = (year, month, day = 1) => {
    const value = new Date(0);
    value.setFullYear(year, month, day);
    value.setHours(12, 0, 0, 0);
    return value;
};
const iso = value => String(value.getFullYear()).padStart(4, '0') + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate());
function parse(value) {
    if (typeof value !== 'string') return null;
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!parts || +parts[1] < 1) return null;
    const result = date(+parts[1], +parts[2] - 1, +parts[3]);
    return iso(result) === value ? result : null;
}
function parseText(text) {
    if (parse(text)) return text;
    const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
    const value = parts ? parts[3] + '-' + pad(+parts[1]) + '-' + pad(+parts[2]) : '';
    return parse(value) ? value : null;
}

/**
 * A date-only input and animated calendar. Value is an ISO YYYY-MM-DD string or
 * null; typed text is displayed as MM/DD/YYYY. No timezone conversion is used.
 *
 * <date-picker label="Date of birth" is-required x-model="BirthDate"></date-picker>
 *
 * Min and Max are inclusive ISO dates. Click the calendar heading to choose a
 * month or year. Arrow keys move within the calendar; Page Up/Down move a page.
 */
export class DatePicker extends Field {
    static Inputs = { Value: { Type: String }, Min: { Type: String }, Max: { Type: String } };
    Min = null;
    Max = null;
    Placeholder = 'MM/DD/YYYY';
    ShowClear = true;
    IsReadOnly = false;
    ValueCommitted = new Event();
    #value = null;
    #draft = null;
    #committed = null;
    #open = false;
    #view = 'days';
    #cursor = new Date();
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
        if (next === this.#value) return; // Parent renders echo x-model back into the control.
        this.#value = next;
        this.#draft = null;
    }
    get Input() { return this.Element?.querySelector('.afx-input') ?? null; }
    get Display() { return this.#draft ?? this.Format(this.Value); }
    get FormValue() { return parse(this.Value) && !this.#invalidDraft ? this.Value : ''; }
    get IsOpen() { return this.#open && this.IsEnabled && !this.IsReadOnly; }
    get CanClear() { return this.ShowClear && this.IsEnabled && !this.IsReadOnly && !!(this.Value || this.#draft); }
    get FieldClass() { return super.FieldClass + (this.IsReadOnly ? ' afx-readonly' : ''); }
    get #invalidDraft() { return this.#draft != null && !!this.#draft.trim() && !parseText(this.#draft); }
    get #minimum() { return parse(this.Min) ? this.Min : '0001-01-01'; }
    get #maximum() { return parse(this.Max) ? this.Max : '9999-12-31'; }

    Format(value) {
        return parse(value) ? value.slice(5, 7) + '/' + value.slice(8, 10) + '/' + value.slice(0, 4) : '';
    }

    Check() {
        if (this.#invalidDraft || (this.Value && !parse(this.Value))) return 'Enter a valid date (MM/DD/YYYY).';
        if (!this.Value) return this.IsRequired ? message(Messages.Required) : '';
        if (this.Value < this.#minimum) return 'Enter a date on or after ' + this.Format(this.#minimum) + '.';
        if (this.Value > this.#maximum) return 'Enter a date on or before ' + this.Format(this.#maximum) + '.';
        return '';
    }

    Template = fieldTemplate(`
    <div class="afx-anchor" @keydown="_KeyDown($event)" @focusout="_FocusOut($event)">
        <div class="afx-box afx-combo afx-date-box">
            <input type="text" class="afx-input" id="{{Id}}" value="{{Display}}" placeholder="{{Placeholder}}"
                disabled="{{!IsEnabled}}" readonly="{{IsReadOnly}}" required="{{IsRequired}}" autocomplete="off"
                aria-invalid="{{IsInvalid}}" aria-describedby="{{DescribedBy}}" aria-haspopup="dialog" aria-expanded="{{IsOpen}}" aria-controls="{{IsOpen ? Id + '-popup' : null}}"
                @focus="_Focus()" @blur="_Blur()" @input="_Input($event)">
            <button type="button" class="afx-combo-button afx-combo-clear" x-if="CanClear" tabindex="-1" aria-label="{{Messages.Clear}}"
                @mousedown="_Hold($event)" @click="Clear()">
                <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            </button>
            <button type="button" class="afx-combo-button afx-date-toggle" aria-label="Choose date" aria-haspopup="dialog"
                aria-expanded="{{IsOpen}}" aria-controls="{{IsOpen ? Id + '-popup' : null}}" disabled="{{!IsEnabled || IsReadOnly}}" @click="_Toggle()">
                <svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="4.5" width="14" height="13" rx="2"/><path d="M6.5 2.5v4m7-4v4M3 9h14m-10 4h1m4 0h1"/></g></svg>
            </button>
        </div>
        <div class="afx-popup afx-calendar" x-if="IsOpen" id="{{Id}}-popup" role="dialog" aria-label="{{Label ? Label + ' calendar' : 'Choose date'}}">
            <div class="afx-calendar-head">
                <button type="button" class="afx-calendar-title" disabled="{{View == 'years'}}" @click="Up()" aria-label="{{HeadingLabel}}">{{Heading}}</button>
                <button type="button" class="afx-calendar-nav" aria-label="Previous {{Period}}" disabled="{{!CanMove(-1)}}" @click="Move(-1)">‹</button>
                <button type="button" class="afx-calendar-nav" aria-label="Next {{Period}}" disabled="{{!CanMove(1)}}" @click="Move(1)">›</button>
            </div>
            <div class="afx-calendar-live" aria-live="polite" aria-atomic="true">{{Heading}}</div>
            <div class="afx-calendar-body">
                <div class="afx-calendar-weekdays" x-if="View == 'days'" aria-hidden="true"><span x-for="day of Weekdays">{{day}}</span></div>
                <div class="afx-calendar-grid {{View == 'days' ? '' : 'afx-calendar-periods'}}" role="group" aria-label="{{Heading}}">
                    <button type="button" x-for="cell of Cells" x-key="cell.Key" class="afx-calendar-cell {{cell.Class}}"
                        data-date="{{cell.Key}}" tabindex="{{cell.Active ? 0 : -1}}" disabled="{{cell.Disabled}}"
                        aria-label="{{cell.Label}}" aria-pressed="{{cell.Selected}}" aria-current="{{cell.Today ? 'date' : null}}" @click="Select(cell.Key)">{{cell.Text}}</button>
                </div>
            </div>
            <div class="afx-calendar-foot"><button type="button" class="afx-link" disabled="{{!CanToday}}" @click="Today()">Today</button></div>
        </div>
    </div>
    <input type="hidden" x-if="Name" name="{{Name}}" value="{{FormValue}}" disabled="{{!IsEnabled}}">`);

    get View() { return this.#view; }
    get Weekdays() { return weekdays; }
    get Period() { return this.#view === 'days' ? 'month' : this.#view === 'months' ? 'year' : 'decade'; }
    get Heading() {
        const year = this.#cursor.getFullYear();
        return this.#view === 'days' ? months[this.#cursor.getMonth()] + ' ' + year
            : this.#view === 'months' ? String(year) : Math.floor(year / 10) * 10 + ' – ' + (Math.floor(year / 10) * 10 + 9);
    }
    get HeadingLabel() { return this.#view === 'days' ? 'Choose month' : this.#view === 'months' ? 'Choose year' : this.Heading; }
    get CanToday() { return this.#allowed(iso(new Date())); }

    #allowed(value) { return !!parse(value) && value >= this.#minimum && value <= this.#maximum; }
    #clamp(value) {
        const key = iso(value), year = value.getFullYear();
        return date(...this.#parts(year < 1 || key < this.#minimum ? this.#minimum : year > 9999 || key > this.#maximum ? this.#maximum : key));
    }
    #parts(value) { const [y, m, d] = value.split('-').map(Number); return [y, m - 1, d]; }
    #overlaps(start, end) { return end >= this.#minimum && start <= this.#maximum; }

    get Cells() {
        const year = this.#cursor.getFullYear(), month = this.#cursor.getMonth(), today = iso(new Date());
        if (this.#view === 'days') {
            const start = date(year, month);
            start.setDate(1 - start.getDay());
            return Array.from({ length: 42 }, (_, index) => {
                const day = date(start.getFullYear(), start.getMonth(), start.getDate() + index), key = iso(day);
                const selected = key === this.Value, isToday = key === today;
                return { Key: key, Text: day.getDate(), Label: months[day.getMonth()] + ' ' + day.getDate() + ', ' + day.getFullYear(),
                    Active: key === iso(this.#cursor), Selected: selected, Today: isToday, Disabled: !this.#allowed(key),
                    Class: (day.getMonth() !== month ? 'afx-calendar-other ' : '') + (selected ? 'afx-calendar-selected ' : '') + (isToday ? 'afx-calendar-today' : '') };
            });
        }
        return Array.from({ length: 12 }, (_, index) => {
            const y = this.#view === 'months' ? year : Math.floor(year / 10) * 10 - 1 + index;
            const m = this.#view === 'months' ? index : 0;
            const key = iso(date(y, m)), end = iso(date(y, this.#view === 'months' ? m + 1 : 12, 0));
            const selected = !!parse(this.Value) && (this.#view === 'months' ? this.Value.slice(0, 7) === key.slice(0, 7) : +this.Value.slice(0, 4) === y);
            return { Key: key, Text: this.#view === 'months' ? months[m].slice(0, 3) : y, Label: this.#view === 'months' ? months[m] + ' ' + y : String(y),
                Active: this.#view === 'months' ? index === month : y === year, Selected: selected, Today: false,
                Disabled: y < 1 || y > 9999 || !this.#overlaps(key, end), Class: (selected ? 'afx-calendar-selected ' : '') + (this.#view === 'years' && (index === 0 || index === 11) ? 'afx-calendar-other' : '') };
        });
    }

    Focus() { this.Input?.focus(); }
    _Hold(event) { event.preventDefault(); }
    _Focus() { this.#committed = this.Value; }
    _Blur() { this.Commit(); this.Touch(); }
    _Input(event) {
        if (!this.IsEnabled || this.IsReadOnly) return;
        const text = event.target.value;
        this.#change(parseText(text));
        this.#draft = text;
        this.Invalidate();
    }
    #change(value) {
        if (this.Value === value) return;
        this.Value = value;
        this.ValueChanged.Raise(this, { Value: value });
    }
    Commit() {
        if (!this.#invalidDraft) this.#draft = null;
        if (this.#committed !== this.Value) {
            this.#committed = this.Value;
            this.ValueCommitted.Raise(this, { Value: this.Value });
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
        this.Commit();
        this.#cursor = this.#clamp(parse(this.Value) ?? new Date());
        this.#view = 'days'; this.#open = true; this.#listen(true); this.Invalidate(); this.Flush();
        const popup = this.Element.querySelector('.afx-calendar');
        const view = this.Element.ownerDocument.defaultView;
        if (popup && view) {
            const box = popup.parentElement.getBoundingClientRect();
            if (popup.getBoundingClientRect().bottom > view.innerHeight && box.top > view.innerHeight - box.bottom) popup.classList.add('afx-popup-up');
            const overflow = popup.getBoundingClientRect().right - view.innerWidth + 8;
            if (overflow > 0) popup.style.left = -overflow + 'px';
        }
        this.#focusCell();
    }
    Close(focus = false) {
        if (!this.#open) return;
        this.#open = false; this.#listen(false); this.Invalidate();
        if (focus) this.Focus();
    }
    _Toggle() { if (this.IsOpen) this.Close(true); else this.Open(); }
    _FocusOut(event) { if (event.relatedTarget && !this.Element.contains(event.relatedTarget)) this.Close(); }
    #focusCell() { this.Flush(); this.Element?.querySelector('.afx-calendar-cell[tabindex="0"]:not(:disabled)')?.focus(); }

    #page(direction) {
        const year = this.#cursor.getFullYear(), month = this.#cursor.getMonth();
        const next = this.#view === 'days' ? date(year, month + direction) : date(year + direction * (this.#view === 'months' ? 1 : 10), month);
        next.setDate(Math.min(this.#cursor.getDate(), date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
        return next;
    }
    CanMove(direction) {
        const next = this.#page(direction), year = next.getFullYear(), month = next.getMonth();
        if (year < 1 || year > 9999) return false;
        return this.#view === 'days' ? this.#overlaps(iso(date(year, month)), iso(date(year, month + 1, 0)))
            : this.#view === 'months' ? this.#overlaps(iso(date(year, 0)), iso(date(year, 11, 31)))
                : this.#overlaps(iso(date(Math.max(1, Math.floor(year / 10) * 10), 0)), iso(date(Math.min(9999, Math.floor(year / 10) * 10 + 9), 11, 31)));
    }
    #refresh(direction = 0, focus = true) {
        this.Invalidate(); this.Flush();
        const body = this.Element?.querySelector('.afx-calendar-body');
        const reduced = this.Element?.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (body?.animate && !reduced) {
            body.getAnimations().forEach(animation => animation.cancel());
            const animation = body.animate([{ opacity: .25, transform: direction ? `translateX(${direction * 24}px)` : 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
            // Rapid paging or closing the popup cancels unfinished animations.
            animation.finished.catch(() => {});
        }
        if (focus) this.#focusCell();
    }
    Move(direction) {
        if (!this.IsOpen || !this.CanMove(direction)) return;
        this.#cursor = this.#clamp(this.#page(direction)); this.#refresh(direction, false);
    }
    Up() {
        if (!this.IsOpen || this.#view === 'years') return;
        this.#view = this.#view === 'days' ? 'months' : 'years'; this.#refresh();
    }
    Select(key) {
        if (!this.IsOpen) return;
        const cell = this.Cells.find(cell => cell.Key === key);
        if (!cell || cell.Disabled) return;
        if (this.#view !== 'days') {
            this.#cursor = this.#clamp(parse(key));
            this.#view = this.#view === 'years' ? 'months' : 'days'; this.#refresh(); return;
        }
        this.#draft = null; this.#change(key); this.Commit(); this.Close(true);
    }
    Today() { if (this.IsOpen && this.CanToday) { this.#draft = null; this.#change(iso(new Date())); this.Commit(); this.Close(true); } }

    _KeyDown(event) {
        if (event.isComposing) return;
        if (event.key === 'Escape' && this.#open) { event.preventDefault(); event.stopPropagation(); this.Close(true); return; }
        if (event.target === this.Input) {
            if (event.key === 'ArrowDown' && event.altKey) { event.preventDefault(); this.Open(); }
            if (event.key === 'Enter') this.Commit();
            return;
        }
        if (!this.IsOpen || !event.target.classList.contains('afx-calendar-cell')) return;
        const key = event.key;
        if (key === 'PageUp' || key === 'PageDown') {
            event.preventDefault(); this.Move(key === 'PageUp' ? -1 : 1); this.#focusCell(); return;
        }
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
        event.preventDefault();
        if (this.#view === 'days') {
            const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -this.#cursor.getDay(), End: 6 - this.#cursor.getDay() }[key];
            const next = this.#clamp(date(this.#cursor.getFullYear(), this.#cursor.getMonth(), this.#cursor.getDate() + offset));
            const changedMonth = next.getMonth() !== this.#cursor.getMonth() || next.getFullYear() !== this.#cursor.getFullYear();
            this.#cursor = next; this.#refresh(changedMonth ? Math.sign(offset) : 0);
        } else {
            const cells = this.Cells, index = cells.findIndex(cell => cell.Active);
            const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[key];
            const target = key === 'Home' ? 0 : key === 'End' ? 11 : index + step;
            if (target >= 0 && target < 12 && !cells[target].Disabled) { this.#cursor = this.#clamp(parse(cells[target].Key)); this.#refresh(); }
        }
    }
}
