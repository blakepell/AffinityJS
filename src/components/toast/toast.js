import { Event } from '../../events.js';
import { installStyles } from '../shared/styles.js';

const severities = ['success', 'info', 'warning', 'error'];
const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const longestDelay = 2147483647; // setTimeout's limit, about 24.8 days

// Stroke icons on a 16 × 16 grid, drawn in the severity's accent colour.
const circle = 'M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z';
const icons = {
    success: [circle, 'M5.25 8.25l1.75 1.75l3.75-4'],
    info: [circle, 'M8 7.25v4', 'M8 4.75h.01'],
    warning: ['M8 1.75l6.5 12h-13Z', 'M8 6.25v3.25', 'M8 11.5h.01'],
    error: [circle, 'M5.75 5.75l4.5 4.5', 'M10.25 5.75l-4.5 4.5'],
    close: ['M3 3l10 10', 'M13 3L3 13']
};

const entranceMs = 180;
const exitMs = 150;

/**
 * Toast notifications: small dark cards stacked in a corner of the viewport.
 *
 *     import { toast } from './src/affinity.js';
 *
 *     toast.info('This is a test');                       // stays until closed
 *     toast.error('Object reference not set.', 'NullException');
 *     toast.success('Saved.', 'Done', 4000);              // closes itself after 4 seconds
 *     toast.warning('Reconnecting…', null, 0, 'bottom-left');
 *
 * Every method takes the message first and an optional title second, then the duration and
 * the corner. A duration of 0 (or none) keeps the toast until its close button is pressed;
 * a positive number of milliseconds closes it after that long, and such a toast has no close
 * button. The corner is `top-left`, `top-right`, `bottom-left` or `bottom-right`, and defaults
 * to `toast.defaultPosition` (`top-right`).
 *
 * Each call returns a handle: `dismiss()` closes the toast and `closed` is a promise for the
 * reason it closed (`timeout`, `closed-by-user` or `programmatic`).
 */
class ToastManager {
    /** Raised with `{ Toast }` after a toast is added to the page. */
    Shown = new Event();
    /** Raised when the last open toast has been removed. */
    AllDismissed = new Event();

    #defaultPosition = 'top-right';
    #target = null;
    #document = null;
    #host = null;
    #stacks = new Map();
    #polite = null;
    #assertive = null;
    #observer = null;
    #active = new Map(); // handle -> internal record

