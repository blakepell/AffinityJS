import { App } from '/src/affinity.js';

const iso = date => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');

class RangesApp extends App {
    // A range is { Start, End }: date-only ISO strings, or null for a date not entered.
    Credit = { Start: '2026-07-01', End: '2026-11-30' };
    Bounded = { Start: '2026-03-01', End: null };
    // The same control over two ordinary fields, as a report's start and end date usually are.
    StartDate = '2026-01-01';
    EndDate = '2026-01-31';
    Fixed = { Start: '2026-11-01', End: '2026-11-30' };
    Status = 'Edit either date, or open a calendar with its button or Alt + Arrow Down.';

    SetRange(args) {
        this.StartDate = args.Start;
        this.EndDate = args.End;
    }

    Committed(args) { this.Status = 'Credit date range committed: ' + (args.Start ?? 'empty') + ' to ' + (args.End ?? 'empty'); }

    // A fiscal year that starts on July 1, up to today.
    FiscalYear() {
        const today = new Date();
        const start = new Date(today.getFullYear() - (today.getMonth() < 6 ? 1 : 0), 6, 1);
        this.Credit = { Start: iso(start), End: iso(today) };
        this.Status = 'Credit date range set to this fiscal year to date.';
    }

    Reset() {
        this.Credit = { Start: '2026-07-01', End: '2026-11-30' };
        this.Bounded = { Start: '2026-03-01', End: null };
        this.StartDate = '2026-01-01';
        this.EndDate = '2026-01-31';
        this.Status = 'Ranges reset from the parent.';
    }

    Submit(form) {
        const fields = [...form.querySelectorAll('date-range')].map(App.GetInstance);
        if (!fields.map(field => field.Validate()).every(Boolean)) return;
        this.Status = 'Form data: ' + new URLSearchParams(new FormData(form));
    }
}
new RangesApp().Mount('#app');
