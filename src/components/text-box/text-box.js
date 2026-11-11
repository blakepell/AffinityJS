import { Messages, message } from '../shared/field.js';
import { InputField, inputAttributes, inputTemplate } from '../shared/input-field.js';

const length = { Type: Number, Validate: value => value == null || (Number.isInteger(value) && value >= 0) };
const textAttributes = `${inputAttributes} name="{{Name || null}}" autocomplete="{{Autocomplete || null}}"
    minlength="{{MinLength > 0 ? MinLength : null}}" maxlength="{{MaxLength > 0 ? MaxLength : null}}"`;

/**
 * A labelled text input with optional length limits.
 *
 *     <text-box label="Title" max-length="100" x-model="Title"></text-box>
 *
 * With a `max-length`, a "5/100" counter sits above the box on the right. The
 * limit is enforced as the user types; `min-length` and `is-required` are reported
 * below the box once the user leaves the field, or when `Validate()` is called.
 */
export class TextBox extends InputField {
    static Inputs = {
        Value: { Type: String }, MinLength: length, MaxLength: length,
        Rows: { Type: Number, Validate: value => Number.isInteger(value) && value > 0 }
    };

    Value = '';
    /** The native input type: text, email, password, tel, url or search. */
    Type = 'text';
    Autocomplete = '';
    MinLength = null;
    MaxLength = null;
    /** Render a textarea of `Rows` lines instead of a single-line input. */
    Multiline = false;
    Rows = 3;
    ShowCounter = true;

    Template = inputTemplate(`
        <textarea x-if="Multiline" rows="{{Rows}}" ${textAttributes}></textarea>
        <input x-else type="{{Type}}" ${textAttributes}>`);

    get Length() { return (this.Value ?? '').length; }

    get Meta() {
        if (!this.ShowCounter) return '';
        if (this.MaxLength > 0) return this.Length + '/' + this.MaxLength;
        return this.MinLength > 0 ? this.Length + ' / min ' + this.MinLength : '';
    }

    get MetaClass() {
        if (this.MaxLength > 0 && this.Length > this.MaxLength) return 'afx-meta-invalid';
        if (this.IsInvalid && this.Length < this.MinLength) return 'afx-meta-invalid';
        return this.Length > 0 && this.Length === this.MaxLength ? 'afx-meta-limit' : '';
    }

    Check() {
        const text = this.Value ?? '';
        if (this.IsRequired && !text.trim()) return message(Messages.Required);
        if (text && text.length < this.MinLength) return message(Messages.MinLength, this.MinLength);
        if (this.MaxLength > 0 && text.length > this.MaxLength) return message(Messages.MaxLength, this.MaxLength);
        return '';
    }
}
