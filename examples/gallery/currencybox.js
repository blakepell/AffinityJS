import { App } from '/src/affinity.js';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

class InvoiceApp extends App {
    // Values are plain numbers of dollars, rounded to cents.
    Amount = 1234.5;
    Deposit = 250;
    Adjustment = -20;
    Status = 'Click into a box: the separators step aside while you edit.';

    get Balance() {
        return dollars.format((this.Amount ?? 0) - (this.Deposit ?? 0) + (this.Adjustment ?? 0));
    }

    // With a name, each box posts a plain amount such as "1234.50".
    Submit(form) {
        if (![...form.querySelectorAll('currency-box')].map(App.GetInstance).every(box => box.Validate())) return;
        this.Status = 'Form data: ' + new URLSearchParams(new FormData(form));
    }
}
new InvoiceApp().Mount('#app');