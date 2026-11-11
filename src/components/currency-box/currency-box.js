import { NumberBox } from '../number-box/number-box.js';

/**
 * US dollar entry. `Value` is a number of dollars rounded to cents, or null.
 *
 *     <currency-box label="Amount" max="5000" x-model="Amount"></currency-box>
 *
 * The box shows a "$" prefix and, when it does not have focus, a grouped amount
 * such as 1,234.50. While editing it shows the plain 1234.50. With a `name`, the
 * form receives the plain amount, which binds to a C# decimal as it is.
 *
 * Everything NumberBox offers applies: `min`, `max`, `step`, and
 * `allow-negative` for credits and refunds.
 */
export class CurrencyBox extends NumberBox {
    Decimals = 2;
    Prefix = '$';
    Placeholder = '0.00';
    AllowNegative = false;
    UseGrouping = true;

    get FixedDecimals() { return this.Decimals; }
}
