import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App } from '../src/affinity.js';

const cleanups = [];
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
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
    return { window, root, app, errors, item: selector => App.GetInstance(root.querySelector(selector)), query: selector => root.querySelector(selector) };
}
const click = element => element.dispatchEvent(new globalThis.document.defaultView.MouseEvent('click', { bubbles: true, cancelable: true }));

class Demo extends App {
    Open = false;
    Dark = true;
    Email = false;
    Master = false;
    Log = [];
    Note(text) { this.Log = [...this.Log, text]; }
}

test('a plain item renders its label, description, icon and control, with no chevron or body', async () => {
    const { query, errors } = mount('<settings-item label="Dark mode" description="Use a dark scheme" icon="/moon.svg"><input type="checkbox" slot="control" id="c"></settings-item>');
    await settle();
    assert.equal(query('.afx-settings-label').textContent, 'Dark mode');
    assert.equal(query('.afx-settings-description').textContent, 'Use a dark scheme');
    assert.equal(query('.afx-settings-icon img').getAttribute('src'), '/moon.svg');
    assert.equal(query('.afx-settings-icon img').getAttribute('alt'), '');
    assert.ok(query('.afx-settings-header > .afx-settings-control #c'));
    assert.equal(query('.afx-settings-toggle'), null);
    assert.equal(query('.afx-settings-body'), null);
    assert.equal(query('.afx-settings-header').getAttribute('role'), null);
    assert.equal(errors.length, 0);
});

test('a missing icon, description, control and footer leave their elements empty, so CSS hides them', async () => {
    const { query } = mount('<settings-item label="Plain"></settings-item>');
    await settle();
    for (const name of ['icon', 'description', 'control', 'footer']) {
        const element = query('.afx-settings-' + name);
        assert.equal([...element.childNodes].filter(node => node.nodeType === 1 || (node.nodeType === 3 && node.data)).length, 0, name + ' should be empty');
    }
});

test('slots replace the icon, label and description with markup, and fill the footer', async () => {
    const { query } = mount('<settings-item label="ignored" icon="/ignored.svg"><svg slot="icon" id="i"></svg><b slot="label">Bold</b><em slot="description">Rich</em><p slot="footer" id="f">More</p></settings-item>');
    await settle();
    assert.ok(query('.afx-settings-icon #i'));
    assert.equal(query('.afx-settings-icon img'), null);
    assert.equal(query('.afx-settings-label b').textContent, 'Bold');
    assert.equal(query('.afx-settings-description em').textContent, 'Rich');
    assert.ok(query('.afx-settings-footer #f'));
});

test('icon-size sets the icon variable; label ids are unique per item', async () => {
    const { root } = mount('<settings-item id="a" label="A" icon="/a.svg" icon-size="40"></settings-item><settings-item id="b" label="B"></settings-item>');
    await settle();
    const a = root.querySelector('#a'), b = root.querySelector('#b');
    assert.match(a.querySelector('.afx-settings-item').getAttribute('style'), /--afx-settings-icon-size: 40px/);
    assert.notEqual(a.querySelector('.afx-settings-label').id, b.querySelector('.afx-settings-label').id);
});

test('an unlabelled control takes the label as its name and the description as its description', async () => {
    const { query } = mount('<settings-item label="Dark mode" description="Dark"><input type="checkbox" slot="control" id="c"></settings-item><settings-item label="Named"><input slot="control" id="n" aria-label="Own name"><button slot="control" id="b">Edit</button></settings-item>');
    await settle();
    const control = query('#c');
    assert.equal(control.getAttribute('aria-labelledby'), query('.afx-settings-label').id);
    assert.equal(control.getAttribute('aria-describedby'), query('.afx-settings-description').id);
    assert.equal(query('#n').hasAttribute('aria-labelledby'), false);
    assert.equal(query('#b').hasAttribute('aria-labelledby'), false);
});

