import { App } from '../src/affinity.js';
import { examples, componentSources } from './catalog.js';
import { renderCode, renderMarkdown } from './source-view.js';

const $ = selector => document.querySelector(selector);
let current;
let sources = [];
let activeSource = 0;
let editing = false;
let revision = 0;
let docsLoaded = false;
let previewSequence = 0;
let ready = false;
const drafts = new Map();

// The sidebar filter is a <search-box>; mounting a bare App lets the library compile it.
new App().Mount('#search-host');
const search = App.GetInstance($('#search'));

function feedback(message = '', error = false) {
    $('#feedback').textContent = message;
    $('#feedback').classList.toggle('error', error);
}
function renderNavigation() {
    const filter = search.Value.trim().toLowerCase();
    const nav = $('#example-nav');
    nav.replaceChildren();
    let count = 0;
    const icons = { Essentials: '{}', 'Layout & identity': '⊞', Components: '◇', Application: '↗' };
    for (const group of [...new Set(examples.map(example => example.group))]) {
        const matches = examples.filter(example => example.group === group &&
            (example.title + ' ' + example.description + ' ' + example.tags.join(' ')).toLowerCase().includes(filter));
        if (!matches.length) continue;
        const section = document.createElement('section');
        const heading = document.createElement('h2');
        heading.textContent = group;
        section.append(heading);
        for (const example of matches) {
            const link = document.createElement('a');
            link.href = '#example/' + example.id;
            if (current?.id === example.id && !$('#example-view').hidden) link.setAttribute('aria-current', 'page');
            const icon = document.createElement('span');
            icon.className = 'nav-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = icons[group];
            link.append(icon, document.createTextNode(example.title));
            section.append(link);
            count++;
        }
        nav.append(section);
    }
    $('#example-count').textContent = count;
    $('#no-results').hidden = count !== 0;
}

async function getSource(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Could not load ' + url + ' (' + response.status + ')');
    return response.text();
}
function saveEditor() {
    if (!ready || !sources.length || !editing) return;
    sources[activeSource].text = $('#editor').value;
    drafts.set(current.id, sources.map(source => ({ ...source })));
}
function renderTabs() {
    const tabs = $('#source-tabs');
    tabs.replaceChildren();
    sources.forEach((source, index) => {
        const tab = document.createElement('button');
        tab.textContent = source.label;
        tab.setAttribute('role', 'tab');
        tab.id = 'source-tab-' + index;
        tab.setAttribute('aria-selected', String(index === activeSource));
        tab.setAttribute('aria-controls', 'source-content');
        tab.tabIndex = index === activeSource ? 0 : -1;
        tab.addEventListener('click', () => { saveEditor(); activeSource = index; editing = false; renderSource(); });
        tab.addEventListener('keydown', event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? sources.length - 1 :
                (index + (event.key === 'ArrowRight' ? 1 : -1) + sources.length) % sources.length;
            saveEditor(); activeSource = next; editing = false; renderSource();
            $('#source-tab-' + next).focus();
        });
        tabs.append(tab);
    });
}
function renderSource() {
    renderTabs();
    const source = sources[activeSource];
    $('#filename').textContent = source.path;
    $('#source-content').setAttribute('aria-labelledby', 'source-tab-' + activeSource);
    $('#source-meta').textContent = source.text.trimEnd().split('\n').length + ' lines · ' + source.language;
    $('#edit-state').textContent = sources.some(file => file.text !== file.original) ? 'Local edits' : 'Original source';
    $('#edit').hidden = !source.editable;
    $('#edit').textContent = editing ? 'View highlighted' : 'Edit source';
    $('#edit').setAttribute('aria-pressed', String(editing));
    $('#editor').hidden = !editing;
    $('#code').hidden = editing;
    if (editing) {
        $('#editor').value = source.text;
        $('#editor').focus();
    } else renderCode($('#highlighted'), source.text, source.language);
}

// Example code runs from a blob: URL, which cannot resolve "/src/..." or "./x.js".
// Resolve static and dynamic import specifiers against the example's real location.
function absoluteImports(js) {
    const base = new URL('/examples/gallery/' + current.id + '.js', location.origin);
    return js.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{0,2}\/[^'"]*)\2/g,
        (match, prefix, quote, specifier) => prefix + quote + new URL(specifier, base).href + quote);
}

