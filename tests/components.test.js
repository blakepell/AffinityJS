import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, TextBox, NumberBox, CurrencyBox, MaskedTextBox, SearchBox, Masks, MultiSelect, MultiColumnComboBox, Messages, InputField, inputTemplate, inputAttributes } from '../src/affinity.js';

const cleanups = [];

test('pill presets, escaped text and independent colour overrides update', async () => {
    class Demo extends App { Text = '<b>Notice</b>'; Type = 'Info'; Foreground = ''; Background = ''; }
    const { app, query, errors } = mount('<pill-control text="{{Text}}" type="{{Type}}" foreground="{{Foreground}}" background="{{Background}}"></pill-control>', Demo);
    const pill = query('.afx-pill');
    assert.equal(pill.textContent, '<b>Notice</b>');
    assert.equal(pill.querySelector('b'), null);
    for (const type of ['Warning', 'Error', 'Critical', 'Debug', 'info']) {
        app.Type = type;
        await settle();
        assert.ok(pill.classList.contains('afx-pill-' + type.toLowerCase()));
    }
    app.Foreground = 'white';
    await settle();
    assert.equal(pill.style.color, 'white');
    assert.equal(pill.style.backgroundColor, 'var(--afx-pill-background)');
    app.Background = '#123456';
    await settle();
    assert.equal(pill.style.backgroundColor, '#123456');
    app.Foreground = '';
    app.Background = '';
    app.Text = 'Updated';
    await settle();
    assert.equal(pill.style.color, 'var(--afx-pill-foreground)');
    assert.equal(pill.style.backgroundColor, 'var(--afx-pill-background)');
    assert.equal(pill.textContent, 'Updated');
    assert.deepEqual(errors, []);
});
test('shield-badge defaults its colours, escapes text, follows overrides and slots content in place of the value', async () => {
    class Demo extends App { Label = '<b>build</b>'; Value = 'passing'; ValueBackground = ''; LabelForeground = ''; Radius = 2; Version = '1.0'; }
    const { app, query, errors } = mount('<shield-badge label="{{Label}}" value="{{Value}}" value-background="{{ValueBackground}}" label-foreground="{{LabelForeground}}" corner-radius="{{Radius}}"></shield-badge><shield-badge id="slotted" label="version">v{{Version}}</shield-badge>', Demo);
    const label = query('.afx-shield-label');
    const value = query('.afx-shield-value');
    assert.equal(label.textContent, '<b>build</b>');
    assert.equal(label.querySelector('b'), null);
    assert.equal(value.textContent, 'passing');
    assert.equal(label.style.backgroundColor, 'var(--afx-shield-label-background)');
    assert.equal(label.style.color, 'var(--afx-shield-label-foreground)');
    assert.equal(value.style.backgroundColor, 'var(--afx-shield-value-background)');
    assert.equal(value.style.color, 'var(--afx-shield-value-foreground)');
    assert.equal(query('.afx-shield').style.getPropertyValue('--afx-shield-radius'), '2px');
    app.ValueBackground = '#16a34a';
    app.LabelForeground = 'yellow';
    app.Radius = 8;
    app.Value = 'failing';
    await settle();
    assert.equal(value.style.backgroundColor, '#16a34a');
    assert.equal(label.style.color, 'yellow');
    assert.equal(value.textContent, 'failing');
    assert.equal(query('.afx-shield').style.getPropertyValue('--afx-shield-radius'), '8px');
    const slotted = query('#slotted .afx-shield-value');
    assert.equal(slotted.textContent.trim(), 'v1.0');
    app.Version = '1.1';
    await settle();
    assert.equal(slotted.textContent.trim(), 'v1.1');
    assert.deepEqual(errors, []);
});

test('badge-label formats its count, hides zero and empty counts, and follows colour and position', async () => {
    class Demo extends App { Text = '<b>Inbox</b>'; Count = 1234567.89; BadgeColor = ''; BadgePosition = 'top-right'; ShowZero = false; }
    const { app, query, errors } = mount('<badge-label text="{{Text}}" count="{{Count}}" badge-color="{{BadgeColor}}" badge-position="{{BadgePosition}}" show-zero="{{ShowZero}}"></badge-label>', Demo);
    const label = query('.afx-badge-label');
    assert.equal(query('.afx-badge-label-text').textContent, '<b>Inbox</b>');
    assert.equal(label.querySelector('b'), null);
    assert.equal(query('.afx-badge').textContent, '1,234,567');
    assert.equal(query('.afx-badge').style.backgroundColor, 'var(--afx-badge-background)');
    assert.ok(label.classList.contains('afx-badge-top-right'));
    for (const [count, text] of [[7, '7'], [999, '999'], [1000, '1,000'], [12850.6, '12,850'], [-1500, '-1,500']]) {
        app.Count = count;
        await settle();
        assert.equal(query('.afx-badge').textContent, text);
    }
    app.BadgeColor = '#2563eb';
    app.BadgePosition = 'right';
    await settle();
    assert.equal(query('.afx-badge').style.backgroundColor, '#2563eb');
    assert.ok(label.classList.contains('afx-badge-right'));
    assert.ok(!label.classList.contains('afx-badge-top-right'));
    app.Count = 0;
    await settle();
    assert.equal(query('.afx-badge'), null);
    app.ShowZero = true;
    await settle();
    assert.equal(query('.afx-badge').textContent, '0');
    app.Count = null;
    await settle();
    assert.equal(query('.afx-badge'), null);
    assert.deepEqual(errors, []);
});

test('badge-label reads plain attributes and rejects an unknown position', async () => {
    const { query, errors } = mount('<badge-label text="Followers" count="12850"></badge-label><badge-label text="Bad" badge-position="left"></badge-label>');
    assert.equal(query('.afx-badge').textContent, '12,850');
    assert.ok(query('.afx-badge-label').classList.contains('afx-badge-top-right'));
    assert.equal(errors.length, 1);
});

const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function mount(html, Type = App, data = {}) {
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main');
    root.innerHTML = html;
    document.body.append(root);
    const app = new Type();
    const errors = [];
    app.OnError.Subscribe((sender, args) => errors.push(args));
    app.Mount(root, data);
    cleanups.push(() => { app.Dispose(); window.close(); });
    const fire = (node, type, init = {}) => node.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true, ...init }));
    const key = (node, name) => node.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    // Type as a user would: focus, replace the text, raise input.
    const type = (input, text) => {
        fire(input, 'focus', { bubbles: false });
        input.value = text;
        input.setSelectionRange(text.length, text.length);
        fire(input, 'input');
    };
    const blur = input => fire(input, 'blur', { bubbles: false });
    return { window, root, app, errors, fire, key, type, blur, query: selector => root.querySelector(selector), control: selector => App.GetInstance(root.querySelector(selector)) };
}

afterEach(() => { cleanups.splice(0).reverse().forEach(cleanup => cleanup()); });

