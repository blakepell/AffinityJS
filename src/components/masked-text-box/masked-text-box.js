import { Messages, message } from '../shared/field.js';
import { InputField, inputAttributes, inputTemplate } from '../shared/input-field.js';

const digit = char => char >= '0' && char <= '9';
const letter = char => /\p{L}/u.test(char);
const alphanumeric = char => digit(char) || letter(char);

/** The mask characters that stand for something typed. Anything else is a literal. */
const rules = {
    '0': { Test: digit, IsRequired: true, IsDigit: true },
    '9': { Test: digit, IsRequired: false, IsDigit: true },
    '#': { Test: char => digit(char) || char === ' ' || char === '+' || char === '-', IsRequired: false },
    'L': { Test: letter, IsRequired: true },
    '?': { Test: letter, IsRequired: false },
    'A': { Test: alphanumeric, IsRequired: true },
    'a': { Test: alphanumeric, IsRequired: false },
    '&': { Test: char => char.trim() !== '', IsRequired: true },
    'C': { Test: () => true, IsRequired: false }
};

/**
 * Common masks by name: `<masked-text-box mask="phone">`. Add or replace entries
 * once at startup to make your own names available everywhere.
 */
export const Masks = {
    'phone': '(000) 000-0000',
    'phone-ext': '(000) 000-0000 x99999',
    'zip': '00000',
    'zip4': '00000-9999',
    'ssn': '000-00-0000',
    'ein': '00-0000000',
    'credit-card': '0000 0000 0000 0000',
    'date': '00/00/0000',
    'time': '00:00'
};

/**
 * Split a mask into one token per character of the displayed text. A token is
 * either `{ Literal }` or a slot `{ Test, IsRequired, Case }`.
 */
function compile(mask, custom) {
    const tokens = [];
    let letterCase = null;
    for (let index = 0; index < mask.length; index++) {
        const char = mask[index];
        if (char === '\\') {
            if (index + 1 < mask.length) tokens.push({ Literal: mask[++index] });
        } else if (char === '>' || char === '<' || char === '|') {
            letterCase = char === '>' ? 'upper' : char === '<' ? 'lower' : null;
        } else if (char === '[') {
            const close = mask.indexOf(']', index + 1);
            if (close < 0) { tokens.push({ Literal: char }); continue; }
            const set = mask.slice(index + 1, close);
            tokens.push({ Test: value => set.includes(value), IsRequired: true, Case: letterCase, IsDigit: [...set].every(digit) });
            index = close;
        } else if (custom && Object.hasOwn(custom, char)) {
            const set = String(custom[char]);
            tokens.push({ Test: value => set.includes(value), IsRequired: true, Case: letterCase });
        } else if (Object.hasOwn(rules, char)) {
            tokens.push({ ...rules[char], Case: letterCase });
        } else {
            tokens.push({ Literal: char });
        }
    }
    return tokens;
}

const isSlot = token => token.Literal === undefined;

/**
 * A labelled input that guides entry through a fixed format such as a phone
 * number, ZIP code or Social Security number.
 *
 *     <masked-text-box label="Phone" mask="phone" x-model="Phone"></masked-text-box>
 *     <masked-text-box label="Part number" mask=">LL-0000" x-model="Part"></masked-text-box>
 *
 * `Value` is the characters the user entered without the literals, "3175551234",
 * or with `include-literals` the formatted text, "(317) 555-1234". Characters
 * that do not fit the mask are dropped as they are typed or pasted, and the caret
 * steps over the literals. A partly filled value is reported below the box once
 * the user leaves it.
 */
export class MaskedTextBox extends InputField {
    static Inputs = {
        Value: { Type: String },
        Mask: { Type: String },
        PromptChar: { Type: String, Validate: value => typeof value === 'string' && [...value].length === 1 },
        CustomCharacters: { Type: Object }
    };

    Value = '';
    /** A mask such as "(000) 000-0000", or a name from `Masks` such as "phone". */
    Mask = '';
    /** Shown in each position that has not been filled yet. */
    PromptChar = '_';
    /** Bind the formatted text, "(317) 555-1234", instead of only the entered characters. */
    IncludeLiterals = false;
    /** Extra mask characters, each mapped to the characters it accepts: `{ P: 'AaPp' }`. */
    CustomCharacters = null;
    Autocomplete = 'off';
    #cache = { key: null, tokens: [] };
    #before = null;

    Template = inputTemplate(
        `<input type="text" ${inputAttributes.replace('{{Placeholder || null}}', '{{PlaceholderText}}')}
            inputmode="{{InputMode}}" autocomplete="{{Autocomplete || null}}" @beforeinput="_BeforeInput($event)">`,
        `<input type="hidden" x-if="Name" name="{{Name}}" value="{{FormValue}}">`);