function runPreview() {
    if (!ready) return;
    saveEditor();
    const html = sources.find(source => source.label === 'HTML').text;
    const js = sources.find(source => source.label === 'JavaScript').text;
    const sequence = ++previewSequence;
    // A new iframe document gives each run its own registry, DOM and timers.
    // This is a trusted-code playground, not a sandbox for untrusted programs.
    const payload = JSON.stringify({ html, js: absoluteImports(js) }).replace(/</g, '\\u003c');
    const boot = [
        'const source = ' + payload + ';',
        'const parentOrigin = ' + JSON.stringify(location.origin) + ';',
        'const fail = error => { const p = document.createElement("pre"); p.className = "preview-failure"; p.setAttribute("role", "alert"); p.textContent = error?.message || String(error); document.body.append(p); };',
        'window.addEventListener("error", event => fail(event.error || event.message));',
        'window.addEventListener("unhandledrejection", event => fail(event.reason));',
        'document.body.innerHTML = source.html;',
        'try {',
        ' // Have the font before mounting, so the text does not reflow when it arrives.',
        ' await document.fonts.load("14px Inter").catch(() => {});',
        ' const { App } = await import("/src/affinity.js");',
        ' const mount = App.prototype.Mount;',
        ' App.prototype.Mount = function(...args) { if (!this.OnError.Count) this.OnError.Subscribe((sender, args) => fail(args.Error)); return mount.apply(this, args); };',
        ' const url = URL.createObjectURL(new Blob([source.js], { type: "text/javascript" }));',
        ' try { await import(url); } finally { URL.revokeObjectURL(url); }',
        ' parent.postMessage({ type: "affinity-preview-ready", sequence: ' + sequence + ' }, parentOrigin);',
        ' const report = () => parent.postMessage({ type: "affinity-preview-height", sequence: ' + sequence + ', height: Math.ceil(document.body.getBoundingClientRect().bottom + scrollY + parseFloat(getComputedStyle(document.body).marginBottom)) }, parentOrigin);',
        ' new ResizeObserver(report).observe(document.body); report();',
        ' // A modal drawer can only cover its own frame, so ask the studio to stretch the frame over the whole window while the page is locked.',
        ' const overlay = () => { const open = document.documentElement.classList.contains("afx-scroll-lock"); document.documentElement.toggleAttribute("data-overlay", open); parent.postMessage({ type: "affinity-preview-overlay", sequence: ' + sequence + ', open }, parentOrigin); };',
        ' new MutationObserver(overlay).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });',
        '} catch(error) { fail(error); parent.postMessage({ type: "affinity-preview-error", sequence: ' + sequence + ', message: error.message }, parentOrigin); }'
    ].join('\n');
    const frame = document.createElement('iframe');
    frame.id = 'preview';
    frame.title = current.title + ' live preview';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
    frame.referrerPolicy = 'no-referrer';
    frame.srcdoc = '<!doctype html><html lang="en" data-theme="' + document.documentElement.dataset.theme + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<base href="' + location.origin + '/"><link rel="stylesheet" href="/examples/preview.css"></head><body><script type="module">' +
        boot + '</script></body></html>';
    $('#preview').replaceWith(frame);
    feedback('Starting preview…');
}

