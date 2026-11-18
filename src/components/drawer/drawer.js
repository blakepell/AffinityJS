/*
 * Drawer: an AffinityJS port of the <wa-drawer> component from Web Awesome
 * (https://github.com/shoelace-style/webawesome), MIT licensed.
 * Copyright (c) Fonticons, Inc. (Web Awesome / Shoelace). The behaviour, the animations and
 * the shape of the API follow the original; the markup, events and styling are AffinityJS's.
 */
import { App, Component } from '../../core.js';
import { Event } from '../../events.js';
import { installStyles } from '../shared/styles.js';

const placements = ['top', 'end', 'bottom', 'start'];
const focusable = 'input:not([type=hidden]),textarea,select,button,a[href],[tabindex],[contenteditable]';
let sequence = 0;

// Escape closes only the most recently opened drawer, so stacked drawers close one at a time.
const dismissibles = [];
const isTop = key => dismissibles.at(-1) === key;
const unregister = key => { const index = dismissibles.lastIndexOf(key); if (index >= 0) dismissibles.splice(index, 1); };
const register = key => { unregister(key); dismissibles.push(key); };

// The page stops scrolling while any drawer is open. Each document counts its own locks.
const locks = new WeakMap();
function lockScrolling(document, owner) {
    const html = document.documentElement;
    let owners = locks.get(document);
    if (!owners) locks.set(document, owners = new Set());
    owners.add(owner);
    if (owners.size > 1 || html.classList.contains('afx-scroll-lock')) return;
    // Measured before the lock class hides the scrollbar. Reserve its width so nothing shifts.
    const view = document.defaultView;
    const width = view ? Math.abs(view.innerWidth - html.clientWidth) : 0;
    html.style.setProperty('--afx-scroll-lock-gutter', width < 2 ? 'auto' : 'stable');
    html.style.setProperty('--afx-scroll-lock-size', width + 'px');
    html.classList.add('afx-scroll-lock');
}
function unlockScrolling(document, owner) {
    const owners = locks.get(document);
    if (!owners?.delete(owner) || owners.size) return;
    const html = document.documentElement;
    html.classList.remove('afx-scroll-lock');
    html.style.removeProperty('--afx-scroll-lock-gutter');
    html.style.removeProperty('--afx-scroll-lock-size');
}

const nextFrame = view => view?.requestAnimationFrame ? new Promise(resolve => view.requestAnimationFrame(() => resolve())) : Promise.resolve();

// <button data-drawer="open some-id"> opens the drawer with that id. One listener per document.
const openers = new WeakSet();
function listenForOpeners(document) {
    if (openers.has(document)) return;
    openers.add(document);
    document.addEventListener('click', event => {
        const trigger = event.target?.closest?.('[data-drawer]');
        if (!trigger) return;
        const [command, id] = (trigger.getAttribute('data-drawer') || '').trim().split(/\s+/);
        if (command !== 'open' || !id) return;
        const element = document.getElementById(id);
        const drawer = element ? App.GetInstance(element) : null;
        if (drawer instanceof Drawer) drawer.Show();
        else console.warn(`A drawer with an ID of "${id}" could not be found in this document.`);
    });
}

/**
 * A panel that slides in from an edge of the window over the page, which stays dimmed and
 * inert behind it. Use it for menus, filters and secondary content.
 *
 *     <button @click="Filters = true">Filters</button>
 *     <drawer-panel label="Filters" x-model="Filters">
 *         <p>Anything goes here.</p>
 *         <button slot="footer" data-drawer="close">Close</button>
 *     </drawer-panel>
 *
 * - `Value` is whether the drawer is open, so `x-model` keeps a field in step with it however
 *   the drawer is closed (the close button, Escape, a click outside, `Hide()`). `open` in the
 *   markup opens it from the start. `open="{{Field}}"` alone is one-way: the drawer reads the
 *   field on every update and cannot write it back, so use `x-model` for anything the user can close.
 * - `Label` is the title in the header and the drawer's accessible name.
 * - `Placement` is the edge it slides in from: `end` (the default), `start`, `top` or `bottom`.
 *   `start` and `end` follow the page's direction, so they swap in a right-to-left page.
 * - `WithoutHeader` removes the header and its close button. `Label` still names the drawer.
 * - `LightDismiss` closes the drawer when the backdrop is clicked. Otherwise the drawer pulses.
 * - `CloseLabel` is the close button's accessible name.
 *
 * Slots: the default slot is the body; `slot="label"` replaces the title with markup,
 * `slot="header-actions"` adds buttons beside the close button, and `slot="footer"` is a
 * footer for the buttons. Any element inside with `data-drawer="close"` closes the drawer, and
 * any element on the page with `data-drawer="open the-id"` opens the drawer with that id.
 * An element with `autofocus` inside the drawer takes focus when it opens.
 *
 * Size it with `--afx-drawer-size` (a width for `start`/`end`, a height for `top`/`bottom`,
 * 25rem by default), and see the stylesheet for the spacing, backdrop and duration variables.
 */
