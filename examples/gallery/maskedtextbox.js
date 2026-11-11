import { App } from '/src/affinity.js';

class ContactApp extends App {
    // By default a value holds only what was typed: "3175551234".
    // With include-literals it holds the formatted text: "(317) 555-1234".
    Phone = '3175551234';
    Mobile = '';
    Zip = '46201';
    Zip4 = '';
    Ssn = '';
    Ein = '';
    BirthDate = '';
    Card = '';
    Part = '';
    Appointment = '';
    Serial = '';
    Ip = '';
    IsEnabled = true;

    // A mask checks the kind of character, not the range, so each part is checked here.
    get IpError() {
        return this.Ip.split('.').some(part => +part > 255) ? 'Each part must be between 0 and 255.' : '';
    }
    Status = 'Type a few digits of the SSN, then press Tab to see validation.';

    Committed(name, value) { this.Status = name + ' committed: "' + value + '"'; }

    Fill() {
        // Either form is accepted from the parent; characters that do not fit are dropped.
        this.Mobile = '(812) 555-0199';
        this.Zip4 = '462041234';
        this.Ssn = '123-45-6789';
        this.Part = 'ab1234';
        this.Appointment = '0930AM';
        this.Ip = '192.168.1.10';
    }

    Clear() {
        this.Phone = this.Mobile = this.Zip = this.Zip4 = this.Ssn = this.Ein = '';
        this.BirthDate = this.Card = this.Part = this.Appointment = this.Serial = this.Ip = '';
    }

    // With a name, each box posts its bound value.
    Submit(form) {
        const boxes = [...form.querySelectorAll('masked-text-box')].map(App.GetInstance);
        const invalid = boxes.filter(box => !box.Validate());
        this.Status = invalid.length
            ? invalid.length + ' field(s) need attention.'
            : 'Form data: ' + new URLSearchParams(new FormData(form));
    }
}
new ContactApp().Mount('#app');