test('a control added later by x-if is labelled too', async () => {
    const { query, app } = mount('<settings-item label="Later"><span slot="control"><input type="checkbox" id="late" x-if="Dark"></span></settings-item>', Demo);
    app.Dark = false;
    await settle();
    assert.equal(query('#late'), null);
    app.Dark = true;
    await settle();
    await new Promise(resolve => setTimeout(resolve));
    assert.equal(query('#late').getAttribute('aria-labelledby'), query('.afx-settings-label').id);
});

test('an expandable item has a chevron button and a closed, inert body holding the rows', async () => {
    const { query, errors } = mount('<settings-item label="Notifications" expandable><settings-row label="Email"><input type="checkbox" slot="control" id="e"></settings-row></settings-item>');
    await settle();
    const toggle = query('.afx-settings-toggle');
    const body = query('.afx-settings-body');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.getAttribute('aria-controls'), body.id);
    assert.equal(toggle.getAttribute('aria-labelledby'), query('.afx-settings-label').id);
    assert.equal(body.getAttribute('role'), 'region');
    assert.ok(query('.afx-settings-body-inner').hasAttribute('inert'));
    assert.ok(query('.afx-settings-item').classList.contains('afx-settings-expandable'));
    assert.equal(query('.afx-settings-item').classList.contains('afx-settings-open'), false);
    // The row's control is labelled by the row, not the item.
    assert.equal(query('#e').getAttribute('aria-labelledby'), query('settings-row .afx-settings-label').id);
    assert.equal(errors.length, 0);
});

test('clicking the header or the chevron toggles it; clicking the header control does not', async () => {
    const { query, item, app } = mount('<settings-item id="s" label="Group" expandable x-model="Open" @value-changed="Note(\'changed \' + $args.Value)"><input type="checkbox" slot="control" id="master" x-model="Master"><settings-row label="One"></settings-row></settings-item>', Demo);
    await settle();
    click(query('.afx-settings-label'));
    await settle();
    assert.equal(item('#s').Value, true);
    assert.equal(app.Open, true);
    assert.equal(query('.afx-settings-toggle').getAttribute('aria-expanded'), 'true');
    assert.equal(query('.afx-settings-body-inner').hasAttribute('inert'), false);
    assert.ok(query('.afx-settings-item').classList.contains('afx-settings-open'));

    click(query('#master'));
    await settle();
    assert.equal(item('#s').Value, true, 'the header control keeps its click');
    assert.equal(app.Master, true);

    click(query('.afx-settings-toggle'));
    await settle();
    assert.equal(item('#s').Value, false);
    assert.equal(app.Open, false);
    assert.deepEqual(app.Log, ['changed true', 'changed false']);
});

test('x-model opens and closes it from the field; expanded in the markup starts it open with no events', async () => {
    const { query, item, app } = mount('<settings-item id="a" label="A" expandable x-model="Open"></settings-item><settings-item id="b" label="B" expandable expanded></settings-item>', Demo);
    await settle();
    assert.equal(item('#b').Value, true);
    assert.equal(item('#b').Expanded, true);
    app.Open = true;
    await settle();
    assert.equal(item('#a').Value, true);
    assert.ok(query('#a .afx-settings-item').classList.contains('afx-settings-open'));
});

test('Expanding can cancel, and a cancelled x-model change puts the field back', async () => {
    const { item, app } = mount('<settings-item id="s" label="Locked" expandable x-model="Open" @expanding="$args.Cancel = true"></settings-item>', Demo);
    await settle();
    const settings = item('#s');
    assert.equal(settings.Expand(), false);
    assert.equal(settings.Value, false);
    app.Open = true;
    await settle();
    await settle();
    assert.equal(settings.Value, false);
    assert.equal(app.Open, false);
});

test('Toggle, Expand and Collapse raise Expanding then ValueChanged', async () => {
    const { item } = mount('<settings-item id="s" label="API" expandable></settings-item>');
    await settle();
    const settings = item('#s');
    const log = [];
    settings.Expanding.Subscribe((sender, args) => log.push('expanding ' + args.Value));
    settings.ValueChanged.Subscribe((sender, args) => log.push('changed ' + args.Value));
    assert.equal(settings.Expand(), true);
    assert.equal(settings.Expand(), true, 'already open');
    assert.equal(settings.Toggle(), true);
    settings.Expand();
    settings.Collapse();
    assert.deepEqual(log, ['expanding true', 'changed true', 'expanding false', 'changed false', 'expanding true', 'changed true', 'expanding false', 'changed false']);
});