export class Drawer extends Component {
    static Inputs = {
        Value: { Type: Boolean },
        Open: { Type: Boolean },
        Label: { Type: String },
        Placement: { Type: String, Validate: value => placements.includes(value) },
        WithoutHeader: { Type: Boolean },
        LightDismiss: { Type: Boolean },
        CloseLabel: { Type: String }
    };

    /** Raised with `{ Value }` whenever the drawer opens or starts to close. This is what `x-model` listens to. */
    ValueChanged = new Event();
    /**
     * Raised with `{ Cancel }` when the drawer is about to open. A handler that sets
     * `$args.Cancel = true` stops it. It must do so before it returns: an async handler is too late.
     */
    Showing = new Event();
    /** Raised after the drawer has opened and its animation has finished. */
    Shown = new Event();
    /**
     * Raised with `{ Source, Reason, Cancel }` when the drawer is asked to close. `Source` is the
     * element that asked: the close button, an element with `data-drawer="close"`, or the drawer
     * itself for Escape, a click outside and `Hide()`. `Reason` is `close-button`, `close-attribute`,
     * `escape`, `light-dismiss` or `programmatic`. A handler that sets `$args.Cancel = true`
     * keeps the drawer open (it pulses), before it returns. Use that only to protect against losing
     * work: closing is something the user expects to work.
     */
    Hiding = new Event();
    /** Raised after the drawer has closed and its animation has finished. */
    Hidden = new Event();

    Label = '';
    /** The edge the drawer slides in from: `end`, `start`, `top` or `bottom`. */
    Placement = 'end';
    /** Remove the header and its close button. */
    WithoutHeader = false;
    /** Close the drawer when the backdrop is clicked. */
    LightDismiss = false;
    CloseLabel = 'Close';

    #open = false;
    #phase = 'closed'; // closed | opening | open | closing
    #session = 0;
    #trigger = null;
    #dialog = null;
    #id = 'afx-drawer-' + ++sequence;

