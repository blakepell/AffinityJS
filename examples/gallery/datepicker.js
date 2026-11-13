import { App } from '/src/affinity.js';

class DatesApp extends App {
    // Date-only ISO strings: no Date objects or timezone conversions needed.
    BirthDate = '1990-06-15';
    Appointment = '2026-11-12';
    OptionalDate = null;
    Today = (() => {
        const today = new Date();
        return today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    })();
    Status = 'Open the calendar, use the arrows, or press Alt + Arrow Down in an input.';

    Committed(args) { this.Status = 'Date of birth committed: ' + (args.Value ?? 'empty'); }

    Reset() {
        this.BirthDate = '1990-06-15';
        this.Appointment = '2026-11-12';
        this.OptionalDate = null;
        this.Status = 'Dates reset from the parent.';
    }

    Submit(form) {
        const fields = [...form.querySelectorAll('date-picker')].map(App.GetInstance);
        if (!fields.map(field => field.Validate()).every(Boolean)) return;
        this.Status = 'Form data: ' + new URLSearchParams(new FormData(form));
    }
}
new DatesApp().Mount('#app');
