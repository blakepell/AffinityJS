import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, TimePicker } from '../src/affinity.js';

const cleanups = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
function mount(attributes = '') {
    const window = new Window(); globalThis.document = window.document;
    const root = document.createElement('main');
    root.innerHTML = `<time-picker label="Start" name="Start" x-model="Start" ${attributes}></time-picker>`;
    document.body.append(root);
    class Demo extends App { Start = '09:00'; Other = 0; }
    const app = new Demo(), errors = [];
    app.OnError.Subscribe((_, args) => errors.push(args)); app.Mount(root);
    const field = App.GetInstance(root.querySelector('time-picker')), input = field.Input;
    const type = text => { input.focus(); input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    cleanups.push(() => { assert.deepEqual(errors, []); app.Dispose(); window.close(); });
    return { window, root, field, input, app, type };
}

test('registers, labels, binds HH:mm, generates half-hour and quarter-hour days', async () => {
    const { field, input, root, app } = mount();
    assert.ok(field instanceof TimePicker);
    assert.equal(root.querySelector('label').htmlFor, input.id);
    assert.equal(input.value, '9:00 AM');
    assert.equal(root.querySelector('[type=hidden]').value, '09:00');
    assert.equal(field.Options.length, 48);
    assert.equal(field.Options[0].Value, '00:00');
    assert.equal(field.Options.at(-1).Value, '23:30');
    field.Interval = 15; await settle();
    assert.equal(field.Options.length, 96);
    assert.equal(field.Options.at(-1).Value, '23:45');
    field.Format = '24h'; app.Start = '00:00'; await settle();
    assert.equal(input.value, '00:00');
    field.Interval = 0; assert.equal(field.Options.length, 48);
    field.Interval = 1440; assert.equal(field.Options.length, 1);
});

test('typed times handle noon, midnight, custom minutes, invalid drafts and parent updates', async () => {
    const { type, app, field, input } = mount();
    for (const [text, value] of [['12:00 AM', '00:00'], ['12:00 pm', '12:00'], ['9:17 pm', '21:17'], ['23:59', '23:59']]) {
        type(text); await settle(); input.blur(); await settle();
        assert.equal(app.Start, value); assert.equal(field.IsValid, true);
    }
    for (const text of ['24:00', '12:60 PM', '0:30 AM', '13:00 pm', '9:', 'garbage']) {
        type(text); await settle(); app.Other++; await settle(); input.blur(); await settle();
        assert.equal(app.Start, null); assert.equal(input.value, text);
        assert.equal(field.FormValue, ''); assert.match(field.Check(), /valid time/);
    }
    field.Clear(); await settle(); assert.equal(input.value, '');
    app.Start = '15:05'; await settle(); assert.equal(input.value, '3:05 PM');
    app.Start = '25:00'; await settle(); assert.match(field.Check(), /valid time/);
});

test('bounds, strict presets, custom list, and empty or inverted ranges validate', async () => {
    const { field, type } = mount('min="09:10" max="10:10" interval="15" allow-custom="false"');
    assert.deepEqual(field.Options.map(option => option.Value), ['09:10', '09:25', '09:40', '09:55', '10:10']);
    type('09:17'); await settle(); assert.match(field.Check(), /from the list/);
    field.AllowCustom = true; assert.equal(field.IsValid, true);
    type('08:59'); await settle(); assert.match(field.Check(), /between/);
    field.Times = ['09:40', '09:10', '09:40', '25:00', '23:00'];
    assert.deepEqual(field.Options.map(option => option.Value), ['09:10', '09:40']);
    field.Times = []; assert.equal(field.Options.length, 0);
    field.AllowCustom = false; type('09:10'); await settle(); assert.equal(field.IsValid, false);
    field.Times = null; field.Min = '17:00'; field.Max = '09:00';
    assert.equal(field.Options.length, 0); assert.equal(field.IsValid, false);
});

test('selection commits once, keyboard navigates and dismisses, outside clicks close', async () => {
    const { field, input, app, root, window } = mount();
    let commits = 0; field.ValueCommitted.Subscribe(() => commits++);
    const key = (key, options = {}) => input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, ...options }));
    key('ArrowDown', { altKey: true }); await settle();
    assert.equal(field.IsOpen, true); assert.equal(root.querySelectorAll('[role=option]').length, 48);
    assert.equal(document.activeElement, input);
    key('ArrowDown'); key('Enter'); await settle();
    assert.equal(app.Start, '09:30'); assert.equal(commits, 1); assert.equal(field.IsOpen, false);
    field.Open(); key('End'); key('Enter'); await settle(); assert.equal(app.Start, '23:30');
    field.Open(); key('Home'); key('Enter'); await settle(); assert.equal(app.Start, '00:00');
    field.Open(); key('Escape'); assert.equal(field.IsOpen, false);
    field.Open(); key('Tab'); assert.equal(field.IsOpen, false);
    field.Open(); document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(field.IsOpen, false);
});

test('required, disabled, read-only, and dynamically changed presets retain coherent state', async () => {
    const { field, type, input } = mount('is-required');
    field.Clear(); await settle(); assert.equal(field.Check(), 'This field is required.');
    field.Value = '09:00';
    for (const property of ['IsReadOnly', 'IsEnabled']) {
        field[property] = property === 'IsReadOnly'; await settle(); field.Open(); field.Clear(); type('12:00');
        assert.equal(field.IsOpen, false); assert.equal(field.Value, '09:00');
        field[property] = property !== 'IsReadOnly';
    }
    field.Open(); field.Interval = 15; await settle();
    assert.equal(field.Options.length, 96);
    field.Times = []; await settle();
    assert.equal(field.ActiveId, null); assert.equal(input.hasAttribute('aria-activedescendant'), false);
});
