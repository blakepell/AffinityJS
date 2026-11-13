import { Event } from '../../core.js';
import { Field, fieldTemplate } from './field.js';

/**
 * A single-line (or multi-line) typed input. It separates the text being typed
 * from the value it stands for, so a subclass only describes the conversion:
 *
 *   Format(value)    text shown when the control does not have focus
 *   EditText(value)  text shown while editing
 *   Sanitize(input)  clean what was just typed; may rewrite input.value
 *   Parse(text)      text to value
 *   Normalize(value) final adjustment when the edit is committed (clamp, round)
 *
 * Native events from the inner input (input, change, keydown, focusin, focusout,
 * paste…) bubble through the component tag, so callers can write
 * `<text-box @keydown.enter="Save()">` without the component forwarding anything.
 */
export class InputField extends Field {
    /** Show the clear button when there is an editable value. */
    ShowClear = true;
    Placeholder = '';
    /** Short text shown inside the box before / after the input, such as "$" or "kg". */
    Prefix = '';
    Suffix = '';
    IsReadOnly = false;
    /** Raised with `{ Value }` when an edit is finished: on blur or Enter, if the value changed. */
    ValueCommitted = new Event();
    #editing = false;
    #dirty = false;
    #text = '';
    #emitted;
    #committed;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => { this.#committed = this.Value; });
    }

    /** The native input or textarea element. */
    get Input() { return this.Element?.querySelector('.afx-input') ?? null; }

    /** The text the input should show. A value changed from outside always wins over typed text. */
    get Display() {
        return this.#editing && Object.is(this.Value, this.#emitted) ? this.#text : this.Format(this.Value);
    }

    get FieldClass() { return super.FieldClass + (this.IsReadOnly ? ' afx-readonly' : ''); }

    get IsEmpty() { return this.Value == null || this.Value === ''; }
    get CanClear() {
        return this.ShowClear && this.IsEnabled && !this.IsReadOnly
            && (!this.IsEmpty || (this.#editing && this.#text !== this.EditText(this.Value)));
    }

    Descriptions() {
        const ids = super.Descriptions();
        if (this.Prefix) ids.unshift(this.Id + '-prefix');
        if (this.Suffix) ids.push(this.Id + '-suffix');
        return ids;
    }

    Format(value) { return value == null ? '' : String(value); }
    EditText(value) { return this.Format(value); }
    Sanitize(input) { return input.value; }
    Parse(text) { return text; }
    Normalize(value) { return value; }

    Focus() { this.Input?.focus(); }

    /** Empty the value as an edit and return focus to the input. */
    Clear() {
        if (!this.IsEnabled || this.IsReadOnly) return;
        this.Focus();
        this.SetValue(this.Parse(''));
    }

    // Pressing the clear button must not commit or blur the current edit.
    _Hold(event) { event.preventDefault(); }

    /** Change the value as an edit: updates the text and raises ValueChanged. */
    SetValue(value) {
        this.#text = this.EditText(value);
        this.#dirty = true;
        this.#emit(value);
        this.Invalidate();
    }

    /** Finish the current edit: normalize the value and raise ValueCommitted if it changed. */
    Commit() {
        const value = this.Normalize(this.Value);
        this.SetValue(value);
        this.#dirty = false;
        if (Object.is(value, this.#committed)) return;
        this.#committed = value;
        this.ValueCommitted.Raise(this, { Value: value });
    }

    #emit(value) {
        this.#emitted = value;
        if (Object.is(value, this.Value)) return;
        this.Value = value;
        this.ValueChanged.Raise(this, { Value: value });
    }

    #begin() {
        this.#editing = true;
        this.#text = this.EditText(this.Value);
        this.#emitted = this.#committed = this.Value;
    }

    _Focus() {
        this.#begin();
        this.Invalidate();
    }

    _Input(event) {
        const input = event.target;
        if (!this.#editing) this.#begin();
        this.#dirty = true;
        if (event.isComposing) {
            // Leave IME composition text alone; compositionend delivers the result.
            this.#text = input.value;
        } else {
            this.#text = this.Sanitize(input);
            this.#emit(this.Parse(this.#text));
        }
        this.Invalidate();
    }

    _KeyDown(event) {
        if (event.key === 'Enter' && !event.isComposing && event.target.tagName !== 'TEXTAREA' && this.#dirty) this.Commit();
    }

    _Blur() {
        this.#editing = false;
        // Only an actual edit is normalized; tabbing through never alters a value.
        if (this.#dirty) this.Commit();
        this.Touch();
        this.Invalidate();
    }
}

/** Attributes every InputField puts on its native input or textarea. */
export const inputAttributes = `class="afx-input" id="{{Id}}" value="{{Display}}" placeholder="{{Placeholder || null}}"
    disabled="{{!IsEnabled}}" readonly="{{IsReadOnly}}" required="{{IsRequired}}"
    aria-invalid="{{IsInvalid}}" aria-describedby="{{DescribedBy}}"
    @focus="_Focus()" @blur="_Blur()" @input="_Input($event)" @compositionend="_Input($event)" @keydown="_KeyDown($event)"`;

/** The bordered box holding an optional prefix, the control, and an optional suffix. */
export const inputTemplate = (control, extra = '') => fieldTemplate(`
    <div class="afx-box">
        <span class="afx-affix" x-if="Prefix" id="{{Id}}-prefix">{{Prefix}}</span>
        ${control}
        <span class="afx-affix afx-affix-end" x-if="Suffix" id="{{Id}}-suffix">{{Suffix}}</span>
        <button type="button" class="afx-combo-button afx-combo-clear afx-input-clear" x-if="CanClear" tabindex="-1" aria-label="{{Messages.Clear}}"
            @mousedown="_Hold($event)" @click="Clear()">
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </button>
    </div>${extra}`);