    /** The number of toasts on the page, including any still fading out. */
    get activeCount() { return this.#active.size; }

    /** The corner used when a call does not name one. */
    get defaultPosition() { return this.#defaultPosition; }
    set defaultPosition(value) { this.#defaultPosition = readPosition(value, 'defaultPosition'); }

    /**
     * The document toasts are shown in. Defaults to the current page's document. A page that runs
     * inside a same-origin frame can set `window.top.document` to show its toasts in the corners of
     * the whole browser window instead of the frame. Changing it removes any open toasts.
     */
    get document() { return this.#target ?? globalThis.document ?? null; }
    set document(value) {
        if (value != null && (typeof value.createElement !== 'function' || !value.documentElement)) throw new TypeError('toast.document must be a Document, or null for the current page.');
        if ((value ?? null) !== this.#target) this.#teardown();
        this.#target = value ?? null;
    }

    success(message, title, duration, position) { return this.show(message, title, 'success', duration, position); }
    info(message, title, duration, position) { return this.show(message, title, 'info', duration, position); }
    warning(message, title, duration, position) { return this.show(message, title, 'warning', duration, position); }
    error(message, title, duration, position) { return this.show(message, title, 'error', duration, position); }

    /** Show a toast. Every argument after the message is optional; pass `null` or `undefined` to skip one. */
    show(message, title = null, severity = 'info', duration = 0, position = undefined) {
        if (typeof message !== 'string') throw new TypeError('A toast message must be a string.');
        if (title != null && typeof title !== 'string') throw new TypeError('A toast title must be a string, null or undefined.');
        const kind = String(severity ?? 'info').toLowerCase();
        if (!severities.includes(kind)) throw new RangeError(`Unknown toast severity "${severity}". Use ${severities.join(', ')}.`);
        const delay = readDuration(duration);
        const corner = position == null ? this.#defaultPosition : readPosition(position, 'position');
        const document = this.document;
        if (!document?.body) throw new Error('Toasts need a document with a body.');

        this.#prepare(document);
        return this.#open(document, message, title?.trim() ? title : '', kind, delay, corner);
    }

    /** Close every open toast. */
    dismissAll() {
        for (const handle of [...this.#active.keys()]) handle.dismiss();
    }

    /**
     * Remove every toast at once, without animation, and release the host element, timers and
     * observers. Outstanding `closed` promises resolve with `programmatic`. Subscriptions to
     * `Shown` and `AllDismissed` are cleared. The next toast creates a fresh host.
     */
    dispose() {
        this.#teardown();
        this.Shown.Clear();
        this.AllDismissed.Clear();
    }

    #teardown() {
        for (const record of [...this.#active.values()]) record.finish('programmatic', true);
        this.#observer?.disconnect();
        this.#host?.remove();
        this.#observer = this.#host = this.#polite = this.#assertive = this.#document = null;
        this.#stacks.clear();
    }

    // Create the shared host once per document; it holds the four corner stacks and two live regions.
    #prepare(document) {
        if (this.#document !== document || !this.#host) this.#teardown();
        if (!this.#host) {
            installStyles(document);
            this.#document = document;
            const host = this.#host = document.createElement('div');
            host.className = 'afx-toast-host';
            host.setAttribute('data-affinity-toasts', '');
            // A manual popover sits in the browser's top layer: it is placed against the window
            // even when the page gives <html> or <body> a transform, filter or containment, and it
            // paints above every z-index. It never closes itself on Escape or outside clicks.
            if (typeof host.showPopover === 'function') host.setAttribute('popover', 'manual');
            this.#polite = liveRegion(document, 'status', 'polite');
            this.#assertive = liveRegion(document, 'alert', 'assertive');
            host.append(this.#polite, this.#assertive);
            // A modal <dialog> makes the rest of the page inert and paints over it, whatever its
            // z-index. Keep the host inside the topmost open modal dialog so toasts stay visible
            // and clickable, and move it back when the dialog closes.
            const Observer = document.defaultView?.MutationObserver ?? globalThis.MutationObserver;
            if (Observer) {
                this.#observer = new Observer(() => this.#attach());
                this.#observer.observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true });
            }
        }
        this.#attach();
    }

    #attach() {
        const document = this.#document, host = this.#host;
        if (!document || !host) return;
        let container = document.body;
        for (const dialog of document.querySelectorAll('dialog[open]')) {
            try { if (dialog.matches(':modal')) container = dialog; } catch { /* :modal unsupported */ }
        }
        if (host.parentNode !== container) container.append(host);
        // Moving a popover hides it, and a dialog or popover opened later paints above it:
        // show it again so it is the topmost layer.
        if (host.hasAttribute('popover')) {
            try {
                if (!host.matches(':popover-open')) host.showPopover();
                else if (!host.contains(document.activeElement) && othersInTopLayer(document, host)) {
                    host.hidePopover();
                    host.showPopover();
                }
            } catch { /* not in a document, or popovers unsupported */ }
        }
    }

    #stack(corner) {
        let stack = this.#stacks.get(corner);
        if (!stack) {
            stack = this.#document.createElement('div');
            stack.className = 'afx-toast-stack afx-toast-' + corner;
            this.#host.append(stack);
            this.#stacks.set(corner, stack);
        }
        return stack;
    }

    #open(document, message, title, severity, duration, position) {
        const controller = new AbortController();
        const signal = controller.signal;
        const timers = new Set();
        const later = (callback, ms) => { const id = setTimeout(() => { timers.delete(id); callback(); }, ms); timers.add(id); return id; };
        let state = 'open', previousFocus = null, entrance = [], resolveClosed;
        const closed = new Promise(resolve => resolveClosed = resolve);

        // Card: accent bar | icon | title and message | close button (persistent toasts only).
        const card = document.createElement('div');
        card.className = 'afx-toast afx-toast-' + severity;
        const accent = document.createElement('span');
        accent.className = 'afx-toast-accent';
        const text = document.createElement('div');
        text.className = 'afx-toast-text';
        if (title) {
            const heading = document.createElement('div');
            heading.className = 'afx-toast-title';
            heading.textContent = title;
            text.append(heading);
        }
        const body = document.createElement('div');
        body.className = 'afx-toast-message';
        body.textContent = message;
        text.append(body);
        card.append(accent, svgIcon(document, icons[severity], 'afx-toast-icon'), text);

        let close = null;
        if (!duration) {
            close = document.createElement('button');
            close.type = 'button';
            close.className = 'afx-toast-close';
            close.setAttribute('aria-label', 'Close notification');
            close.append(svgIcon(document, icons.close));
            close.addEventListener('click', () => dismiss('closed-by-user'), { signal });
            card.append(close);
        }
        // Remember where focus came from, so it can go back there if the close button disappears.
        card.addEventListener('focusin', event => {
            if (!card.contains(event.relatedTarget)) previousFocus = event.relatedTarget;
        }, { signal });

        const restoreFocus = () => {
            if (!card.contains(document.activeElement)) return;
            const target = previousFocus;
            if (target?.isConnected && !target.disabled && !target.closest?.('[inert]') && typeof target.focus === 'function') target.focus({ preventScroll: true });
            else document.activeElement?.blur?.();
        };

        const dismiss = reason => {
            if (state !== 'open') return;
            state = 'closing';
            for (const id of timers) clearTimeout(id);
            timers.clear();
            restoreFocus();
            card.classList.add('afx-toast-exiting');
            if (close) close.tabIndex = -1;
            const view = document.defaultView;
            const opacity = view?.getComputedStyle ? view.getComputedStyle(card).opacity || '1' : '1';
            cancelAll(entrance);
            entrance = [];
            play(document, card, [{ opacity }, { opacity: 0 }], { duration: exitMs, easing: 'ease-in', fill: 'forwards' })
                .then(() => record.finish(reason));
        };

        const handle = Object.freeze({ message, title, severity, duration, position, element: card, closed, dismiss: () => dismiss('programmatic') });

        const record = {
            dismiss,
            finish: (reason, immediate = false) => {
                if (state === 'closed') return;
                if (immediate) restoreFocus();
                state = 'closed';
                for (const id of timers) clearTimeout(id);
                timers.clear();
                cancelAll(entrance);
                controller.abort();
                card.remove();
                announcement.remove();
                this.#active.delete(handle);
                resolveClosed(reason);
                if (!immediate && this.#active.size === 0) this.AllDismissed.Raise(this, {});
            }
        };

        // Newest nearest the corner: top stacks grow downwards, bottom stacks upwards.
        const stack = this.#stack(position);
        if (position.startsWith('top')) stack.prepend(card);
        else stack.append(card);
        this.#active.set(handle, record);

        // One announcement per toast, added to a live region that already exists so it is read.
        const announcement = document.createElement('div');
        announcement.textContent = title ? title + '. ' + message : message;
        const region = severity === 'warning' || severity === 'error' ? this.#assertive : this.#polite;
        later(() => region.append(announcement), 100);

        entrance = animate(document, card, [
            [{ opacity: 0 }, { opacity: 1 }], { duration: entranceMs, easing: 'linear' }
        ], [
            [{ transform: 'translateY(12px)' }, { transform: 'none' }], { duration: entranceMs, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' }
        ]);
        if (duration) later(() => dismiss('timeout'), duration);
        this.Shown.Raise(this, { Toast: handle });
        return handle;
    }
}

function othersInTopLayer(document, host) {
    try { return [...document.querySelectorAll(':popover-open, dialog:modal')].some(element => element !== host); }
    catch { return false; }
}

function readDuration(value) {
    if (value == null || value === 0) return 0;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > longestDelay) {
        throw new RangeError(`A toast duration must be 0 (stay open) or a number of milliseconds up to ${longestDelay}.`);
    }
    return value;
}

function readPosition(value, name) {
    const corner = String(value ?? '').toLowerCase();
    if (!positions.includes(corner)) throw new RangeError(`Unknown toast ${name} "${value}". Use ${positions.join(', ')}.`);
    return corner;
}

function liveRegion(document, role, politeness) {
    const region = document.createElement('div');
    region.className = 'afx-toast-live';
    region.setAttribute('role', role);
    region.setAttribute('aria-live', politeness);
    region.setAttribute('aria-atomic', 'false');
    return region;
}

function svgIcon(document, paths, className) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [name, value] of Object.entries({ viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) {
        svg.setAttribute(name, value);
    }
    if (className) svg.setAttribute('class', className);
    for (const d of paths) {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', d);
        svg.append(path);
    }
    return svg;
}

const reducedMotion = document => {
    try { return !!document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
    catch { return false; }
};

// Start Web Animations; returns them so they can be cancelled. Nothing runs when motion is reduced.
function animate(document, element, ...definitions) {
    if (reducedMotion(document) || typeof element.animate !== 'function') return [];
    const started = [];
    for (const [frames, options] of definitions) {
        try {
            const animation = element.animate(frames, options);
            // A cancelled animation rejects `finished`; nothing else waits on it, so keep that quiet.
            Promise.resolve(animation.finished).catch(() => {});
            started.push(animation);
        } catch { /* unsupported keyframes */ }
    }
    return started;
}

function cancelAll(animations) {
    for (const animation of animations) {
        try { animation.cancel(); } catch { /* already gone */ }
    }
}

// Run one animation and settle when it finishes, is cancelled, or fails to report either.
function play(document, element, frames, options) {
    const [animation] = animate(document, element, [frames, options]);
    if (!animation) return Promise.resolve();
    return new Promise(resolve => {
        const fallback = setTimeout(resolve, options.duration + 100);
        const done = () => { clearTimeout(fallback); resolve(); };
        Promise.resolve(animation.finished).then(done, done);
    });
}

/** The page's toast notifications. See the class comment on ToastManager. */
export const toast = new ToastManager();
