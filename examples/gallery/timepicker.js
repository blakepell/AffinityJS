import { App } from '/src/affinity.js';

class TimesApp extends App {
    HalfHour = '09:00';
    QuarterHour = '14:15';
    Flexible = '09:17';
    Appointment = '10:00';
    Interval = 30;
    Format = '12h';
    AllowCustom = true;
    BusinessHours = false;
    ShowClear = true;
    IsReadOnly = false;
    IsEnabled = true;
    IsRequired = true;
    PresetTimes = ['08:10', '09:40', '13:05', '16:50'];
    Special = '09:40';
    Status = 'Choose a preset or type a time. Press Alt + Arrow Down to open the list.';

    Committed(args) { this.Status = 'Playground time committed: ' + (args.Value ?? 'empty'); }
    Reset() {
        this.HalfHour = '09:00'; this.QuarterHour = '14:15'; this.Flexible = '09:17'; this.Appointment = '10:00'; this.Special = '09:40';
        this.Status = 'Times reset from the parent.';
    }
    Submit(form) {
        const fields = [...form.querySelectorAll('time-picker')].map(App.GetInstance).filter(field => field.IsEnabled);
        if (!fields.map(field => field.Validate()).every(Boolean)) { this.Status = 'Check the highlighted times.'; return; }
        this.Status = 'Form data: ' + new URLSearchParams(new FormData(form));
    }
}

new TimesApp().Mount('#app');
