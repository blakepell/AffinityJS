import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { dialog } from '../src/affinity.js';

let window;
function page() {
    window = new Window();
    globalThis.document = window.document;
    return window.document;
}
afterEach(() => {
    dialog.document = null;
    window?.happyDOM.abort();
    delete globalThis.document;
});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('confirm resolves true from the confirm button, and the dialog is removed', async () => {
    const document = page();
    const answer = dialog.confirm('Discard the changes you made?');
    const element = document.querySelector('dialog.afx-dialog');
    assert.ok(element);
    assert.equal(element.getAttribute('role'), 'alertdialog');
    assert.equal(element.querySelector('.afx-dialog-title'), null);
    assert.equal(element.getAttribute('aria-labelledby'), element.querySelector('.afx-dialog-message').id);
    assert.equal(element.querySelector('.afx-dialog-confirm').textContent, 'OK');
    assert.equal(element.querySelector('.afx-dialog-cancel').textContent, 'Cancel');
    assert.equal(document.activeElement, element.querySelector('.afx-dialog-confirm'));
    element.querySelector('.afx-dialog-confirm').click();
    assert.equal(await answer, true);
    await wait(200);
    assert.equal(document.querySelector('dialog.afx-dialog'), null);
});

test('confirm resolves false from cancel and from Escape', async () => {
    const document = page();
    const first = dialog.confirm('One?');
    document.querySelector('.afx-dialog-cancel').click();
    assert.equal(await first, false);
    await wait(200);

    const second = dialog.confirm('Two?');
    const element = document.querySelector('dialog.afx-dialog');
    const cancel = new window.Event('cancel', { cancelable: true });
    element.dispatchEvent(cancel);
    assert.equal(cancel.defaultPrevented, true);
    assert.equal(await second, false);
});

test('a danger confirm has a title, custom text, focuses cancel and never parses HTML', async () => {
    const document = page();
    const answer = dialog.confirm('<b>All</b> of it.', { title: 'Delete this role?', confirmText: 'Delete', cancelText: 'Keep', danger: true });
    const element = document.querySelector('dialog.afx-dialog');
    assert.ok(element.classList.contains('afx-dialog-danger'));
    assert.equal(element.querySelector('.afx-dialog-title').textContent, 'Delete this role?');
    assert.equal(element.getAttribute('aria-describedby'), element.querySelector('.afx-dialog-message').id);
    assert.equal(element.querySelector('.afx-dialog-message').textContent, '<b>All</b> of it.');
    assert.equal(element.querySelector('b'), null);
    assert.equal(element.querySelector('.afx-dialog-confirm').textContent, 'Delete');
    assert.equal(document.activeElement, element.querySelector('.afx-dialog-cancel'));
    assert.ok(document.querySelector('style[data-affinity-styles]'));
    element.querySelector('.afx-dialog-confirm').click();
    element.querySelector('.afx-dialog-cancel').click();
    assert.equal(await answer, true);
});
