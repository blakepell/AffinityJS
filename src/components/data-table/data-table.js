import { App, Component, Event } from '../../core.js';
import { Messages, message } from '../shared/field.js';
import { installStyles } from '../shared/styles.js';
import { SearchBox } from '../search-box/search-box.js';
import { DropdownButton } from '../dropdown-button/dropdown-button.js';

// The filter is a <search-box> and row actions are a <dropdown-button>; registering the same class twice is harmless.
App.RegisterComponent('search-box', SearchBox);
App.RegisterComponent('dropdown-button', DropdownButton);

const isObject = value => value !== null && typeof value === 'object';
const text = value => value == null ? '' : isObject(value) ? JSON.stringify(value) : String(value);
const count = value => value.toLocaleString();
/** An image URL as a quoted CSS string, for `url(...)`. */
const cssUrl = url => '"' + String(url).replace(/[\\"]/g, '\\$&').replace(/[\r\n]/g, ' ') + '"';
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Empty values sort last; numbers by value; everything else as text, with "10" after "9". */
function compare(left, right) {
    const leftEmpty = left == null || left === '';
    const rightEmpty = right == null || right === '';
    if (leftEmpty || rightEmpty) return leftEmpty === rightEmpty ? 0 : leftEmpty ? 1 : -1;
    if (typeof left === 'number' && typeof right === 'number') return left - right;
    return collator.compare(text(left), text(right));
}

/**
 * A paged table over an array of objects, with a filter box, sortable headings and
 * rows that expand to show details fetched on demand.
 *
 *     <data-table items="{{Players}}" columns="{{Columns}}" headers="{{Headers}}" page-size="10"
 *         details-url="/api/players" details-key="Name" row-hover
 *         @on-row-click="Selected($args.Item)"></data-table>
 *
 * - `Columns` are the property names to show, in order; `Headers` are their headings.
 *   Without `Columns` every property of the first item is shown.
 * - `IconColumns` are columns whose values are image URLs (such as SVG data URLs), drawn
 *   as icons in the text color instead of as text. The filter does not search them.
 * - Typing in the filter keeps the rows containing the text in any column. Clicking a
 *   heading sorts by it; clicking again reverses the order. Both return to page 1.
 * - With `DetailsUrl`, clicking a row expands it and requests
 *   `GET {DetailsUrl}?{DetailsKey}={row[DetailsKey]}` the first time. The answer is shown
 *   under the row and passed to `OnRowExpanded`.
 * - `RowProcessor(row, index)` receives a copy of each row about to be displayed and may
 *   change it, return a replacement, or return a promise. The source items are untouched.
 * - `Actions` adds a last column with a <dropdown-button> in each row, using the same entries
 *   as its `items`. Its `Data` is the row's item, so `Url: '/players/{Id}'` links to that row.
 *   Choosing an entry raises `OnRowAction`; it does not click the row. `ActionsPosition="start"`
 *   puts the column first instead, with the menu opening from the button's start edge.
 *   `ActionsLabel` and `ActionsVariant` set each row's button text and look.
 *
 * - `Source` pages on a server instead: a function
 *   `({ Page, PageSize, Sort, Direction, Filter, Signal }) => { Entries, Total }` (or a promise
 *   of it) asked for each page as the person pages, sorts and filters. `Items` is then unused.
 *   A newer request aborts an older one through `Signal`; `Loading` is true while one is out.
 *
 * Only the rows of the current page exist in the document. Replace `Items` with a new
 * array to show new data, or call `Refresh()` after changing it in place (or to ask
 * `Source` again).
 */
export class DataTable extends Component {
    static Inputs = {
        Items: { Type: Array }, Columns: { Type: Array }, Headers: { Type: Array }, IconColumns: { Type: Array },
        PageSize: { Type: Number, Validate: value => Number.isInteger(value) && value > 0 },
        Debounce: { Type: Number, Validate: value => Number.isInteger(value) && value >= 0 },
        RowProcessor: { Type: Function }, Source: { Type: Function }, Actions: { Type: Array },
        ActionsPosition: { Type: String, Validate: value => value === 'start' || value === 'end' },
        ActionsVariant: { Type: String, Validate: value => ['default', 'primary', 'subtle'].includes(value) }
    };

    Items = [];
    /** The property names shown, in order. Empty means every property of the first item. */
    Columns = [];
    /** The heading for each column, by position. A missing heading shows the property name. */
    Headers = [];
    /** The columns whose values are image URLs, drawn as icons instead of as text. */
    IconColumns = [];
    PageSize = 10;
    /** An accessible caption for the table, shown above it. */
    Caption = '';
    /** A URL that answers the details of one row, requested the first time the row is expanded. */
    DetailsUrl = '';
    /** The row property sent to `DetailsUrl` as a query string parameter of the same name. */
    DetailsKey = '';
    /** Highlight the row under the pointer. */
    RowHover = false;
    /** Leave the space empty instead of showing the "No results" callout. */
    HideNoResults = false;
    ShowFilter = true;
    /** The text in the empty filter box. */
    FilterPlaceholder = '';
    /** Milliseconds typing must pause before the rows are filtered. */
    Debounce = 250;
    /** A function `(row, index)` that may change the copy of a row about to be displayed. */
    RowProcessor = null;
    /**
     * A function `({ Page, PageSize, Sort, Direction, Filter, Signal })` that answers one page as
     * `{ Entries, Total }`, or a promise of it. When set, the server filters, sorts and pages, and `Items` is unused.
     */
    Source = null;
    /** True while `Source` is being asked for a page. */
    Loading = false;
    /** Menu entries for a <dropdown-button> in a last column of every row. Empty shows no column. */
    Actions = [];
    /** The heading over the actions column. */
    ActionsHeader = '';
    /** The text on each row's actions button. Empty shows a "more" icon. */
    ActionsLabel = '';
    /** Where the actions column goes: 'end' (the last column) or 'start' (the first, before any expander). */
    ActionsPosition = 'end';
    /** The look of each row's actions button: 'subtle' (no border until hovered), 'default' or 'primary'. */
    ActionsVariant = 'subtle';

    /** Raised with `{ Row, Item, Index }` when a row is clicked. */
    OnRowClick = new Event();
    /** Raised with `{ Row, Item, Index, Detail }` when a row is expanded and its details are available. */
    OnRowExpanded = new Event();
    /** Raised with `{ Row, Item, Index, Column, Value }` when a cell is clicked, before `OnRowClick`. */
    OnCellClick = new Event();
    /** Raised with `{ Filter, Items, Count }` after the filter text is applied. */
    OnFilterChanged = new Event();
    /** Raised with `{ Column, Direction }` ('asc' or 'desc') after a heading is clicked. */
    OnColumnSort = new Event();
    /** Raised with `{ Row, Item, Index, Action, Command, Href, Event }` when an entry of a row's actions menu is chosen. */
    OnRowAction = new Event();

    #page = 1;
    #needle = '';
    #filter = '';
    #sortColumn = null;
    #sortDirection = 'asc';
    #expanded = new Set();
    #details = new Map();
    #attempt = null;
    // Each stage of the view is kept until what it was computed from changes.
    #source = null;
    #signature = '';
    #index = null;
    #matches = null;
    #sorted = null;
    #rows = null;
    // Server paging: the last page received, the request out, a key that failed, and a counter Refresh() bumps.
    #remote = null;
    #request = null;
    #failed = null;
    #generation = 0;

    Template = `
    <div class="afx-table {{TableClass}}" aria-busy="{{Loading}}">
        <div class="afx-table-tools" x-if="ShowFilter || TotalCount > 0">
            <search-box class="afx-table-filter" x-if="ShowFilter" watermark="{{FilterPlaceholder || Messages.Filter}}" debounce="{{Debounce}}"
                @searched="_Filter($args.Value)"></search-box>
            <div class="afx-table-steps" x-if="TotalCount > 0">
                <button type="button" class="afx-table-step" aria-label="{{Messages.Previous}}" title="{{Messages.PreviousPage}}" disabled="{{Page <= 1}}" @click="GoToPage(Page - 1)">&lt;</button>
                <button type="button" class="afx-table-step" aria-label="{{Messages.Next}}" title="{{Messages.NextPage}}" disabled="{{Page >= PageCount}}" @click="GoToPage(Page + 1)">&gt;</button>
            </div>
        </div>
        <div class="afx-table-scroll" x-if="TotalCount > 0">
            <table class="afx-table-grid">
                <caption class="afx-table-caption" x-if="Caption">{{Caption}}</caption>
                <thead>
                    <tr>
                        <th class="afx-table-actions afx-table-actions-start" x-if="HasActions && ActionsAtStart"><span class="afx-table-actions-title">{{ActionsHeader}}</span></th>
                        <th class="afx-table-expander" x-if="IsExpandable"></th>
                        <th scope="col" x-for="column of Head" x-key="column.Key" aria-sort="{{column.Sort}}">
                            <button type="button" class="afx-table-sort" @click="Sort(column.Field)">
                                <span>{{column.Title}}</span>
                                <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10V2.5M2.75 5.5L6 2.25 9.25 5.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                            </button>
                        </th>
                        <th class="afx-table-actions" x-if="HasActions && !ActionsAtStart"><span class="afx-table-actions-title">{{ActionsHeader}}</span></th>
                    </tr>
                </thead>
                <tbody x-for="row of Rows" x-key="row.Key" class="{{row.IsExpanded ? 'afx-table-expanded' : ''}}">
                    <tr class="afx-table-row" @click="_RowClick(row)">
                        <td class="afx-table-actions afx-table-actions-start" x-if="HasActions && ActionsAtStart" @click="_StopRowClick($event)">
                            <dropdown-button items="{{Actions}}" data="{{row.Item}}" label="{{ActionsLabel}}" variant="{{ActionsVariant}}" align="start"
                                @item-click="_RowAction(row, $args)"></dropdown-button>
                        </td>
                        <td class="afx-table-expander" x-if="IsExpandable">
                            <button type="button" class="afx-table-toggle" aria-expanded="{{row.IsExpanded}}" aria-label="{{Messages.ShowDetails}}">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
                            </button>
                        </td>
                        <td x-for="cell of row.Cells" x-key="cell.Key" @click="_CellClick(row, cell)"><span class="afx-table-icon" x-if="cell.Icon" style="{{cell.Icon}}" aria-hidden="true"></span>{{cell.Text}}</td>
                        <td class="afx-table-actions" x-if="HasActions && !ActionsAtStart" @click="_StopRowClick($event)">
                            <dropdown-button items="{{Actions}}" data="{{row.Item}}" label="{{ActionsLabel}}" variant="{{ActionsVariant}}" align="end"
                                @item-click="_RowAction(row, $args)"></dropdown-button>
                        </td>
                    </tr>
                    <tr class="afx-table-detail" x-if="row.IsExpanded">
                        <td colspan="{{ColumnSpan}}">
                            <div class="afx-table-status" x-if="row.Detail.IsLoading" role="status">{{Messages.Loading}}</div>
                            <div class="afx-table-status afx-table-failed" x-if="row.Detail.Error" role="alert">{{row.Detail.Error}}</div>
                            <dl class="afx-table-pairs" x-if="row.Detail.Pairs.length">
                                <div x-for="pair of row.Detail.Pairs" x-key="pair.Key"><dt>{{pair.Name}}</dt><dd>{{pair.Text}}</dd></div>
                            </dl>
                            <div class="afx-table-text" x-if="row.Detail.Text">{{row.Detail.Text}}</div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        <div class="afx-table-status afx-table-waiting" x-if="Loading && TotalCount === 0" role="status">{{Messages.Loading}}</div>
        <div class="afx-table-empty" x-if="TotalCount === 0 && !HideNoResults && !Loading" role="status">
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.75v3.75M8 11v.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            <div>
                <div class="afx-table-empty-title">{{Messages.NoResults}}</div>
                <div>{{Messages.NoResultsHint}}</div>
            </div>
        </div>
        <div class="afx-table-foot" x-if="TotalCount > 0">
            <span class="afx-table-summary" role="status">{{Summary}}</span>
            <nav class="afx-table-pager" aria-label="{{Messages.Pagination}}">
                <button type="button" class="afx-table-page" aria-label="{{Messages.FirstPage}}" disabled="{{Page <= 1}}" @click="GoToPage(1)">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 4L4 8l4 4M12.5 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button type="button" class="afx-table-page" aria-label="{{Messages.PreviousPage}}" disabled="{{Page <= 1}}" @click="GoToPage(Page - 1)">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 4L6 8l4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button type="button" class="afx-table-page" x-for="entry of Pages" x-key="entry.Number" aria-label="{{entry.Label}}"
                    aria-current="{{entry.Current}}" @click="GoToPage(entry.Number)">{{entry.Text}}</button>
                <button type="button" class="afx-table-page" aria-label="{{Messages.NextPage}}" disabled="{{Page >= PageCount}}" @click="GoToPage(Page + 1)">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button type="button" class="afx-table-page" aria-label="{{Messages.LastPage}}" disabled="{{Page >= PageCount}}" @click="GoToPage(PageCount)">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 4l4 4-4 4M3.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
            </nav>
        </div>
    </div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.Element.classList.add('afx');
        });
    }

    get Messages() { return Messages; }
    /** Rows expand when there is somewhere to ask for their details. */
    get IsExpandable() { return !!this.DetailsUrl; }
    get TableClass() { return (this.RowHover ? 'afx-table-hover' : '') + (this.IsExpandable ? ' afx-table-clickable' : '') + (this.Loading ? ' afx-table-loading' : ''); }
    /** Whether the rows come from `Source` rather than `Items`. */
    get IsRemote() { return typeof this.Source === 'function'; }
    get HasActions() { return (this.Actions ?? []).length > 0; }
    get ActionsAtStart() { return this.ActionsPosition === 'start'; }
    get ColumnSpan() { return this.#fields().length + 1 + (this.HasActions ? 1 : 0); }

    /** The current page, from 1. */
    get Page() { return this.#view().Page; }
    get PageCount() { return this.#view().PageCount; }
    /** The number of rows after filtering, across every page. */
    get TotalCount() { return this.#view().Total; }
    /** The filter text in effect. */
    get Filter() { return this.#filter; }
    get SortColumn() { return this.#sortColumn; }
    get SortDirection() { return this.#sortDirection; }

    /** The headings on display. */
    get Head() {
        const headers = this.Headers ?? [];
        return this.#fields().map((field, index) => ({
            Key: index, Field: field, Title: text(headers[index] ?? field),
            Sort: field === this.#sortColumn ? (this.#sortDirection === 'asc' ? 'ascending' : 'descending') : null
        }));
    }

    /** The rows of the current page, each with one cell per column. */
    get Rows() {
        const view = this.#view();
        const fields = this.#fields();
        const icons = new Set(this.IconColumns ?? []);
        return view.Entries.map((entry, position) => {
            const expanded = this.#expanded.has(entry.Item);
            return {
                Key: position, Index: view.First + position, Item: entry.Item, Row: entry.Row, IsExpanded: expanded,
                Cells: fields.map((field, index) => {
                    const value = entry.Row?.[field];
                    return icons.has(field)
                        ? { Key: index, Column: field, Value: value, Text: '', Icon: value == null || value === '' ? '' : `--afx-icon: url(${cssUrl(value)});` }
                        : { Key: index, Column: field, Value: value, Text: text(value), Icon: '' };
                }),
                Detail: expanded ? this.#detail(entry.Item) : null
            };
        });
    }

    /** Up to seven page numbers around the current page. */
    get Pages() {
        const { Page: page, PageCount: pages } = this.#view();
        const first = Math.max(1, Math.min(page - 3, pages - 6));
        const numbers = [];
        for (let number = first; number <= Math.min(pages, first + 6); number++) {
            numbers.push({ Number: number, Text: count(number), Label: message(Messages.PageNumber, count(number)), Current: number === page ? 'page' : null });
        }
        return numbers;
    }

    /** "11–20 of 214", and how many rows the filter was applied to. */
    get Summary() {
        const view = this.#view();
        if (!view.Total) return '';
        const range = message(Messages.Range, count(view.First + 1), count(view.First + view.Entries.length), count(view.Total));
        return view.Total === view.Unfiltered ? range : range + ' ' + message(Messages.FilteredFrom, count(view.Unfiltered));
    }

    GoToPage(page) {
        const { PageCount: pages } = this.#view();
        this.#page = Math.max(1, Math.min(Math.trunc(Number(page)) || 1, pages));
        this.Invalidate();
    }

    /** Sort by a column. Without a direction, the same column again reverses the order. */
    Sort(column, direction) {
        const next = direction === 'asc' || direction === 'desc' ? direction
            : column === this.#sortColumn && this.#sortDirection === 'asc' ? 'desc' : 'asc';
        this.#sortColumn = column;
        this.#sortDirection = next;
        this.#page = 1;
        this.Invalidate();
        this.OnColumnSort.Raise(this, { Column: column, Direction: next });
    }

    /** Filter from code, as if the text had been typed into the filter box. */
    SetFilter(value) {
        const filter = String(value ?? '');
        const box = this.Element?.querySelector('search-box');
        if (box) App.GetInstance(box)?.SetValue(filter);
        this._Filter(filter);
    }

    /** Collapse every expanded row. */
    CollapseAll() {
        this.#expanded.clear();
        this.Invalidate();
    }

    /** Recompute the rows after `Items` was changed in place, and forget loaded details. With `Source`, ask for the page again. */
    Refresh() {
        this.#source = null;
        this.#generation++;
        this.#failed = null;
        this.Invalidate();
    }

    #fields() {
        const columns = this.Columns ?? [];
        if (columns.length) return columns;
        const first = this.IsRemote ? this.#remote?.Entries[0]?.Item : (this.Items ?? [])[0];
        return isObject(first) ? Object.keys(first) : [];
    }

    /**
     * The rows on display and the counts around them. Everything else reads this one
     * place, so a server-paged source only has to supply the same `{ Entries, Total }`
     * for the current filter, sort and page instead of deriving them from `Items`.
     */
    #view() {
        if (this.IsRemote) return this.#remoteView();
        const items = this.Items ?? [];
        const fields = this.#fields();
        const icons = this.IconColumns ?? [];
        const searched = fields.filter(field => !icons.includes(field));
        const signature = fields.join('\u0001') + '\u0002' + searched.join('\u0001');
        if (items !== this.#source) {
            // New data: back to the first page, with nothing expanded or remembered.
            this.#source = items;
            this.#page = 1;
            this.#details.clear();
            this.#index = this.#matches = null;
        }
        if (signature !== this.#signature) {
            this.#signature = signature;
            this.#index = this.#matches = null;
        }

        // Filter: one includes() per row against text that is lower-cased once.
        const needle = this.#needle;
        if (!this.#matches || this.#matches.Needle !== needle) {
            let list = items;
            if (needle) {
                const index = this.#index ??= items.map(item => searched.map(field => text(item?.[field])).join('\n').toLowerCase());
                list = items.filter((item, position) => index[position].includes(needle));
            }
            this.#matches = { Needle: needle, List: list };
            this.#sorted = null;
        }

        const column = this.#sortColumn;
        const direction = this.#sortDirection;
        if (!this.#sorted || this.#sorted.Column !== column || this.#sorted.Direction !== direction) {
            let list = this.#matches.List;
            if (column != null) {
                const sign = direction === 'desc' ? -1 : 1;
                list = [...list].sort((left, right) => sign * compare(left?.[column], right?.[column]));
            }
            this.#sorted = { Column: column, Direction: direction, List: list };
            this.#rows = null;
        }

        const list = this.#sorted.List;
        const size = this.PageSize > 0 ? this.PageSize : 10;
        const pages = Math.max(1, Math.ceil(list.length / size));
        const page = this.#page = Math.max(1, Math.min(this.#page, pages));
        if (!this.#rows || this.#rows.Page !== page || this.#rows.Size !== size) {
            // A different set of rows: collapse, and run the row processor once per row.
            this.#expanded.clear();
            const first = (page - 1) * size;
            this.#rows = { Page: page, Size: size, First: first, Entries: list.slice(first, first + size).map((item, position) => this.#process(item, first + position)) };
        }
        return { Entries: this.#rows.Entries, First: this.#rows.First, Total: list.length, Unfiltered: items.length, Page: page, PageCount: pages };
    }

    /**
     * The view of a server-paged table: the last page received, while the page for the current
     * page, size, sort and filter is asked for when it differs. The request starts after the
     * render that noticed it, never during it.
     */
    #remoteView() {
        const size = this.PageSize > 0 ? this.PageSize : 10;
        const query = { Page: this.#page, PageSize: size, Sort: this.#sortColumn, Direction: this.#sortColumn == null ? null : this.#sortDirection, Filter: this.#filter.trim() };
        const key = JSON.stringify([query, this.#generation]);
        if (this.#remote?.Key !== key && this.#request?.Key !== key && this.#failed !== key) {
            this.#request?.Controller.abort();
            const request = this.#request = { Key: key, Controller: new AbortController() };
            queueMicrotask(() => this.#fetch(request, query));
        }
        const remote = this.#remote;
        const total = remote?.Total ?? 0;
        const pages = remote?.PageCount ?? 1;
        return { Entries: remote?.Entries ?? [], First: remote?.First ?? 0, Total: total, Unfiltered: total, Page: Math.min(this.#page, pages), PageCount: pages };
    }

    async #fetch(request, query) {
        if (this.#request !== request) return;
        this.Loading = true;
        this.Invalidate();
        try {
            const result = await this.Source({ ...query, Signal: request.Controller.signal });
            if (this.#request !== request) return;
            const entries = Array.isArray(result?.Entries) ? result.Entries : [];
            const total = Math.max(0, Number(result?.Total ?? entries.length) || 0);
            const pages = Math.max(1, Math.ceil(total / query.PageSize));
            const first = (query.Page - 1) * query.PageSize;
            // A different set of rows: collapse, forget their details, and run the row processor once per row.
            this.#expanded.clear();
            this.#details.clear();
            this.#remote = { Key: request.Key, Entries: entries.map((item, position) => this.#process(item, first + position)), Total: total, First: first, PageCount: pages };
            // Rows were removed on the server since the page was chosen: go to the last page there is.
            if (query.Page > pages) this.#page = pages;
        } catch (error) {
            if (this.#request !== request || request.Controller.signal.aborted) return;
            this.#failed = request.Key;
            this.#report(error, 'load');
        } finally {
            if (this.#request === request) {
                this.#request = null;
                this.Loading = false;
                this.Invalidate();
            }
        }
    }

    /** Copy a row for display and let `RowProcessor` change the copy. */
    #process(item, index) {
        const entry = { Item: item, Row: isObject(item) ? { ...item } : item };
        const processor = this.RowProcessor;
        if (typeof processor !== 'function') return entry;
        const result = processor(entry.Row, index);
        if (typeof result?.then === 'function') {
            result.then(value => {
                if (isObject(value)) entry.Row = value;
                this.Invalidate();
            }, error => this.#report(error, 'row-processor'));
        } else if (isObject(result)) entry.Row = result;
        return entry;
    }

    /** What the expanded row shows: a wait message, an error, or the details. */
    #detail(item) {
        const state = this.#details.get(item);
        const detail = state?.Detail;
        const plain = isObject(detail) && !Array.isArray(detail);
        return {
            IsLoading: !state || state.Status === 'loading',
            Error: state?.Status === 'failed' ? message(Messages.DetailFailed) : '',
            Pairs: plain ? Object.entries(detail).map(([name, value], index) => ({ Key: index, Name: name, Text: text(value) })) : [],
            Text: plain || detail == null ? '' : isObject(detail) ? JSON.stringify(detail, null, 2) : String(detail)
        };
    }

    async #expand(row) {
        const item = row.Item;
        const attempt = this.#attempt = {};
        this.#expanded.add(item);
        this.Invalidate();
        let state = this.#details.get(item);
        if (!state || state.Status === 'failed') {
            state = { Status: 'loading', Detail: null };
            this.#details.set(item, state);
            state.Loading = this.#load(item).then(
                detail => { state.Status = 'ready'; state.Detail = detail; },
                error => { state.Status = 'failed'; this.#report(error, 'details'); });
        }
        state.Attempt = attempt;
        await state.Loading;
        this.Invalidate();
        // The answer may arrive after the row was collapsed or the page was left.
        // or after it was collapsed and expanded again, which is announced by the later attempt.
        if (state.Status !== 'ready' || state.Attempt !== attempt || this.#details.get(item) !== state || !this.#expanded.has(item)) return;
        this.OnRowExpanded.Raise(this, { Row: row.Row, Item: item, Index: row.Index, Detail: state.Detail });
    }

    async #load(item) {
        const url = new URL(this.DetailsUrl, this.Element.ownerDocument.baseURI);
        if (this.DetailsKey) url.searchParams.set(this.DetailsKey, text(item?.[this.DetailsKey]));
        const response = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`${url.pathname} responded with ${response.status}.`);
        return (response.headers.get('content-type') ?? '').includes('json') ? response.json() : response.text();
    }

    #report(error, phase) {
        if (this.OnError.Count) this.OnError.Raise(this, { Error: error, Phase: phase });
        else console.error('[AffinityJS]', error);
    }

    _Filter(value) {
        const filter = String(value ?? '');
        const needle = filter.trim().toLowerCase();
        this.#filter = filter;
        if (needle === this.#needle) return;
        this.#needle = needle;
        this.#page = 1;
        this.Invalidate();
        const matches = this.#view();
        // A server-paged table has only the current page, and the new filter's count arrives with the next one.
        const items = this.IsRemote ? (this.#remote?.Entries ?? []).map(entry => entry.Item) : this.#matches.List;
        this.OnFilterChanged.Raise(this, { Filter: filter, Items: items, Count: matches.Total });
    }

    _RowClick(row) {
        if (this.IsExpandable) {
            if (this.#expanded.has(row.Item)) { this.#expanded.delete(row.Item); this.Invalidate(); }
            else this.#expand(row);
        }
        this.OnRowClick.Raise(this, { Row: row.Row, Item: row.Item, Index: row.Index });
    }

    // A click in the actions cell, including inside its menu, is not a click on the row.
    _StopRowClick(event) { event.stopPropagation(); }

    _RowAction(row, args) {
        this.OnRowAction.Raise(this, { Row: row.Row, Item: row.Item, Index: row.Index, Action: args.Item, Command: args.Command, Href: args.Href, Event: args.Event });
    }

    _CellClick(row, cell) {
        this.OnCellClick.Raise(this, { Row: row.Row, Item: row.Item, Index: row.Index, Column: cell.Column, Value: cell.Value });
    }
}
