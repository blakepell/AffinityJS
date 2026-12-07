import { Component, Event } from '../../core.js';
import { installStyles } from './styles.js';

let sequence = 0;

/**
 * Text shown by the built-in components. Replace entries once at startup to
 * reword or translate them; an entry is a string or a function of the limit.
 */
export const Messages = {
    Required: 'This field is required.',
    MinLength: length => `Enter at least ${length} characters.`,
    MaxLength: length => `Enter no more than ${length} characters.`,
    Min: value => `Enter ${value} or more.`,
    Max: value => `Enter ${value} or less.`,
    Incomplete: format => `Fill in the complete format: ${format}`,
    Selected: count => `${count} selected`,
    Remove: text => `Remove ${text}`,
    SelectAll: 'Select all',
    Clear: 'Clear',
    Filter: 'Filter…',
    NoMatches: 'No matches',
    ShowOptions: 'Show options',
    Loading: 'Loading…',
    LoadFailed: 'The list could not be loaded.',
    TypeMore: length => `Type ${length} or more characters.`,
    Items: count => count === 1 ? '1 item' : `${count} items`,
    ItemsOf: (shown, total) => `First ${shown} of ${total} items. Type to narrow the list.`,
    NoResults: 'No results',
    NoResultsHint: 'There is nothing to show. Refine your filter or start a new search.',
    Range: (first, last, total) => `${first}–${last} of ${total}`,
    FilteredFrom: total => `(filtered from ${total})`,
    Pagination: 'Pages',
    FirstPage: 'First page',
    PreviousPage: 'Previous page',
    NextPage: 'Next page',
    LastPage: 'Last page',
    Previous: 'Previous',
    Next: 'Next',
    PageNumber: page => `Page ${page}`,
    ShowDetails: 'Show details',
    DetailFailed: 'The details could not be loaded.',
    MoreActions: 'More actions',
    Actions: 'Actions',
    Confirm: 'OK',
    Cancel: 'Cancel',
    RangeStart: 'Start date',
    RangeEnd: 'End date',
    RangeOrder: 'The end date must be on or after the start date.'
};

export const message = (entry, ...values) => typeof entry === 'function' ? entry(...values) : entry;

/**
 * What every built-in form control shares: a label above the control on the left,
 * a small status (`Meta`) above it on the right, and a hint or error below it.
 *
 * Subclasses supply `Value`, a template built with `fieldTemplate`, and override
 * `Check()`, `Meta` and `MetaClass` as needed.
 */
export class Field extends Component {
    Label = '';
    Hint = '';
    /** An error supplied by the caller, such as a server-side validation message. */
    Error = '';
    /** The form field name. When set, the value takes part in ordinary form posts. */
    Name = '';
    IsEnabled = true;
    IsRequired = false;
    /** Raised with `{ Value }` on every edit. This is what `x-model` listens to. */
    ValueChanged = new Event();
    #id = 'afx-' + ++sequence;
    #touched = false;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.Element.classList.add('afx');
        });
    }

    /** The id of the focusable control; related elements derive their ids from it. */
    get Id() { return this.#id; }
    get Messages() { return Messages; }

    /** The status text shown above the control on the right; empty for none. */
    get Meta() { return ''; }
    get MetaClass() { return ''; }

    /** Return the built-in validation message for the current value, or ''. */
    Check() { return ''; }

    get IsValid() { return !this.Error && !this.Check(); }
    /** The message on display: `Error`, or the built-in one once the user has left the field. */
    get ErrorText() { return this.Error || (this.#touched ? this.Check() : ''); }
    get IsInvalid() { return !!this.ErrorText; }
    get FieldClass() { return (this.IsInvalid ? 'afx-invalid' : '') + (this.IsEnabled ? '' : ' afx-disabled'); }

    Descriptions() {
        const ids = [];
        if (this.Meta) ids.push(this.Id + '-meta');
        if (this.ErrorText) ids.push(this.Id + '-error');
        else if (this.Hint) ids.push(this.Id + '-hint');
        return ids;
    }
    get DescribedBy() { return this.Descriptions().join(' ') || null; }

    /** Show any validation message now, as a form does on submit. Returns `IsValid`. */
    Validate() { this.Touch(); return this.IsValid; }

    /** Mark the field as visited, so built-in validation messages become visible. */
    Touch() {
        if (this.#touched) return;
        this.#touched = true;
        this.Invalidate();
    }
}

/** Wrap a control's markup in the shared label / status / message layout. */
export const fieldTemplate = control => `
<div class="afx-field {{FieldClass}}">
    <div class="afx-head" x-if="Label || Meta">
        <label class="afx-label" x-if="Label" for="{{Id}}">{{Label}}<span class="afx-required" x-if="IsRequired" aria-hidden="true"> *</span></label>
        <span class="afx-meta {{MetaClass}}" x-if="Meta" id="{{Id}}-meta">{{Meta}}</span>
    </div>
    ${control}
    <div class="afx-error" x-if="ErrorText" id="{{Id}}-error" role="alert">{{ErrorText}}</div>
    <div class="afx-hint" x-if="!ErrorText && Hint" id="{{Id}}-hint">{{Hint}}</div>
</div>`;