test('built-in components register their tags and install one stylesheet per document', () => {
    const { root, errors } = mount('<text-box></text-box><number-box></number-box><currency-box></currency-box><masked-text-box></masked-text-box><multi-select></multi-select><multi-column-combo-box></multi-column-combo-box>');
    assert.ok(App.GetInstance(root.querySelector('text-box')) instanceof TextBox);
    assert.ok(App.GetInstance(root.querySelector('number-box')) instanceof NumberBox);
    assert.ok(App.GetInstance(root.querySelector('currency-box')) instanceof CurrencyBox);
    assert.ok(App.GetInstance(root.querySelector('masked-text-box')) instanceof MaskedTextBox);
    assert.ok(App.GetInstance(root.querySelector('multi-select')) instanceof MultiSelect);
    assert.equal(document.querySelectorAll('style[data-affinity-styles]').length, 1);
    assert.ok([...root.children].every(element => element.classList.contains('afx')));
    assert.equal(errors.length, 0);
});

test('a page that ships the stylesheet itself is left alone', () => {
    const window = new Window(); globalThis.document = window.document;
    const link = document.createElement('link'); link.setAttribute('data-affinity-styles', ''); document.head.append(link);
    const root = document.createElement('main'); root.innerHTML = '<text-box></text-box>'; document.body.append(root);
    const app = new App().Mount(root);
    assert.equal(document.querySelectorAll('style').length, 0);
    app.Dispose(); window.close();
});

test('text-box shows its label and a length counter, and binds both ways', async () => {
    class Demo extends App { Title = 'Hello'; }
    const { app, query, type, errors } = mount('<text-box label="Title" max-length="100" x-model="Title"></text-box>', Demo);
    const input = query('input');
    assert.equal(query('.afx-label').textContent, 'Title');
    assert.equal(query('.afx-label').getAttribute('for'), input.id);
    assert.equal(query('.afx-meta').textContent, '5/100');
    assert.equal(input.value, 'Hello');
    assert.equal(input.getAttribute('maxlength'), '100');
    assert.equal(input.getAttribute('aria-describedby'), query('.afx-meta').id);
    type(input, 'Hello world'); await settle();
    assert.equal(app.Title, 'Hello world');
    assert.equal(query('.afx-meta').textContent, '11/100');
    app.Title = 'Reset'; await settle();
    assert.equal(input.value, 'Reset');
    assert.equal(query('.afx-meta').textContent, '5/100');
    assert.equal(errors.length, 0);
});

test('text-box without limits has no counter, and a min-only box counts toward the minimum', () => {
    const { root } = mount('<text-box label="Plain"></text-box><text-box min-length="5" value="abc"></text-box><text-box max-length="10" show-counter="false"></text-box>');
    const [plain, minimum, hidden] = root.querySelectorAll('text-box');
    assert.equal(plain.querySelector('.afx-meta'), null);
    assert.equal(minimum.querySelector('.afx-meta').textContent, '3 / min 5');
    assert.equal(minimum.querySelector('.afx-label'), null);
    assert.equal(hidden.querySelector('.afx-meta'), null);
});

test('text-box validates after the field is left, on Validate(), and shows a caller-supplied error', async () => {
    class Demo extends App { Code = ''; ServerError = ''; }
    const { app, query, control, type, blur } = mount('<text-box label="Code" min-length="3" max-length="5" is-required x-model="Code" error="{{ServerError}}" hint="Three to five characters"></text-box>', Demo);
    const box = control('text-box'); const input = query('input');
    assert.equal(box.IsValid, false);
    assert.equal(query('.afx-error'), null, 'no message before the user has visited the field');
    assert.equal(query('.afx-hint').textContent, 'Three to five characters');
    assert.equal(box.Validate(), false); await settle();
    assert.equal(query('.afx-error').textContent, Messages.Required);
    assert.equal(query('.afx-hint'), null);
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    type(input, 'ab'); blur(input); await settle();
    assert.equal(query('.afx-error').textContent, 'Enter at least 3 characters.');
    assert.match(query('.afx-meta').className, /afx-meta-invalid/);
    type(input, 'abcde'); blur(input); await settle();
    assert.equal(query('.afx-error'), null);
    assert.match(query('.afx-meta').className, /afx-meta-limit/);
    assert.equal(box.IsValid, true);
    app.ServerError = 'That code is taken.'; await settle();
    assert.equal(query('.afx-error').textContent, 'That code is taken.');
    assert.equal(box.IsValid, false);
});

test('text-box raises ValueChanged per edit and ValueCommitted once per finished edit', async () => {
    class Demo extends App { Changes = []; Commits = []; Enters = 0; }
    const { app, query, type, blur, key } = mount('<text-box @value-changed="Changes.push($args.Value)" @value-committed="Commits.push($args.Value)" @keydown.enter="Enters++"></text-box>', Demo);
    const input = query('input');
    type(input, 'a'); type(input, 'ab');
    assert.deepEqual(app.Changes, ['a', 'ab']);
    assert.deepEqual(app.Commits, []);
    key(input, 'Enter');
    assert.deepEqual(app.Commits, ['ab']);
    assert.equal(app.Enters, 1, 'native events bubble through the component tag');
    blur(input);
    assert.deepEqual(app.Commits, ['ab'], 'nothing changed since Enter');
    type(input, 'abc'); blur(input);
    assert.deepEqual(app.Commits, ['ab', 'abc']);
    await settle();
});

test('text-box supports multiline, input types, a form name, and disabled / read-only states', async () => {
    class Demo extends App { Enabled = true; Notes = 'One'; }
    const { app, root, errors } = mount('<text-box multiline rows="4" name="Notes" x-model="Notes" is-enabled="{{Enabled}}"></text-box><text-box type="email" is-read-only placeholder="you@example.com"></text-box>', Demo);
    const textarea = root.querySelector('textarea'); const email = root.querySelector('input');
    assert.equal(textarea.value, 'One'); assert.equal(textarea.getAttribute('rows'), '4'); assert.equal(textarea.getAttribute('name'), 'Notes');
    assert.equal(email.getAttribute('type'), 'email'); assert.equal(email.readOnly, true); assert.equal(email.getAttribute('placeholder'), 'you@example.com');
    assert.equal(email.hasAttribute('name'), false);
    app.Enabled = false; await settle();
    assert.equal(textarea.disabled, true);
    assert.match(root.querySelector('.afx-field').className, /afx-disabled/);
    assert.equal(errors.length, 0);
});

test('text-box leaves IME composition text alone until composition ends', async () => {
    class Demo extends App { Name = ''; }
    const { app, query, fire } = mount('<text-box x-model="Name"></text-box>', Demo);
    const input = query('input');
    fire(input, 'focus', { bubbles: false });
    input.value = 'あ';
    const composing = new (input.ownerDocument.defaultView.Event)('input', { bubbles: true }); Object.defineProperty(composing, 'isComposing', { value: true });
    input.dispatchEvent(composing);
    app.Invalidate(); await settle();
    assert.equal(app.Name, ''); assert.equal(input.value, 'あ');
    fire(input, 'compositionend'); await settle();
    assert.equal(app.Name, 'あ');
});

