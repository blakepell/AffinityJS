import { App, Event } from '../../core.js';
import { Field, Messages, message } from '../shared/field.js';

const clean = value => typeof value === 'string' && value ? value : null;

/**
 * A start date and an end date entered as one field: two date pickers joined by a
 * separator, square where they meet. Meant for the date range of a report or a search.
 *
 * <date-range label="Credit date range" is-required x-model="Range"></date-range>
 *
 * Value is `{ Start, End }`, each a date-only ISO string (YYYY-MM-DD) or null. A page
 * that keeps the two dates in separate fields binds `Start` and `End` instead and
 * handles `ValueChanged`, which raises `{ Value, Start, End }`:
 *
 * <date-range label="Credit date range" start="{{StartDate}}" end="{{EndDate}}"
 *     @value-changed="SetRange($args)"></date-range>
 *
 * Min and Max are inclusive ISO dates and apply to both dates. The end date may not
 * come before the start date. Each half is a <date-picker>, so typing, the calendar
 * and the keyboard work as they do there.
 */
export class DateRange extends Field {
    static Inputs = { Value: {}, Start: { Type: String }, End: { Type: String }, Min: { Type: String }, Max: { Type: String } };
    Min = null;
    Max = null;
    /** The form field names of the two dates. When set, the dates take part in ordinary form posts. */
    StartName = '';
    EndName = '';
    /** The text between the two dates. */
    Separator = 'to';
    StartPlaceholder = 'MM/DD/YYYY';
    EndPlaceholder = 'MM/DD/YYYY';
    ShowClear = true;
    IsReadOnly = false;
    /** Raised with `{ Value, Start, End }` when a changed date is committed on blur, Enter or a calendar choice. */
    ValueCommitted = new Event();
    #value = { Start: null, End: null };

    get Value() { return this.#value; }
    set Value(value) { this.#set(clean(value?.Start), clean(value?.End)); }
    get Start() { return this.#value.Start; }
    set Start(value) { this.#set(clean(value), this.#value.End); }
    get End() { return this.#value.End; }
    set End(value) { this.#set(this.#value.Start, clean(value)); }

    // The same dates keep the same object, so a parent that echoes the value back changes nothing.
    #set(start, end) {
        if (start === this.#value.Start && end === this.#value.End) return false;
        this.#value = { Start: start, End: end };
        return true;
    }

    get StartPicker() { return this.#picker('.afx-range-start'); }
    get EndPicker() { return this.#picker('.afx-range-end'); }
    #picker(selector) {
        const element = this.Element?.querySelector(selector);
        return element ? App.GetInstance(element) : null;
    }

    get StartLabel() { return (this.Label ? this.Label + ': ' : '') + message(Messages.RangeStart); }
    get EndLabel() { return (this.Label ? this.Label + ': ' : '') + message(Messages.RangeEnd); }
    get FieldClass() { return super.FieldClass + (this.IsReadOnly ? ' afx-readonly' : ''); }

    /** The first problem with either date, named for the date it belongs to; then the order of the two. */
    Check() {
        const start = this.StartPicker?.Check(), end = this.EndPicker?.Check();
        if (start) return message(Messages.RangeStart) + ': ' + start;
        if (end) return message(Messages.RangeEnd) + ': ' + end;
        if (this.Start && this.End && this.Start > this.End) return message(Messages.RangeOrder);
        return '';
    }

    Validate() {
        this.StartPicker?.Touch();
        this.EndPicker?.Touch();
        return super.Validate();
    }

    /** Focus the date that needs attention: the end date when only it is wrong, otherwise the start date. */
    Focus() {
        const end = this.EndPicker;
        if (end && !this.StartPicker?.Check() && (end.Check() || (this.Start && this.End && this.Start > this.End))) end.Focus();
        else this.StartPicker?.Focus();
    }

    Clear() {
        if (!this.IsEnabled || this.IsReadOnly || !this.#set(null, null)) return;
        this.#raise(this.ValueChanged);
        this.#raise(this.ValueCommitted);
        this.Invalidate();
    }

    _Changed(which, value) {
        const changed = which === 'Start' ? this.#set(clean(value), this.End) : this.#set(this.Start, clean(value));
        if (changed) this.#raise(this.ValueChanged);
    }
    _Committed() { this.#raise(this.ValueCommitted); }
    // The messages belong to the range as a whole, so they appear once focus has left both dates.
    _FocusOut(event) { if (!event.relatedTarget || !this.Element.contains(event.relatedTarget)) this.Touch(); }
    #raise(event) { event.Raise(this, { Value: this.Value, Start: this.Start, End: this.End }); }

    // Not fieldTemplate: the label names the group (each input has a hidden label of its own, so the visible
    // one isn't tied to an input with `for`), and the messages describe the group.
    Template = `
<div class="afx-field {{FieldClass}}">
    <div class="afx-head" x-if="Label">
        <label class="afx-label" id="{{Id}}-label" @click="StartPicker.Focus()">{{Label}}<span class="afx-required" x-if="IsRequired" aria-hidden="true"> *</span></label>
    </div>
    <div class="afx-range" role="group" aria-labelledby="{{Label ? Id + '-label' : null}}" aria-describedby="{{DescribedBy}}" @focusout="_FocusOut($event)">
        <date-picker class="afx-range-start" label="{{StartLabel}}" name="{{StartName}}" value="{{Start}}" min="{{Min}}" max="{{Max}}"
            placeholder="{{StartPlaceholder}}" show-clear="{{ShowClear}}" is-enabled="{{IsEnabled}}" is-read-only="{{IsReadOnly}}" is-required="{{IsRequired}}"
            @value-changed="_Changed('Start', $args.Value)" @value-committed="_Committed()"></date-picker>
        <span class="afx-range-separator" aria-hidden="true">{{Separator}}</span>
        <date-picker class="afx-range-end" label="{{EndLabel}}" name="{{EndName}}" value="{{End}}" min="{{Min}}" max="{{Max}}"
            placeholder="{{EndPlaceholder}}" show-clear="{{ShowClear}}" is-enabled="{{IsEnabled}}" is-read-only="{{IsReadOnly}}" is-required="{{IsRequired}}"
            @value-changed="_Changed('End', $args.Value)" @value-committed="_Committed()"></date-picker>
    </div>
    <div class="afx-error" x-if="ErrorText" id="{{Id}}-error" role="alert">{{ErrorText}}</div>
    <div class="afx-hint" x-if="!ErrorText && Hint" id="{{Id}}-hint">{{Hint}}</div>
</div>`;
}
