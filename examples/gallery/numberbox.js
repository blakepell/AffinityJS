import { App } from '/src/affinity.js';

class OrderApp extends App {
    // The bound value is a number, or null when the box is empty.
    Quantity = 3;
    Weight = 12.5;
    Discount = 10;
    Temperature = -4.5;
    Units = 1250000;
    Status = 'Type 500 into Quantity, then press Tab: it is clamped to 99.';

    Committed(value) { this.Status = 'Units committed: ' + value; }
}
new OrderApp().Mount('#app');