test('number-box accepts only digits by default and yields a number or null', async () => {
    class Demo extends App { Quantity = 3; }
    const { app, query, type, errors } = mount('<number-box label="Quantity" x-model="Quantity"></number-box>', Demo);
    const input = query('input');
    assert.equal(input.value, '3');
    assert.equal(input.getAttribute('type'), 'text');
    type(input, '1a2.5b'); await settle();
    assert.equal(input.value, '125'); assert.equal(app.Quantity, 125);
    type(input, '-7'); await settle();
    assert.equal(app.Quantity, -7);
    type(input, ''); await settle();
    assert.equal(app.Quantity, null);
    type(input, '-'); await settle();
    assert.equal(app.Quantity, null); assert.equal(input.value, '-');
    assert.equal(errors.length, 0);
});

test('number-box limits decimal places and keeps partially typed text while editing', async () => {
    class Demo extends App { Weight = null; }
    const { app, query, type, blur } = mount('<number-box decimals="2" suffix="kg" x-model="Weight"></number-box>', Demo);
    const input = query('input');
    type(input, '12.'); await settle();
    assert.equal(app.Weight, 12); assert.equal(input.value, '12.', 'the trailing point survives the round trip');
    type(input, '12.3456'); await settle();
    assert.equal(input.value, '12.34'); assert.equal(app.Weight, 12.34);
    type(input, '1.2.3'); await settle();
    assert.equal(input.value, '1.23');
    type(input, '.5'); blur(input); await settle();
    assert.equal(app.Weight, 0.5); assert.equal(input.value, '0.5');
    assert.equal(query('.afx-affix-end').textContent, 'kg');
    assert.equal(input.getAttribute('inputmode'), null, 'signed input needs a keyboard with a minus key');
});

test('number-box keeps the caret in place when it removes a character', () => {
    const { query, fire } = mount('<number-box></number-box>');
    const input = query('input');
    fire(input, 'focus', { bubbles: false });
    input.value = '12x34'; input.setSelectionRange(3, 3);
    fire(input, 'input');
    assert.equal(input.value, '1234');
    assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 2]);
});

test('number-box shows its range, flags out-of-range input, and clamps on commit', async () => {
    class Demo extends App { Seats = 5; Commits = []; }
    const { app, root, query, type, blur } = mount('<number-box label="Seats" min="1" max="10" x-model="Seats" @value-committed="Commits.push($args.Value)"></number-box><number-box min="0"></number-box><number-box max="9.5" decimals="1"></number-box>', Demo);
    const input = query('input');
    assert.equal(query('.afx-meta').textContent, '1 – 10');
    assert.deepEqual([...root.querySelectorAll('.afx-meta')].map(node => node.textContent), ['1 – 10', 'Min 0', 'Max 9.5']);
    assert.equal(input.getAttribute('inputmode'), 'numeric');
    type(input, '-25'); await settle();
    assert.equal(input.value, '25', 'a minimum of zero or more rules out the minus sign');
    assert.equal(app.Seats, 25);
    assert.match(query('.afx-meta').className, /afx-meta-invalid/);
    blur(input); await settle();
    assert.equal(app.Seats, 10); assert.equal(input.value, '10');
    assert.deepEqual(app.Commits, [10]);
    assert.equal(query('.afx-meta').className.includes('afx-meta-invalid'), false);
    type(input, '0'); blur(input); await settle();
    assert.equal(app.Seats, 1);
});

test('number-box steps with the arrow keys and does not alter an untouched value on blur', async () => {
    class Demo extends App { Value = 1.25; Level = 50; }
    const { app, root, fire, blur, key } = mount('<number-box x-model="Value"></number-box><number-box min="0" max="100" step="25" x-model="Level"></number-box>', Demo);
    const [first, second] = root.querySelectorAll('input');
    fire(first, 'focus', { bubbles: false }); blur(first); await settle();
    assert.equal(app.Value, 1.25, 'tabbing through never rounds a value the user did not edit');
    fire(second, 'focus', { bubbles: false });
    key(second, 'ArrowUp'); key(second, 'ArrowUp'); key(second, 'ArrowUp'); await settle();
    assert.equal(app.Level, 100); assert.equal(second.value, '100');
    key(second, 'ArrowDown'); await settle();
    assert.equal(app.Level, 75);
});

test('number-box groups thousands on request and submits a plain value with a form', async () => {
    class Demo extends App { Total = 1234567.5; }
    const { query, fire, blur } = mount('<number-box name="Total" decimals="2" use-grouping x-model="Total" is-required></number-box>', Demo);
    const input = query('input.afx-input'); const hidden = query('input[type=hidden]');
    assert.equal(input.value, '1,234,567.5');
    assert.equal(input.hasAttribute('name'), false);
    assert.equal(hidden.getAttribute('name'), 'Total'); assert.equal(hidden.value, '1234567.5');
    fire(input, 'focus', { bubbles: false }); await settle();
    assert.equal(input.value, '1234567.5', 'separators are removed while editing');
    blur(input); await settle();
    assert.equal(input.value, '1,234,567.5');
});

test('currency-box formats dollars, edits plain text, and rounds to cents', async () => {
    class Demo extends App { Amount = 1234.5; }
    const { app, query, type, blur, fire, errors } = mount('<currency-box label="Amount" name="Amount" x-model="Amount"></currency-box>', Demo);
    const input = query('input.afx-input');
    assert.equal(query('.afx-affix').textContent, '$');
    assert.equal(input.value, '1,234.50');
    assert.equal(input.getAttribute('inputmode'), 'decimal');
    assert.equal(input.getAttribute('placeholder'), '0.00');
    assert.equal(query('input[type=hidden]').value, '1234.50');
    fire(input, 'focus', { bubbles: false }); await settle();
    assert.equal(input.value, '1234.50');
    type(input, '$2,500.999'); await settle();
    assert.equal(input.value, '2500.99'); assert.equal(app.Amount, 2500.99);
    type(input, '-19.9'); blur(input); await settle();
    assert.equal(app.Amount, 19.9, 'negative amounts are off unless allow-negative is set');
    assert.equal(input.value, '19.90');
    type(input, ''); blur(input); await settle();
    assert.equal(app.Amount, null); assert.equal(input.value, '');
    assert.equal(errors.length, 0);
});

test('currency-box supports a range, negative amounts, and external updates while focused', async () => {
    class Demo extends App { Refund = -5; Limit = 100; }
    const { app, root, type, blur, fire } = mount('<currency-box allow-negative x-model="Refund"></currency-box><currency-box min="0" max="500" x-model="Limit"></currency-box>', Demo);
    const [refund, limit] = root.querySelectorAll('input.afx-input');
    assert.equal(refund.value, '-5.00');
    assert.equal(root.querySelector('.afx-meta').textContent, '$0.00 – $500.00');
    type(limit, '750'); blur(limit); await settle();
    assert.equal(app.Limit, 500); assert.equal(limit.value, '500.00');
    fire(refund, 'focus', { bubbles: false }); await settle();
    app.Refund = -12.5; await settle();
    assert.equal(refund.value, '-12.50', 'a value set from outside replaces the text being edited');
});

