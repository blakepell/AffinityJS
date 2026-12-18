import { App } from '/src/affinity.js';

// Line icons as data URLs. The menu draws them in the text colour, so the active one takes the accent.
const icon = path => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`);
const icons = {
    dashboards: icon('M12 13m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13.45 11.55L15.5 9.5M6.4 20a9 9 0 1 1 11.2 0z'),
    interface: icon('M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3M12 12l8-4.5M12 12v9M12 12L4 7.5'),
    forms: icon('M9 11l3 3l8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9'),
    extra: icon('M12 17.75l-6.17 3.24 1.18-6.87-5-4.86 6.9-1 3.09-6.26 3.09 6.26 6.9 1-5 4.86 1.18 6.87z'),
    layout: icon('M4 4h6v8H4zM4 16h6v4H4zM14 12h6v8h-6zM14 4h6v4h-6z'),
    plugins: icon('M9.785 6l8.215 8.215l-2.054 2.054a5.81 5.81 0 1 1-8.215-8.215zM4 20l3.5-3.5M15 4l-3.5 3.5M20 9l-3.5 3.5'),
    addons: icon('M3 8h18v4H3zM12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5'),
    help: icon('M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M15 15l3.35 3.35M9 15l-3.35 3.35M5.65 5.65L9 9M18.35 5.65L15 9')
};

// Who may see what: a page with Roles is only for those roles. Everything else is for everyone.
const editors = ['Administrator', 'Editor'];
const admins = ['Administrator'];
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// One link: its URL is #/<area>/<page>, and 'New' marks a recent page.
const page = (area, text, extra = {}) => ({ Text: text, Url: `#/${area}/${slug(text)}`, ...extra });
const pages = (area, list) => list.map(text => Array.isArray(text) ? page(area, text[0], text[1]) : page(area, text));
const isNew = { Badge: 'New' };

// The whole menu, the way a server might hold it before trimming it for one user.
const site = columns => [
    { Text: 'Dashboards', Icon: icons.dashboards, Match: '#/dashboards', Items: pages('dashboards', ['Default', ['Crypto', { ...isNew, Roles: editors }], ['CRM', { ...isNew, Roles: editors }]]) },
    {
        Text: 'Interface', Icon: icons.interface, Columns: columns, Match: '#/interface', Items: [
            ...pages('interface', ['Accordion', 'Alerts', 'Avatars', 'Badges', ['Banner', isNew], 'Blank page', 'Buttons', 'Carousel', 'Clipboard', 'Inline code',
                ['Code block', isNew], 'Colors', 'Color contrast', 'Confetti', 'Data grid', 'Dropdowns', ['File icon', isNew], ['Hover gallery', isNew], ['Icon lists', isNew],
                ['Image labels', isNew], 'Legend', 'Lists', 'Modals', ['Mockup browser', isNew], 'Prose', 'Navigation', ['Nav overflow', isNew], 'Offcanvas', 'Pagination',
                'Password strength', ['Patterns', isNew], 'Placeholder', 'Progress', 'Segmented control', 'Scroll spy', ['Shape', isNew], 'Signal', 'Social icons', 'Sparkline',
                'Stars rating', 'Steps', ['Number input', isNew], 'Tables', 'Tabs', 'Switch icons', 'Tags', 'Text shimmer', 'Toasts', 'Toggler', 'Tracking', 'Typography']),
            { Text: 'Authentication', Items: pages('interface/auth', ['Sign in', 'Sign in link', 'Sign in with illustration', 'Sign in with cover', 'Sign up', 'Forgot password', 'Terms of service', 'Lock screen', ['Onboarding', isNew], '2 step verification', '2 step verification code']) },
            { Text: 'Cards', Items: pages('interface/cards', ['Sample cards', 'Card actions', ['Card gradients', isNew], 'Cards masonry', ['Bento grid', isNew]]) },
            { Text: 'Error pages', Items: pages('interface/errors', ['404 page', '500 page', 'Maintenance page']) }
        ]
    },
    { Text: 'Forms', Icon: icons.forms, Match: '#/forms', Roles: editors, Items: pages('forms', ['Form elements', ['Input mask', isNew], 'Form layouts', ['Combobox', isNew], ['Phone input', isNew]]) },
    {
        Text: 'Extra', Icon: icons.extra, Columns: 2, Match: '#/extra', Items: [
            ...pages('extra', ['Activity', ['Billing', { ...isNew, Roles: admins }], ['Shopping cart', isNew], 'Chat', ['Email inbox', isNew], 'Cookie banner', 'Empty page', 'FAQ',
                'Gallery', 'Invoice', ['Pay', isNew], 'Job listing', ['License', { Roles: admins }], ['Logs', { Roles: admins }], 'Marketing', 'Music', 'Page loader', 'Photogrid',
                'Pricing cards', 'Pricing table', 'Search results', ['Settings', { Roles: editors }], ['Settings plan', { Roles: admins }], 'Signatures', 'Text features',
                'Trial ended', 'Uptime monitor', ['Users', { Roles: admins }], 'Widgets', 'Wizard']),
            { Text: 'Tasks', Items: pages('extra/tasks', ['Kanban', 'Task list']) }
        ]
    },
    { Text: 'Layout', Icon: icons.layout, Columns: 2, Match: '#/layout', Roles: admins, Items: pages('layout', ['Boxed', 'Condensed', 'Fluid', 'Fluid vertical', 'Horizontal', 'Navbar dark', 'Navbar floating', 'Navbar sticky', 'Right vertical', 'RTL mode', 'Vertical', 'Vertical transparent', 'Vertical floating', ['Folded sidebar', isNew], ['Folded hover', isNew]]) },
    { Text: 'Plugins', Icon: icons.plugins, Columns: 2, Match: '#/plugins', Roles: editors, Items: pages('plugins', ['Charts', 'Charts advanced', 'Color picker', ['Date picker', isNew], 'Datatables', ['Dropzone', isNew], ['Sortable', isNew], 'Fullcalendar', 'Inline player', 'Lightbox', 'Map', 'Map fullsize', ['Map blocks', isNew], 'Map vector', ['Tour', isNew], 'WYSIWYG editor']) },
    { Text: 'Addons', Icon: icons.addons, Match: '#/addons', Roles: admins, Items: pages('addons', ['Icons', 'Emails', 'Flags', 'Illustrations', 'Payment providers']) },
    {
        Text: 'Help', Icon: icons.help, Match: '#/help', Items: [
            { Text: 'Documentation', Url: '#/help/documentation', Description: 'Guides and reference' },
            { Text: 'Changelog', Url: '#/help/changelog', Description: 'What changed in each release' },
            '-',
            { Text: 'Sign out', Command: 'sign-out' }
        ]
    }
];

