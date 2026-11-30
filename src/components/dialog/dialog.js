import { Messages, message as localize } from '../shared/field.js';
import { installStyles } from '../shared/styles.js';

let sequence = 0;
const closeMs = 120;

// Stroke icons on a 16 × 16 grid, drawn in the dialog's accent colour.
const icons = {
    question: ['M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z', 'M6.25 6.25a1.75 1.75 0 1 1 2.6 1.53c-.5.28-.85.7-.85 1.27v.2', 'M8 11.5h.01'],
    warning: ['M8 1.75l6.5 12h-13Z', 'M8 6.25v3.25', 'M8 11.5h.01']
};

function icon(document, name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    for (const d of icons[name]) {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '1.5');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        svg.append(path);
    }
    return svg;
}

function element(document, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

/**
 * Modal dialogs that ask a question and answer with a promise, in place of the browser's
 * `window.confirm()`.
 *
 *     import { dialog } from './src/affinity.js';
 *
 *     if (await dialog.confirm('Discard the changes you made?')) close();
 *
 *     const yes = await dialog.confirm('The role and its members will be removed.', {
 *         title: 'Delete this role?', confirmText: 'Delete', danger: true
 *     });
 *
 * `confirm(message, options)` resolves `true` when the confirm button is pressed and `false`
 * when the dialog is cancelled: the cancel button, Escape, or a click on the backdrop. Text is
 * never parsed as HTML. The options are all optional:
 *
 *   title        a heading over the message. Without one the message is the heading.
 *   confirmText  the confirm button's text (default 'OK').
 *   cancelText   the cancel button's text (default 'Cancel').
 *   danger       true for a destructive action: a warning icon, a red confirm button, and the
 *                cancel button focused first so Enter does not destroy anything by accident.
 *
 * The dialog is a native modal `<dialog>` appended to the body, so it sits above drawers and
 * other dialogs, keeps focus inside itself, and returns focus to where it was when it closes.
 */
class DialogManager {
    /** The document dialogs are shown in. Defaults to the current page's document. */
    document = null;

    confirm(message, options = {}) {
        if (typeof message !== 'string') throw new TypeError('A dialog message must be a string.');
        const document = this.document ?? globalThis.document;
        if (!document?.body) throw new Error('Dialogs need a document with a body.');
        installStyles(document);

        const { title = '', confirmText, cancelText, danger = false } = options ?? {};
        const id = 'afx-dialog-' + ++sequence;
        const dialog = element(document, 'dialog', 'afx afx-dialog' + (danger ? ' afx-dialog-danger' : ''));
        dialog.id = id;
        dialog.setAttribute('role', 'alertdialog');
        dialog.setAttribute('aria-modal', 'true');

        const body = element(document, 'div', 'afx-dialog-body');
        const badge = element(document, 'span', 'afx-dialog-icon');
        badge.append(icon(document, danger ? 'warning' : 'question'));
        const text = element(document, 'div', 'afx-dialog-text');
        const heading = title?.trim() ? element(document, 'h2', 'afx-dialog-title', title) : null;
        const content = element(document, 'p', 'afx-dialog-message', message);
        content.id = id + '-message';
        if (heading) {
            heading.id = id + '-title';
            text.append(heading);
            dialog.setAttribute('aria-labelledby', heading.id);
            dialog.setAttribute('aria-describedby', content.id);
        } else {
            dialog.setAttribute('aria-labelledby', content.id);
        }
        text.append(content);
        body.append(badge, text);

        const footer = element(document, 'div', 'afx-dialog-footer');
        const cancel = element(document, 'button', 'afx-dialog-button afx-dialog-cancel', cancelText || localize(Messages.Cancel));
        const accept = element(document, 'button', 'afx-dialog-button afx-dialog-confirm', confirmText || localize(Messages.Confirm));
        cancel.type = accept.type = 'button';
        footer.append(cancel, accept);
        dialog.append(body, footer);

        const returnFocus = document.activeElement;
        document.body.append(dialog);
        try {
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
        } catch {
            dialog.setAttribute('open', '');
        }
        (danger ? cancel : accept).focus();

        return new Promise(resolve => {
            let settled = false;
            const finish = answer => {
                if (settled) return;
                settled = true;
                resolve(answer);
                dialog.classList.add('afx-dialog-closing');
                const view = document.defaultView;
                const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                const remove = () => {
                    try { if (dialog.open) dialog.close(); } catch { /* already closed */ }
                    dialog.remove();
                    if (returnFocus?.isConnected && typeof returnFocus.focus === 'function') returnFocus.focus({ preventScroll: true });
                };
                if (reduced || !view) remove();
                else view.setTimeout(remove, closeMs);
            };

            accept.addEventListener('click', () => finish(true));
            cancel.addEventListener('click', () => finish(false));
            // Escape raises cancel. The dialog closes through finish, after its animation.
            dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
            // The backdrop reports the dialog as the target, so only a point outside its box counts.
            dialog.addEventListener('pointerdown', event => {
                if (event.target !== dialog) return;
                const box = dialog.getBoundingClientRect();
                const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
                if (!inside) finish(false);
            });
        });
    }
}

export const dialog = new DialogManager();