async function showExample(id, token) {
    current = examples.find(example => example.id === id) || examples[0];
    $('#example-view').hidden = false;
    $('#docs-view').hidden = true;
    $('#examples-link').setAttribute('aria-current', 'page');
    $('#reference-link').removeAttribute('aria-current');
    $('#group-name').textContent = current.group.toUpperCase();
    $('#example-title').textContent = current.title;
    $('#example-summary').textContent = current.summary;
    $('#description').textContent = current.description;
    $('#try-text').textContent = current.try;
    $('#feature-reference').href = '#docs/' + current.docs;
    $('#key-explainer').hidden = current.id !== 'keyed';
    $('#next-example').href = '#example/' + examples[(examples.indexOf(current) + 1) % examples.length].id;
    $('#tags').replaceChildren(...current.tags.map(tag => {
        const span = document.createElement('span'); span.textContent = tag; return span;
    }));
    document.title = current.title + ' · AffinityJS';
    renderNavigation();
    ready = false;
    $('#run').disabled = $('#reset').disabled = $('#copy').disabled = $('#edit').disabled = true;
    feedback('Loading source…');
    const descriptors = [
        { label: 'HTML', path: '/examples/gallery/' + current.id + '.html', language: 'html', editable: true },
        { label: 'JavaScript', path: '/examples/gallery/' + current.id + '.js', language: 'javascript', editable: true }
    ];
    if (componentSources[current.id]) descriptors.push({ label: 'Component', path: componentSources[current.id], language: 'javascript' });
    if (current.id === 'razor') {
        descriptors.push({ label: 'Razor', path: '/examples/RazorDemo/Pages/Index.cshtml', language: 'cshtml' });
        descriptors.push({ label: 'Page model', path: '/examples/RazorDemo/Pages/Index.cshtml.cs', language: 'csharp' });
    }
    const loaded = await Promise.all(descriptors.map(async source => {
        const text = await getSource(source.path); return { ...source, text, original: text };
    }));
    if (token !== revision) return;
    sources = drafts.get(current.id) || loaded;
    activeSource = 0;
    editing = false;
    ready = true;
    $('#run').disabled = $('#reset').disabled = $('#copy').disabled = $('#edit').disabled = false;
    renderSource();
    runPreview();
}
async function route() {
    saveEditor();
    const token = ++revision;
    const [view, id] = location.hash.slice(1).split('/');
    try {
        if (view === 'docs') {
            ready = false;
            $('#example-view').hidden = true;
            $('#docs-view').hidden = false;
            $('#reference-link').setAttribute('aria-current', 'page');
            $('#examples-link').removeAttribute('aria-current');
            $('#preview').srcdoc = ''; // Release the example's timers and listeners.
            document.title = 'Reference · AffinityJS';
            renderNavigation();
            if (!docsLoaded) {
                const markdown = await getSource('/README.md');
                if (token !== revision) return;
                renderMarkdown(markdown, $('#documentation'), $('#docs-toc'));
                docsLoaded = true;
            }
            if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
            else window.scrollTo(0, 0);
        } else await showExample(id, token);
    } catch (error) {
        if (token !== revision) return;
        feedback(error.message, true);
        if (view === 'docs') $('#documentation').textContent = error.message;
    }
}
search.Searched.Subscribe(renderNavigation);
$('#edit').addEventListener('click', () => { saveEditor(); editing = !editing; renderSource(); });
$('#editor').addEventListener('input', () => {
    saveEditor();
    $('#edit-state').textContent = 'Local edits · Run to apply';
    $('#source-meta').textContent = $('#editor').value.split('\n').length + ' lines · ' + sources[activeSource].language;
});
$('#editor').addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); runPreview(); }
});
$('#run').addEventListener('click', runPreview);
$('#reset').addEventListener('click', () => {
    sources.forEach(source => { source.text = source.original; });
    drafts.delete(current.id);
    editing = false;
    renderSource(); runPreview();
});
$('#copy').addEventListener('click', async () => {
    saveEditor();
    try {
        await navigator.clipboard.writeText(sources[activeSource].text);
        feedback('Copied ' + sources[activeSource].label + ' source.');
    } catch {
        // Keep source usable when clipboard permissions are unavailable.
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents($('#highlighted'));
        selection.removeAllRanges(); selection.addRange(range);
        feedback('Clipboard unavailable. Select the source and press Ctrl+C / Command+C.');
    }
});
window.addEventListener('message', event => {
    if (event.source !== $('#preview').contentWindow || event.origin !== location.origin || event.data?.sequence !== previewSequence) return;
    if (event.data.type === 'affinity-preview-height') $('#preview').style.height = Math.max(200, event.data.height) + 'px';
    if (event.data.type === 'affinity-preview-overlay') $('#preview').classList.toggle('preview-overlay', event.data.open === true);
    if (event.data.type === 'affinity-preview-ready') feedback('Preview ready · Changes stay in this browser tab.');
    if (event.data.type === 'affinity-preview-error') feedback('Preview error: ' + event.data.message, true);
});
function applyTheme(theme, save) {
    document.documentElement.dataset.theme = theme;
    const button = $('#theme-toggle');
    button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    try { const doc = $('#preview')?.contentDocument; if (doc) doc.documentElement.dataset.theme = theme; } catch { /* preview not ready */ }
    if (save) document.cookie = 'theme=' + theme + '; path=/; max-age=31536000; SameSite=Lax';
}
$('#theme-toggle').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));
applyTheme(document.documentElement.dataset.theme || 'light', false);
window.addEventListener('hashchange', route);
route();

