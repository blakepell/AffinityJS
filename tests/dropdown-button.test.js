import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, formatUrl } from '../src/affinity.js';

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
    return { window, root, app, errors, query: selector => root.querySelector(selector), all: selector => [...root.querySelectorAll(selector)] };
}
const texts = nodes => nodes.map(node => node.textContent.trim());
const key = (target, key) => target.dispatchEvent(new globalThis.document.defaultView.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

test('formatUrl fills {Name} and {Nested.Path} from data, URL-encoded', () => {
    assert.equal(formatUrl('/people/{Id}/edit?team={Team.Name}&x={Missing}', { Id: 7, Team: { Name: 'R&D' } }), '/people/7/edit?team=R%26D&x=');
    assert.equal(formatUrl('/plain', null), '/plain');
    assert.equal(formatUrl('{Name}', { Name: 'Ada Lovelace' }), 'Ada%20Lovelace');
});

class Menu extends App {
    Person = { Id: 3, Name: 'Grace', Archived: false };
    Log = [];
    Items = [
        { Header: 'Record' },
        { Text: 'Open', Url: '/people/{Id}' },
        { Text: person => 'Email ' + person.Name, Command: 'email', Disabled: person => person.Archived },
        '-', '-',
        { Text: 'Archive', Hidden: person => person.Archived, Action: person => { person.Archived = true; this.Invalidate(); } },
        { Text: 'Restore', Hidden: person => !person.Archived, Action: person => { person.Archived = false; this.Invalidate(); } },
        { Separator: true },
        { Text: 'Hidden', Hidden: true },
        '-'
    ];
    Note(args) { this.Log = [...this.Log, (args.Command ?? args.Href ?? args.Item.Text)]; }
}

test('entries: links filled from data, per-item functions, separators tidied, headers kept', async () => {
    const { query, all, errors } = mount('<dropdown-button label="Actions" items="{{Items}}" data="{{Person}}" @item-click="Note($args)"></dropdown-button>', Menu);
    await settle();
    const button = query('.afx-menu-button');
    assert.equal(button.getAttribute('aria-haspopup'), 'menu');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.equal(query('.afx-menu-label').textContent, 'Actions');
    assert.ok(query('.afx-menu-chevron'));
    assert.equal(query('.afx-menu').getAttribute('role'), 'menu');
    assert.equal(query('.afx-menu').getAttribute('aria-labelledby'), button.id);
    assert.deepEqual(texts(all('[role=menuitem]')), ['Open', 'Email Grace', 'Archive']);
    assert.equal(query('a[role=menuitem]').getAttribute('href'), '/people/3');
    assert.equal(all('[role=separator]').length, 1, 'duplicate and trailing separators are dropped');
    assert.equal(query('.afx-menu-header').textContent, 'Record');
    assert.equal(errors.length, 0);
});

test('choosing an entry runs its Action, raises ItemClick, closes, and the menu follows the data', async () => {
    const { app, query, all, errors } = mount('<dropdown-button label="Actions" items="{{Items}}" data="{{Person}}" @item-click="Note($args)"></dropdown-button>', Menu);
    await settle();
    query('.afx-menu-button').click();
    await settle();
    assert.equal(query('.afx-menu-button').getAttribute('aria-expanded'), 'true');
    assert.ok(query('.afx-menu').classList.contains('afx-menu-open'));

    all('[role=menuitem]').find(item => item.textContent.trim() === 'Archive').click();
    await settle();
    assert.equal(app.Person.Archived, true);
    assert.deepEqual(app.Log, ['Archive']);
    assert.equal(query('.afx-menu-button').getAttribute('aria-expanded'), 'false');
    assert.deepEqual(texts(all('[role=menuitem]')), ['Open', 'Email Grace', 'Restore']);
    const email = all('[role=menuitem]')[1];
    assert.equal(email.getAttribute('aria-disabled'), 'true');

    // A disabled entry does nothing and leaves the menu open.
    query('.afx-menu-button').click();
    await settle();
    email.click();
    await settle();
    assert.deepEqual(app.Log, ['Archive']);
    assert.ok(query('.afx-menu').classList.contains('afx-menu-open'));
    all('[role=menuitem]')[0].click();
    await settle();
    assert.deepEqual(app.Log, ['Archive', '/people/3']);
    assert.equal(errors.length, 0);
});

test('a new data object re-fills every link', async () => {
    const { app, query } = mount('<dropdown-button label="Go" items="{{Items}}" data="{{Person}}"></dropdown-button>', Menu);
    await settle();
    app.Person = { Id: 9, Name: 'Ada', Archived: false };
    await settle();
    assert.equal(query('a[role=menuitem]').getAttribute('href'), '/people/9');
    assert.equal(query('button[role=menuitem]').textContent.trim(), 'Email Ada');
});

test('keyboard: arrows open and move, disabled entries are stops, Escape closes and refocuses the button', async () => {
    class Keys extends App {
        Items = [{ Text: 'Alpha' }, { Text: 'Bravo', Disabled: true }, { Text: 'Charlie' }];
    }
    const { query, all, root } = mount('<dropdown-button label="Keys" items="{{Items}}"></dropdown-button>', Keys);
    await settle();
    const button = query('.afx-menu-button');
    const active = () => root.ownerDocument.activeElement?.textContent.trim();
    button.focus();
    key(button, 'ArrowDown');
    await settle();
    assert.equal(active(), 'Alpha');
    const menu = query('.afx-menu');
    key(root.ownerDocument.activeElement, 'ArrowDown');
    assert.equal(active(), 'Bravo');
    key(root.ownerDocument.activeElement, 'End');
    assert.equal(active(), 'Charlie');
    key(root.ownerDocument.activeElement, 'ArrowDown');
    assert.equal(active(), 'Alpha', 'wraps around');
    key(root.ownerDocument.activeElement, 'c');
    assert.equal(active(), 'Charlie', 'type-ahead');
    key(root.ownerDocument.activeElement, 'Escape');
    await settle();
    assert.ok(!menu.classList.contains('afx-menu-open'));
    assert.equal(root.ownerDocument.activeElement, button);
    key(button, 'ArrowUp');
    await settle();
    assert.equal(active(), 'Charlie');
    assert.equal(all('[role=menuitem]').length, 3);
});

test('without a label it is an icon button named "More actions"; slotted links, buttons and rules become entries', async () => {
    class Slotted extends App {
        Id = 4;
        Clicked = '';
        Items = [{ Text: 'From items' }];
    }
    const { app, query, all, errors } = mount(`<dropdown-button items="{{Items}}">
        <a href="/x/{{Id}}">Link</a><hr><button @click="Clicked = 'yes'">Button</button>
    </dropdown-button>`, Slotted);
    await settle();
    const button = query('.afx-menu-button');
    assert.equal(button.getAttribute('aria-label'), 'More actions');
    assert.ok(button.classList.contains('afx-menu-icon-only'));
    assert.equal(query('.afx-menu-chevron'), null);
    assert.deepEqual(texts(all('[role=menuitem]')), ['From items', 'Link', 'Button']);
    assert.equal(query('a.afx-menu-item').getAttribute('href'), '/x/4');
    assert.equal(query('hr').getAttribute('role'), 'separator');
    button.click();
    await settle();
    all('[role=menuitem]').at(-1).click();
    await settle();
    assert.equal(app.Clicked, 'yes');
    assert.ok(!query('.afx-menu').classList.contains('afx-menu-open'));
    assert.equal(errors.length, 0);
});

test('a disabled dropdown does not open', async () => {
    const { query } = mount('<dropdown-button label="No" is-enabled="{{false}}" items="{{[\'A\']}}"></dropdown-button>');
    await settle();
    assert.equal(query('.afx-menu-button').disabled, true);
    query('.afx-menu-button').click();
    await settle();
    assert.ok(!query('.afx-menu').classList.contains('afx-menu-open'));
});

test('a data table with actions adds a menu per row whose clicks do not click the row', async () => {
    class Table extends App {
        People = [{ Id: 1, Name: 'Ada' }, { Id: 2, Name: 'Grace' }];
        Actions = [{ Text: 'Open', Url: '/people/{Id}' }, { Text: 'Mail', Command: 'mail' }];
        Rows = 0;
        Chosen = [];
    }
    const { app, query, all, errors } = mount(`<data-table items="{{People}}" columns="{{['Name']}}" actions="{{Actions}}" actions-header="Do"
        @on-row-click="Rows++" @on-row-action="Chosen = [...Chosen, $args.Item.Name + ':' + ($args.Command ?? $args.Href)]"></data-table>`, Table);
    await settle();
    assert.equal(query('th.afx-table-actions').textContent.trim(), 'Do');
    assert.equal(all('td.afx-table-actions dropdown-button').length, 2);
    assert.deepEqual(all('td.afx-table-actions a[role=menuitem]').map(link => link.getAttribute('href')), ['/people/1', '/people/2']);
    const second = all('td.afx-table-actions')[1];
    second.querySelector('.afx-menu-button').click();
    await settle();
    second.querySelectorAll('[role=menuitem]')[1].click();
    await settle();
    assert.deepEqual(app.Chosen, ['Grace:mail']);
    assert.equal(app.Rows, 0);
    all('.afx-table-row td')[0].click();
    assert.equal(app.Rows, 1);
    assert.equal(errors.length, 0);
});

test('a data table puts its actions column first when ActionsPosition is start', async () => {
    class Table extends App {
        People = [{ Id: 1, Name: 'Ada' }];
        Actions = [{ Text: 'Edit', Command: 'edit' }];
    }
    const { query, all, errors } = mount(`<data-table items="{{People}}" columns="{{['Id', 'Name']}}" actions="{{Actions}}" actions-position="start"></data-table>`, Table);
    await settle();
    const head = all('thead th');
    assert.ok(head[0].classList.contains('afx-table-actions'));
    assert.equal(head.length, 3);
    const cells = all('.afx-table-row td');
    assert.ok(cells[0].classList.contains('afx-table-actions-start'));
    assert.equal(cells[1].textContent.trim(), '1');
    assert.equal(all('td.afx-table-actions').length, 1);
    assert.ok(query('td.afx-table-actions dropdown-button'));
    assert.equal(errors.length, 0);
});

test('a data table passes ActionsLabel and ActionsVariant to each row menu', async () => {
    class Table extends App {
        People = [{ Id: 1, Name: 'Ada' }];
        Actions = [{ Text: 'Edit', Command: 'edit' }];
    }
    const { query, errors } = mount(`<data-table items="{{People}}" columns="{{['Name']}}" actions="{{Actions}}" actions-label="Actions" actions-variant="default"></data-table>`, Table);
    await settle();
    const button = query('td.afx-table-actions .afx-menu-button');
    assert.ok(button.classList.contains('afx-menu-default'));
    assert.equal(query('td.afx-table-actions .afx-menu-label').textContent, 'Actions');
    assert.equal(errors.length, 0);
});
