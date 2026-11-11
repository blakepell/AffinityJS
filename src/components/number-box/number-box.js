import { Messages, message } from '../shared/field.js';
import { InputField, inputAttributes, inputTemplate } from '../shared/input-field.js';

const optional = { Type: Number };
const maxIntegerDigits = 15; // Stay inside the range a double represents exactly.
const formatters = new Map();

function formatter(minimum, maximum, grouping) {
    const key = minimum + '/' + maximum + '/' + grouping;
    if (!formatters.has(key)) {
        formatters.set(key, new Intl.NumberFormat('en-US', { minimumFractionDigits: minimum, maximumFractionDigits: maximum, useGrouping: grouping }));
    }
    return formatters.get(key);
}

const isNumber = value => typeof value === 'number' && Number.isFinite(value);

/**
 * A labelled numeric input. `Value` is a number, or null when empty.
 *
 *     <number-box label="Quantity" min="1" max="99" x-model="Quantity"></number-box>
 *     <number-box label="Weight" decimals="2" suffix="kg" x-model="Weight"></number-box>
 *
 * Only digits can be typed, plus a decimal point when `decimals` is above zero and
 * a leading minus when negative numbers are possible. Out-of-range input is
 * flagged while typing and clamped to `min` / `max` when the edit is committed.
 * Arrow Up and Arrow Down change the value by `step`.
 */
export class NumberBox extends InputField {
    static Inputs = {
        Value: optional, Min: optional, Max: optional,
        Decimals: { Type: Number, Validate: value => Number.isInteger(value) && value >= 0 && value <= 10 },
        Step: { Type: Number, Validate: value => value > 0 }
    };

    Value = null;
    Min = null;
    Max = null;
    /** How many decimal places may be entered. Zero means whole numbers only. */
    Decimals = 0;
    Step = 1;
    AllowNegative = true;
    /** Show thousands separators when the control does not have focus. */
    UseGrouping = false;
    /** Show the allowed range above the box on the right when `min` or `max` is set. */
    ShowRange = true;

    Template = inputTemplate(
        `<input type="text" ${inputAttributes} inputmode="{{InputMode}}" autocomplete="off">`,
        `<input type="hidden" x-if="Name" name="{{Name}}" value="{{FormValue}}">`);

    /** Decimal places always shown, padding with zeros. CurrencyBox pads to `Decimals`. */
    get FixedDecimals() { return 0; }
    get CanBeNegative() { return this.AllowNegative && !(this.Min != null && this.Min >= 0); }
    // Phone numeric keypads have no minus key, so only request one for unsigned input.
    get InputMode() { return this.CanBeNegative ? null : this.Decimals > 0 ? 'decimal' : 'numeric'; }
    /** The culture-invariant text submitted with a form, such as "1234.50". */
    get FormValue() { return this.#plain(this.Value); }

    get IsOutOfRange() {
        return isNumber(this.Value) && ((this.Min != null && this.Value < this.Min) || (this.Max != null && this.Value > this.Max));
    }

    get Meta() {
        if (!this.ShowRange) return '';
        const bound = value => this.Prefix + this.Format(value) + this.Suffix;
        if (this.Min != null && this.Max != null) return bound(this.Min) + ' – ' + bound(this.Max);
        if (this.Min != null) return 'Min ' + bound(this.Min);
        return this.Max != null ? 'Max ' + bound(this.Max) : '';
    }

    get MetaClass() { return this.IsOutOfRange ? 'afx-meta-invalid' : ''; }

    Check() {
        if (!isNumber(this.Value)) return this.IsRequired ? message(Messages.Required) : '';
        if (this.Min != null && this.Value < this.Min) return message(Messages.Min, this.Prefix + this.Format(this.Min) + this.Suffix);
        if (this.Max != null && this.Value > this.Max) return message(Messages.Max, this.Prefix + this.Format(this.Max) + this.Suffix);
        return '';
    }

    Format(value) {
        return isNumber(value) ? formatter(this.FixedDecimals, Math.max(this.FixedDecimals, this.Decimals), this.UseGrouping).format(value) : '';
    }

    EditText(value) { return this.#plain(value); }

    #plain(value) {
        if (!isNumber(value)) return '';
        const text = value.toFixed(this.Decimals);
        return this.FixedDecimals || !text.includes('.') ? text : text.replace(/\.?0+$/, '');
    }

    /** Drop every character that cannot be part of the number, keeping the caret in place. */
    Sanitize(input) {
        const raw = input.value;
        const start = input.selectionStart ?? raw.length;
        let text = '';
        let caret = 0;
        let digits = 0;
        let fraction = -1; // -1 until the decimal point has been typed
        for (let index = 0; index < raw.length; index++) {
            const char = raw[index];
            if (char >= '0' && char <= '9') {
                if (fraction < 0 && digits < maxIntegerDigits) { digits++; text += char; }
                else if (fraction >= 0 && fraction < this.Decimals) { fraction++; text += char; }
            } else if (char === '.' && fraction < 0 && this.Decimals > 0) { fraction = 0; text += char; }
            else if (char === '-' && text === '' && this.CanBeNegative) text += char;
            if (index + 1 === start) caret = text.length;
        }
        if (text !== raw) {
            input.value = text;
            input.setSelectionRange?.(caret, caret);
        }
        return text;
    }

    Parse(text) { return /\d/.test(text) ? Number(text) : null; }

    /** Clamp to the range and round to `Decimals`. */
    Normalize(value) {
        if (!isNumber(value)) return null;
        if (this.Max != null && value > this.Max) value = this.Max;
        if (this.Min != null && value < this.Min) value = this.Min;
        if (value < 0 && !this.CanBeNegative) value = 0;
        return Number(value.toFixed(this.Decimals)) + 0; // "+ 0" turns -0 into 0
    }

    _KeyDown(event) {
        super._KeyDown(event);
        if (!['ArrowUp', 'ArrowDown'].includes(event.key) || this.IsReadOnly || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const direction = event.key === 'ArrowUp' ? 1 : -1;
        this.SetValue(this.Normalize((isNumber(this.Value) ? this.Value : 0) + direction * this.Step));
    }
}