test('a disabled item dims, disables the chevron and ignores clicks, but the API still works', async () => {
    const { query, item } = mount('<settings-item id="s" label="Off" expandable is-enabled="false"></settings-item>');
    await settle();
    assert.ok(query('.afx-settings-item').classList.contains('afx-settings-disabled'));
    assert.equal(query('.afx-settings-toggle').disabled, true);
    click(query('.afx-settings-header'));
    await settle();
    assert.equal(item('#s').Value, false);
    item('#s').Expand();
    assert.equal(item('#s').Value, true);
});

test('without expandable, the default slot is not rendered', async () => {
    const { query } = mount('<settings-item label="Flat"><p id="ignored">Rows</p></settings-item>');
    await settle();
    assert.equal(query('#ignored'), null);
});

test('rows render their own label, description, control and full-width extra content', async () => {
    const { query } = mount('<settings-row label="Volume" description="Speaker" is-enabled="false"><input type="range" slot="control" id="r"><div id="x">Extra</div></settings-row>');
    await settle();
    assert.equal(query('.afx-settings-label').textContent, 'Volume');
    assert.ok(query('.afx-settings-control #r'));
    assert.ok(query('.afx-settings-extra #x'));
    assert.ok(query('.afx-settings-row').classList.contains('afx-settings-disabled'));
    assert.equal(query('#r').getAttribute('aria-labelledby'), query('.afx-settings-label').id);
});

test('slotted rows are compiled in the caller scope', async () => {
    const { query, app } = mount('<settings-item label="Group" expandable expanded><settings-row label="Email"><input type="checkbox" slot="control" id="e" x-model="Email"></settings-row></settings-item>', Demo);
    await settle();
    query('#e').checked = true;
    query('#e').dispatchEvent(new globalThis.document.defaultView.Event('change', { bubbles: true }));
    assert.equal(app.Email, true);
});

test('a group names itself by its heading, and an accordion keeps one item open', async () => {
    const { query, item, errors } = mount('<settings-group label="Privacy" accordion><settings-item id="a" label="A" expandable></settings-item><settings-item id="b" label="B" expandable></settings-item></settings-group><settings-group id="g2"><settings-item id="c" label="C" expandable></settings-item><settings-item id="d" label="D" expandable></settings-item></settings-group>');
    await settle();
    const heading = query('.afx-settings-group-label');
    assert.equal(heading.getAttribute('role'), 'heading');
    assert.equal(heading.getAttribute('aria-level'), '3');
    assert.equal(query('.afx-settings-group').getAttribute('aria-labelledby'), heading.id);
    assert.equal(query('#g2 .afx-settings-group').hasAttribute('aria-labelledby'), false);
    item('#a').Expand();
    item('#b').Expand();
    assert.equal(item('#a').Value, false);
    assert.equal(item('#b').Value, true);
    // Not an accordion: both stay open.
    item('#c').Expand();
    item('#d').Expand();
    assert.equal(item('#c').Value, true);
    assert.equal(item('#d').Value, true);
    assert.equal(errors.length, 0);
});

test('an accordion follows items added later by x-for', async () => {
    class Groups extends App { Names = ['a']; }
    const { app, item } = mount('<settings-group accordion><settings-item x-for="name of Names" x-key="name" id="{{name}}" label="{{name}}" expandable></settings-item></settings-group>', Groups);
    await settle();
    app.Names = ['a', 'b'];
    await settle();
    await new Promise(resolve => setTimeout(resolve));
    item('#a').Expand();
    item('#b').Expand();
    assert.equal(item('#a').Value, false);
    assert.equal(item('#b').Value, true);
});
