import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, DataTable, Messages } from '../src/affinity.js';

const cleanups = [];
afterEach(() => cleanups.splice(0).reverse().forEach(cleanup => cleanup()));
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

const people = () => Array.from({ length: 25 }, (_, index) => ({
    Id: index + 1, Name: 'Person ' + (index + 1), Team: index % 2 ? 'Red' : 'Blue', Score: (index * 7) % 25
}));

function mount(attributes = '', fields = {}) {
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main');
    root.innerHTML = `<data-table items="{{People}}" columns="{{Columns}}" headers="{{Headers}}" debounce="0" ${attributes}></data-table>`;
    document.body.append(root);
    class Demo extends App {
        People = people();
        Columns = ['Name', 'Team', 'Score'];
        Headers = ['Full name', 'Team'];
        Size = 10;
        Hide = false;
        Log = [];
        Mark(row) { row.Name = row.Name.toUpperCase(); }
    }
    const app = Object.assign(new Demo(), fields);
    const errors = [];
    app.OnError.Subscribe((_, args) => errors.push(args));
    app.Mount(root);
    cleanups.push(() => { app.Dispose(); window.close(); });
    const table = App.GetInstance(root.querySelector('data-table'));
    const all = selector => [...root.querySelectorAll(selector)];
    const click = node => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    const names = () => all('.afx-table-row').map(row => row.querySelector('td:not(.afx-table-expander)').textContent);
    const type = value => {
        const input = root.querySelector('search-box input');
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    return { app, root, table, all, click, names, type, errors, query: selector => root.querySelector(selector) };
}

test('data table shows one page of the chosen columns under their headings', async () => {
    const { table, all, names, query, errors } = mount('caption="People"');
    assert.ok(table instanceof DataTable);
    assert.ok(table.Element.classList.contains('afx'));
    assert.deepEqual(all('thead th').map(th => th.textContent.trim()), ['Full name', 'Team', 'Score'], 'a missing heading falls back to the property');
    assert.equal(all('.afx-table-row').length, 10);
    assert.deepEqual(all('.afx-table-row')[0].querySelectorAll('td').length, 3);
    assert.equal(names()[0], 'Person 1');
    assert.equal(query('caption').textContent, 'People');
    assert.equal(query('.afx-table-summary').textContent, '1–10 of 25');
    assert.equal(query('.afx-table-expander'), null, 'no expander without a details URL');
    assert.deepEqual(errors, []);
});

test('the pager moves between pages and clamps at both ends', async () => {
    const { table, all, click, names, query, errors } = mount();
    const button = label => all('.afx-table-page').find(node => node.getAttribute('aria-label') === label);
    assert.deepEqual(all('.afx-table-page').map(node => node.textContent.trim()).filter(Boolean), ['1', '2', '3']);
    assert.equal(button(Messages.PreviousPage).disabled, true);
    click(button(Messages.NextPage)); await settle();
    assert.equal(table.Page, 2);
    assert.equal(names()[0], 'Person 11');
    assert.equal(button('Page 2').getAttribute('aria-current'), 'page');
    click(button(Messages.LastPage)); await settle();
    assert.equal(all('.afx-table-row').length, 5);
    assert.equal(query('.afx-table-summary').textContent, '21–25 of 25');
    assert.equal(button(Messages.NextPage).disabled, true);
    table.GoToPage(99); await settle();
    assert.equal(table.Page, 3);
    click(button(Messages.FirstPage)); await settle();
    assert.equal(names()[0], 'Person 1');
    assert.deepEqual(errors, []);
});

test('page size follows its input and new items return to the first page', async () => {
    const { app, table, all, names, errors } = mount('page-size="{{Size}}"');
    table.GoToPage(2); await settle();
    app.Size = 20; await settle();
    assert.equal(table.PageCount, 2);
    assert.equal(all('.afx-table-row').length, 5);
    app.People = people().slice(0, 3); await settle();
    assert.equal(table.Page, 1);
    assert.deepEqual(names(), ['Person 1', 'Person 2', 'Person 3']);
    app.People.push({ Id: 99, Name: 'Late', Team: 'Red', Score: 1 });
    table.Refresh(); await settle();
    assert.equal(all('.afx-table-row').length, 4);
    assert.deepEqual(errors, []);
});

test('the filter keeps matching rows in any column, raises OnFilterChanged and shows the callout for none', async () => {
    const { app, table, all, names, type, query, errors } = mount('hide-no-results="{{Hide}}" @on-filter-changed="Log = [...Log, $args]"');
    table.GoToPage(2); await settle();
    type('RED'); await settle();
    assert.equal(table.Page, 1, 'filtering returns to the first page');
    assert.equal(table.TotalCount, 12);
    assert.equal(query('.afx-table-summary').textContent, '1–10 of 12 (filtered from 25)');
    assert.ok(all('.afx-table-row').every(row => row.textContent.includes('Red')));
    assert.equal(app.Log.length, 1);
    assert.equal(app.Log[0].Filter, 'RED');
    assert.equal(app.Log[0].Count, 12);
    assert.equal(app.Log[0].Items.length, 12);
    type('person 25'); await settle();
    assert.deepEqual(names(), ['Person 25']);
    type('zzz'); await settle();
    assert.equal(query('table'), null);
    assert.equal(query('.afx-table-foot'), null);
    assert.equal(query('.afx-table-empty-title').textContent, Messages.NoResults);
    app.Hide = true; await settle();
    assert.equal(query('.afx-table-empty'), null);
    table.SetFilter(''); await settle();
    assert.equal(all('.afx-table-row').length, 10);
    assert.equal(query('search-box input').value, '');
    assert.equal(app.People.length, 25, 'the source array is never changed');
    assert.deepEqual(errors, []);
});

test('clicking a heading sorts, clicking again reverses, and OnColumnSort is raised', async () => {
    const { app, table, all, click, names, errors } = mount('@on-column-sort="Log = [...Log, $args]"');
    const heading = title => all('thead th').find(th => th.textContent.trim() === title);
    table.GoToPage(2); await settle();
    click(heading('Score').querySelector('button')); await settle();
    assert.equal(table.Page, 1);
    assert.equal(heading('Score').getAttribute('aria-sort'), 'ascending');
    assert.deepEqual(all('.afx-table-row').map(row => row.querySelectorAll('td')[2].textContent).slice(0, 3), ['0', '1', '2'], 'numbers sort by value');
    click(heading('Score').querySelector('button')); await settle();
    assert.equal(heading('Score').getAttribute('aria-sort'), 'descending');
    assert.equal(all('.afx-table-row')[0].querySelectorAll('td')[2].textContent, '24');
    click(heading('Full name').querySelector('button')); await settle();
    assert.equal(heading('Score').getAttribute('aria-sort'), null);
    assert.deepEqual(names().slice(0, 3), ['Person 1', 'Person 2', 'Person 3'], 'digits in text sort numerically');
    assert.deepEqual(app.Log.map(args => args.Column + ' ' + args.Direction), ['Score asc', 'Score desc', 'Name asc']);
    assert.equal(app.People[0].Name, 'Person 1');
    assert.deepEqual(errors, []);
});

test('row and cell clicks raise their events with the source item', async () => {
    const { app, all, click, errors } = mount('row-hover @on-row-click="Log = [...Log, [\'row\', $args]]" @on-cell-click="Log = [...Log, [\'cell\', $args]]"');
    assert.ok(document.querySelector('.afx-table').classList.contains('afx-table-hover'));
    click(all('.afx-table-row')[1].querySelectorAll('td')[1]); await settle();
    assert.deepEqual(app.Log.map(entry => entry[0]), ['cell', 'row']);
    const [, cell] = app.Log[0];
    assert.equal(cell.Column, 'Team');
    assert.equal(cell.Value, 'Red');
    assert.equal(cell.Item, app.People[1]);
    assert.equal(app.Log[1][1].Index, 1);
    assert.deepEqual(errors, []);
});

test('the row processor changes a copy of each displayed row, synchronously or later', async () => {
    const { app, names, errors } = mount('row-processor="{{Mark}}"');
    assert.equal(names()[0], 'PERSON 1');
    assert.equal(app.People[0].Name, 'Person 1', 'the source item is untouched');
    assert.deepEqual(errors, []);

    const later = mount('row-processor="{{Later}}"', { async Later(row) { await null; row.Team = 'Late'; } });
    assert.equal(later.query('.afx-table-row').querySelectorAll('td')[1].textContent, 'Blue');
    await settle();
    assert.equal(later.query('.afx-table-row').querySelectorAll('td')[1].textContent, 'Late');
    assert.deepEqual(later.errors, []);
});

test('expanding a row requests its details once, shows them and raises OnRowExpanded', async () => {
    const requests = [];
    let release;
    const original = globalThis.fetch;
    globalThis.fetch = url => {
        requests.push(String(url));
        return new Promise(resolve => {
            release = () => resolve({ ok: true, headers: { get: () => 'application/json' }, json: async () => ({ Email: 'a@example.com', Tags: ['x', 'y'] }) });
        });
    };
    cleanups.push(() => { globalThis.fetch = original; });
    const { app, all, click, query, errors } = mount('details-url="http://test.local/api/detail" details-key="Name" @on-row-expanded="Log = [...Log, $args]"');
    const toggle = query('.afx-table-toggle');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    click(toggle); await settle();
    // Collapsing and expanding again while the request is pending must not announce the row twice.
    click(toggle); await settle();
    click(toggle); await settle();
    assert.deepEqual(requests, ['http://test.local/api/detail?Name=Person+1']);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(query('.afx-table-detail .afx-table-status').textContent, Messages.Loading);
    assert.equal(query('.afx-table-detail td').getAttribute('colspan'), '4');
    release(); await settle();
    assert.equal(query('.afx-table-status'), null);
    assert.deepEqual(all('.afx-table-pairs dt').map(node => node.textContent), ['Email', 'Tags']);
    assert.deepEqual(all('.afx-table-pairs dd').map(node => node.textContent), ['a@example.com', '["x","y"]']);
    assert.equal(app.Log.length, 1);
    assert.equal(app.Log[0].Item, app.People[0]);
    assert.equal(app.Log[0].Detail.Email, 'a@example.com');
    click(query('.afx-table-row')); await settle();
    assert.equal(query('.afx-table-detail'), null, 'a second click collapses');
    click(query('.afx-table-row')); await settle();
    assert.equal(requests.length, 1, 'details are kept');
    assert.equal(all('.afx-table-pairs dt').length, 2);
    assert.equal(app.Log.length, 2);
    assert.deepEqual(errors, []);
});

test('a failed details request shows a message and reports the error', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: false, status: 500, headers: { get: () => '' } });
    cleanups.push(() => { globalThis.fetch = original; });
    const { table, click, query } = mount('details-url="http://test.local/api/detail" details-key="Id"');
    const reported = [];
    table.OnError.Subscribe((_, args) => reported.push(args));
    click(query('.afx-table-row')); await settle();
    assert.equal(query('.afx-table-failed').textContent, Messages.DetailFailed);
    assert.equal(reported.length, 1);
    assert.equal(reported[0].Phase, 'details');
    table.GoToPage(2); await settle();
    assert.equal(query('.afx-table-detail'), null, 'changing page collapses rows');
});

