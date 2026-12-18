import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, TabItem } from '../src/affinity.js';

const cleanups = [];
const settle = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { while (cleanups.length) cleanups.pop()(); delete globalThis.document; });

function mount(html, Type = App) {
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main');
    root.innerHTML = html;
    document.body.append(root);
    const app = new Type();
    const errors = [];
    app.OnError.Subscribe((sender, args) => errors.push(args));
    app.Mount(root);
    cleanups.push(() => { app.Dispose(); window.happyDOM.abort(); window.close(); });
    return { window, root, app, errors, control: App.GetInstance(root.querySelector('tab-control')), query: selector => root.querySelector(selector), all: selector => [...root.querySelectorAll(selector)] };
}
const click = element => element.dispatchEvent(new globalThis.document.defaultView.MouseEvent('click', { bubbles: true, cancelable: true }));
const key = (element, name) => element.dispatchEvent(new globalThis.document.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const labels = all => all('.afx-tab').map(tab => tab.textContent);
const visible = all => all('.afx-tab-panel').filter(panel => !panel.hidden).map(panel => panel.textContent.trim());

test('renders a tab per item, selects the first, and links tabs to panels for assistive technology', async () => {
    const { all, query, control, errors } = mount('<tab-control aria-label="Source files"><tab-item label="HTML">markup</tab-item><tab-item label="JavaScript">script</tab-item></tab-control>');
    await settle();
    assert.deepEqual(labels(all), ['HTML', 'JavaScript']);
    assert.deepEqual(visible(all), ['markup']);
    assert.equal(control.Value, 'HTML');
    assert.equal(query('[role=tablist]').getAttribute('aria-label'), 'Source files');
    const [first, second] = all('.afx-tab');
    const [panel] = all('.afx-tab-panel');
    assert.equal(first.getAttribute('aria-selected'), 'true');
    assert.equal(second.getAttribute('aria-selected'), 'false');
    assert.equal(first.getAttribute('tabindex'), '0');
    assert.equal(second.getAttribute('tabindex'), '-1');
    assert.equal(first.getAttribute('aria-controls'), panel.id);
    assert.equal(panel.getAttribute('aria-labelledby'), first.id);
    // Nothing slotted at the end: the wrapper is empty, so :empty hides it.
    assert.equal(query('.afx-tabs-end').childNodes.length, 0);
    assert.deepEqual(errors, []);
});

test('clicking a tab selects it and x-model follows, in both directions, by name or label', async () => {
    class Demo extends App { Selected = 'js'; Log = []; }
    const { app, all, control, errors } = mount('<tab-control x-model="Selected" @value-changed="Log.push($args.Value + \':\' + $args.Index)"><tab-item label="HTML" name="html">a</tab-item><tab-item label="JavaScript" name="js">b</tab-item><tab-item label="Notes">c</tab-item></tab-control>', Demo);
    await settle();
    assert.deepEqual(visible(all), ['b']);
    click(all('.afx-tab')[2]);
    await settle();
    assert.equal(app.Selected, 'Notes');
    assert.deepEqual(visible(all), ['c']);
    assert.deepEqual(app.Log, ['Notes:2']);
    app.Selected = 'html';
    await settle();
    assert.deepEqual(visible(all), ['a']);
    assert.equal(control.SelectedIndex, 0);
    // An unknown name keeps the current tab and puts the bound field back.
    app.Selected = 'nope';
    await settle();
    assert.equal(app.Selected, 'html');
    assert.deepEqual(visible(all), ['a']);
    assert.equal(control.Select(1), true);
    await settle();
    assert.equal(app.Selected, 'js');
    assert.deepEqual(errors, []);
});

test('accent cascades from the control to the tabs, a tab overrides it, and blank falls back to the theme', async () => {
    class Demo extends App { Accent = '#16a34a'; TabAccent = ''; }
    const { app, all, query, errors } = mount('<tab-control accent="{{Accent}}"><tab-item label="One">1</tab-item><tab-item label="Two" accent="{{TabAccent}}">2</tab-item></tab-control>', Demo);
    await settle();
    const root = query('.afx-tabs');
    const [, two] = all('.afx-tab');
    assert.equal(root.style.getPropertyValue('--afx-tabs-accent'), '#16a34a');
    assert.equal(two.getAttribute('style'), null);
    app.TabAccent = '#eab308';
    await settle();
    assert.equal(two.style.getPropertyValue('--afx-tab-accent'), '#eab308');
    click(two);
    await settle();
    // The end slot's buttons follow the selected tab's colour.
    assert.equal(root.style.getPropertyValue('--afx-tabs-current'), '#eab308');
    app.Accent = '';
    app.TabAccent = '';
    await settle();
    assert.equal(root.style.getPropertyValue('--afx-tabs-accent'), '');
    assert.equal(two.getAttribute('style'), null);
    assert.equal(root.style.getPropertyValue('--afx-tabs-current'), 'var(--afx-tabs-accent, var(--afx-accent))');
    assert.deepEqual(errors, []);
});

test('end slot content sits in the bar, compiled in the page scope', async () => {
    class Demo extends App { Status = 'Saved'; Copies = 0; }
    const { app, query, errors } = mount('<tab-control><tab-item label="A">a</tab-item><span slot="end" class="status">{{Status}}</span><button slot="end" class="afx-tabs-action" @click="Copies++">Copy</button></tab-control>', Demo);
    await settle();
    const end = query('.afx-tabs-bar > .afx-tabs-end');
    assert.equal(end.querySelector('.status').textContent, 'Saved');
    click(end.querySelector('button'));
    app.Status = 'Edited';
    await settle();
    assert.equal(app.Copies, 1);
    assert.equal(end.querySelector('.status').textContent, 'Edited');
    assert.equal(query('.afx-tabs-panels .status'), null);
    assert.deepEqual(errors, []);
});

test('a bound label updates the strip, and renaming the selected tab updates Value', async () => {
    class Demo extends App { Name = 'Draft'; Selected = ''; }
    const { app, all, errors } = mount('<tab-control x-model="Selected"><tab-item label="{{Name}}">a</tab-item><tab-item label="Other">b</tab-item></tab-control>', Demo);
    await settle();
    assert.equal(app.Selected, 'Draft');
    app.Name = 'Final';
    await settle();
    assert.deepEqual(labels(all), ['Final', 'Other']);
    assert.equal(app.Selected, 'Final');
    assert.deepEqual(visible(all), ['a']);
    assert.deepEqual(errors, []);
});

test('tabs added and removed with x-for appear in order, and removing the selected tab selects its neighbour', async () => {
    class Demo extends App {
        Docs = [{ Id: 1, Name: 'One' }, { Id: 2, Name: 'Two' }, { Id: 3, Name: 'Three' }];
        Selected = '2';
    }
    const { app, all, control, errors } = mount('<tab-control x-model="Selected"><tab-item label="Home" name="home">home</tab-item><tab-item x-for="doc of Docs" x-key="doc.Id" name="{{String(doc.Id)}}" label="{{doc.Name}}">{{doc.Name}} body</tab-item></tab-control>', Demo);
    await settle();
    assert.deepEqual(labels(all), ['Home', 'One', 'Two', 'Three']);
    assert.deepEqual(visible(all), ['Two body']);
    app.Docs = [...app.Docs, { Id: 4, Name: 'Four' }];
    await settle();
    assert.deepEqual(labels(all), ['Home', 'One', 'Two', 'Three', 'Four']);
    assert.equal(control.Tabs.length, 5);
    app.Docs = app.Docs.filter(doc => doc.Id !== 2);
    await settle();
    assert.deepEqual(labels(all), ['Home', 'One', 'Three', 'Four']);
    assert.equal(app.Selected, '3');
    assert.deepEqual(visible(all), ['Three body']);
    app.Docs = [];
    await settle();
    assert.equal(app.Selected, 'home');
    // A tab added and selected in the same update is selected, not refused as unknown.
    app.Docs = [{ Id: 9, Name: 'Nine' }];
    app.Selected = '9';
    await settle();
    assert.equal(app.Selected, '9');
    assert.deepEqual(visible(all), ['Nine body']);
    assert.deepEqual(errors, []);
});

test('disabled tabs cannot be chosen and are skipped by the keyboard, which wraps and has Home and End', async () => {
    class Demo extends App { Off = true; Selected = ''; }
    const { app, all, errors } = mount('<tab-control x-model="Selected"><tab-item label="A">a</tab-item><tab-item label="B" is-enabled="{{!Off}}">b</tab-item><tab-item label="C">c</tab-item><tab-item label="D">d</tab-item></tab-control>', Demo);
    await settle();
    const tabs = all('.afx-tab');
    assert.equal(tabs[1].disabled, true);
    click(tabs[1]);
    await settle();
    assert.equal(app.Selected, 'A');
    key(tabs[0], 'ArrowRight');
    await settle();
    assert.equal(app.Selected, 'C');
    assert.equal(document.activeElement, tabs[2]);
    key(tabs[2], 'End');
    await settle();
    assert.equal(app.Selected, 'D');
    key(tabs[3], 'ArrowRight');
    await settle();
    assert.equal(app.Selected, 'A');
    key(tabs[0], 'ArrowLeft');
    await settle();
    assert.equal(app.Selected, 'D');
    key(tabs[3], 'Home');
    await settle();
    assert.equal(app.Selected, 'A');
    // Disabling the selected tab moves the selection on.
    app.Off = false;
    await settle();
    click(tabs[1]);
    await settle();
    assert.equal(app.Selected, 'B');
    app.Off = true;
    await settle();
    assert.equal(app.Selected, 'C');
    assert.deepEqual(errors, []);
});

test('unselected panels keep their state, and nested tab controls keep to their own tabs', async () => {
    class Demo extends App { Text = ''; }
    const { app, all, control, errors } = mount('<tab-control><tab-item label="Outer A"><input x-model="Text"><tab-control><tab-item label="Inner 1">i1</tab-item><tab-item label="Inner 2">i2</tab-item></tab-control></tab-item><tab-item label="Outer B">b</tab-item></tab-control>', Demo);
    await settle();
    assert.equal(control.Tabs.length, 2);
    assert.ok(control.Tabs.every(tab => tab instanceof TabItem));
    const inner = App.GetInstance(control.Tabs[0].Element.querySelector('tab-control'));
    assert.deepEqual(inner.Tabs.map(tab => tab.Label), ['Inner 1', 'Inner 2']);
    const input = all('input')[0];
    input.value = 'kept';
    input.dispatchEvent(new globalThis.document.defaultView.Event('input', { bubbles: true }));
    control.Select('Outer B');
    await settle();
    assert.equal(control.Tabs[0].Element.querySelector('.afx-tab-panel').hidden, true);
    control.Select(0);
    await settle();
    assert.equal(all('input')[0], input);
    assert.equal(app.Text, 'kept');
    assert.equal(inner.Value, 'Inner 1');
    assert.deepEqual(errors, []);
});

test('of two tabs with the same label, the selected second one stays selected when tabs change', async () => {
    class Demo extends App { Docs = [{ Id: 1 }, { Id: 2 }]; Selected = ''; }
    const { app, all, control, errors } = mount('<tab-control x-model="Selected"><tab-item x-for="doc of Docs" x-key="doc.Id" label="Untitled">{{doc.Id}}</tab-item></tab-control>', Demo);
    await settle();
    click(all('.afx-tab')[1]);
    await settle();
    assert.equal(control.SelectedIndex, 1);
    app.Docs = [...app.Docs, { Id: 3 }];
    await settle();
    assert.equal(control.SelectedIndex, 1);
    assert.deepEqual(visible(all), ['2']);
    assert.deepEqual(errors, []);
});
