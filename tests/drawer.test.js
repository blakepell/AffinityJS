import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App } from '../src/affinity.js';

const cleanups = [];
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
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
    const drawer = id => App.GetInstance(root.querySelector(id));
    return { window, root, app, errors, drawer, query: selector => root.querySelector(selector) };
}
const escape = target => target.dispatchEvent(new globalThis.document.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

class Demo extends App {
    Open = false;
    Other = 1;
    Log = [];
    Note(text) { this.Log = [...this.Log, text]; }
}

test('a closed drawer renders a closed dialog with a title, close button, and an empty footer', async () => {
    const { query, errors } = mount('<drawer-panel label="Filters"><p>Body</p></drawer-panel>');
    await settle();
    const dialog = query('dialog.afx-drawer');
    assert.ok(dialog);
    assert.equal(dialog.open, false);
    assert.equal(dialog.getAttribute('data-placement'), 'end');
    assert.equal(query('.afx-drawer-title').textContent, 'Filters');
    assert.equal(dialog.getAttribute('aria-labelledby'), query('.afx-drawer-title').id);
    assert.equal(dialog.hasAttribute('aria-label'), false);
    assert.equal(query('.afx-drawer-body').textContent.trim(), 'Body');
    assert.equal(query('.afx-drawer-footer').childNodes.length, 0);
    assert.equal(query('.afx-drawer-close').getAttribute('aria-label'), 'Close');
    assert.equal(errors.length, 0);
});

test('slots fill the title, header actions, body and footer; ids are unique per drawer', async () => {
    const { root, errors } = mount('<drawer-panel id="a" label="ignored"><b slot="label">Custom</b><button slot="header-actions" id="star">*</button><p>Body</p><button slot="footer" id="ok">OK</button></drawer-panel><drawer-panel id="b" label="Second"></drawer-panel>');
    await settle();
    const a = root.querySelector('#a'), b = root.querySelector('#b');
    assert.equal(a.querySelector('.afx-drawer-title b').textContent, 'Custom');
    assert.ok(a.querySelector('.afx-drawer-actions #star'));
    assert.ok(a.querySelector('.afx-drawer-footer #ok'));
    assert.equal(a.querySelector('.afx-drawer-body').textContent.trim(), 'Body');
    assert.notEqual(a.querySelector('.afx-drawer-title').id, b.querySelector('.afx-drawer-title').id);
    assert.equal(errors.length, 0);
});

test('without-header removes the header and names the dialog by aria-label', async () => {
    const { query } = mount('<drawer-panel label="Settings" without-header><p>x</p></drawer-panel>');
    await settle();
    assert.equal(query('.afx-drawer-header'), null);
    assert.equal(query('dialog').getAttribute('aria-label'), 'Settings');
    assert.equal(query('dialog').hasAttribute('aria-labelledby'), false);
});

test('the open attribute opens the drawer at once, with no events', async () => {
    const { query, drawer } = mount('<drawer-panel id="d" label="Hi" open></drawer-panel>');
    await settle();
    const d = drawer('#d');
    let events = 0;
    d.Showing.Subscribe(() => events++); d.Shown.Subscribe(() => events++);
    assert.equal(query('dialog').open, true);
    assert.equal(d.Value, true);
    assert.ok(document.documentElement.classList.contains('afx-scroll-lock'));
    assert.equal(events, 0);
});

test('x-model opens and closes the drawer, and the bound field follows Escape, the close button and data-drawer="close"', async () => {
    const { app, query, errors } = mount('<button id="go" data-drawer="open d">go</button><drawer-panel id="d" label="L" x-model="Open"><button id="inside" data-drawer="close">x</button></drawer-panel>', Demo);
    await settle();
    const dialog = query('dialog');
    app.Open = true;
    await settle();
    assert.equal(dialog.open, true);
    assert.ok(document.documentElement.classList.contains('afx-scroll-lock'));
    // Escape
    escape(dialog);
    await settle(); await wait(30);
    assert.equal(app.Open, false);
    assert.equal(dialog.open, false);
    assert.equal(document.documentElement.classList.contains('afx-scroll-lock'), false);
    // An unrelated parent update must not reopen it.
    app.Other = 2;
    await settle();
    assert.equal(dialog.open, false);
    // Close button
    app.Open = true; await settle();
    query('.afx-drawer-close').click();
    await settle(); await wait(30);
    assert.equal(app.Open, false);
    // data-drawer="close"
    app.Open = true; await settle();
    query('#inside').click();
    await settle(); await wait(30);
    assert.equal(app.Open, false);
    // data-drawer="open id"
    query('#go').click();
    await settle();
    assert.equal(app.Open, true);
    assert.equal(dialog.open, true);
    assert.equal(errors.length, 0);
});

test('Showing and Hiding can be cancelled; the bound field is put back', async () => {
    const { app, query, drawer, errors } = mount('<drawer-panel id="d" label="L" x-model="Open"></drawer-panel>', Demo);
    await settle();
    const d = drawer('#d');
    let refuseShow = true;
    d.Showing.Subscribe((sender, args) => { if (refuseShow) args.Cancel = true; });
    app.Open = true;
    await settle();
    assert.equal(app.Open, false);
    assert.equal(query('dialog').open, false);
    refuseShow = false;
    app.Open = true; await settle();
    assert.equal(query('dialog').open, true);
    const reasons = [];
    d.Hiding.Subscribe((sender, args) => { reasons.push(args.Reason); args.Cancel = true; });
    app.Open = false;
    await settle(); await wait(30);
    assert.equal(app.Open, true);
    assert.equal(query('dialog').open, true);
    escape(query('dialog'));
    await settle();
    assert.deepEqual(reasons, ['programmatic', 'escape']);
    assert.equal(errors.length, 0);
});

test('Hiding raised through a template binding can cancel with $args.Cancel', async () => {
    class Guarded extends Demo { Guard(args) { args.Cancel = true; this.Note(args.Reason); } }
    const { app, query } = mount('<drawer-panel id="d" label="L" x-model="Open" @hiding="Guard($args)"></drawer-panel>', Guarded);
    await settle();
    app.Open = true; await settle();
    query('.afx-drawer-close').click();
    await settle(); await wait(30);
    assert.deepEqual(app.Log, ['close-button']);
    assert.equal(query('dialog').open, true);
    assert.equal(app.Open, true);
});

test('Show() and Hide() resolve after the animation and raise Shown and Hidden in order', async () => {
    const { query, drawer } = mount('<drawer-panel id="d" label="L"></drawer-panel>');
    await settle();
    const d = drawer('#d'), seen = [];
    for (const name of ['Showing', 'Shown', 'Hiding', 'Hidden']) d[name].Subscribe(() => seen.push(name));
    assert.equal(await d.Show(), true);
    assert.equal(await d.Show(), false);
    assert.equal(query('dialog').open, true);
    assert.equal(await d.Hide(), true);
    assert.equal(await d.Hide(), false);
    assert.equal(query('dialog').open, false);
    assert.deepEqual(seen, ['Showing', 'Shown', 'Hiding', 'Hidden']);
    d.Toggle();
    assert.equal(d.Value, true);
});

test('Escape closes only the most recently opened drawer', async () => {
    const { root, drawer } = mount('<drawer-panel id="a" label="A"></drawer-panel><drawer-panel id="b" label="B"></drawer-panel>');
    await settle();
    const a = drawer('#a'), b = drawer('#b');
    await a.Show(); await b.Show();
    escape(root.querySelector('#b dialog'));
    await settle(); await wait(30);
    assert.equal(b.Value, false);
    assert.equal(a.Value, true);
    escape(root.querySelector('#a dialog'));
    await settle(); await wait(30);
    assert.equal(a.Value, false);
    assert.equal(document.documentElement.classList.contains('afx-scroll-lock'), false);
});

test('the page stays locked until every open drawer has closed', async () => {
    const { drawer } = mount('<drawer-panel id="a" label="A"></drawer-panel><drawer-panel id="b" label="B"></drawer-panel>');
    await settle();
    await drawer('#a').Show(); await drawer('#b').Show();
    await drawer('#b').Hide();
    assert.ok(document.documentElement.classList.contains('afx-scroll-lock'));
    await drawer('#a').Hide();
    assert.equal(document.documentElement.classList.contains('afx-scroll-lock'), false);
});

test('disposing an open drawer unlocks the page and closes the dialog', async () => {
    const { app, query } = mount('<drawer-panel id="d" label="L" x-model="Open"></drawer-panel>', Demo);
    await settle();
    app.Open = true; await settle();
    assert.ok(document.documentElement.classList.contains('afx-scroll-lock'));
    app.Dispose();
    assert.equal(document.documentElement.classList.contains('afx-scroll-lock'), false);
    assert.equal(query('dialog').open, false);
});
