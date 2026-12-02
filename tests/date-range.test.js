import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, DateRange, DatePicker } from '../src/affinity.js';

const cleanups = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function mount(html = '<date-range label="Credit date range" x-model="Range"></date-range>', state = {}) {
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main'); root.innerHTML = html; document.body.append(root);
    class Demo extends App { Range = { Start: '2026-07-01', End: '2026-11-30' }; StartDate = '2026-01-01'; EndDate = null; SetRange(args) { this.StartDate = args.Start; this.EndDate = args.End; } }
    const app = Object.assign(new Demo(), state), errors = [];
    app.OnError.Subscribe((_, args) => errors.push(args)); app.Mount(root);
    const field = App.GetInstance(root.querySelector('date-range'));
    const type = (picker, text) => {
        const input = picker.Input;
        input.focus(); input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    cleanups.push(() => { app.Dispose(); window.close(); });
    return { app, field, type, root, window, errors };
}

test('date range registers, shows both dates and binds { Start, End }', async () => {
    const { app, field, type, root, errors } = mount();
    await settle();
    assert.ok(field instanceof DateRange);
    assert.ok(field.StartPicker instanceof DatePicker && field.EndPicker instanceof DatePicker);
    assert.equal(field.StartPicker.Input.value, '07/01/2026');
    assert.equal(field.EndPicker.Input.value, '11/30/2026');
    assert.equal(root.querySelector('.afx-range-separator').textContent, 'to');
    // The visible label names the group; each input keeps a label of its own.
    assert.equal(root.querySelector('.afx-range').getAttribute('aria-labelledby'), root.querySelector('date-range > .afx-field > .afx-head label').id);
    assert.equal(root.querySelector('.afx-range-start label').htmlFor, field.StartPicker.Input.id);
    assert.equal(root.querySelector('.afx-range-end label').textContent.trim(), 'Credit date range: End date');
    type(field.EndPicker, '12/31/2026'); await settle();
    assert.deepEqual(app.Range, { Start: '2026-07-01', End: '2026-12-31' });
    app.Range = { Start: '2025-07-01', End: '2026-06-30' }; await settle();
    assert.equal(field.StartPicker.Input.value, '07/01/2025');
    assert.equal(field.EndPicker.Input.value, '06/30/2026');
    assert.deepEqual(errors, []);
});

test('separate start and end fields bind through Start, End and ValueChanged', async () => {
    const { app, field, type, errors } = mount(
        '<date-range start="{{StartDate}}" end="{{EndDate}}" start-name="StartDate" end-name="EndDate" @value-changed="SetRange($args)"></date-range>');
    await settle();
    assert.equal(field.Start, '2026-01-01');
    assert.equal(field.End, null);
    type(field.EndPicker, '03/15/2026'); await settle();
    assert.equal(app.EndDate, '2026-03-15');
    assert.equal(app.StartDate, '2026-01-01');
    assert.equal(field.EndPicker.Element.querySelector('input[type=hidden]').name, 'EndDate');
    assert.equal(field.EndPicker.Element.querySelector('input[type=hidden]').value, '2026-03-15');
    app.StartDate = null; await settle();
    assert.equal(field.StartPicker.Input.value, '');
    assert.deepEqual(errors, []);
});

test('validation names the date at fault and checks the order', async () => {
    const { field, type, root, errors } = mount('<date-range label="Dates" is-required min="2026-01-01" x-model="Range"></date-range>', { Range: { Start: null, End: null } });
    await settle();
    assert.equal(field.IsValid, false);
    assert.equal(root.querySelector('[role=alert]'), null);
    assert.equal(field.Validate(), false); await settle();
    assert.match(root.querySelector('date-range > .afx-field > [role=alert]').textContent, /^Start date: /);
    type(field.StartPicker, '06/01/2026'); await settle();
    assert.match(field.Check(), /^End date: /);
    type(field.EndPicker, '05/01/2026'); await settle();
    assert.equal(field.Check(), 'The end date must be on or after the start date.');
    type(field.EndPicker, '12/31/2025'); await settle();
    assert.match(field.Check(), /^End date: .*on or after 01\/01\/2026/);
    type(field.EndPicker, 'nonsense'); await settle();
    assert.match(field.Check(), /^End date: Enter a valid date/);
    assert.equal(field.End, null);
    type(field.EndPicker, '06/01/2026'); await settle();
    assert.equal(field.Validate(), true);
    assert.deepEqual(errors, []);
});

test('commits, clears, and passes disabled and read-only to both dates', async () => {
    const { app, field, errors } = mount();
    await settle();
    const commits = [];
    field.ValueCommitted.Subscribe((_, args) => commits.push(args));
    field.EndPicker.Open(); field.EndPicker.Select('2026-11-15'); await settle();
    assert.deepEqual(commits.map(c => [c.Start, c.End]), [['2026-07-01', '2026-11-15']]);
    field.IsReadOnly = true; await settle();
    field.Clear();
    assert.equal(field.StartPicker.IsReadOnly, true);
    assert.equal(app.Range.End, '2026-11-15');
    field.IsReadOnly = false; field.IsEnabled = false; await settle();
    assert.equal(field.EndPicker.IsEnabled, false);
    field.IsEnabled = true; await settle();
    field.Clear(); await settle();
    assert.deepEqual(app.Range, { Start: null, End: null });
    assert.equal(field.StartPicker.Input.value, '');
    assert.deepEqual(errors, []);
});
