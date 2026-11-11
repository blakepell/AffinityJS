import { App } from '/src/affinity.js';

// <text-box> is built in. Importing affinity.js registers it.
class ProfileApp extends App {
    Name = 'Apollo';
    Code = '';
    Notes = '';
    Email = 'ada@example';
    Status = 'Type in a field, then press Tab.';

    // An error can come from anywhere, such as a server response.
    get EmailError() {
        return !this.Email || /^\S+@\S+\.\S+$/.test(this.Email) ? '' : 'Enter a complete email address.';
    }

    // ValueChanged fires on every edit; ValueCommitted on blur or Enter.
    Committed(value) { this.Status = 'Reference code committed: "' + value + '"'; }
    Log(text) { this.Status = text; }

    Validate() {
        const boxes = [...this.Element.querySelectorAll('text-box')].map(App.GetInstance);
        const invalid = boxes.filter(box => !box.Validate());
        this.Status = invalid.length ? invalid.length + ' field(s) need attention.' : 'Everything is valid.';
    }

    Reset() { this.Name = this.Code = this.Notes = this.Email = ''; }
}
new ProfileApp().Mount('#app');