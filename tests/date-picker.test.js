import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, DatePicker } from '../src/affinity.js';

const cleanups = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function mount(html = '<date-picker label="Birth date" name="BirthDate" is-required x-model="BirthDate"></date-picker>') {
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main'); root.innerHTML = html; document.body.append(root);
    class Demo extends App { BirthDate = '2000-02-29'; Other = 0; }
    const app = new Demo(), errors = [];
    app.OnError.Subscribe((_, args) => errors.push(args)); app.Mount(root);
    const field = App.GetInstance(root.querySelector('date-picker'));
    const input = field.Input;
    const type = text => { input.focus(); input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    cleanups.push(() => { app.Dispose(); window.close(); });
    return { app, field, input, type, root, window, errors };
}

test('date picker registers, labels, formats and binds date-only ISO values', async () => {
    const { app, field, input, root, type, errors } = mount();
    assert.ok(field instanceof DatePicker);
    assert.equal(input.value, '02/29/2000');
    assert.equal(root.querySelector('label').htmlFor, input.id);
    assert.equal(root.querySelector('.afx-required').textContent.trim(), '*');
    assert.equal(root.querySelector('input[type=hidden]').value, '2000-02-29');
    type('12/31/1999'); await settle();
    assert.equal(app.BirthDate, '1999-12-31');
    app.BirthDate = '2024-02-29'; await settle();
    assert.equal(input.value, '02/29/2024');
    const buttons = root.querySelector('.afx-date-box').querySelectorAll('button');
    assert.equal(buttons[0].getAttribute('aria-label'), 'Clear');
    assert.equal(buttons[1].getAttribute('aria-label'), 'Choose date');
    assert.deepEqual(errors, []);
});

test('invalid drafts survive parent renders and blur, validate leap years, and clear', async () => {
    const { app, field, input, type, root, errors } = mount();
    for (const invalid of ['02/29/1900', '02/30/2024', '13/01/2024', '01/01/0000', '2/']) {
        type(invalid); await settle();
        assert.equal(app.BirthDate, null);
        app.Other++; await settle();
        input.blur(); await settle();
        assert.equal(input.value, invalid);
        assert.equal(field.Validate(), false);
        assert.match(field.Check(), /valid date/);
    }
    field.Clear(); await settle();
    assert.equal(input.value, '');
    assert.equal(document.activeElement, input);
    assert.equal(root.querySelector('[aria-label=Clear]'), null);
    assert.equal(field.Check(), 'This field is required.');
    type('02/29/2000'); await settle(); input.blur(); await settle();
    assert.equal(field.IsValid, true);
    assert.equal(app.BirthDate, '2000-02-29');
    assert.deepEqual(errors, []);
});

test('calendar traverses months, years and decades, selects and commits once', async () => {
    const { field, app, root, errors } = mount();
    let commits = 0;
    field.ValueCommitted.Subscribe(() => commits++);
    field.Open(); await settle();
    assert.equal(field.Heading, 'February 2000');
    assert.equal(field.Cells.length, 42);
    assert.equal(root.querySelectorAll('.afx-calendar-cell[tabindex="0"]').length, 1);
    field.Move(1); assert.equal(field.Heading, 'March 2000');
    field.Move(-1); assert.equal(field.Heading, 'February 2000');
    field.Up(); assert.equal(field.View, 'months');
    field.Up(); assert.equal(field.View, 'years');
    field.Move(-1); assert.equal(field.Heading, '1990 – 1999');
    field.Select('1995-01-01'); assert.equal(field.View, 'months');
    field.Select('1995-06-01'); assert.equal(field.View, 'days');
    field.Select('1995-06-15'); await settle();
    assert.equal(app.BirthDate, '1995-06-15');
    assert.equal(field.IsOpen, false);
    assert.equal(commits, 1);
    assert.equal(document.activeElement, field.Input);
    assert.deepEqual(errors, []);
});

test('inclusive limits disable calendar dates and navigation; typed values validate', async () => {
    const { field, type, errors } = mount('<date-picker min="2024-02-10" max="2024-02-20" value="2024-02-15"></date-picker>');
    field.Open();
    assert.equal(field.CanMove(-1), false); assert.equal(field.CanMove(1), false);
    assert.equal(field.Cells.find(cell => cell.Key === '2024-02-09').Disabled, true);
    assert.equal(field.Cells.find(cell => cell.Key === '2024-02-10').Disabled, false);
    field.Select('2024-02-21'); assert.equal(field.Value, '2024-02-15');
    field.Close();
    type('02/21/2024'); await settle();
    assert.match(field.Check(), /on or before/);
    type('02/09/2024'); await settle(); assert.match(field.Check(), /on or after/);
    field.Value = '2024-02-20'; await settle(); assert.equal(field.IsValid, true);
    assert.deepEqual(errors, []);
});

test('read-only and disabled controls reject edits and opening; cleanup removes listeners', async () => {
    const { field, input, root, window, errors } = mount();
    for (const state of ['IsReadOnly', 'IsEnabled']) {
        field[state] = state === 'IsReadOnly'; await settle();
        field.Open(); field.Clear();
        assert.equal(field.IsOpen, false); assert.equal(field.Value, '2000-02-29');
        assert.equal(root.querySelector('[aria-label=Clear]'), null);
        field[state] = state !== 'IsReadOnly';
    }
    field.Open(); await settle();
    assert.equal(field.IsOpen, true);
    const outside = document.createElement('button'); document.body.append(outside);
    outside.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(field.IsOpen, false);
    input.focus(); field.Open(); field.Dispose();
    outside.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.deepEqual(errors, []);
});
