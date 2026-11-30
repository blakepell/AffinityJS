import { Component, Event } from '../../core.js';
import { Messages, message } from '../shared/field.js';
import { installStyles } from '../shared/styles.js';

let sequence = 0;
const isObject = value => value !== null && typeof value === 'object';
/** A value that may be given directly or as a function of the data and the item. */
const resolve = (value, data, item) => typeof value === 'function' ? value(data, item) : value;
/** An image URL as a quoted CSS string, for `url(...)`. */
const cssUrl = url => '"' + String(url).replace(/[\\"]/g, '\\$&').replace(/[\r\n]/g, ' ') + '"';
const read = (data, path) => path.split('.').reduce((value, key) => value == null ? undefined : value[key], data);

/**
 * Fill a URL template from an object: each `{Name}` or `{Address.City}` is replaced by
 * that property of `data`, URL-encoded. A missing property becomes an empty string.
 *
 *     formatUrl('/people/{Id}/edit?team={Team.Name}', { Id: 7, Team: { Name: 'R&D' } })
 *     // '/people/7/edit?team=R%26D'
 */
export function formatUrl(template, data) {
    return String(template ?? '').replace(/\{([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\}/g, (match, path) => {
        const value = read(data, path);
        return value == null ? '' : encodeURIComponent(String(value));
    });
}

/**
 * A button that opens a menu of links and commands, with separators and headings
 * between groups of them.
 *
 *     <dropdown-button label="Actions" items="{{Actions}}" data="{{person}}"
 *         @item-click="Run($args.Command, $args.Data)"></dropdown-button>
 *
 * Each entry in `Items` is one of:
 *
 *   { Text: 'Edit', Url: '/people/{Id}/edit' }    a link, filled in from `Data`
 *   { Text: 'Archive', Action: (data, args) => … } a command that runs a function
 *   { Text: 'Email', Command: 'email' }           a command handled through ItemClick
 *   { Separator: true }  or  '-'                   a line between groups
 *   { Header: 'Danger zone' }                      a small heading over a group
 *
 * Items may also have `Icon` (an image URL drawn in the text colour), `Target`
 * (such as '_blank'), `Danger` (red text), and `Disabled` / `Hidden`. `Text`, `Url`,
 * `Disabled` and `Hidden` may be functions of `(data, item)`, so one list of actions
 * can be shared by every row of a table. Leading, trailing and repeated separators are
 * dropped after hidden items are removed.
 *
 * Links and buttons can also be written between the tags. They are compiled in the
 * caller's scope, so they can use its loop variables and methods; `<hr>` is a separator.
 *
 *     <dropdown-button label="Actions">
 *         <a href="/people/{{person.Id}}">Open</a>
 *         <hr>
 *         <button @click="Remove(person)">Remove</button>
 *     </dropdown-button>
 *
 * Without a `label` the button shows a "more" icon, for tight spaces such as table rows.
 */
export class DropdownButton extends Component {
    static Inputs = {
        Items: { Type: Array }, Data: {},
        Variant: { Type: String, Validate: value => ['default', 'primary', 'subtle'].includes(value) },
        Align: { Type: String, Validate: value => value === 'start' || value === 'end' }
    };

    /** The text on the button. Empty shows a "more" icon instead. */
    Label = '';
    /** The accessible name of the button, when it differs from `Label` or there is no label. */
    AriaLabel = '';
    /** The menu entries. See the class description. */
    Items = [];
    /** The object that `Url` templates are filled from and that actions receive, such as a table row. */
    Data = null;
    /** 'default', 'primary' (filled with the accent colour) or 'subtle' (no border until hovered). */
    Variant = 'default';
    /** Which edge of the button the menu lines up with: 'start' or 'end'. */
    Align = 'start';
    ShowChevron = true;
    IsEnabled = true;

    /** Raised with `{ Item, Data, Command, Href, Event }` when an entry is chosen. `Event.preventDefault()` stops a link. */
    ItemClick = new Event();
    /** Raised with `{ IsOpen }` after the menu opens or closes. */
    OpenChanged = new Event();

    #id = 'afx-dropdown-' + ++sequence;
    #open = false;
    #typed = '';
    #typedAt = 0;
    #outside = event => { if (!this.Element.contains(event.target)) this.Close(); };
    #reposition = () => this.#place();

    Template = `
    <button type="button" class="afx-menu-button afx-menu-{{Variant}} {{Label ? '' : 'afx-menu-icon-only'}} {{IsOpen ? 'afx-open' : ''}}"
        id="{{Id}}-button" aria-haspopup="menu" aria-expanded="{{IsOpen}}" aria-controls="{{Id}}-menu" aria-label="{{ButtonLabel}}"
        disabled="{{!IsEnabled}}" @click="_Toggle()" @keydown="_ButtonKey($event)">
        <svg class="afx-menu-more" x-if="!Label" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="3.25" r="1.35" fill="currentColor"/><circle cx="8" cy="8" r="1.35" fill="currentColor"/><circle cx="8" cy="12.75" r="1.35" fill="currentColor"/></svg>
        <span class="afx-menu-label" x-if="Label">{{Label}}</span>
        <svg class="afx-menu-chevron" x-if="Label && ShowChevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    <div class="afx-menu {{IsOpen ? 'afx-menu-open' : ''}} {{HasIcons ? 'afx-menu-iconic' : ''}}" id="{{Id}}-menu" role="menu" aria-labelledby="{{Id}}-button"
        tabindex="-1" popover="manual" @keydown="_MenuKey($event)" @click="_MenuClick($event)" @pointerover="_Hover($event)" @focusout="_FocusOut($event)">
        <div class="afx-menu-entry" role="none" x-for="entry of Entries" x-key="entry.Key">
            <a class="afx-menu-item {{entry.Danger ? 'afx-menu-danger' : ''}}" role="menuitem" tabindex="-1" x-if="entry.Kind == 'link'"
                href="{{entry.Href}}" target="{{entry.Target}}" rel="{{entry.Rel}}" aria-disabled="{{entry.AriaDisabled}}" @click="_Choose(entry, $event)">
                <span class="afx-menu-item-icon" aria-hidden="true" style="{{entry.Icon}}"></span><span class="afx-menu-item-text">{{entry.Text}}</span>
            </a>
            <button type="button" class="afx-menu-item {{entry.Danger ? 'afx-menu-danger' : ''}}" role="menuitem" tabindex="-1" x-if="entry.Kind == 'command'"
                aria-disabled="{{entry.AriaDisabled}}" @click="_Choose(entry, $event)">
                <span class="afx-menu-item-icon" aria-hidden="true" style="{{entry.Icon}}"></span><span class="afx-menu-item-text">{{entry.Text}}</span>
            </button>
            <div class="afx-menu-separator" role="separator" x-if="entry.Kind == 'separator'"></div>
            <div class="afx-menu-header" role="presentation" x-if="entry.Kind == 'header'">{{entry.Text}}</div>
        </div>
        <slot></slot>
    </div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.Element.classList.add('afx', 'afx-dropdown');
            this.#decorate();
            this.RegisterCleanup(() => this.#listen(false));
        });
    }

    get Id() { return this.#id; }
    get IsOpen() { return this.#open; }
    get ButtonLabel() { return this.AriaLabel || (this.Label ? null : message(Messages.MoreActions)); }
    get HasIcons() { return this.Entries.some(entry => entry.Icon); }

    /** The entries on display: hidden items removed, URLs filled in, and stray separators dropped. */
    get Entries() {
        const data = this.Data;
        const entries = [];
        (this.Items ?? []).forEach((item, index) => {
            if (item == null) return;
            if (item === '-' || item.Separator) {
                if (entries.length && entries.at(-1).Kind !== 'separator') entries.push({ Key: index, Kind: 'separator' });
                return;
            }
            if (!isObject(item)) {
                entries.push(this.#entry(index, { Text: String(item) }, data));
                return;
            }
            if (resolve(item.Hidden, data, item)) return;
            if (item.Header != null) {
                entries.push({ Key: index, Kind: 'header', Text: String(resolve(item.Header, data, item) ?? '') });
                return;
            }
            entries.push(this.#entry(index, item, data));
        });
        while (entries.length && entries.at(-1).Kind === 'separator') entries.pop();
        return entries;
    }

    #entry(index, item, data) {
        const disabled = !!resolve(item.Disabled, data, item);
        const url = resolve(item.Url, data, item);
        const href = url == null || url === '' || disabled ? null : typeof item.Url === 'function' ? String(url) : formatUrl(url, data);
        const target = item.Target || null;
        return {
            Key: index, Kind: url != null && url !== '' ? 'link' : 'command', Item: item,
            Text: String(resolve(item.Text, data, item) ?? ''), Href: href, Target: target,
            Rel: target === '_blank' ? 'noopener noreferrer' : null,
            AriaDisabled: disabled ? 'true' : null, IsDisabled: disabled, Danger: !!item.Danger,
            Icon: item.Icon ? `--afx-icon: url(${cssUrl(item.Icon)});` : ''
        };
    }

    /** Open the menu. `focus` is 'first', 'last' or 'none'. */
    Open(focus = 'first') {
        if (this.#open || !this.IsEnabled || !this.Element) return;
        this.#open = true;
        this.Invalidate();
        this.Flush();
        this.#decorate();
        const menu = this.#menu();
        try { if (typeof menu.showPopover === 'function' && !menu.matches(':popover-open')) menu.showPopover(); }
        catch { /* not connected, or popovers unsupported: the menu is position: fixed instead */ }
        this.#place();
        this.#listen(true);
        const items = this.#items();
        if (focus === 'first') (items[0] ?? menu).focus();
        else if (focus === 'last') (items.at(-1) ?? menu).focus();
        this.OpenChanged.Raise(this, { IsOpen: true });
    }

    /** Close the menu, optionally returning focus to the button. */
    Close(focus = false) {
        if (!this.#open) return;
        this.#open = false;
        this.#listen(false);
        const menu = this.#menu();
        try { if (menu?.matches(':popover-open')) menu.hidePopover(); } catch { /* already hidden */ }
        this.Invalidate();
        this.Flush();
        if (focus) this.Focus();
        this.OpenChanged.Raise(this, { IsOpen: false });
    }

    Toggle() { if (this.#open) this.Close(true); else this.Open(); }

    Focus() { this.Element?.querySelector('.afx-menu-button')?.focus(); }

    #menu() { return this.Element?.querySelector('.afx-menu'); }
    #button() { return this.Element?.querySelector('.afx-menu-button'); }
    #items() { return [...(this.#menu()?.querySelectorAll('[role=menuitem]') ?? [])]; }
    #disabled(item) { return item.getAttribute('aria-disabled') === 'true' || item.disabled; }

    /** Give links, buttons and rules written between the tags the roles of menu entries. */
    #decorate() {
        const menu = this.#menu();
        if (!menu) return;
        for (const node of menu.querySelectorAll(':scope > a, :scope > button, :scope > hr')) {
            if (node.localName === 'hr') {
                node.setAttribute('role', 'separator');
                node.classList.add('afx-menu-separator');
                continue;
            }
            node.setAttribute('role', 'menuitem');
            node.setAttribute('tabindex', '-1');
            node.classList.add('afx-menu-item');
            if (node.localName === 'button' && !node.hasAttribute('type')) node.setAttribute('type', 'button');
        }
    }

    /** Put the menu under the button, or over it when there is more room above, and keep it on screen. */
    #place() {
        const menu = this.#menu();
        const button = this.#button();
        const view = this.Element?.ownerDocument.defaultView;
        if (!this.#open || !menu || !button || !view) return;
        const anchor = button.getBoundingClientRect();
        if (anchor.bottom < 0 || anchor.top > view.innerHeight) { this.Close(); return; }
        const margin = 8, gap = 4;
        menu.style.maxHeight = '';
        menu.style.minWidth = anchor.width + 'px';
        const size = menu.getBoundingClientRect();
        const below = view.innerHeight - anchor.bottom - gap - margin;
        const above = anchor.top - gap - margin;
        const up = size.height > below && above > below;
        const room = up ? above : below;
        if (size.height > room) menu.style.maxHeight = Math.max(room, 96) + 'px';
        const height = Math.min(size.height, Math.max(room, 96));
        const rtl = view.getComputedStyle(button).direction === 'rtl';
        const end = (this.Align === 'end') !== rtl;
        const left = end ? anchor.right - size.width : anchor.left;
        menu.style.left = Math.max(margin, Math.min(left, view.innerWidth - size.width - margin)) + 'px';
        menu.style.top = (up ? anchor.top - gap - height : anchor.bottom + gap) + 'px';
        menu.classList.toggle('afx-menu-up', up);
    }

    #listen(enabled) {
        const document = this.Element?.ownerDocument;
        const view = document?.defaultView;
        const method = enabled ? 'addEventListener' : 'removeEventListener';
        document?.[method]('pointerdown', this.#outside, true);
        document?.[method]('scroll', this.#reposition, true);
        view?.[method]('resize', this.#reposition);
    }

    /** Move focus by `step` entries, wrapping, or to the 'first' / 'last'. Disabled entries are stops too, as menus expect. */
    #move(current, step) {
        const items = this.#items();
        if (!items.length) return;
        const index = items.indexOf(current);
        const next = step === 'first' ? 0 : step === 'last' ? items.length - 1
            : index < 0 ? (step > 0 ? 0 : items.length - 1)
            : (index + step + items.length) % items.length;
        items[next].focus();
    }

    /** Jump to the next entry whose text starts with what has been typed. */
    #typeAhead(current, key) {
        const now = Date.now();
        this.#typed = (now - this.#typedAt < 600 ? this.#typed : '') + key.toLowerCase();
        this.#typedAt = now;
        const items = this.#items().filter(item => !this.#disabled(item));
        const start = Math.max(0, items.indexOf(current) + (this.#typed.length === 1 ? 1 : 0));
        const ordered = [...items.slice(start), ...items.slice(0, start)];
        ordered.find(item => item.textContent.trim().toLowerCase().startsWith(this.#typed))?.focus();
    }

    _Toggle() { this.Toggle(); }

    _ButtonKey(event) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (this.#open) this.#move(null, event.key === 'ArrowDown' ? 'first' : 'last');
            else this.Open(event.key === 'ArrowDown' ? 'first' : 'last');
        } else if (event.key === 'Escape' && this.#open) {
            event.preventDefault();
            event.stopPropagation();
            this.Close(true);
        }
    }

    _MenuKey(event) {
        const current = event.target.closest?.('[role=menuitem]') ?? null;
        switch (event.key) {
            case 'ArrowDown': event.preventDefault(); this.#move(current, 1); return;
            case 'ArrowUp': event.preventDefault(); this.#move(current, -1); return;
            case 'Home': event.preventDefault(); this.#move(current, 'first'); return;
            case 'End': event.preventDefault(); this.#move(current, 'last'); return;
            case 'Escape': event.preventDefault(); event.stopPropagation(); this.Close(true); return;
            case 'Tab': this.Close(); return;
            case ' ':
                // Space activates buttons natively; links only respond to Enter.
                if (current?.localName === 'a') { event.preventDefault(); current.click(); }
                return;
        }
        if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) this.#typeAhead(current, event.key);
    }

    /** Runs before the menu's own click handler, which closes it. */
    _Choose(entry, event) {
        if (entry.IsDisabled) return;
        const item = entry.Item;
        const args = { Item: item, Data: this.Data, Command: item.Command ?? null, Href: entry.Href, Event: event };
        const result = typeof item.Action === 'function' ? item.Action(this.Data, args) : undefined;
        this.ItemClick.Raise(this, args);
        return result;
    }

    // The click bubbled here, so it came from inside the menu. Do not check that the entry is still
    // in the menu: an action that changes the data re-renders between listeners and may remove it.
    _MenuClick(event) {
        const item = event.target.closest?.('[role=menuitem]');
        if (!item) return;
        if (this.#disabled(item)) { event.preventDefault(); return; }
        this.Close(true);
    }

    _Hover(event) {
        const item = event.target.closest?.('[role=menuitem]');
        if (item && !this.#disabled(item) && event.pointerType !== 'touch') item.focus({ preventScroll: true });
    }

    _FocusOut(event) {
        const next = event.relatedTarget;
        if (this.#open && next && !this.Element.contains(next)) this.Close();
    }
}