    /** The mask after resolving a name from `Masks`. */
    get Pattern() { return Object.hasOwn(Masks, this.Mask) ? Masks[this.Mask] : this.Mask ?? ''; }

    get Tokens() {
        const key = this.Pattern + '\u0000' + JSON.stringify(this.CustomCharacters ?? null);
        if (this.#cache.key !== key) this.#cache = { key, tokens: compile(this.Pattern, this.CustomCharacters) };
        return this.#cache.tokens;
    }

    /** The empty mask, "(___) ___-____", shown as the placeholder unless one is given. */
    get PromptText() { return this.#render(this.#empty(), true); }
    get PlaceholderText() { return this.Placeholder || this.PromptText || null; }
    get InputMode() {
        const slots = this.Tokens.filter(isSlot);
        return slots.length && slots.every(token => token.IsDigit) ? 'numeric' : null;
    }

    /** The entered characters alone, "3175551234". */
    get RawValue() { return this.#raw(this.#slots(this.Value)); }
    /** The formatted text, "(317) 555-1234". */
    get MaskedValue() { return this.#masked(this.#slots(this.Value)); }
    /** What a form post receives: the value in the bound form, whichever form the parent supplied. */
    get FormValue() { return this.IncludeLiterals ? this.MaskedValue : this.RawValue; }
    get IsEmpty() { return this.#slots(this.Value).every(char => char == null); }
    /** True when every required position has been filled. */
    get IsComplete() { return this.#complete(this.#slots(this.Value)); }

    Check() {
        const chars = this.#slots(this.Value);
        if (chars.every(char => char == null)) return this.IsRequired ? message(Messages.Required) : '';
        return this.#complete(chars) ? '' : message(Messages.Incomplete, this.PromptText);
    }

    /** Without focus: nothing when empty, the prompts while incomplete, otherwise the formatted text. */
    Format(value) {
        const chars = this.#slots(value);
        if (chars.every(char => char == null)) return '';
        return this.#complete(chars) ? this.#masked(chars) : this.#render(chars, true);
    }

    /** While editing, the whole mask is shown so the caret has a place to go. */
    EditText(value) { return this.#render(this.#slots(value), true); }

    Parse(text) {
        const chars = this.#align(text);
        return this.IncludeLiterals ? this.#masked(chars) : this.#raw(chars);
    }

    Normalize(value) { return this.Parse(this.EditText(value)); }

    _BeforeInput(event) {
        const input = event.target;
        this.#before = { Text: input.value, Start: input.selectionStart, End: input.selectionEnd, Type: event.inputType };
    }

    /** Apply what the browser just changed to the mask, then rewrite the text and caret. */
    Sanitize(input) {
        const after = input.value;
        const before = this.#before ?? { Text: this.EditText(this.Value), Start: null, End: null, Type: '' };
        this.#before = null;
        const tokens = this.Tokens;
        const chars = this.#align(before.Text);

        // Find what was replaced and what was inserted, preferring the selection the
        // browser reported, since a diff cannot tell where a repeated character went.
        let start, end, inserted;
        const kept = before.Text.length - (before.End ?? 0);
        if (before.Start != null && after.length - (before.Text.length - (before.End - before.Start)) >= 0
            && (before.End > before.Start || after.length > before.Text.length)
            && after.startsWith(before.Text.slice(0, before.Start)) && after.endsWith(before.Text.slice(before.End))) {
            start = before.Start;
            end = before.End;
            inserted = after.slice(start, after.length - kept);
        } else {
            start = 0;
            const limit = Math.min(before.Text.length, after.length);
            while (start < limit && before.Text[start] === after[start]) start++;
            let suffix = 0;
            while (suffix < limit - start && before.Text[before.Text.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
            end = before.Text.length - suffix;
            inserted = after.slice(start, after.length - suffix);
        }

        let caret = start;
        for (let index = start; index < end && index < tokens.length; index++) chars[index] = null;
        const removedSlot = tokens.slice(start, end).some(isSlot);
        if (inserted) {
            caret = this.#place(chars, start, inserted);
            while (caret < tokens.length && !isSlot(tokens[caret])) caret++;
        } else if (end > start && !removedSlot) {
            // Only literals were deleted, such as the ") " of a phone number: delete
            // the nearest entered character in that direction instead.
            if (before.Type === 'deleteContentForward') {
                let index = end;
                while (index < tokens.length && !isSlot(tokens[index])) index++;
                if (index < tokens.length) { chars[index] = null; caret = index + 1; }
                else caret = end;
            } else {
                let index = start - 1;
                while (index >= 0 && !isSlot(tokens[index])) index--;
                // Past unused optional positions, step back to the end of the entered
                // part instead of deleting it: "1__.|" goes to "1|__.".
                let back = index;
                while (back >= 0 && isSlot(tokens[back]) && !tokens[back].IsRequired && chars[back] == null) back--;
                if (back < index && back >= 0 && isSlot(tokens[back])) caret = back + 1;
                else if (index >= 0) { chars[index] = null; caret = index; }
            }
        }

        const text = this.#render(chars, true);
        if (text !== after || input.selectionStart !== caret) {
            input.value = text;
            input.setSelectionRange?.(caret, caret);
        }
        return text;
    }

    _Focus() {
        super._Focus();
        this.Flush();
        // Clicking into an empty mask puts the caret at the first open position,
        // after the browser has placed it where the pointer was.
        setTimeout(() => {
            const input = this.Input;
            if (!input || input.ownerDocument.activeElement !== input || input.selectionStart !== input.selectionEnd) return;
            const chars = this.#align(input.value);
            const tokens = this.Tokens;
            let open = tokens.findIndex((token, index) => isSlot(token) && chars[index] == null);
            if (open < 0) return;
            if (input.selectionStart > open) input.setSelectionRange(open, open);
        });
    }

    #empty() { return this.Tokens.map(() => null); }

    /** One entry per token: the entered character in a slot, otherwise null. */
    #slots(value) {
        const chars = this.#empty();
        if (value != null && value !== '') this.#place(chars, 0, String(value));
        return chars;
    }

    /** Read displayed text position by position, or as typed text if it does not line up. */
    #align(text) {
        const tokens = this.Tokens;
        if (text.length !== tokens.length) return this.#slots(text);
        const chars = this.#empty();
        tokens.forEach((token, index) => {
            if (isSlot(token) && text[index] !== this.PromptChar) chars[index] = this.#accept(token, text[index]);
        });
        return chars;
    }

    #accept(token, char) {
        const value = token.Case === 'upper' ? char.toUpperCase() : token.Case === 'lower' ? char.toLowerCase() : char;
        return token.Test(value) ? value : null;
    }

    /**
     * Put typed or pasted characters into the slots from `position` onward. A
     * character matching an upcoming literal moves past it; one that fits no slot
     * is dropped. Returns the position after the last character placed.
     */
    #place(chars, position, text) {
        const tokens = this.Tokens;
        for (const char of text) {
            let index = position;
            while (index < tokens.length && !isSlot(tokens[index]) && tokens[index].Literal !== char) index++;
            if (index >= tokens.length) break;
            if (!isSlot(tokens[index])) { position = index + 1; continue; }
            // A literal typed while optional positions remain ends that part early:
            // the "." of "1.1.1.1" under "099.099.099.099".
            if (!tokens[index].IsRequired && !tokens[index].Test(char)) {
                let next = index;
                while (next < tokens.length && isSlot(tokens[next]) && !tokens[next].IsRequired && chars[next] == null) next++;
                if (next < tokens.length && tokens[next].Literal === char) { position = next + 1; continue; }
            }
            if (char === this.PromptChar) { chars[index] = null; position = index + 1; continue; }
            const value = this.#accept(tokens[index], char);
            if (value == null) continue;
            chars[index] = value;
            position = index + 1;
        }
        return position;
    }

    #render(chars, prompts) {
        return this.Tokens.map((token, index) => isSlot(token) ? chars[index] ?? (prompts ? this.PromptChar : '') : token.Literal).join('');
    }

    #raw(chars) { return chars.filter(char => char != null).join(''); }

    /**
     * The text up to the last entered character, with literals and a prompt in any
     * gap. Literals that end the mask are kept, so "00:00 [AP]M" gives "09:30 PM".
     */
    #masked(chars) {
        const tokens = this.Tokens;
        let last = chars.length - 1;
        while (last >= 0 && chars[last] == null) last--;
        if (last < 0) return '';
        let end = last + 1;
        while (end < tokens.length && !isSlot(tokens[end])) end++;
        if (end < tokens.length) end = last + 1;
        // Optional positions left empty at the end of a part are left out, so
        // "099.099" holds "1.1" rather than "1__.1".
        return tokens.slice(0, end).map((token, index) => {
            if (!isSlot(token)) return token.Literal;
            if (chars[index] != null) return chars[index];
            let next = index;
            while (next < tokens.length && isSlot(tokens[next]) && !tokens[next].IsRequired && chars[next] == null) next++;
            return !token.IsRequired && next < tokens.length && !isSlot(tokens[next]) ? '' : this.PromptChar;
        }).join('');
    }

    #complete(chars) { return this.Tokens.every((token, index) => !isSlot(token) || !token.IsRequired || chars[index] != null); }
}
