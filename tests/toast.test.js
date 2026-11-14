import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { toast } from '../src/affinity.js';

let window;
function page() {
    window = new Window();
    globalThis.document = window.document;
    return window.document;
}
afterEach(() => {
    toast.document = null;
    toast.dispose();
    toast.defaultPosition = 'top-right';
    window?.happyDOM.abort();
    delete globalThis.document;
});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('message comes first, title second, and text is never parsed as HTML', () => {
    const document = page();
    const handle = toast.error('<b>Object reference</b> not set.', 'NullException');
    const card = handle.element;
    assert.equal(document.querySelectorAll('.afx-toast-host').length, 1);
    assert.ok(card.classList.contains('afx-toast-error'));
    assert.equal(card.querySelector('.afx-toast-title').textContent, 'NullException');
    assert.equal(card.querySelector('.afx-toast-message').textContent, '<b>Object reference</b> not set.');
    assert.equal(card.querySelector('b'), null);
    assert.ok(document.querySelector('style[data-affinity-styles]'));
});

test('a message-only toast has no title row, stays open and has a close button', async () => {
    page();
    for (const title of [undefined, null, '', '   ']) {
        const handle = toast.info('This is a test', title);
        assert.equal(handle.element.querySelector('.afx-toast-title'), null);
        assert.ok(handle.element.querySelector('button[aria-label="Close notification"]'));
        assert.equal(handle.duration, 0);
    }
    await wait(30);
    assert.equal(toast.activeCount, 4);
});

test('a timed toast closes itself after its milliseconds and has no close button', async () => {
    page();
    let all = 0;
    toast.AllDismissed.Subscribe(() => all++);
    const handle = toast.success('Saved.', 'Done', 40);
    assert.equal(handle.element.querySelector('.afx-toast-close'), null);
    assert.equal(toast.activeCount, 1);
    assert.equal(await handle.closed, 'timeout');
    assert.equal(handle.element.isConnected, false);
    assert.equal(toast.activeCount, 0);
    assert.equal(all, 1);
});

test('the close button, dismiss() and dismissAll() report their reasons once', async () => {
    page();
    const user = toast.warning('One');
    const code = toast.info('Two');
    const rest = [toast.error('Three'), toast.success('Four', null, 60000)];
    user.element.querySelector('.afx-toast-close').click();
    user.element.querySelector('.afx-toast-close').click();
    code.dismiss();
    code.dismiss();
    toast.dismissAll();
    assert.equal(await user.closed, 'closed-by-user');
    assert.equal(await code.closed, 'programmatic');
    assert.deepEqual(await Promise.all(rest.map(handle => handle.closed)), ['programmatic', 'programmatic']);
    assert.equal(toast.activeCount, 0);
});

test('corners stack newest nearest the corner and default to top right', () => {
    const document = page();
    const first = toast.info('first'), second = toast.info('second');
    const top = document.querySelector('.afx-toast-top-right');
    assert.deepEqual([...top.children], [second.element, first.element]);
    const a = toast.info('a', null, 0, 'bottom-left'), b = toast.info('b', null, 0, 'bottom-left');
    assert.deepEqual([...document.querySelector('.afx-toast-bottom-left').children], [a.element, b.element]);
    toast.defaultPosition = 'Bottom-Right';
    assert.equal(toast.info('c').position, 'bottom-right');
    assert.equal(document.querySelectorAll('.afx-toast-stack').length, 3);
});

test('arguments are validated before anything is added to the page', () => {
    const document = page();
    assert.throws(() => toast.info(42), TypeError);
    assert.throws(() => toast.info('x', 5), TypeError);
    assert.throws(() => toast.show('x', null, 'fatal'), RangeError);
    for (const duration of [-1, NaN, Infinity, '500', 2 ** 31]) assert.throws(() => toast.info('x', null, duration), RangeError);
    assert.throws(() => toast.info('x', null, 0, 'middle'), RangeError);
    assert.throws(() => { toast.defaultPosition = 'centre'; }, RangeError);
    assert.equal(document.querySelector('.afx-toast-host'), null);
    assert.equal(toast.show('x', undefined, undefined, undefined, undefined).severity, 'info');
});

test('Shown is raised, live regions announce once, and dispose cleans up', async () => {
    const document = page();
    const shown = [];
    toast.Shown.Subscribe((sender, args) => shown.push(args.Toast));
    const polite = toast.info('Hello', 'Greeting');
    const loud = toast.error('Broken');
    assert.deepEqual(shown, [polite, loud]);
    await wait(150);
    assert.equal(document.querySelector('.afx-toast-live[role=status]').textContent, 'Greeting. Hello');
    assert.equal(document.querySelector('.afx-toast-live[role=alert]').textContent, 'Broken');
    toast.dispose();
    assert.equal(await polite.closed, 'programmatic');
    assert.equal(document.querySelector('.afx-toast-host'), null);
    assert.equal(toast.activeCount, 0);
    assert.equal(toast.Shown.Count, 0);
    toast.info('Again');
    assert.equal(document.querySelectorAll('.afx-toast-host').length, 1);
});

test('toast.document sends toasts to another document, such as a frame\'s top window', async () => {
    const own = page();
    const other = new Window().document;
    toast.info('Here');
    assert.equal(own.querySelectorAll('.afx-toast').length, 1);
    toast.document = other;
    assert.equal(own.querySelector('.afx-toast-host'), null, 'changing the document removes open toasts');
    const handle = toast.warning('There');
    assert.equal(handle.element.ownerDocument, other);
    assert.equal(other.querySelectorAll('body > .afx-toast-host .afx-toast').length, 1);
    assert.ok(other.querySelector('style[data-affinity-styles]'));
    assert.throws(() => { toast.document = {}; }, TypeError);
    toast.document = null;
    assert.equal(await handle.closed, 'programmatic');
    assert.equal(toast.document, own);
    other.defaultView.happyDOM.abort();
});