// What the server sends one user: only the pages their role may open. The menu drops any area left empty.
function menuFor(role, items) {
    return items.filter(item => typeof item !== 'object' || !item.Roles || item.Roles.includes(role))
        .map(item => typeof item === 'object' && item.Items ? { ...item, Items: menuFor(role, item.Items) } : item);
}

// Every link in a menu, with the top-level item it is under, for the breadcrumb.
function links(items, top = null) {
    return items.flatMap(item => typeof item !== 'object' ? [] : item.Items ? links(item.Items, top ?? item) : item.Url ? [{ ...item, Top: top }] : []);
}

class MegaMenuDemo extends App {
    Role = 'Administrator';
    InterfaceColumns = '3';
    Accent = '#066fd1';
    Hover = false;
    Width = '100%';
    Path = '#/dashboards/default';
    DocPath = '/guide/binding';
    LastClick = '';

    get Menu() { return menuFor(this.Role, site(Number(this.InterfaceColumns))); }
    get Links() { return links(this.Menu); }
    get Total() { return links(site(3)).length; }
    get Count() { return this.Links.length; }
    get Current() { return this.Links.find(link => link.Url === this.Path); }
    get Page() { return this.Current?.Text ?? 'Not in this menu'; }
    get Crumb() { return this.Current ? this.Current.Top.Text.toUpperCase() : 'NO ACCESS'; }
    get Initials() { return this.Role.slice(0, 2).toUpperCase(); }

    // The preview is one page, so links change the current path instead of navigating.
    Go(args) {
        args.Event.preventDefault();
        this.LastClick = args.Command ?? args.Href;
        if (args.Href) this.Path = args.Href;
    }

    DocGo(args) {
        args.Event.preventDefault();
        this.LastClick = args.Href;
        this.DocPath = args.Href;
    }
}

new MegaMenuDemo().Mount('#app');