    /** Whether the drawer is open. Assigning it opens or closes the drawer, with its animation. */
    get Value() { return this.#open; }
    set Value(value) {
        if (!this.#dialog) { this.#open = !!value; return; }
        if (value) this.#show();
        else this.#hide(this.Element, 'programmatic');
    }
    get Open() { return this.Value; }
    set Open(value) { this.Value = value; }
    get IsOpen() { return this.Value; }

    get TitleId() { return this.#id + '-title'; }
    get LabelledBy() { return this.WithoutHeader ? null : this.TitleId; }
    get AriaLabel() { return this.WithoutHeader && this.Label ? this.Label : null; }

    // No whitespace inside the header actions and footer, so :empty can hide them when nothing is slotted in.
    Template = `<dialog class="afx-drawer" tabindex="-1" data-placement="{{Placement}}" aria-labelledby="{{LabelledBy}}" aria-label="{{AriaLabel}}" @cancel="_Cancel($event)" @click="_DialogClick($event)" @pointerdown="_PointerDown($event)">
    <div class="afx-drawer-header" x-if="!WithoutHeader">
        <h2 class="afx-drawer-title" id="{{TitleId}}"><slot name="label">{{Label}}</slot></h2>
        <div class="afx-drawer-actions"><slot name="header-actions"></slot><button type="button" class="afx-drawer-close" aria-label="{{CloseLabel}}" @click="_CloseClick($event)"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 3.5l9 9m0-9l-9 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>
    </div>
    <div class="afx-drawer-body"><slot></slot></div>
    <div class="afx-drawer-footer"><slot name="footer"></slot></div>
</dialog>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => this.#load());
    }

    /** Open the drawer. Resolves when it has finished opening, or at once if it was already open or a handler cancelled it. */
    Show() {
        if (!this.#dialog) { this.#open = true; return Promise.resolve(false); }
        return this.#show();
    }

    /** Close the drawer. Resolves when it has finished closing, or at once if it was already closed or a handler kept it open. */
    Hide() { return this.#hide(this.Element, 'programmatic'); }

    Toggle() { return this.#open ? this.Hide() : this.Show(); }

    _CloseClick(event) { this.#hide(event.currentTarget, 'close-button'); }

    _DialogClick(event) {
        const button = event.target?.closest?.('[data-drawer="close"]');
        if (!button) return;
        event.stopPropagation();
        this.#hide(button, 'close-attribute');
    }

    // Escape on a modal dialog raises cancel. Never let the browser close it: closing goes through #hide.
    _Cancel(event) {
        event.preventDefault();
        if (event.target === this.#dialog && this.#phase !== 'closing' && isTop(this)) this.#hide(this.Element, 'escape');
    }

    // The backdrop and the drawer's own scrollbar both report the dialog as the target, so only a
    // point outside its box counts as a click on the backdrop.
    _PointerDown(event) {
        const dialog = this.#dialog;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) return;
        if (this.LightDismiss) this.#hide(this.Element, 'light-dismiss');
        else if (this.#phase === 'open' || this.#phase === 'opening') this.#animate('pulse');
    }

    #load() {
        const document = this.Element.ownerDocument;
        installStyles(document);
        listenForOpeners(document);
        this.#dialog = [...this.Element.children].find(child => child.localName === 'dialog') ?? null;
        this.RegisterCleanup(() => this.#release());
        // Open from the start: no event, no animation.
        if (this.#open) {
            this.#trigger = document.activeElement;
            this.#present();
            this.#phase = 'open';
            this.#focusInside();
        }
    }

    #present() {
        const dialog = this.#dialog, document = this.Element.ownerDocument;
        register(this);
        document.addEventListener('keydown', this.#keydown);
        lockScrolling(document, this);
        if (!dialog.open) {
            try { dialog.showModal(); } catch { dialog.setAttribute('open', ''); }
        }
    }

    #keydown = event => {
        if (event.key !== 'Escape' || !this.#open || !isTop(this)) return;
        event.preventDefault();
        event.stopPropagation();
        this.#hide(this.Element, 'escape');
    };

    #stopListening() {
        this.Element?.ownerDocument.removeEventListener('keydown', this.#keydown);
        unregister(this);
    }

    async #show() {
        if (this.#phase === 'opening' || this.#phase === 'open') return false;
        const session = ++this.#session;
        if (this.#phase === 'closing') {
            // Asked to open again while closing: turn round and stay.
            this.#dialog.classList.remove('afx-drawer-hide');
            this.#open = true;
            this.#phase = 'opening';
            register(this);
            this.Element.ownerDocument.addEventListener('keydown', this.#keydown);
            this.ValueChanged.Raise(this, { Value: true });
            this.#phase = 'open';
            return true;
        }
        const args = { Cancel: false };
        this.Showing.Raise(this, args);
        if (args.Cancel) {
            this.ValueChanged.Raise(this, { Value: false });
            return false;
        }
        this.#open = true;
        this.#phase = 'opening';
        this.#trigger = this.Element.ownerDocument.activeElement;
        this.#present();
        this.ValueChanged.Raise(this, { Value: true });
        nextFrame(this.Element.ownerDocument.defaultView).then(() => {
            if (session === this.#session && this.#dialog?.open) this.#focusInside();
        });
        await this.#animate('show');
        if (session !== this.#session) return false;
        this.#phase = 'open';
        this.Shown.Raise(this, {});
        return true;
    }

    async #hide(source, reason) {
        if (this.#phase === 'closed' || this.#phase === 'closing' || !this.#dialog) return false;
        const args = { Source: source, Reason: reason, Cancel: false };
        this.Hiding.Raise(this, args);
        if (args.Cancel) {
            // Stay open, and put the bound field back if it was the one that asked.
            this.#animate('pulse');
            this.ValueChanged.Raise(this, { Value: true });
            return false;
        }
        const session = ++this.#session;
        this.#phase = 'closing';
        this.#open = false;
        this.#stopListening();
        this.ValueChanged.Raise(this, { Value: false });
        await this.#animate('hide');
        if (session !== this.#session) return false;
        this.#close();
        this.Hidden.Raise(this, {});
        return true;
    }

    #close() {
        const dialog = this.#dialog, document = this.Element.ownerDocument;
        this.#phase = 'closed';
        try { if (dialog.open) dialog.close(); } catch { /* not in the document any more */ }
        dialog.removeAttribute('open');
        unlockScrolling(document, this);
        // Hand focus back to whatever had it when the drawer opened.
        const trigger = this.#trigger;
        this.#trigger = null;
        if (trigger && trigger !== document.body && typeof trigger.focus === 'function') setTimeout(() => { if (trigger.isConnected) trigger.focus(); });
    }

    #release() {
        this.#session++;
        this.#stopListening();
        const dialog = this.#dialog;
        if (dialog) {
            unlockScrolling(dialog.ownerDocument, this);
            try { if (dialog.open) dialog.close(); } catch { /* already detached */ }
        }
        this.#phase = 'closed';
        this.#open = false;
    }

    // Focus an element marked autofocus (or the first control inside it, for a component such as a
    // text-box), otherwise the drawer itself so the first Tab starts at the top.
    #focusInside() {
        const marked = this.Element.querySelector('.afx-drawer-header [autofocus], .afx-drawer-body [autofocus], .afx-drawer-footer [autofocus]');
        const target = marked && (marked.matches(focusable) ? marked : marked.querySelector(focusable));
        (target ?? this.#dialog)?.focus?.();
    }

    // Run a CSS animation by adding its class, and wait for the animation to finish.
    async #animate(name) {
        const dialog = this.#dialog;
        if (!dialog) return;
        const className = 'afx-drawer-' + name;
        dialog.getAnimations?.(); // flush a previous removal so reusing the class starts afresh
        dialog.classList.add(className);
        await nextFrame(dialog.ownerDocument.defaultView);
        const running = (dialog.getAnimations?.() ?? [])
            .filter(animation => 'animationName' in animation && animation.effect?.getComputedTiming().endTime !== Infinity)
            .map(animation => animation.finished);
        await Promise.allSettled(running);
        dialog.classList.remove(className);
    }
}