test('icon columns draw their image URLs as icons and are not searched', async () => {
    const icon = 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E';
    const items = [{ Name: 'bell', Image: icon }, { Name: 'plus', Image: icon }, { Name: 'none', Image: '' }];
    const { all, type, errors } = mount('icon-columns="{{Icons}}"', { People: items, Columns: ['Name', 'Image'], Headers: ['Key', 'Icon'], Icons: ['Image'] });
    const cells = all('.afx-table-row').map(row => row.querySelectorAll('td')[1]);
    assert.equal(cells.length, 3);
    assert.equal(cells[0].textContent, '', 'an icon cell shows no text');
    assert.equal(cells[0].querySelector('.afx-table-icon').getAttribute('style'), `--afx-icon: url("${icon}");`);
    assert.equal(cells[2].querySelector('.afx-table-icon'), null, 'an empty value draws nothing');
    type('svg'); await settle();
    assert.equal(all('.afx-table-row').length, 0, 'the image URL is not searched');
    type('bell'); await settle();
    assert.equal(all('.afx-table-row').length, 1);
    assert.deepEqual(errors, []);
});

/** A fake server over people(): filters, sorts and pages, and records every request it is sent. */
function server({ delay = 0, fail = false } = {}) {
    const requests = [];
    const source = async request => {
        requests.push(request);
        if (delay) await new Promise(resolve => setTimeout(resolve, delay));
        if (request.Signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
        if (fail) throw new Error('server down');
        let rows = people().filter(row => !request.Filter || row.Name.toLowerCase().includes(request.Filter.toLowerCase()));
        if (request.Sort) rows.sort((a, b) => (a[request.Sort] < b[request.Sort] ? -1 : a[request.Sort] > b[request.Sort] ? 1 : 0) * (request.Direction === 'desc' ? -1 : 1));
        const first = (request.Page - 1) * request.PageSize;
        return { Entries: rows.slice(first, first + request.PageSize), Total: rows.length };
    };
    return { source, requests };
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('with a source the table asks the server for each page, sort and filter', async () => {
    const { source, requests } = server();
    const { table, all, click, names, type, query, errors } = mount('source="{{Load}}"', { Load: source, People: [] });
    await settle();
    assert.equal(requests.length, 1, 'the first page is asked for once');
    assert.deepEqual({ ...requests[0], Signal: undefined }, { Page: 1, PageSize: 10, Sort: null, Direction: null, Filter: '', Signal: undefined });
    assert.equal(all('.afx-table-row').length, 10);
    assert.equal(query('.afx-table-summary').textContent, '1–10 of 25', 'no "filtered from" for server totals');
    assert.equal(table.PageCount, 3);

    table.GoToPage(3); await settle();
    assert.equal(requests.at(-1).Page, 3);
    assert.deepEqual(names(), ['Person 21', 'Person 22', 'Person 23', 'Person 24', 'Person 25']);

    const heading = title => all('thead th').find(th => th.textContent.trim() === title);
    click(heading('Score').querySelector('button')); await settle();
    click(heading('Score').querySelector('button')); await settle();
    assert.equal(requests.at(-1).Sort, 'Score');
    assert.equal(requests.at(-1).Direction, 'desc');
    assert.equal(requests.at(-1).Page, 1, 'sorting returns to the first page');

    type('person 1'); await settle(); await wait(5); await settle();
    assert.equal(requests.at(-1).Filter, 'person 1');
    assert.equal(table.TotalCount, 11);

    const count = requests.length;
    table.Refresh(); await settle();
    assert.equal(requests.length, count + 1, 'Refresh asks again');
    assert.deepEqual(errors, []);
});

test('a newer source request aborts the older one and only the newest answer is shown', async () => {
    const { source, requests } = server({ delay: 20 });
    const { table, names, query } = mount('source="{{Load}}"', { Load: source, People: [] });
    await settle();
    assert.equal(table.Loading, true);
    assert.ok(query('.afx-table-waiting'), 'a wait message while the first page loads');
    assert.equal(query('.afx-table-empty'), null, 'no "No results" while loading');
    table.Sort('Score', 'desc'); await settle();
    assert.equal(requests[0].Signal.aborted, true, 'the first request was aborted');
    await wait(40); await settle();
    assert.equal(table.Loading, false);
    assert.equal(requests.length, 2);
    assert.equal(names()[0], 'Person 8', 'the sorted answer (score 24), not the first one');
});

test('a failed source request is reported once and not retried until Refresh', async () => {
    const { source, requests } = server({ fail: true });
    const { table, query } = mount('source="{{Load}}"', { Load: source, People: [] });
    const reported = [];
    table.OnError.Subscribe((_, args) => reported.push(args));
    await settle(); await settle();
    assert.equal(reported.length, 1);
    assert.equal(reported[0].Phase, 'load');
    assert.equal(requests.length, 1);
    assert.equal(table.Loading, false);
    assert.ok(query('.afx-table-empty'));
    table.Refresh(); await settle(); await settle();
    assert.equal(requests.length, 2);
});