const people = () => [{ Id: 1, Name: 'Ada Lovelace' }, { Id: 2, Name: 'Grace Hopper' }, { Id: 3, Name: 'Katherine Johnson' }];
const checkbox = (root, text) => [...root.querySelectorAll('.afx-option')].find(option => option.textContent.trim() === text).querySelector('input');

test('multi-select binds to item objects and stays in sync with the parent', async () => {
    class Demo extends App { People = people(); Team = []; Events = []; }
    const { app, root, query, control, fire, errors } = mount('<multi-select label="Team" items="{{People}}" x-model="Team" @selection-changed="Events.push($args)"></multi-select>', Demo);
    const select = control('multi-select'); const toggle = query('.afx-toggle');
    assert.equal(query('.afx-popup'), null);
    assert.equal(query('.afx-placeholder').textContent, 'Select…');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    toggle.click();
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(root.querySelectorAll('.afx-option').length, 3);
    const ada = checkbox(root, 'Ada Lovelace'); ada.checked = true; fire(ada, 'change'); await settle();
    assert.deepEqual(app.Team, [app.People[0]]);
    assert.equal(app.Events[0].Item, app.People[0]); assert.equal(app.Events[0].IsSelected, true);
    assert.deepEqual(app.Events[0].Items, [app.People[0]]);
    assert.equal(query('.afx-chip-text').textContent, 'Ada Lovelace');
    assert.equal(query('.afx-meta').textContent, '1 selected');
    assert.equal(ada.checked, true);
    // Reloading the items as new objects keeps the selection, because identity is the Id.
    app.People = people(); await settle();
    assert.equal(checkbox(root, 'Ada Lovelace').checked, true);
    app.Team = [app.People[1], app.People[2]]; await settle();
    assert.deepEqual([...root.querySelectorAll('.afx-chip-text')].map(node => node.textContent), ['Grace Hopper', 'Katherine Johnson']);
    assert.equal(checkbox(root, 'Ada Lovelace').checked, false);
    query('.afx-chip-remove').click(); await settle();
    assert.deepEqual(app.Team, [app.People[2]]);
    assert.equal(query('.afx-chip-remove').getAttribute('aria-label'), 'Remove Katherine Johnson');
    assert.equal(select.IsOpen, true);
    assert.equal(errors.length, 0);
});

test('multi-select binds to IDs with bind="value" and reports the item objects too', async () => {
    class Demo extends App { People = people(); TeamIds = [2]; Last = null; }
    const { app, root, query, control, errors } = mount('<multi-select items="{{People}}" bind="value" name="TeamIds" x-model="TeamIds" @selection-changed="Last = $args"></multi-select>', Demo);
    const select = control('multi-select');
    assert.equal(query('.afx-chip-text').textContent, 'Grace Hopper');
    select.Toggle(app.People[0]); await settle();
    assert.deepEqual(app.TeamIds, [2, 1]);
    assert.deepEqual(app.Last.Items, [app.People[1], app.People[0]]);
    assert.deepEqual(select.SelectedItems, [app.People[1], app.People[0]]);
    assert.deepEqual([...root.querySelectorAll('input[type=hidden]')].map(input => [input.getAttribute('name'), input.value]), [['TeamIds', '2'], ['TeamIds', '1']]);
    select.Toggle(app.People[1]); await settle();
    assert.deepEqual(app.TeamIds, [1]);
    assert.equal(errors.length, 0);
});

test('multi-select accepts custom fields and plain strings', async () => {
    class Demo extends App { Countries = [{ Code: 'US', Title: 'United States' }, { Code: 'CA', Title: 'Canada' }]; Codes = ['CA']; Tags = ['red', 'green']; Picked = ['green']; }
    const { app, root, errors } = mount('<multi-select id="a" items="{{Countries}}" value-field="Code" text-field="Title" bind="value" x-model="Codes"></multi-select><multi-select id="b" items="{{Tags}}" x-model="Picked"></multi-select>', Demo);
    assert.equal(root.querySelector('#a .afx-chip-text').textContent, 'Canada');
    assert.equal(root.querySelector('#b .afx-chip-text').textContent, 'green');
    App.GetInstance(root.querySelector('#b')).Toggle('red'); await settle();
    assert.deepEqual(app.Picked, ['green', 'red']);
    App.GetInstance(root.querySelector('#a')).Toggle(app.Countries[0]); await settle();
    assert.deepEqual(app.Codes, ['CA', 'US']);
    assert.equal(errors.length, 0);
});

test('multi-select filters, selects all visible options, clears, and validates when required', async () => {
    class Demo extends App { People = people(); Team = []; }
    const { app, root, query, control, fire, key, errors } = mount('<multi-select items="{{People}}" filterable is-required x-model="Team"></multi-select>', Demo);
    const select = control('multi-select');
    select.Open();
    const filter = query('.afx-filter'); filter.value = 'a l'; fire(filter, 'input'); await settle();
    assert.deepEqual([...root.querySelectorAll('.afx-option')].map(node => node.textContent.trim()), ['Ada Lovelace']);
    const [selectAll, clear] = root.querySelectorAll('.afx-link');
    selectAll.click(); await settle();
    assert.deepEqual(app.Team, [app.People[0]]);
    filter.value = 'zzz'; fire(filter, 'input'); await settle();
    assert.equal(query('.afx-empty').textContent, 'No matches');
    clear.click(); await settle();
    assert.deepEqual(app.Team, []);
    assert.equal(query('.afx-error'), null);
    key(filter, 'Escape'); await settle();
    assert.equal(select.IsOpen, false); assert.equal(query('.afx-popup'), null);
    assert.equal(query('.afx-error').textContent, Messages.Required);
    select.Open(); await settle();
    assert.equal(query('.afx-filter').value, '', 'the filter resets each time the popup opens');
    assert.equal(root.querySelectorAll('.afx-option').length, 3);
    assert.equal(errors.length, 0);
});

test('multi-select closes on an outside press, ignores input while disabled, and releases its listener', async () => {
    class Demo extends App { People = people(); Team = []; Enabled = true; }
    const { app, query, control, window } = mount('<multi-select items="{{People}}" x-model="Team" is-enabled="{{Enabled}}"></multi-select><p id="outside">Outside</p>', Demo);
    const select = control('multi-select');
    select.Open();
    query('.afx-option').dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(select.IsOpen, true);
    query('#outside').dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(select.IsOpen, false);
    app.Enabled = false; await settle();
    select.Open(); select.Toggle(app.People[0]);
    assert.equal(select.IsOpen, false); assert.deepEqual(app.Team, []);
    assert.equal(query('.afx-toggle').disabled, true);
});

const towns = () => [
    { Id: 1, Name: 'Ada Lovelace', Hometown: 'London', Country: 'United Kingdom' },
    { Id: 2, Name: 'Grace Hopper', Hometown: 'New York', Country: 'United States' },
    { Id: 3, Name: 'Katherine Johnson', Hometown: 'White Sulphur Springs', Country: 'United States' }
];
const townColumns = [{ Field: 'Name', Title: 'Name' }, { Field: 'Hometown', Title: 'Hometown', Width: 120 }, { Field: 'Country', Width: '1.5fr' }];
const rowTexts = root => [...root.querySelectorAll('.afx-grid-row')].map(row => [...row.querySelectorAll('.afx-grid-cell')].map(cell => cell.textContent));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

