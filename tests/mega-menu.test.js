import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, MegaMenu } from '../src/affinity.js';
import { isSamePage, isInArea, panelEntries } from '../src/components/mega-menu/mega-menu.js';

const cleanups = [];
const settle = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { while (cleanups.length) cleanups.pop()(); delete globalThis.document; });

function mount(html, Type = App) {
    const window = new Window({ url: 'https://example.test/' });
    globalThis.document = window.document;
    const root = document.createElement('main');
    root.innerHTML = html;
    document.body.append(root);
    const app = new Type();
    const errors = [];
    app.OnError.Subscribe((sender, args) => errors.push(args));
    app.Mount(root);
    cleanups.push(() => { app.Dispose(); window.happyDOM.abort(); window.close(); });
    return { window, root, app, errors, menu: App.GetInstance(root.querySelector('mega-menu')), query: selector => root.querySelector(selector), all: selector => [...root.querySelectorAll(selector)] };
}
const click = element => element.dispatchEvent(new globalThis.document.defaultView.MouseEvent('click', { bubbles: true, cancelable: true }));
const key = (element, name) => element.dispatchEvent(new globalThis.document.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const labels = all => all('.afx-mega-item').filter(item => !item.closest('[hidden]')).map(item => item.querySelector('.afx-mega-label').textContent);
const openPanels = all => all('.afx-mega-panel-open');

const markup = `<mega-menu aria-label="Main" current="{{Path}}" @item-click="Clicks.push($args.Text + '|' + $args.Href)">
    <a slot="start" href="/">Brand</a>
    <mega-menu-item label="Home" url="/home"></mega-menu-item>
    <mega-menu-item label="Forms" columns="2" match="/forms">
        <h6>Inputs</h6>
        <a href="/forms/elements">Form elements</a>
        <a href="/forms/mask">Input mask</a>
        <hr>
        <button>Reset layout</button>
    </mega-menu-item>
    <mega-menu-item label="Help" name="help"><a href="/docs">Docs</a></mega-menu-item>
    <span slot="end">Signed in</span>
</mega-menu>`;

class Site extends App { Path = '/home'; Clicks = []; }

test('draws a bar of items from markup, with start and end slots and the panel content decorated', async () => {
    const { all, query, errors } = mount(markup, Site);
    await settle();
    assert.deepEqual(labels(all), ['Home', 'Forms', 'Help']);
    assert.equal(query('nav.afx-mega').getAttribute('aria-label'), 'Main');
    assert.equal(query('.afx-mega-start').textContent, 'Brand');
    assert.equal(query('.afx-mega-end').textContent, 'Signed in');
    // Home has a URL and nothing to open: a link. The others are buttons controlling panels.
    const [home, forms] = all('.afx-mega-top');
    assert.equal(home.localName, 'a');
    assert.equal(home.getAttribute('href'), '/home');
    assert.equal(forms.localName, 'button');
    assert.equal(forms.getAttribute('aria-expanded'), 'false');
    assert.equal(forms.getAttribute('aria-controls'), query('#' + forms.getAttribute('aria-controls')).id);
    const panel = query('#' + forms.getAttribute('aria-controls'));
    assert.ok(panel.querySelector('h6').classList.contains('afx-mega-header'));
    assert.ok(panel.querySelector('hr').classList.contains('afx-mega-separator'));
    assert.equal(panel.querySelector('button').getAttribute('type'), 'button');
    assert.equal(panel.querySelector('.afx-mega-content').style.getPropertyValue('--afx-mega-columns'), '2');
    // No icons were given, so no icon wrappers have content.
    assert.equal(all('.afx-mega-icon').filter(icon => icon.childElementCount).length, 0);
    assert.deepEqual(errors, []);
});

test('the item the current page is in is active: its URL, one of its links, or its match prefix', async () => {
    const { app, all, menu, errors } = mount(markup, Site);
    await settle();
    const active = () => all('.afx-mega-item.afx-mega-active').map(item => item.querySelector('.afx-mega-label').textContent);
    assert.deepEqual(active(), ['Home']);
    assert.equal(all('.afx-mega-top')[0].getAttribute('aria-current'), 'page');
    app.Path = '/forms/mask';
    await settle();
    assert.deepEqual(active(), ['Forms']);
    assert.equal(menu.ActiveItem.Text, 'Forms');
    const current = all('a[aria-current=page]');
    assert.deepEqual(current.map(link => link.textContent), ['Input mask']);
    // A page the menu does not list, in the Forms area by its prefix.
    app.Path = '/forms/validation/summary';
    await settle();
    assert.deepEqual(active(), ['Forms']);
    assert.equal(all('a[aria-current=page]').length, 0);
    // A prefix ends on a whole segment.
    app.Path = '/formsets';
    await settle();
    assert.deepEqual(active(), []);
    // A full address with a trailing slash and a query string matches the link.
    app.Path = 'https://example.test/docs/?q=1';
    await settle();
    assert.deepEqual(active(), ['Help']);
    assert.deepEqual(errors, []);
});

test('Area names the active item outright, by name or label', async () => {
    class Areas extends Site { Path = '/forms/mask'; Area = 'help'; }
    const { app, all, errors } = mount(markup.replace('current="{{Path}}"', 'current="{{Path}}" area="{{Area}}"'), Areas);
    await settle();
    const active = () => all('.afx-mega-item.afx-mega-active').map(item => item.querySelector('.afx-mega-label').textContent);
    assert.deepEqual(active(), ['Help']);
    // The current link is still marked in its panel.
    assert.deepEqual(all('a[aria-current=page]').map(link => link.textContent), ['Input mask']);
    app.Area = 'Home';
    await settle();
    assert.deepEqual(active(), ['Home']);
    app.Area = '';
    await settle();
    assert.deepEqual(active(), ['Forms']);
    assert.deepEqual(errors, []);
});

test('clicking an item opens its panel, only one is open at a time, and choosing a link raises ItemClick and closes it', async () => {
    const { app, all, menu, errors } = mount(markup, Site);
    await settle();
    const opened = [];
    menu.OpenChanged.Subscribe((sender, args) => opened.push(args.Item.Text + ':' + args.IsOpen));
    const [, forms, help] = all('.afx-mega-top');
    click(forms);
    await settle();
    assert.equal(forms.getAttribute('aria-expanded'), 'true');
    assert.equal(openPanels(all).length, 1);
    assert.equal(menu.OpenItem.Text, 'Forms');
    click(help);
    await settle();
    assert.equal(forms.getAttribute('aria-expanded'), 'false');
    assert.equal(help.getAttribute('aria-expanded'), 'true');
    assert.equal(openPanels(all).length, 1);
    const docs = all('.afx-mega-panel-open a')[0];
    docs.addEventListener('click', event => event.preventDefault());
    click(docs);
    await settle();
    assert.deepEqual(app.Clicks, ['Docs|/docs']);
    assert.equal(menu.OpenItem, null);
    assert.equal(openPanels(all).length, 0);
    assert.deepEqual(opened, ['Forms:true', 'Forms:false', 'Help:true', 'Help:false']);
    // Clicking the open item's button again closes it.
    click(forms);
    click(forms);
    await settle();
    assert.equal(menu.OpenItem, null);
    assert.deepEqual(errors, []);
});

test('the keyboard opens panels, moves through their links and between items, and Escape closes', async () => {
    const { all, menu, window, errors } = mount(markup, Site);
    await settle();
    const [home, forms, help] = all('.afx-mega-top');
    home.focus();
    key(home, 'ArrowRight');
    assert.equal(window.document.activeElement, forms);
    key(forms, 'ArrowDown');
    await settle();
    assert.equal(menu.OpenItem.Text, 'Forms');
    const links = all('.afx-mega-panel-open .afx-mega-link');
    assert.deepEqual(links.map(link => link.textContent.trim()), ['Form elements', 'Input mask', 'Reset layout']);
    assert.equal(window.document.activeElement, links[0]);
    key(links[0], 'ArrowDown');
    assert.equal(window.document.activeElement, links[1]);
    key(links[1], 'ArrowUp');
    key(links[0], 'ArrowUp');
    assert.equal(window.document.activeElement, links[2]);
    key(links[2], 'Escape');
    await settle();
    assert.equal(menu.OpenItem, null);
    assert.equal(window.document.activeElement, forms);
    // With a panel open, moving to the next item opens that one instead.
    key(forms, 'ArrowUp');
    await settle();
    assert.equal(window.document.activeElement, all('.afx-mega-panel-open .afx-mega-link').at(-1));
    key(forms, 'ArrowRight');
    await settle();
    assert.equal(menu.OpenItem.Text, 'Help');
    assert.equal(window.document.activeElement, help);
    key(help, 'Home');
    await settle();
    assert.equal(window.document.activeElement, home);
    assert.equal(menu.OpenItem, null);
    assert.deepEqual(errors, []);
});

const data = [
    { Text: 'Home', Url: '/', Icon: '/icons/home.svg' },
    {
        Text: 'Interface', Icon: 'ti ti-package', Columns: 3, Items: [
            { Text: 'Accordion', Url: '/accordion' },
            { Text: 'Banner', Url: '/banner', Badge: 'New' },
            { Text: 'Authentication', Items: [{ Text: 'Sign in', Url: '/sign-in' }, { Text: 'Sign up', Url: '/sign-up', Hidden: true }] },
            { Text: 'Admin only', Items: [{ Text: 'Audit', Url: '/audit', Hidden: true }] },
            '-',
            { Header: 'Tools' },
            { Text: 'Export', Command: 'export', Description: 'Download as CSV' },
            { Text: 'Purge', Url: '/purge', Disabled: true }
        ]
    },
    { Text: 'Reports', Items: [{ Text: 'Sales', Url: '/sales', Hidden: true }] },
    { Text: 'Secret', Url: '/secret', Hidden: true }
];

test('draws items from data: icons, columns, badges, groups, headings and commands, dropping what is hidden or empty', async () => {
    class Data extends App { Menu = data; Path = '/sign-in'; Clicks = []; }
    const { app, all, query, errors } = mount('<mega-menu items="{{Menu}}" current="{{Path}}" @item-click="Clicks.push($args.Command || $args.Href)"></mega-menu>', Data);
    await settle();
    // Reports has nothing visible to open and no URL, and Secret is hidden.
    assert.deepEqual(labels(all), ['Home', 'Interface']);
    const [home, iface] = all('.afx-mega-item');
    assert.match(home.querySelector('.afx-mega-icon-image').getAttribute('style'), /--afx-icon: url\("\/icons\/home\.svg"\)/);
    assert.equal(iface.querySelector('.afx-mega-icon i').className, 'ti ti-package');
    assert.ok(iface.classList.contains('afx-mega-active'));
    const panel = iface.querySelector('.afx-mega-panel');
    assert.equal(panel.querySelector('.afx-mega-content').style.getPropertyValue('--afx-mega-columns'), '3');
    assert.equal(panel.querySelector('.afx-mega-badge').textContent, 'New');
    // The group keeps only its visible link, and the empty Admin only group is gone.
    assert.deepEqual([...panel.querySelectorAll('.afx-mega-group')].map(group => group.getAttribute('aria-label')), ['Authentication']);
    assert.deepEqual([...panel.querySelectorAll('.afx-mega-group a')].map(link => link.textContent), ['Sign in']);
    assert.equal(panel.querySelector('.afx-mega-group a').getAttribute('aria-current'), 'page');
    assert.deepEqual([...panel.querySelectorAll('.afx-mega-header:not([aria-hidden])')].map(header => header.textContent), ['Tools']);
    assert.equal(panel.querySelector('.afx-mega-description').textContent, 'Download as CSV');
    const purge = [...panel.querySelectorAll('a')].find(link => link.textContent === 'Purge');
    assert.equal(purge.getAttribute('aria-disabled'), 'true');
    assert.equal(purge.hasAttribute('href'), false);
    click(iface.querySelector('.afx-mega-top'));
    await settle();
    click(purge);
    click([...panel.querySelectorAll('button.afx-mega-link')].find(button => button.textContent.includes('Export')));
    await settle();
    assert.deepEqual(app.Clicks, ['export']);
    // The server sends a smaller menu: it is redrawn.
    app.Menu = [data[0]];
    await settle();
    assert.deepEqual(labels(all), ['Home']);
    assert.equal(query('.afx-mega-active'), null);
    assert.deepEqual(errors, []);
});

test('data items come before markup items, and Columns on the menu is the default', async () => {
    class Mixed extends App { Menu = [{ Text: 'Data', Items: [{ Text: 'A', Url: '/a' }] }]; }
    const { all, menu, errors } = mount('<mega-menu items="{{Menu}}" columns="5"><mega-menu-item label="Markup"><a href="/b">B</a></mega-menu-item></mega-menu>', Mixed);
    await settle();
    assert.deepEqual(labels(all), ['Data', 'Markup']);
    assert.equal(menu.Columns, 3);
    assert.deepEqual(all('.afx-mega-content').map(content => content.style.getPropertyValue('--afx-mega-columns')), ['3', '3']);
    assert.equal(menu.Open('Markup'), true);
    await settle();
    assert.equal(menu.OpenItem.Text, 'Markup');
    menu.Close();
    assert.equal(menu instanceof MegaMenu, true);
    assert.deepEqual(errors, []);
});

test('URL matching ignores trailing slashes, index pages and queries, and needs the hash when the link has one', () => {
    const base = 'https://example.test/app/';
    assert.equal(isSamePage('/forms/', '/forms?tab=2', base), true);
    assert.equal(isSamePage('/docs/index.html', '/docs', base), true);
    assert.equal(isSamePage('#/forms/combobox', '#/forms/combobox', base), true);
    assert.equal(isSamePage('#/forms/combobox', '#/forms/mask', base), false);
    assert.equal(isSamePage('#', '#', base), false);
    assert.equal(isSamePage('https://other.test/forms', '/forms', base), false);
    assert.equal(isInArea('/forms, /inputs', 'https://example.test/inputs/x', base), true);
    assert.equal(isInArea('#/forms', '#/forms/x', base), true);
    assert.equal(isInArea('/forms', '/formsets', base), false);
    assert.deepEqual(panelEntries(['-', { Header: 'Empty' }, '-', { Text: 'A', Url: '/a' }, '-', '-']).map(entry => entry.Kind), ['link']);
});
