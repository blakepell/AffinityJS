import { App } from '../core.js';
import { Pill } from './pill/pill.js';
export { Pill };
import { TextBox } from './text-box/text-box.js';
import { NumberBox } from './number-box/number-box.js';
import { CurrencyBox } from './currency-box/currency-box.js';
import { DatePicker } from './date-picker/date-picker.js';
import { MaskedTextBox, Masks } from './masked-text-box/masked-text-box.js';
import { SearchBox } from './search-box/search-box.js';
import { MultiSelect } from './multi-select/multi-select.js';
import { MultiColumnComboBox } from './multi-column-combo-box/multi-column-combo-box.js';
import { Gravatar, gravatarHash } from './gravatar/gravatar.js';

export { Field, Messages, fieldTemplate } from './shared/field.js';
export { InputField, inputTemplate, inputAttributes } from './shared/input-field.js';
export { ComponentStyles } from './shared/styles.js';
export { TextBox, NumberBox, CurrencyBox, DatePicker, MaskedTextBox, Masks, SearchBox, MultiSelect, MultiColumnComboBox, Gravatar, gravatarHash };

App.RegisterComponent('text-box', TextBox);
App.RegisterComponent('number-box', NumberBox);
App.RegisterComponent('currency-box', CurrencyBox);
App.RegisterComponent('date-picker', DatePicker);
App.RegisterComponent('masked-text-box', MaskedTextBox);
App.RegisterComponent('search-box', SearchBox);
App.RegisterComponent('multi-select', MultiSelect);
App.RegisterComponent('multi-column-combo-box', MultiColumnComboBox);
App.RegisterComponent('gravatar-image', Gravatar);
App.RegisterComponent('pill-control', Pill);
