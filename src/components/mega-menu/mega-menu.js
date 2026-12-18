/*
 * Mega menu and mega menu item: a navigation bar whose top-level entries open wide panels of links
 * in one to three columns, with the area the user is in underlined in the accent colour.
 */
import { App, Component, Event } from '../../core.js';
import { installStyles } from '../shared/styles.js';

let sequence = 0;
const text = value => value == null ? '' : String(value);
const isObject = value => value !== null && typeof value === 'object';
/** A value given directly, or as a function of the item. */
const resolve = (value, item) => typeof value === 'function' ? value(item) : value;
/** An image URL as a quoted CSS string, for `url(...)`. */
const cssUrl = url => '"' + String(url).replace(/[\\"]/g, '\\$&').replace(/[\r\n]/g, ' ') + '"';
/** Icons with a slash, colon or dot are image URLs; anything else is a class list for an icon font. */
const isImage = icon => /[/:.]/.test(icon);
const clampColumns = value => Math.min(3, Math.max(1, Math.round(Number(value)) || 1));

/**
 * Whether a link's href is the page `current` names. Paths are compared without a trailing slash
 * or `index.html`, and the query string is ignored; a hash in the href must match too, so
 * hash-routed links (`#/forms/combobox`) work. A bare `#` never matches.
 */
export function isSamePage(href, current, base) {
    href = text(href).trim();
    current = text(current).trim();
    if (!href || href === '#' || !current) return false;
    try {
        const a = new URL(href, base), b = new URL(current, base);
        if (a.origin !== b.origin) return false;
        const path = p => p.replace(/\/index\.html?$/i, '/').replace(/\/+$/, '') || '/';
        if (path(a.pathname) !== path(b.pathname)) return false;
        return !a.hash || a.hash === '#' || a.hash === b.hash;
    } catch { return href === current; }
}

/**
 * Whether `current` is in the area named by `match`: a comma-separated list of prefixes, tested
 * against the current address as given and against its path, ending on a whole segment, so
 * `/forms` matches `/forms` and `/forms/combobox` but not `/formsets`.
 */
export function isInArea(match, current, base) {
    current = text(current).trim();
    if (!current) return false;
    let path = '';
    try { path = new URL(current, base).pathname; } catch { /* not a URL: test the text only */ }
    const starts = (value, prefix) => value.startsWith(prefix) && (value.length === prefix.length || prefix.endsWith('/') || '/?#'.includes(value[prefix.length]));
    return text(match).split(',').map(prefix => prefix.trim()).filter(Boolean)
        .some(prefix => starts(current, prefix) || (path && starts(path, prefix)));
}

/**
 * The entries of one panel, from data: hidden items removed, empty groups and stray separators
 * and headings dropped. Each entry is `{ Key, Kind, ... }` with Kind 'link', 'command', 'header',
 * 'separator' or 'group' (a heading over its own links).
 */
export function panelEntries(items, prefix = 'e') {
    const entries = [];
    (Array.isArray(items) ? items : []).forEach((item, index) => {
        const key = prefix + index;
        if (item == null) return;
        if (item === '-' || item.Separator) { entries.push({ Key: key, Kind: 'separator' }); return; }
        if (!isObject(item)) { entries.push(link(key, { Text: String(item) })); return; }
        if (resolve(item.Hidden, item)) return;
        if (item.Header != null) { entries.push({ Key: key, Kind: 'header', Text: text(resolve(item.Header, item)) }); return; }
        if (Array.isArray(item.Items)) {
            const children = panelEntries(item.Items, key + '-').filter(child => child.Kind === 'link' || child.Kind === 'command');
            if (children.length) entries.push({ Key: key, Kind: 'group', Text: text(resolve(item.Text, item)), Children: children, Item: item });
            return;
        }
        entries.push(link(key, item));
    });
    // A heading needs something under it before the next heading, separator or the end.
    const kept = entries.filter((entry, i) => entry.Kind !== 'header' || ['link', 'command'].includes(entries[i + 1]?.Kind));
    const tidy = [];
    for (const entry of kept) {
        if (entry.Kind === 'separator' && (!tidy.length || tidy.at(-1).Kind === 'separator')) continue;
        tidy.push(entry);
    }
    while (tidy.at(-1)?.Kind === 'separator') tidy.pop();
    return tidy;
}

function link(key, item) {
    const disabled = !!resolve(item.Disabled, item);
    const url = text(resolve(item.Url, item));
    const target = item.Target || null;
    const icon = text(item.Icon).trim();
    return {
        Key: key, Kind: url ? 'link' : 'command', Item: item,
        Text: text(resolve(item.Text, item)), Description: text(resolve(item.Description, item)),
        Badge: text(resolve(item.Badge, item)), Href: url && !disabled ? url : null, Target: target,
        Rel: target === '_blank' ? 'noopener noreferrer' : null, IsDisabled: disabled, AriaDisabled: disabled ? 'true' : null,
        IconStyle: icon && isImage(icon) ? `--afx-icon: url(${cssUrl(icon)})` : null,
        IconClass: icon && !isImage(icon) ? icon : null
    };
}

const chevron = `<svg class="afx-mega-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// No whitespace inside the icon wrapper, so :empty hides it when there is no icon.
const topContent = `<span class="afx-mega-icon" aria-hidden="true"><slot name="icon"><span x-if="IconStyle" class="afx-mega-icon-image" style="{{IconStyle}}"></span><i x-if="IconClass" class="{{IconClass}}"></i></slot></span><span class="afx-mega-label">{{Text}}</span>`;
const linkContent = name => `<span class="afx-mega-link-icon" aria-hidden="true" x-if="${name}.IconStyle || ${name}.IconClass"><span x-if="${name}.IconStyle" class="afx-mega-icon-image" style="{{${name}.IconStyle}}"></span><i x-if="${name}.IconClass" class="{{${name}.IconClass}}"></i></span><span class="afx-mega-link-text"><span class="afx-mega-link-label">{{${name}.Text}}<span class="afx-mega-badge" x-if="${name}.Badge">{{${name}.Badge}}</span></span><span class="afx-mega-description" x-if="${name}.Description">{{${name}.Description}}</span></span>`;
const linkMarkup = name => `<a class="afx-mega-link" x-if="${name}.Kind == 'link' || (${name}.Kind == 'command' && ${name}.IsDisabled)" href="{{${name}.Href}}" target="{{${name}.Href ? ${name}.Target : null}}" rel="{{${name}.Rel}}" aria-disabled="{{${name}.AriaDisabled}}" @click="_Choose(${name}, $event)">${linkContent(name)}</a><button type="button" class="afx-mega-link" x-if="${name}.Kind == 'command' && !${name}.IsDisabled" @click="_Choose(${name}, $event)">${linkContent(name)}</button>`;

/**
 * One top-level entry of a `<mega-menu>`: a button that opens a panel of links, or a plain link
 * when it has a `url` and nothing in its panel.
 *
 *     <mega-menu-item label="Forms" icon="/icons/forms.svg" columns="2" match="/forms">
 *         <h6>Inputs</h6>
 *         <a href="/forms/elements">Form elements</a>
 *         <a href="/forms/mask">Input mask <span class="afx-mega-badge">New</span></a>
 *         <hr>
 *         <a href="/forms/layout">Form layouts</a>
 *     </mega-menu-item>
 *
 * - `Label` is the text on the bar. `Icon` is an image URL, drawn in the text colour, or a class
 *   list for an icon font such as `ti ti-forms`. `slot="icon"` takes an inline SVG instead. Without
 *   one, there is no icon.
 * - The markup between the tags is the panel: links, buttons, headings (`h1`–`h6`), `<hr>`
 *   separators and `<div class="afx-mega-group">` blocks that keep a heading with its links. Or
 *   give `Items` in the data form the menu's `Items` uses.
 * - `Columns` is 1, 2 or 3; blank uses the menu's. Links fill each column down, then across.
 * - `Url` makes an item with an empty panel a link. Either way the item is underlined while the
 *   current page is its `Url`, or one of its links, or in its `Match` area (prefixes, comma-separated).
 * - `Name` is the key the menu's `Area` uses. `Accent` overrides the menu's colour for this item.
 */
export class MegaMenuItem extends Component {
    static Inputs = {
        Label: { Type: String },
        Icon: { Type: String },
        Url: { Type: String },
        Target: { Type: String },
        Name: { Type: String },
        Match: { Type: String },
        Accent: { Type: String },
        Columns: { Type: Number },
        Items: { Type: Array },
        Source: { Type: Object }
    };

    Label = '';
    Icon = '';
    Url = '';
    Target = '';
    Name = '';
    Match = '';
    Accent = '';
    /** 1 to 3. Blank (0) uses the menu's `Columns`. */
    Columns = 0;
    /** The panel's entries as data. See `<mega-menu>`. */
    Items = [];
    /** The data this item was made from, when the menu draws it from its `Items`. */
    Source = null;

    #owner = null;
    #id = 'afx-mega-' + ++sequence;
    #active = false;
    #slotted = false;

    get Id() { return this.#id; }
    /** The `<mega-menu>` this item belongs to, or null. */
    get Owner() { return this.#owner; }
    get Text() { return this.Label || text(this.Source?.Text ?? this.Source?.Label); }
    get IconValue() { return (this.Icon || text(this.Source?.Icon)).trim(); }
    get IconStyle() { const icon = this.IconValue; return icon && isImage(icon) ? `--afx-icon: url(${cssUrl(icon)})` : null; }
    get IconClass() { const icon = this.IconValue; return icon && !isImage(icon) ? icon : null; }
    get Href() { return this.Url || text(this.Source?.Url); }
    get LinkTarget() { return this.Target || this.Source?.Target || null; }
    /** The name the menu's `Area` matches: `Name`, or else the label. */
    get Key() { return this.Name || text(this.Source?.Name) || this.Text; }
    get Area() { return this.Match || text(this.Source?.Match); }
    get Entries() { return panelEntries(this.Items?.length ? this.Items : this.Source?.Items); }
    get ColumnCount() { return clampColumns(this.Columns || this.Source?.Columns || this.#owner?.Columns || 1); }
    get HasPanel() { return this.#slotted || this.Entries.length > 0; }
    /** An item with a URL and an empty panel is a plain link. */
    get IsLink() { return !this.HasPanel && !!this.Href; }
    get IsOpen() { return !!this.#owner && this.#owner.OpenItem === this; }
    /** True while the current page is in this item's area. */
    get IsActive() { return this.#active; }
    get Classes() { return 'afx-mega-item' + (this.#active ? ' afx-mega-active' : '') + (this.IsOpen ? ' afx-mega-open' : ''); }
    get ItemStyle() { const accent = this.Accent || text(this.Source?.Accent); return accent ? `--afx-mega-item-accent: ${accent}` : null; }

    Template = `<div class="{{Classes}}" style="{{ItemStyle}}" @focusout="_FocusOut($event)">`
        + `<a x-if="IsLink" class="afx-mega-top" href="{{Href}}" target="{{LinkTarget}}" title="{{Owner?.IconsOnly ? Text : null}}" aria-current="{{IsActive ? 'page' : null}}" @click="_TopClick($event)" @keydown="_TopKey($event)">${topContent}</a>`
        + `<button x-else type="button" class="afx-mega-top" id="{{Id}}-button" title="{{Owner?.IconsOnly ? Text : null}}" aria-expanded="{{String(IsOpen)}}" aria-controls="{{Id}}-panel" @click="_Toggle()" @keydown="_TopKey($event)">${topContent}${chevron}</button>`
        + `<div class="afx-mega-panel {{IsOpen ? 'afx-mega-panel-open' : ''}}" id="{{Id}}-panel" popover="manual" hidden="{{IsLink}}" @keydown="_PanelKey($event)" @click="_PanelClick($event)">`
        + `<div class="afx-mega-content" style="--afx-mega-columns: {{ColumnCount}}">`
        + `<div class="afx-mega-entry afx-mega-entry-{{entry.Kind}}" x-for="entry of Entries" x-key="entry.Key">`
        + `<div class="afx-mega-header" x-if="entry.Kind == 'header'">{{entry.Text}}</div>`
        + `<div class="afx-mega-separator" role="separator" x-if="entry.Kind == 'separator'"></div>`
        + linkMarkup('entry')
        + `<div class="afx-mega-group" role="group" aria-label="{{entry.Text}}" x-if="entry.Kind == 'group'"><div class="afx-mega-header" aria-hidden="true">{{entry.Text}}</div><div class="afx-mega-entry" x-for="child of entry.Children" x-key="child.Key">${linkMarkup('child')}</div></div>`
        + `</div><slot></slot></div></div></div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.Element.setAttribute('role', 'listitem');
            this._Decorate();
        });
    }

    /** Open this item's panel. */
    Open(focus = 'none') { this.#owner?.Open(this, focus); }
    Close(focus = false) { if (this.IsOpen) this.#owner.Close(focus); }

    /** Called by the menu that finds this item in its list. */
    _Attach(owner) {
        if (this.#owner === owner) return;
        this.#owner = owner;
        this.Invalidate();
    }

    /** The trigger on the bar: the button, or the link. */
    _Top() { return this.Element?.querySelector('.afx-mega-top'); }
    _Panel() { return this.Element?.querySelector('.afx-mega-panel'); }
    /** The links and buttons in the panel, in order, for the arrow keys. */
    _Links() { return [...(this._Panel()?.querySelectorAll('a[href], button:not(:disabled), [aria-disabled=true]') ?? [])]; }

    /** Give markup between the tags the panel's classes, and note whether there is any. */
    _Decorate() {
        const content = this.Element?.querySelector('.afx-mega-content');
        if (!content) return;
        const own = node => !node.closest('.afx-mega-entry');
        for (const node of content.querySelectorAll('a, button')) if (own(node)) {
            node.classList.add('afx-mega-link');
            if (node.localName === 'button' && !node.hasAttribute('type')) node.setAttribute('type', 'button');
        }
        for (const node of content.querySelectorAll('hr')) if (own(node)) { node.classList.add('afx-mega-separator'); node.setAttribute('role', 'separator'); }
        for (const node of content.querySelectorAll('h1, h2, h3, h4, h5, h6')) if (own(node)) node.classList.add('afx-mega-header');
        const slotted = [...content.children].some(own);
        if (slotted !== this.#slotted) { this.#slotted = slotted; this.Invalidate(); }
    }

    /**
     * Mark the panel's link to the current page with aria-current, and work out whether the
     * current page is in this item's area. Called by the menu.
     */
    _Refresh(current, area, base) {
        this._Decorate();
        let found = false;
        for (const anchor of this._Panel()?.querySelectorAll('a[href]') ?? []) {
            const match = isSamePage(anchor.getAttribute('href'), current, base);
            found ||= match;
            if (match) anchor.setAttribute('aria-current', 'page');
            else if (anchor.getAttribute('aria-current') === 'page') anchor.removeAttribute('aria-current');
        }
        const active = area ? area === this.Key
            : found || isSamePage(this.Href, current, base) || isInArea(this.Area, current, base);
        if (active !== this.#active) { this.#active = active; this.Invalidate(); }
        const hidden = !this.HasPanel && !this.Href;
        if (this.Element && this.Element.hidden !== hidden) this.Element.hidden = hidden;
    }

    /** Put the open panel under the bar, lined up with this item, and keep it on screen. */
    _Place() {
        const panel = this._Panel();
        const top = this._Top();
        const view = this.Element?.ownerDocument.defaultView;
        if (!panel || !top || !view) return;
        panel.style.left = panel.style.top = panel.style.maxHeight = '';
        if (!this.IsOpen || this.#owner.IsCollapsed) return;
        const margin = 8;
        const anchor = top.getBoundingClientRect();
        const bar = this.#owner._BarRect() ?? anchor;
        const size = panel.getBoundingClientRect();
        const rtl = view.getComputedStyle(top).direction === 'rtl';
        const left = rtl ? anchor.right - size.width : anchor.left;
        panel.style.left = Math.max(margin, Math.min(left, view.innerWidth - size.width - margin)) + 'px';
        panel.style.top = bar.bottom + 'px';
        panel.style.maxHeight = Math.max(160, view.innerHeight - bar.bottom - margin) + 'px';
    }

    _Toggle() { if (this.IsOpen) this.#owner.Close(); else this.#owner?.Open(this, 'none'); }

    _TopClick(event) { this.#owner?._Navigate(this, { Item: this.Source, Text: this.Text, Href: this.Href, Top: this, Event: event }); }

    _TopKey(event) {
        const owner = this.#owner;
        if (!owner) return;
        const horizontal = !owner.IsCollapsed;
        const rtl = this.Element.ownerDocument.defaultView?.getComputedStyle(this.Element).direction === 'rtl';
        const next = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : null;
        const previous = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : null;
        if (event.key === next || event.key === previous) {
            event.preventDefault();
            owner._MoveTop(this, event.key === next ? 1 : -1);
        } else if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            owner._MoveTop(this, event.key === 'Home' ? 'first' : 'last');
        } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !this.IsLink) {
            event.preventDefault();
            owner.Open(this, event.key === 'ArrowDown' ? 'first' : 'last');
        } else if (event.key === 'Escape' && this.IsOpen) {
            event.preventDefault();
            event.stopPropagation();
            owner.Close(true);
        }
    }

    _PanelKey(event) {
        const links = this._Links();
        const index = links.indexOf(event.target.closest?.('.afx-mega-link'));
        const focus = i => links[(i + links.length) % links.length]?.focus();
        switch (event.key) {
            case 'ArrowDown': event.preventDefault(); focus(index < 0 ? 0 : index + 1); return;
            case 'ArrowUp': event.preventDefault(); focus(index < 0 ? -1 : index - 1); return;
            case 'Home': event.preventDefault(); focus(0); return;
            case 'End': event.preventDefault(); focus(-1); return;
            case 'Escape': event.preventDefault(); event.stopPropagation(); this.#owner?.Close(true); return;
        }
    }

    /** A link written in data. Runs before the panel's own click handler, which closes the panel. */
    _Choose(entry, event) {
        if (entry.IsDisabled) { event.preventDefault(); return; }
        const args = { Item: entry.Item, Text: entry.Text, Href: entry.Href, Command: entry.Item?.Command ?? null, Top: this, Event: event };
        if (typeof entry.Item?.Action === 'function') entry.Item.Action(args);
        this.#owner?._Navigate(this, args);
    }

    // The click came from inside the panel: report a link written in markup, then close.
    _PanelClick(event) {
        const node = event.target.closest?.('.afx-mega-link');
        if (!node) return;
        if (node.getAttribute('aria-disabled') === 'true') { event.preventDefault(); return; }
        if (!node.closest('.afx-mega-entry')) {
            this.#owner?._Navigate(this, { Item: null, Text: node.textContent.trim(), Href: node.getAttribute('href'), Command: node.dataset?.command ?? null, Top: this, Event: event });
        }
        this.#owner?.Close();
    }

    _FocusOut(event) {
        const next = event.relatedTarget;
        if (this.IsOpen && next && !this.Element.contains(next)) this.#owner.Close();
    }
}

/**
 * A navigation bar of `<mega-menu-item>`s whose panels hold links in one to three columns,
 * like the top menu of an admin template.
 *
 *     <mega-menu current="{{Path}}" accent="#066fd1" aria-label="Main" @item-click="Go($args)">
 *         <a slot="start" href="/">Acme</a>
 *         <mega-menu-item label="Home" url="/"></mega-menu-item>
 *         <mega-menu-item label="Forms" columns="2">...links...</mega-menu-item>
 *         <span slot="end">...</span>
 *     </mega-menu>
 *
 *     <mega-menu items="{{Menu}}" current="{{Path}}"></mega-menu>
 *
 * In data form each entry of `Items` is a top-level item:
 *
 *   { Text: 'Forms', Icon: 'forms.svg', Columns: 2, Match: '/forms', Name: 'forms', Url, Accent,
 *     Items: [ panel entries ] }
 *
 * and each panel entry is one of:
 *
 *   { Text: 'Combobox', Url: '/forms/combobox', Badge: 'New', Description, Icon, Target }
 *   { Text: 'Sign out', Command: 'sign-out' }  or  { Text, Action: args => … }   a command
 *   { Text: 'Authentication', Items: [ links ] }  a heading kept together with its links
 *   { Header: 'Inputs' }   a heading;   '-' or { Separator: true }   a line
 *
 * Any entry may have `Hidden` and `Disabled`, as values or functions of the item. A top-level item
 * whose panel ends up empty and that has no `Url` is not shown, so a server can send down only what
 * the user may open. Items written in markup come after the data ones.
 *
 * - `Current` is the address of the current page. Blank uses the browser's address. A top-level
 *   item is underlined in the accent colour while the current page is one of its links, its `Url`
 *   or in its `Match` area, and that link gets `aria-current="page"`.
 * - `Area` names the active item's key outright (its `name`, else its label), for a server that
 *   knows the section without the menu listing every page.
 * - `Columns` (1–3) is the default for items that do not set their own.
 * - `Accent` colours the underline and the current link. Blank uses `--afx-mega-accent`, then
 *   `--afx-accent`.
 * - `OpenOnHover` opens panels when the pointer rests on an item, as well as on click.
 * - When the items do not fit, the labels are dropped if every item has an icon, and then the
 *   bar collapses behind a menu button with the panels opening in place. `CollapseWidth` (pixels)
 *   collapses it below that width whatever fits.
 * - `slot="start"` (a brand) and `slot="end"` (search, a user menu) sit at either end of the bar.
 */
export class MegaMenu extends Component {
    static Inputs = {
        Items: { Type: Array },
        Current: { Type: String },
        Area: { Type: String },
        Accent: { Type: String },
        Columns: { Type: Number },
        AriaLabel: { Type: String },
        OpenOnHover: { Type: Boolean },
        CollapseWidth: { Type: Number }
    };

    /** Raised with `{ Item, Text, Href, Command, Top, Event }` when a link is chosen. `Event.preventDefault()` stops the browser following it. */
    ItemClick = new Event();
    /** Raised with `{ Item, IsOpen }` after a panel opens or closes. */
    OpenChanged = new Event();

    /** Top-level items as data. See the class description. */
    Items = [];
    Accent = '';
    AriaLabel = '';
    OpenOnHover = false;
    CollapseWidth = 0;

    #current = '';
    #area = '';
    #columns = 1;
    #items = [];
    #open = null;
    #mode = 'full';
    #expanded = false;
    #loaded = false;
    #queued = false;
    #hover = 0;
    #width = -1;
    #id = 'afx-megamenu-' + ++sequence;
    #outside = event => { if (!this.Element?.contains(event.target)) this.Close(); };
    #escape = event => {
        if (event.key !== 'Escape' || !this.#open) return;
        const inside = this.Element.contains(this.Element.ownerDocument.activeElement);
        this.Close(inside);
    };
    #reposition = () => this.#open?._Place();
    #location = () => { if (!this.#current) this.#schedule(); };

    /** The current page's address. Blank uses the browser's. */
    get Current() { return this.#current; }
    set Current(value) { value = text(value); if (value !== this.#current) { this.#current = value; this.#schedule(); } }
    /** The key of the active top-level item, overriding the address. */
    get Area() { return this.#area; }
    set Area(value) { value = text(value); if (value !== this.#area) { this.#area = value; this.#schedule(); } }
    /** The default number of columns in a panel, 1 to 3. */
    get Columns() { return this.#columns; }
    set Columns(value) { this.#columns = clampColumns(value); for (const item of this.#items) item.Invalidate(); }

    get Id() { return this.#id; }
    /** The `<mega-menu-item>` components on the bar, in order. */
    get MenuItems() { return [...this.#items]; }
    /** The item whose panel is open, or null. */
    get OpenItem() { return this.#open; }
    /** The item the current page is in, or null. */
    get ActiveItem() { return this.#items.find(item => item.IsActive) ?? null; }
    /** True while the bar is collapsed behind its menu button. */
    get IsCollapsed() { return this.#mode === 'collapsed'; }
    get IsExpanded() { return this.#expanded; }
    /** True while the bar shows only the items' icons, for want of room. */
    get IconsOnly() { return this.#mode === 'icons'; }

    /** The data items that are shown: hidden ones removed, and ones with nothing to open or follow. */
    get TopItems() {
        return (Array.isArray(this.Items) ? this.Items : []).map((item, index) => ({ item, index }))
            .filter(({ item }) => isObject(item) && !resolve(item.Hidden, item) && (item.Url || panelEntries(item.Items).length))
            .map(({ item, index }) => ({ Key: index + ':' + text(item.Name ?? item.Text), Item: item }));
    }

    get Classes() { return `afx-mega afx-mega-${this.#mode}` + (this.#expanded ? ' afx-mega-expanded' : ''); }
    get Style() { const accent = text(this.Accent).trim(); return accent ? `--afx-mega-accent: ${accent}` : null; }

    Template = `<nav class="{{Classes}}" style="{{Style}}" aria-label="{{AriaLabel || null}}"><div class="afx-mega-bar">`
        + `<div class="afx-mega-start"><slot name="start"></slot></div>`
        + `<div class="afx-mega-list" id="{{Id}}-list" role="list" @pointerover="_Hover($event)" @pointerout="_Leave($event)">`
        + `<mega-menu-item x-for="top of TopItems" x-key="top.Key" source="{{top.Item}}"></mega-menu-item><slot></slot></div>`
        + `<div class="afx-mega-end"><slot name="end"></slot></div>`
        + `<button type="button" class="afx-mega-toggle" aria-expanded="{{String(IsExpanded)}}" aria-controls="{{Id}}-list" aria-label="{{AriaLabel ? AriaLabel + ' menu' : 'Menu'}}" @click="_ToggleList()"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>`
        + `</div></nav>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            const document = this.Element.ownerDocument;
            const view = document.defaultView;
            installStyles(document);
            this.#loaded = true;
            this.#sync();
            const Observer = view?.MutationObserver;
            if (Observer) {
                // Items come and go with x-for and x-if, and links change inside the panels.
                const observer = new Observer(() => { this.#sync(); this.#schedule(); });
                observer.observe(this.Element.querySelector('.afx-mega-list'), { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
                this.RegisterCleanup(() => observer.disconnect());
            }
            if (view?.ResizeObserver) {
                const resize = new view.ResizeObserver(() => this.#fit(false));
                resize.observe(this.Element);
                this.RegisterCleanup(() => resize.disconnect());
            }
            view?.addEventListener('popstate', this.#location);
            view?.addEventListener('hashchange', this.#location);
            document.fonts?.ready?.then(() => this.#fit());
            this.RegisterCleanup(() => {
                view?.removeEventListener('popstate', this.#location);
                view?.removeEventListener('hashchange', this.#location);
                this.#listen(false);
                clearTimeout(this.#hover);
                for (const item of this.#items) item._Attach(null);
                this.#items = [];
            });
            this.#refresh();
            this.#fit();
        });
    }

    /**
     * Open an item's panel, given as a `<mega-menu-item>`, its position or its key. `focus` is
     * 'first' or 'last' to move to a link in it, or 'none'.
     */
    Open(item, focus = 'none') {
        const target = this.#resolve(item);
        if (!target || target.IsLink) return false;
        if (this.#open !== target) {
            const previous = this.#open;
            if (previous) this.#hide(previous);
            this.#open = target;
            for (const other of this.#items) other.Invalidate();
            this.Invalidate();
            this.Flush();
            for (const other of this.#items) other.Flush();
            this.#show(target);
            this.#listen(true);
            if (previous) this.OpenChanged.Raise(this, { Item: previous, IsOpen: false });
            this.OpenChanged.Raise(this, { Item: target, IsOpen: true });
        }
        const links = target._Links();
        if (focus === 'first') links[0]?.focus();
        else if (focus === 'last') links.at(-1)?.focus();
        return true;
    }

    /** Close the open panel, optionally returning focus to its item. */
    Close(focus = false) {
        const item = this.#open;
        if (!item) return;
        this.#open = null;
        this.#listen(false);
        this.#hide(item);
        item.Invalidate();
        item.Flush();
        if (focus) item._Top()?.focus();
        this.OpenChanged.Raise(this, { Item: item, IsOpen: false });
    }

    /** Recheck which item is active and which links are current, after the page changes some other way. */
    Refresh() { this.#refresh(); }

    _BarRect() { return this.Element?.querySelector('.afx-mega-bar')?.getBoundingClientRect() ?? null; }

    _ToggleList() {
        this.#expanded = !this.#expanded;
        if (!this.#expanded) this.Close();
        this.Invalidate();
    }

    // A link was chosen: tell the page, then fold a collapsed bar away.
    _Navigate(item, args) {
        this.ItemClick.Raise(this, args);
        if (this.IsCollapsed && this.#expanded) { this.#expanded = false; this.Invalidate(); }
        this.Close();
    }

    _MoveTop(item, step) {
        const items = this.#items.filter(other => !other.Element.hidden);
        const index = items.indexOf(item);
        const next = step === 'first' ? items[0] : step === 'last' ? items.at(-1) : items[(index + step + items.length) % items.length];
        if (!next || next === item) return;
        if (this.#open && this.#open !== item) this.Close();
        if (this.#open && !next.IsLink) this.Open(next);
        else if (this.#open) this.Close();
        next._Top()?.focus();
    }

    _Hover(event) {
        if (!this.OpenOnHover || this.IsCollapsed || event.pointerType === 'touch') return;
        const item = this.#items.find(other => other.Element.contains(event.target));
        clearTimeout(this.#hover);
        if (!item || item === this.#open) return;
        this.#hover = setTimeout(() => { if (item.IsLink) this.Close(); else this.Open(item); }, this.#open ? 0 : 120);
    }

    _Leave(event) {
        if (!this.OpenOnHover || this.IsCollapsed || event.pointerType === 'touch') return;
        const next = event.relatedTarget;
        if (next && this.#items.some(item => item.Element.contains(next))) return;
        clearTimeout(this.#hover);
        this.#hover = setTimeout(() => this.Close(), 250);
    }

    #resolve(item) {
        if (item instanceof MegaMenuItem) return this.#items.includes(item) ? item : null;
        if (typeof item === 'number') return this.#items[item] ?? null;
        return this.#items.find(other => other.Key === text(item)) ?? null;
    }

    #show(item) {
        const panel = item._Panel();
        if (!panel) return;
        if (!this.IsCollapsed) {
            try { if (typeof panel.showPopover === 'function' && !panel.matches(':popover-open')) panel.showPopover(); }
            catch { /* popovers unsupported: the panel is position: fixed instead */ }
        }
        item._Place();
    }

    #hide(item) {
        const panel = item._Panel();
        try { if (panel?.matches(':popover-open')) panel.hidePopover(); } catch { /* already hidden */ }
    }

    #listen(enabled) {
        const document = this.Element?.ownerDocument;
        const view = document?.defaultView;
        const method = enabled ? 'addEventListener' : 'removeEventListener';
        document?.[method]('pointerdown', this.#outside, true);
        document?.[method]('keydown', this.#escape);
        document?.[method]('scroll', this.#reposition, true);
        view?.[method]('resize', this.#reposition);
    }

    // Follow the items in the list, as they come, go and change.
    #sync() {
        const list = this.Element?.querySelector('.afx-mega-list');
        if (!list) return;
        const items = [...list.children].map(element => App.GetInstance(element)).filter(item => item instanceof MegaMenuItem);
        if (items.length === this.#items.length && items.every((item, i) => item === this.#items[i])) return;
        for (const item of this.#items) if (!items.includes(item)) item._Attach(null);
        for (const item of items) item._Attach(this);
        if (this.#open && !items.includes(this.#open)) { this.#open = null; this.#listen(false); }
        this.#items = items;
        this.#schedule();
        queueMicrotask(() => this.#fit());
    }

    #schedule() {
        if (!this.#loaded || this.#queued) return;
        this.#queued = true;
        queueMicrotask(() => { this.#queued = false; this.#refresh(); });
    }

    #refresh() {
        if (!this.#loaded || !this.Element) return;
        const document = this.Element.ownerDocument;
        const current = this.#current || document.location?.href || '';
        for (const item of this.#items) item._Refresh(current, this.#area, document.baseURI);
    }

    /**
     * Show the labels if everything fits, else just the icons if every item has one, else collapse
     * behind the menu button. Each layout is tried and measured before the frame is painted.
     */
    #fit(force = true) {
        const nav = this.Element?.querySelector('.afx-mega');
        const list = nav?.querySelector('.afx-mega-list');
        if (!nav || !list) return;
        const width = this.Element.getBoundingClientRect().width;
        // A resize that only changes the height, such as the collapsed list opening, changes nothing here.
        if (!force && width === this.#width) return;
        this.#width = width;
        const set = mode => { nav.classList.remove('afx-mega-full', 'afx-mega-icons', 'afx-mega-collapsed'); nav.classList.add('afx-mega-' + mode); };
        const overflows = () => list.scrollWidth > list.clientWidth + 1;
        const visible = this.#items.filter(item => !item.Element.hidden);
        const iconic = visible.length > 0 && visible.every(item => item.Element.querySelector('.afx-mega-icon:not(:empty)'));
        let mode = 'collapsed';
        if (!width) mode = this.#mode;
        else if (!(this.CollapseWidth > 0 && width < this.CollapseWidth)) {
            set('full');
            if (!overflows()) mode = 'full';
            else if (iconic) { set('icons'); if (!overflows()) mode = 'icons'; }
        }
        set(mode);
        if (mode === this.#mode) return;
        const wasCollapsed = this.IsCollapsed;
        this.#mode = mode;
        if (this.IsCollapsed !== wasCollapsed) { this.Close(); this.#expanded = false; }
        this.Invalidate();
        this.Flush();
        for (const item of this.#items) item.Invalidate();
    }
}