test('multi-column-combo-box lists items in columns, filters as you type, and binds the picked object', async () => {
    class Demo extends App { People = towns(); Columns = townColumns; Person = null; Events = []; }
    const { app, root, query, control, type, key, errors } = mount('<multi-column-combo-box label="Person" items="{{People}}" columns="{{Columns}}" x-model="Person" @selection-changed="Events.push($args)"></multi-column-combo-box>', Demo);
    const combo = control('multi-column-combo-box'); const input = query('input.afx-input');
    assert.ok(combo instanceof MultiColumnComboBox);
    assert.equal(query('.afx-label').getAttribute('for'), input.id);
    assert.equal(input.getAttribute('role'), 'combobox'); assert.equal(input.getAttribute('aria-expanded'), 'false');
    assert.equal(query('.afx-popup'), null);
    query('.afx-combo-toggle').click();
    assert.equal(input.getAttribute('aria-expanded'), 'true');
    assert.deepEqual([...root.querySelectorAll('.afx-grid-head .afx-grid-cell')].map(cell => cell.textContent), ['Name', 'Hometown', 'Country']);
    assert.match(query('.afx-popup').getAttribute('style'), /--afx-columns: minmax\(0, 1fr\) 120px 1\.5fr; --afx-grid-min: 120px;/);
    assert.equal(rowTexts(root).length, 3);
    assert.deepEqual(rowTexts(root)[1], ['Grace Hopper', 'New York', 'United States']);
    assert.equal(query('.afx-grid-foot').textContent, '3 items');
    // Typing searches every column and highlights the first match.
    type(input, 'united states'); await settle();
    assert.deepEqual(rowTexts(root).map(cells => cells[0]), ['Grace Hopper', 'Katherine Johnson']);
    assert.equal(input.getAttribute('aria-activedescendant'), query('.afx-grid-active').id);
    assert.equal(app.Person, null, 'typing alone selects nothing');
    key(input, 'ArrowDown'); key(input, 'Enter'); await settle();
    assert.equal(app.Person, app.People[2]);
    assert.deepEqual(app.Events, [{ Value: app.People[2], Item: app.People[2] }]);
    assert.equal(input.value, 'Katherine Johnson');
    assert.equal(combo.IsOpen, false); assert.equal(query('.afx-popup'), null);
    // Reopening lists everything again, with the selected row marked.
    key(input, 'ArrowDown'); await settle();
    assert.equal(rowTexts(root).length, 3);
    assert.equal(query('.afx-grid-selected').getAttribute('aria-selected'), 'true');
    assert.match(query('.afx-grid-selected').className, /afx-grid-active/);
    root.querySelectorAll('.afx-grid-row')[0].click(); await settle();
    assert.equal(app.Person, app.People[0]); assert.equal(input.value, 'Ada Lovelace');
    app.Person = app.People[1]; await settle();
    assert.equal(input.value, 'Grace Hopper');
    assert.equal(errors.length, 0);
});

test('multi-column-combo-box binds to an ID, posts it with a form, and clears', async () => {
    class Demo extends App { People = towns(); NameOnly = ['Name']; PersonId = 2; Last = null; }
    const { app, query, control, type, key, errors } = mount('<multi-column-combo-box items="{{People}}" bind="value" name="PersonId" is-required filter-fields="{{NameOnly}}" x-model="PersonId" @selection-changed="Last = $args"></multi-column-combo-box>', Demo);
    const combo = control('multi-column-combo-box'); const input = query('input.afx-input');
    assert.equal(input.value, 'Grace Hopper');
    assert.equal(combo.SelectedItem, app.People[1]);
    assert.equal(query('input[type=hidden]').getAttribute('name'), 'PersonId'); assert.equal(query('input[type=hidden]').value, '2');
    type(input, 'grace'); await settle();
    assert.equal(query('.afx-grid-head'), null, 'without columns there is one unheaded column of text');
    type(input, 'london'); await settle();
    assert.equal(query('.afx-empty').textContent, Messages.NoMatches, 'filter-fields limits the search to the name');
    type(input, 'ada'); key(input, 'Enter'); await settle();
    assert.equal(app.PersonId, 1); assert.equal(app.Last.Item, app.People[0]);
    // Escape discards typed text; emptying the box and leaving it clears the value.
    type(input, 'zzz'); key(input, 'Escape'); await settle();
    assert.equal(app.PersonId, 1); assert.equal(input.value, 'Ada Lovelace'); assert.equal(combo.IsOpen, false);
    type(input, ''); combo.Close(); await settle();
    assert.equal(app.PersonId, null); assert.equal(app.Last.Item, null);
    assert.equal(query('input[type=hidden]'), null);
    assert.equal(query('.afx-error').textContent, Messages.Required);
    combo.Select(app.People[2]); await settle();
    assert.equal(app.PersonId, 3); assert.equal(query('.afx-error'), null);
    query('.afx-combo-clear').click(); await settle();
    assert.equal(app.PersonId, null); assert.equal(query('.afx-combo-clear'), null);
    assert.equal(errors.length, 0);
});

test('multi-column-combo-box draws an icon column from an image URL and leaves it out of the search', async () => {
    class Demo extends App {
        Icons = [{ Id: 'bell', Name: 'bell', Image: 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E' }, { Id: 'odd', Name: 'odd', Image: 'a"b\\c' }, { Id: 'none', Name: 'none' }];
        Columns = [{ Field: 'Name', Title: 'Key' }, { Field: 'Image', Title: 'Icon', Type: 'icon', Width: 56 }];
        IconName = null;
    }
    const { app, root, query, type, key, errors } = mount('<multi-column-combo-box items="{{Icons}}" columns="{{Columns}}" bind="value" x-model="IconName"></multi-column-combo-box>', Demo);
    const input = query('input.afx-input');
    query('.afx-combo-toggle').click(); await settle();
    const icons = [...root.querySelectorAll('.afx-grid-row')].map(row => row.querySelectorAll('.afx-grid-cell')[1].querySelector('.afx-grid-icon'));
    assert.equal(icons[0].getAttribute('style'), '--afx-icon: url("data:image/svg+xml,%3Csvg%3E%3C/svg%3E");');
    assert.equal(icons[0].getAttribute('aria-hidden'), 'true');
    assert.equal(icons[1].getAttribute('style'), '--afx-icon: url("a\\"b\\\\c");', 'quotes and backslashes are escaped');
    assert.equal(icons[2], null, 'an item without an image has an empty cell');
    assert.deepEqual(rowTexts(root)[0], ['bell', ''], 'the URL is not shown as text');
    type(input, 'svg'); await settle();
    assert.equal(rowTexts(root).length, 0, 'typing does not search the image URLs');
    type(input, 'bel'); key(input, 'Enter'); await settle();
    assert.equal(app.IconName, 'bell'); assert.equal(input.value, 'bell');
    assert.equal(errors.length, 0);
});

test('multi-column-combo-box asks a load function after typing pauses and ignores superseded answers', async () => {
    class Demo extends App {
        Calls = []; PersonId = 7; Columns = townColumns;
        async Search(text) {
            this.Calls.push(text);
            await pause(text === 'a' ? 40 : 5);
            return towns().filter(person => person.Name.toLowerCase().includes(text));
        }
    }
    const { app, root, query, control, type, key, errors } = mount('<multi-column-combo-box load="{{Search}}" delay="15" columns="{{Columns}}" bind="value" text="Somebody Else" x-model="PersonId"></multi-column-combo-box>', Demo);
    const combo = control('multi-column-combo-box'); const input = query('input.afx-input');
    assert.equal(input.value, 'Somebody Else', 'text stands in for a value whose item is not loaded');
    type(input, 'g'); type(input, 'gr'); type(input, 'gra'); await settle();
    assert.deepEqual(app.Calls, [], 'nothing is asked while typing continues');
    assert.equal(query('.afx-empty').textContent, Messages.Loading);
    await pause(50);
    assert.deepEqual(app.Calls, ['gra']);
    assert.deepEqual(rowTexts(root).map(cells => cells[0]), ['Grace Hopper']);
    // A slow answer for older text must not replace the answer for newer text.
    type(input, 'a'); await pause(25);
    type(input, 'ka'); await pause(80);
    assert.deepEqual(app.Calls, ['gra', 'a', 'ka']);
    assert.deepEqual(rowTexts(root).map(cells => cells[0]), ['Katherine Johnson']);
    key(input, 'Enter'); await settle();
    assert.equal(app.PersonId, 3); assert.equal(input.value, 'Katherine Johnson');
    // Opening without typing asks for the unfiltered list at once, and reuses it next time.
    combo.Open(); await pause(20);
    assert.deepEqual(app.Calls, ['gra', 'a', 'ka', '']);
    assert.equal(rowTexts(root).length, 3);
    combo.Close(); combo.Open(); await pause(20);
    assert.equal(app.Calls.length, 4);
    combo.Refresh(); await pause(20);
    assert.equal(app.Calls.length, 5);
    assert.equal(errors.length, 0);
});

test('multi-column-combo-box requests its source URL, honours min-length, and reports a failed load', async () => {
    const requests = []; const original = globalThis.fetch;
    globalThis.fetch = async url => {
        requests.push(String(url));
        return url.searchParams.get('term') === 'fail' ? { ok: false, status: 500 } : { ok: true, json: async () => ({ Items: towns().slice(0, 2) }) };
    };
    cleanups.push(() => { globalThis.fetch = original; });
    class Demo extends App { Person = null; Failures = []; }
    const { app, root, query, control, type, errors } = mount('<multi-column-combo-box source="https://example.test/people?kind=staff" query-param="term" delay="5" min-length="2" x-model="Person" @load-failed="Failures.push($args.Text)"></multi-column-combo-box>', Demo);
    const combo = control('multi-column-combo-box'); const input = query('input.afx-input');
    type(input, 'a'); await pause(20);
    assert.deepEqual(requests, []);
    assert.equal(query('.afx-empty').textContent, 'Type 2 or more characters.');
    type(input, 'ad a'); await pause(20);
    assert.deepEqual(requests, ['https://example.test/people?kind=staff&term=ad+a']);
    assert.deepEqual(rowTexts(root), [['Ada Lovelace'], ['Grace Hopper']]);
    type(input, 'fail'); await pause(20);
    assert.equal(query('.afx-empty').textContent, Messages.LoadFailed);
    assert.deepEqual(app.Failures, ['fail']);
    assert.equal(combo.IsLoading, false);
    assert.equal(errors.length, 0);
});

test('multi-column-combo-box limits rendered rows, closes on an outside press, and ignores input while disabled', async () => {
    class Demo extends App { Numbers = Array.from({ length: 30 }, (_, index) => 'Item ' + (index + 1)); Picked = null; Enabled = true; }
    const { app, root, query, control, type, window } = mount('<multi-column-combo-box items="{{Numbers}}" max-rows="10" x-model="Picked" is-enabled="{{Enabled}}"></multi-column-combo-box><p id="outside">Outside</p>', Demo);
    const combo = control('multi-column-combo-box'); const input = query('input.afx-input');
    combo.Open();
    assert.equal(root.querySelectorAll('.afx-grid-row').length, 10);
    assert.equal(query('.afx-grid-foot').textContent, 'First 10 of 30 items. Type to narrow the list.');
    type(input, 'item 30'); await settle();
    assert.equal(query('.afx-grid-foot').textContent, '1 item');
    query('.afx-grid-row').dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(combo.IsOpen, true);
    query('#outside').dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(combo.IsOpen, false); assert.equal(app.Picked, null, 'typed text is discarded, not selected');
    await settle();
    assert.equal(input.value, '');
    combo.Select('Item 4'); await settle();
    assert.equal(app.Picked, 'Item 4'); assert.equal(input.value, 'Item 4');
    app.Enabled = false; await settle();
    combo.Open(); combo.Clear();
    assert.equal(combo.IsOpen, false); assert.equal(app.Picked, 'Item 4');
    assert.equal(input.disabled, true); assert.equal(query('.afx-combo-clear'), null);
});

test('InputField is a base for custom typed inputs', async () => {
    class PercentBox extends InputField {
        Value = null;
        Suffix = '%';
        Template = inputTemplate(`<input type="text" inputmode="decimal" ${inputAttributes}>`);
        Parse(text) { return text.trim() === '' || isNaN(text) ? null : Number(text) / 100; }
        Format(value) { return value == null ? '' : String(Math.round(value * 10000) / 100); }
    }
    App.RegisterComponent('percent-box', PercentBox);
    class Demo extends App { Rate = 0.125; }
    const { app, query, type, errors } = mount('<percent-box label="Rate" x-model="Rate"></percent-box>', Demo);
    assert.equal(query('input').value, '12.5');
    type(query('input'), '40'); await settle();
    assert.equal(app.Rate, 0.4);
    assert.equal(errors.length, 0);
});

// Simulate one browser edit: beforeinput with the current selection, then the
// text the browser would produce, then input.
function edit(env, input, { start = input.selectionStart, end = input.selectionEnd, text = '', type = 'insertText' }) {
    const old = input.value;
    input.setSelectionRange(start, end);
    env.fire(input, 'beforeinput', { inputType: type });
    if (type === 'deleteContentBackward' && start === end) start = Math.max(0, start - 1);
    if (type === 'deleteContentForward' && start === end) end = Math.min(old.length, end + 1);
    input.value = old.slice(0, start) + text + old.slice(end);
    input.setSelectionRange(start + text.length, start + text.length);
    env.fire(input, 'input');
}

test('masked-text-box formats a phone number, steps over literals and binds the raw digits', async () => {
    class Demo extends App { Phone = ''; }
    const env = mount('<masked-text-box label="Phone" mask="phone" name="Phone" is-required x-model="Phone"></masked-text-box>', Demo);
    const { app, query, fire, blur, errors } = env;
    const input = query('input.afx-input');
    assert.equal(query('.afx-label').textContent, 'Phone *');
    assert.equal(input.getAttribute('placeholder'), '(___) ___-____');
    assert.equal(input.getAttribute('inputmode'), 'numeric');
    assert.equal(input.getAttribute('required'), '');
    assert.equal(input.value, '');
    fire(input, 'focus', { bubbles: false }); await settle();
    assert.equal(input.value, '(___) ___-____');
    input.setSelectionRange(1, 1);
    for (const char of '317x5') edit(env, input, { text: char });
    await settle();
    assert.equal(input.value, '(317) 5__-____', 'a letter is dropped');
    assert.equal(input.selectionStart, 7);
    assert.equal(app.Phone, '3175');
    edit(env, input, { type: 'deleteContentBackward' }); await settle();
    assert.equal(input.value, '(317) ___-____', 'backspace clears the character before the caret');
    edit(env, input, { type: 'deleteContentBackward' }); await settle();
    assert.equal(input.value, '(31_) ___-____', 'backspace over a literal clears the digit before it');
    assert.equal(input.selectionStart, 3);
    edit(env, input, { start: 0, end: input.value.length, text: '317-555-1234', type: 'insertFromPaste' }); await settle();
    assert.equal(input.value, '(317) 555-1234');
    assert.equal(app.Phone, '3175551234');
    assert.equal(query('input[type=hidden]').value, '3175551234');
    blur(input); await settle();
    assert.equal(input.value, '(317) 555-1234');
    assert.equal(errors.length, 0);
});

test('masked-text-box reports a partial value and a missing required value after blur', async () => {
    class Demo extends App { Ssn = ''; }
    const env = mount('<masked-text-box label="SSN" mask="ssn" is-required x-model="Ssn"></masked-text-box>', Demo);
    const { app, query, fire, blur, control } = env;
    const input = query('input.afx-input');
    fire(input, 'focus', { bubbles: false }); await settle();
    input.setSelectionRange(0, 0);
    edit(env, input, { text: '123' }); await settle();
    assert.equal(query('[role=alert]'), null, 'nothing is reported while typing');
    blur(input); await settle();
    assert.equal(input.value, '123-__-____', 'an incomplete value keeps its prompts');
    assert.equal(query('[role=alert]').textContent, 'Fill in the complete format: ___-__-____');
    assert.equal(control('masked-text-box').IsComplete, false);
    app.Ssn = '123456789'; await settle();
    assert.equal(query('[role=alert]'), null);
    assert.equal(control('masked-text-box').MaskedValue, '123-45-6789');
    app.Ssn = ''; await settle();
    assert.equal(query('[role=alert]').textContent, 'This field is required.');
});

test('masked-text-box binds literals, accepts either form, and trims an optional tail', async () => {
    class Demo extends App { Mobile = '3175551234'; Zip = '46201'; Code = 'ab1234'; Time = ''; }
    const env = mount(`<masked-text-box mask="phone" include-literals x-model="Mobile"></masked-text-box>
        <masked-text-box mask="zip4" x-model="Zip"></masked-text-box>
        <masked-text-box mask=">LL-0000" x-model="Code"></masked-text-box>
        <masked-text-box mask="00:00 [AP]M" prompt-char="#" include-literals x-model="Time"></masked-text-box>`, Demo);
    const { app, root, fire, blur } = env;
    const [mobile, zip, code, time] = root.querySelectorAll('input.afx-input');
    assert.equal(mobile.value, '(317) 555-1234');
    assert.equal(zip.value, '46201', 'unfilled optional positions are hidden without focus');
    assert.equal(zip.getAttribute('placeholder'), '_____-____');
    assert.equal(code.value, 'AB-1234', 'letters are converted to upper case');
    assert.equal(code.getAttribute('inputmode'), null);
    fire(mobile, 'focus', { bubbles: false }); await settle();
    mobile.setSelectionRange(1, 4);
    edit(env, mobile, { text: '8' }); await settle();
    assert.equal(app.Mobile, '(8__) 555-1234', 'a gap is kept in the formatted value');
    blur(mobile); await settle();
    fire(time, 'focus', { bubbles: false }); await settle();
    assert.equal(time.value, '##:## #M');
    time.setSelectionRange(0, 0);
    edit(env, time, { text: '0930x', type: 'insertFromPaste' }); await settle();
    assert.equal(time.value, '09:30 #M', 'x is not in the [AP] set');
    edit(env, time, { text: 'P' }); await settle();
    assert.equal(app.Time, '09:30 PM');
    app.Zip = '462041234'; await settle();
    assert.equal(zip.value, '46204-1234');
});

test('masked-text-box honours custom characters, escapes, and the Masks table', async () => {
    Masks['test-plate'] = String.raw`\0-PP-000`;
    try {
        const { root } = mount('<masked-text-box mask="test-plate" custom-characters="{{ { P: \'XYZ\' } }}" value="0-XY-123"></masked-text-box>');
        assert.equal(root.querySelector('input.afx-input').value, '0-XY-123');
        assert.equal(App.GetInstance(root.querySelector('masked-text-box')).RawValue, 'XY123');
    } finally { delete Masks['test-plate']; }
});

test('masked-text-box lets a typed literal end a part of one to three digits', async () => {
    class Demo extends App { Ip = ''; }
    const env = mount('<masked-text-box label="IP" mask="099.099.099.099" include-literals x-model="Ip"></masked-text-box>', Demo);
    const { app, query, fire, blur } = env;
    const input = query('input.afx-input');
    fire(input, 'focus', { bubbles: false }); await settle();
    input.setSelectionRange(0, 0);
    for (const char of '192.168.1.1') edit(env, input, { text: char });
    await settle();
    assert.equal(input.value, '192.168.1__.1__');
    assert.equal(app.Ip, '192.168.1.1');
    edit(env, input, { type: 'deleteContentBackward' }); await settle();
    assert.equal(input.value, '192.168.1__.___');
    edit(env, input, { type: 'deleteContentBackward' }); await settle();
    assert.equal(input.selectionStart, 9, 'backspace over a period steps back without deleting');
    assert.equal(app.Ip, '192.168.1');
    blur(input); await settle();
    assert.equal(input.value, '192.168.1__.___', 'an incomplete address keeps its prompts');
    edit(env, input, { start: 0, end: input.value.length, text: '10.0.0.1', type: 'insertFromPaste' });
    app.Ip = '10.0.0.255'; await settle();
    assert.equal(query('input.afx-input').value, '10.0.0.255');
});

test('entry clear buttons update bound values, preserve focus and respect editability', async () => {
    class Demo extends App {
        Text = 'Hello'; Number = 0; Currency = 12.50; Masked = '317';
        Enabled = true; ReadOnly = false; ShowClear = true;
        Changes = []; Commits = [];
    }
    const { app, query, control, fire, blur, errors } = mount(`
        <text-box x-model="Text" is-enabled="{{Enabled}}" is-read-only="{{ReadOnly}}" show-clear="{{ShowClear}}"></text-box>
        <number-box x-model="Number" @value-changed="Changes.push($args.Value)" @value-committed="Commits.push($args.Value)"></number-box>
        <currency-box x-model="Currency" name="amount"></currency-box>
        <masked-text-box x-model="Masked" mask="phone" include-literals="true" name="phone"></masked-text-box>`, Demo);
    for (const [tag, property, empty] of [
        ['text-box', 'Text', ''], ['number-box', 'Number', null],
        ['currency-box', 'Currency', null], ['masked-text-box', 'Masked', '']
    ]) {
        const input = query(tag + ' .afx-input');
        input.focus();
        await settle();
        const button = query(tag + ' .afx-combo-clear');
        assert.ok(button, 'clear is available for ' + tag);
        assert.equal(button.getAttribute('aria-label'), Messages.Clear);
        assert.equal(button.type, 'button');
        assert.equal(fire(button, 'mousedown'), false, 'mousedown keeps focus in the input');
        button.click();
        await settle();
        assert.equal(app[property], empty);
        assert.equal(document.activeElement, input);
        assert.equal(input.value, tag === 'masked-text-box' ? '(___) ___-____' : '');
        assert.equal(query(tag + ' .afx-combo-clear'), null);
        blur(input);
        await settle();
        assert.equal(input.value, '');
    }
    assert.deepEqual(app.Changes, [null]);
    assert.deepEqual(app.Commits, [null]);
    assert.equal(query('currency-box input[type=hidden]').value, '');
    assert.equal(query('masked-text-box input[type=hidden]').value, '');
    app.Text = 'Restored';
    await settle();
    for (const property of ['Enabled', 'ReadOnly', 'ShowClear']) {
        const previous = app[property];
        app[property] = !previous;
        await settle();
        assert.equal(query('text-box .afx-combo-clear'), null);
        if (property !== 'ShowClear') {
            control('text-box').Clear();
            assert.equal(app.Text, 'Restored');
        }
        app[property] = previous;
        await settle();
        assert.ok(query('text-box .afx-combo-clear'));
    }
    assert.deepEqual(errors, []);
});

test('entry clear buttons handle multiline text and unfinished numeric input', async () => {
    const { query, type, errors } = mount('<text-box multiline="true" value="Notes"></text-box><number-box decimals="2"></number-box>');
    query('text-box .afx-combo-clear').click();
    await settle();
    assert.equal(query('textarea').value, '');
    type(query('number-box .afx-input'), '-');
    await settle();
    assert.ok(query('number-box .afx-combo-clear'));
    query('number-box .afx-combo-clear').click();
    await settle();
    assert.equal(query('number-box .afx-input').value, '');
    assert.equal(query('number-box .afx-combo-clear'), null);
    assert.deepEqual(errors, []);
});

test('search-box clears with Escape or the button, and raises Searched and Cleared', async () => {
    class Demo extends App {
        Query = ''; Searches = []; Clears = 0;
        Run(value) { this.Searches.push(value); }
    }
    const { app, root, query, type, key, fire } = mount('<search-box watermark="Find…" x-model="Query" @searched="Run($args.Value)" @cleared="Clears = Clears + 1"></search-box>', Demo);
    const box = App.GetInstance(root.querySelector('search-box'));
    assert.ok(box instanceof SearchBox);
    const input = query('input.afx-input');
    assert.equal(input.getAttribute('placeholder'), 'Find…');
    assert.equal(input.getAttribute('aria-label'), 'Find…');
    assert.equal(query('.afx-combo-clear'), null, 'no clear button while empty');
    type(input, 'mask'); await settle();
    assert.equal(app.Query, 'mask');
    assert.deepEqual(app.Searches, ['mask']);
    assert.ok(query('.afx-combo-clear'));
    key(input, 'Enter'); await settle();
    assert.deepEqual(app.Searches, ['mask', 'mask']);
    key(input, 'Escape'); await settle();
    assert.equal(app.Query, '');
    assert.equal(input.value, '');
    assert.equal(app.Clears, 1);
    assert.deepEqual(app.Searches, ['mask', 'mask', '']);
    key(input, 'Escape'); await settle();
    assert.equal(app.Clears, 1, 'Escape on an empty box does nothing');
    type(input, 'abc'); await settle();
    fire(query('.afx-combo-clear'), 'click'); await settle();
    assert.equal(app.Query, '');
    assert.equal(query('.afx-combo-clear'), null);
});

test('search-box waits for Debounce before searching', async () => {
    class Demo extends App { Searches = []; Run(value) { this.Searches.push(value); } }
    const { app, query, type } = mount('<search-box debounce="20" @searched="Run($args.Value)"></search-box>', Demo);
    const input = query('input.afx-input');
    type(input, 'a'); type(input, 'ab'); await settle();
    assert.deepEqual(app.Searches, []);
    await new Promise(resolve => setTimeout(resolve, 60));
    assert.deepEqual(app.Searches, ['ab']);
});

test('gravatar-image hashes the trimmed, lower-cased address and tracks changes', async () => {
    class Demo extends App { Email = ' Test@Example.COM '; Size = 40; }
    const { app, root, query } = mount('<gravatar-image email="{{Email}}" size="{{Size}}" fallback="retro"></gravatar-image>', Demo);
    await settle(); await new Promise(resolve => setTimeout(resolve, 20)); await settle();
    const img = query('img');
    assert.ok(img, 'image rendered once hashed');
    const src = new URL(img.getAttribute('src'));
    assert.equal(src.pathname, '/avatar/973dfe463ec85785f5f95af5ba3906eedb2d931c24e69824a89ea65dba4e813b');
    assert.equal(src.searchParams.get('s'), '80');
    assert.equal(src.searchParams.get('d'), 'retro');
    app.Email = '';
    await new Promise(resolve => setTimeout(resolve, 20)); await settle();
    assert.equal(query('img'), null);
    assert.equal(query('.afx-gravatar-initial').textContent.trim(), '?');
});

test('gravatar-image shows name and email only when ShowDetails is on, right or below', async () => {
    class Demo extends App { On = false; Where = 'right'; }
    const { app, query } = mount('<gravatar-image email="a@b.co" name="Ada" show-details="{{On}}" details-position="{{Where}}"></gravatar-image>', Demo);
    await settle();
    assert.equal(query('.afx-gravatar-details'), null);
    app.On = true; await settle();
    assert.equal(query('.afx-gravatar-name').textContent, 'Ada');
    assert.equal(query('.afx-gravatar-email').textContent, 'a@b.co');
    assert.equal(query('.afx-gravatar-below'), null);
    app.Where = 'below'; await settle();
    assert.ok(query('.afx-gravatar-below'));
});

test('gravatar-image slots caller markup under the email, empty by default', async () => {
    const { query } = mount('<gravatar-image email="a@b.co" show-details><a href="#x">ads\ada</a></gravatar-image>');
    await settle();
    assert.equal(query('.afx-gravatar-extra a').textContent, 'ads\ada');
    assert.equal(query('.afx-gravatar-extra a').getAttribute('href'), '#x');
    const plain = mount('<gravatar-image email="a@b.co" show-details></gravatar-image>');
    await settle();
    assert.equal(plain.query('.afx-gravatar-extra').childNodes.length, 0);
});
