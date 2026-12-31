/**
 * The stylesheet shared by the built-in components.
 *
 * Every colour and radius is a custom property declared with zero specificity, so a
 * page can restyle the components from :root, a container, or one component tag:
 *
 *     :root { --afx-accent: #0f766e; --afx-radius: 4px; }
 *
 * Colours follow the page's `color-scheme` (light or dark) through light-dark().
 *
 * A theme bridge maps the tokens onto a CSS framework's own variables. It is opted in with
 * an attribute on <html> or any container, for example data-afx-theme="bootstrap".
 * Bridges only set --afx-* tokens: no control rule may depend on a bridge.
 */
export const ComponentStyles = `
:where(:root) {
    --afx-accent: #0d6efd;
    --afx-text: #1f2937;
    --afx-muted: #6b7280;
    --afx-placeholder: #9ca3af;
    --afx-border: #d1d5db;
    --afx-border-strong: #9ca3af;
    --afx-surface: #fff;
    --afx-surface-subtle: #f3f4f6;
    --afx-danger: #dc2626;
    --afx-warning: #b45309;
    --afx-radius: 6px;
    --afx-shadow: 0 12px 32px -8px rgb(15 23 42 / .25), 0 2px 6px rgb(15 23 42 / .08);
    --afx-pill-info-foreground: #1e40af;
    --afx-pill-info-background: #dbeafe;
    --afx-pill-warning-foreground: #92400e;
    --afx-pill-warning-background: #fef3c7;
    --afx-pill-error-foreground: #991b1b;
    --afx-pill-error-background: #fee2e2;
    --afx-pill-critical-foreground: #ffffff;
    --afx-pill-critical-background: #be123c;
    --afx-pill-debug-foreground: #334155;
    --afx-pill-debug-background: #e2e8f0;
    --afx-badge-background: #dc2626;
    --afx-badge-foreground: #fff;
    --afx-shield-label-background: #555;
    --afx-shield-label-foreground: #fff;
    --afx-shield-value-background: #6495ed;
    --afx-shield-value-foreground: #fff;
    --afx-mega-badge-foreground: #15803d;
    --afx-mega-badge-background: #dcfce7;
    --afx-popup-z: 1000;
}
@supports (color: light-dark(#000, #fff)) {
    :where(:root) {
        --afx-accent: light-dark(#0d6efd, #4d94ff);
        --afx-text: light-dark(#1f2937, #e5e7eb);
        --afx-muted: light-dark(#6b7280, #9ca3af);
        --afx-placeholder: light-dark(#9ca3af, #6b7280);
        --afx-border: light-dark(#d1d5db, #3b4354);
        --afx-border-strong: light-dark(#9ca3af, #5b6475);
        --afx-surface: light-dark(#fff, #111827);
        --afx-surface-subtle: light-dark(#f3f4f6, #1c2534);
        --afx-danger: light-dark(#dc2626, #f87171);
        --afx-pill-info-foreground: light-dark(#1e40af, #93c5fd);
        --afx-pill-info-background: light-dark(#dbeafe, #172554);
        --afx-pill-warning-foreground: light-dark(#92400e, #fcd34d);
        --afx-pill-warning-background: light-dark(#fef3c7, #451a03);
        --afx-pill-error-foreground: light-dark(#991b1b, #fca5a5);
        --afx-pill-error-background: light-dark(#fee2e2, #450a0a);
        --afx-pill-critical-foreground: light-dark(#ffffff, #ffffff);
        --afx-pill-critical-background: light-dark(#be123c, #9f1239);
        --afx-pill-debug-foreground: light-dark(#334155, #cbd5e1);
        --afx-pill-debug-background: light-dark(#e2e8f0, #1e293b);
        --afx-badge-background: light-dark(#dc2626, #ef4444);
        --afx-warning: light-dark(#b45309, #fbbf24);
        --afx-mega-badge-foreground: light-dark(#15803d, #4ade80);
        --afx-mega-badge-background: light-dark(#dcfce7, #052e16);
    }
}

/*
 * Bootstrap theme bridge (Bootstrap 5.3): data-afx-theme="bootstrap" on <html> or a container.
 * The controls keep their shapes and take Bootstrap's colours and radius, following a custom
 * Bootstrap theme and data-bs-theme="dark". The tokens are declared again under every nested
 * [data-bs-theme], because a custom property takes its var() values where it is declared.
 * When a new token is added above, map it here too.
 */
:where([data-afx-theme=bootstrap], [data-afx-theme=bootstrap] [data-bs-theme]) {
    --afx-accent: var(--bs-primary, #0d6efd);
    --afx-text: var(--bs-body-color, #212529);
    --afx-muted: var(--bs-secondary-color, #6c757d);
    --afx-placeholder: var(--bs-secondary-color, #6c757d);
    --afx-border: var(--bs-border-color, #dee2e6);
    --afx-border-strong: color-mix(in srgb, var(--bs-border-color, #dee2e6), var(--bs-body-color, #212529) 25%);
    --afx-surface: var(--bs-body-bg, #fff);
    --afx-surface-subtle: var(--bs-tertiary-bg, #f8f9fa);
    --afx-danger: var(--bs-form-invalid-color, var(--bs-danger, #dc3545));
    --afx-warning: var(--bs-warning-text-emphasis, #664d03);
    --afx-radius: var(--bs-border-radius, .375rem);
    --afx-shadow: var(--bs-box-shadow, 0 .5rem 1rem rgb(0 0 0 / .15));
    --afx-pill-info-foreground: var(--bs-primary-text-emphasis, #052c65);
    --afx-pill-info-background: var(--bs-primary-bg-subtle, #cfe2ff);
    --afx-pill-warning-foreground: var(--bs-warning-text-emphasis, #664d03);
    --afx-pill-warning-background: var(--bs-warning-bg-subtle, #fff3cd);
    --afx-pill-error-foreground: var(--bs-danger-text-emphasis, #58151c);
    --afx-pill-error-background: var(--bs-danger-bg-subtle, #f8d7da);
    --afx-pill-critical-foreground: #fff;
    --afx-pill-critical-background: var(--bs-danger, #dc3545);
    --afx-pill-debug-foreground: var(--bs-secondary-text-emphasis, #2b2f32);
    --afx-pill-debug-background: var(--bs-secondary-bg-subtle, #e2e3e5);
    --afx-badge-background: var(--bs-danger, #dc3545);
    --afx-badge-foreground: #fff;
    --afx-mega-badge-foreground: var(--bs-success-text-emphasis, #0a3622);
    --afx-mega-badge-background: var(--bs-success-bg-subtle, #d1e7dd);
}


/* Pill colours use the Tailwind blue, amber, red, rose and slate palettes. */
.afx-pill-info { --afx-pill-foreground: var(--afx-pill-info-foreground); --afx-pill-background: var(--afx-pill-info-background); }
.afx-pill-warning { --afx-pill-foreground: var(--afx-pill-warning-foreground); --afx-pill-background: var(--afx-pill-warning-background); }
.afx-pill-error { --afx-pill-foreground: var(--afx-pill-error-foreground); --afx-pill-background: var(--afx-pill-error-background); }
.afx-pill-critical { --afx-pill-foreground: var(--afx-pill-critical-foreground); --afx-pill-background: var(--afx-pill-critical-background); }
.afx-pill-debug { --afx-pill-foreground: var(--afx-pill-debug-foreground); --afx-pill-background: var(--afx-pill-debug-background); }
.afx-pill { display: inline-flex; align-items: center; max-width: 100%; padding: .2em .75em; border-radius: 999px; font-size: .8125em; font-weight: 600; line-height: 1.5; vertical-align: middle; overflow-wrap: anywhere; }

/* Badge label: text with a count badge raised over its top-right corner, or centred after it. */
.afx-badge-label { display: inline-flex; align-items: flex-start; max-width: 100%; vertical-align: baseline; }
.afx-badge-label.afx-badge-right { align-items: center; }
.afx-badge-label-text { min-width: 0; overflow-wrap: anywhere; }
.afx-badge { box-sizing: border-box; flex: none; min-width: 1.6em; height: 1.6em; margin-inline-start: .15em; padding: 0 .45em; border-radius: 999px; color: var(--afx-badge-foreground); font-size: .7em; font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1.6em; text-align: center; white-space: nowrap; transform: translateY(-45%); }
.afx-badge-right .afx-badge { margin-inline-start: .5em; transform: none; }
@media (forced-colors: active) { .afx-badge { border: 1px solid CanvasText; } }

/* Shield: a grey label joined to a coloured value, rounded only on its outer corners. */
.afx-shield { display: inline-flex; align-items: stretch; max-width: 100%; font-size: .8125em; line-height: 1.4; vertical-align: middle; white-space: nowrap; }
.afx-shield-label, .afx-shield-value { display: inline-flex; align-items: center; min-width: 0; padding: 2px 6px; }
.afx-shield-label { border-start-start-radius: var(--afx-shield-radius); border-end-start-radius: var(--afx-shield-radius); }
.afx-shield-value { border-start-end-radius: var(--afx-shield-radius); border-end-end-radius: var(--afx-shield-radius); }
.afx-shield-label:empty { display: none; }
.afx-shield-label:empty + .afx-shield-value { border-radius: var(--afx-shield-radius); }
.afx-shield-value img, .afx-shield-value svg { height: 1em; width: auto; }
.afx-shield-value a { color: inherit; }
@media (forced-colors: active) { .afx-shield { outline: 1px solid CanvasText; } }

carousel-control { display: block; min-width: 0; }
.afx-carousel-dialog { width: min(92vw, 80rem); max-width: none; max-height: 92vh; margin: auto; padding: 0; border: 0; border-radius: var(--afx-radius); background: var(--afx-surface); box-shadow: var(--afx-shadow); }
.afx-carousel-dialog::backdrop { background: rgb(9 15 30 / .72); }
.afx-carousel { position: relative; overflow: hidden; border-radius: var(--afx-radius); background: var(--afx-surface-subtle); color: var(--afx-text); }
.afx-carousel-slides { display: grid; place-items: center; min-height: 10rem; }
.afx-carousel-slides > img { max-width: 100%; max-height: 82vh; object-fit: contain; }
.afx-carousel[hidden], .afx-carousel > [hidden], .afx-carousel-slides > [hidden] { display: none; }
.afx-carousel > button, .afx-carousel-dots > button { display: grid; place-items: center; margin: 0; padding: 0; border: 0; border-radius: 50%; font: inherit; color: white; cursor: pointer; }
.afx-carousel > button { position: absolute; width: 2.5rem; height: 2.5rem; background: rgb(15 23 42 / .65); }
.afx-carousel > button:hover { background: rgb(15 23 42 / .9); }
.afx-carousel > button:focus-visible, .afx-carousel-dots > button:focus-visible { outline: 2px solid white; outline-offset: -3px; }
.afx-carousel-prev, .afx-carousel-next { top: 50%; transform: translateY(-50%); }
.afx-carousel-prev { left: .75rem; }
.afx-carousel-next, .afx-carousel-close { right: .75rem; }
.afx-carousel-close { top: .75rem; }
.afx-carousel-dots { position: absolute; bottom: .75rem; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; justify-content: center; width: max-content; max-width: 90%; padding: 2px 5px; border-radius: 1rem; background: rgb(15 23 42 / .65); }
.afx-carousel-dots > button { width: 24px; height: 24px; background: transparent; }
.afx-carousel-dot::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .5; }
.afx-carousel-dot:hover::before, .afx-carousel-dot[aria-current]::before { opacity: 1; }
.afx-carousel-dot[aria-current]::before { width: 10px; height: 10px; }

/*
 * Tab control: muted tabs on a line, the selected one in the accent colour with an accent
 * underline, and an end slot at the right of the same line. The selectors outrank a page's bare
 * button styles, which the tabs must not pick up.
 */
.afx-tabs { --afx-tabs-padding: 1em 0 0; display: block; min-width: 0; color: var(--afx-text); text-align: start; }
.afx-tabs *, .afx-tabs *::before, .afx-tabs *::after { box-sizing: border-box; }
.afx-tabs-bar { display: flex; align-items: stretch; justify-content: space-between; gap: .75em; min-height: 3em; border-bottom: 1px solid var(--afx-border); }
.afx-tabs-list { display: flex; align-items: stretch; flex: 0 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: thin; }
.afx-tabs .afx-tab { --afx-tab-color: var(--afx-tab-accent, var(--afx-tabs-accent, var(--afx-accent))); flex: none; margin: 0; padding: 0 .9em; border: 0; border-bottom: 2px solid transparent; border-radius: 0; outline: 0; background: none; box-shadow: none; color: var(--afx-muted); font: inherit; font-size: .8125em; font-weight: 500; line-height: 1.5; white-space: nowrap; cursor: pointer; opacity: 1; transition: color .15s, border-color .15s; appearance: none; }
.afx-tabs .afx-tab:hover { color: var(--afx-text); background: none; }
.afx-tabs .afx-tab[aria-selected=true] { color: var(--afx-tab-color); border-bottom-color: var(--afx-tab-color); }
.afx-tabs .afx-tab:focus-visible { outline: 2px solid var(--afx-tab-color); outline-offset: -4px; }
.afx-tabs .afx-tab:disabled { color: var(--afx-muted); opacity: .45; cursor: not-allowed; }
.afx-tabs-end { display: flex; align-items: center; flex: none; gap: .5em; margin-inline-start: auto; color: var(--afx-muted); font-size: .8125em; white-space: nowrap; }
.afx-tabs-end:empty { display: none; }
.afx-tabs-panels { padding: var(--afx-tabs-padding); }
.afx-tab-panel { display: block; min-width: 0; }
.afx-tab-panel[hidden] { display: none; }
.afx-tab-panel:focus { outline: 0; }
.afx-tab-panel:focus-visible { outline: 2px solid var(--afx-tabs-current); outline-offset: 2px; }
.afx-tabs-bordered { --afx-tabs-padding: 1em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); background: var(--afx-surface); }
.afx-tabs-bordered > .afx-tabs-bar { padding-inline: .5em .75em; }

/* A small outlined button for the end slot, like the studio's Copy button. */
.afx-tabs .afx-tabs-action { display: inline-flex; align-items: center; gap: .375em; min-height: 0; margin: 0; padding: .25em .65em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); outline: 0; background: transparent; box-shadow: none; color: var(--afx-muted); font: inherit; line-height: 1.5; white-space: nowrap; cursor: pointer; transition: color .15s, border-color .15s; appearance: none; }
.afx-tabs .afx-tabs-action:hover { border-color: var(--afx-tabs-current); background: transparent; color: var(--afx-tabs-current); }
.afx-tabs .afx-tabs-action:focus-visible { border-color: var(--afx-tabs-current); outline: 2px solid var(--afx-tabs-current); outline-offset: 2px; }
.afx-tabs .afx-tabs-action:disabled { border-color: var(--afx-border); color: var(--afx-muted); opacity: .5; cursor: default; }
.afx-tabs .afx-tabs-action svg { width: 1em; height: 1em; flex: none; }

/* A dropdown-button in the end slot is made as small as an action button. */
.afx-tabs-end .afx .afx-menu-button { gap: .375em; min-height: 0; padding: .25em .5em .25em .65em; font-size: 1em; line-height: 1.5; }
.afx-tabs-end .afx .afx-menu-icon-only { width: auto; min-width: 2em; height: auto; padding: .25em .4em; }

/* .afx-tabs-split joins an action button and a dropdown-button into one split button. */
.afx-tabs-split { display: inline-flex; align-items: stretch; }
.afx-tabs-split > .afx-tabs-action { border-start-end-radius: 0; border-end-end-radius: 0; }
.afx-tabs-split > .afx { margin-inline-start: -1px; }
.afx-tabs-split > .afx .afx-menu-button { height: 100%; border-start-start-radius: 0; border-end-start-radius: 0; }
.afx-tabs-split > .afx-tabs-action:hover, .afx-tabs-split > .afx-tabs-action:focus-visible { position: relative; z-index: 1; }
/* The icon-only menu of a split button shows a chevron rather than the "more" dots. */
.afx-tabs-split .afx-menu-more { background: currentColor; -webkit-mask: var(--afx-tabs-chevron) center / contain no-repeat; mask: var(--afx-tabs-chevron) center / contain no-repeat; --afx-tabs-chevron: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='black' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); }
.afx-tabs-split .afx-menu-more circle { display: none; }
@media (forced-colors: active) { .afx-tabs .afx-tab[aria-selected=true] { border-bottom-color: Highlight; color: Highlight; } }

/*
 * Mega menu: a bar of top-level items, the one the current page is in underlined in the accent
 * colour, opening panels of links in one to three columns. The selectors outrank a page's bare
 * button and heading styles.
 */
.afx-mega { --afx-mega-color: var(--afx-mega-accent, var(--afx-accent)); --afx-mega-column-width: 12.5em; --afx-mega-column-gap: 1em; display: block; min-width: 0; color: var(--afx-text); text-align: start; }
.afx-mega *, .afx-mega *::before, .afx-mega *::after { box-sizing: border-box; }
.afx-mega-bar { display: flex; align-items: stretch; gap: .5em; min-height: 3.5em; padding-inline: .5em; border-bottom: 1px solid var(--afx-border); background: var(--afx-surface); }
.afx-mega-start, .afx-mega-end { display: flex; align-items: center; flex: none; gap: .5em; }
.afx-mega-start:empty, .afx-mega-end:empty { display: none; }
.afx-mega-end { margin-inline-start: auto; }
.afx-mega-list { display: flex; align-items: stretch; flex: 1 1 auto; min-width: 0; overflow: hidden; }
.afx-mega-list > * { display: flex; flex: none; }
.afx-mega-list > [hidden] { display: none; }
.afx-mega-item { --afx-mega-item-color: var(--afx-mega-item-accent, var(--afx-mega-color)); display: flex; align-items: stretch; }
.afx-mega .afx-mega-top { display: inline-flex; align-items: center; gap: .5em; min-height: 0; margin: 0; padding: 0 .85em; border: 0; border-block: 2px solid transparent; border-radius: 0; outline: 0; background: none; box-shadow: none; color: var(--afx-text); font: inherit; font-size: .875em; font-weight: 500; line-height: 1.5; text-decoration: none; white-space: nowrap; cursor: pointer; transition: color .15s, border-color .15s, background-color .15s; appearance: none; }
.afx-mega .afx-mega-top:hover { background: var(--afx-surface-subtle); color: var(--afx-text); text-decoration: none; }
.afx-mega .afx-mega-open > .afx-mega-top { background: var(--afx-surface-subtle); }
.afx-mega .afx-mega-active > .afx-mega-top { border-bottom-color: var(--afx-mega-item-color); color: var(--afx-mega-item-color); }
.afx-mega .afx-mega-top:focus-visible { outline: 2px solid var(--afx-mega-item-color); outline-offset: -4px; }
.afx-mega-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 1.25em; height: 1.25em; opacity: .85; }
.afx-mega-icon:empty { display: none; }
.afx-mega-icon svg, .afx-mega-icon img { width: 100%; height: 100%; }
.afx-mega-icon i, .afx-mega-link-icon i { font-size: 1.15em; font-style: normal; line-height: 1; }
.afx-mega-icon-image { display: block; width: 100%; height: 100%; background: currentColor; -webkit-mask: var(--afx-icon) center / contain no-repeat; mask: var(--afx-icon) center / contain no-repeat; }
.afx-mega-chevron { flex: none; width: .875em; height: .875em; margin-inline-end: -.25em; opacity: .6; transition: transform .15s; }
.afx-mega-open .afx-mega-chevron { transform: rotate(180deg); }

/* The panel: under the bar, lined up with its item, in the top layer so nothing clips it. */
.afx-mega .afx-mega-panel { position: fixed; z-index: var(--afx-popup-z); inset: auto; width: max-content; max-width: calc(100vw - 16px); height: auto; margin: 0; padding: .625em; overflow: auto; overscroll-behavior: contain; border: 1px solid var(--afx-border); border-radius: 0 0 calc(var(--afx-radius) + 2px) calc(var(--afx-radius) + 2px); background: var(--afx-surface); box-shadow: var(--afx-shadow); color: var(--afx-text); font: inherit; font-size: .875em; line-height: 1.4; text-align: start; animation: afx-pop .12s ease-out; }
.afx-mega .afx-mega-panel:not(.afx-mega-panel-open) { display: none; }
.afx-mega-content { columns: var(--afx-mega-column-width) var(--afx-mega-columns, 1); column-gap: var(--afx-mega-column-gap); width: calc(var(--afx-mega-columns, 1) * var(--afx-mega-column-width) + (var(--afx-mega-columns, 1) - 1) * var(--afx-mega-column-gap)); max-width: 100%; }
.afx-mega-entry, .afx-mega-group { break-inside: avoid; }
.afx-mega-group { padding-bottom: .375em; }
.afx-mega .afx-mega-link { display: flex; align-items: flex-start; gap: .625em; width: 100%; min-height: 0; margin: 0; padding: .4375em .625em; border: 0; border-radius: calc(var(--afx-radius) - 2px); outline: 0; background: transparent; box-shadow: none; color: var(--afx-text); font: inherit; font-weight: 400; line-height: 1.4; text-align: start; text-decoration: none; cursor: pointer; break-inside: avoid; appearance: none; }
.afx-mega .afx-mega-link:hover, .afx-mega .afx-mega-link:focus-visible { background: color-mix(in srgb, var(--afx-mega-item-color) 10%, var(--afx-surface)); color: var(--afx-text); text-decoration: none; }
.afx-mega .afx-mega-link:focus-visible { outline: 2px solid var(--afx-mega-item-color); outline-offset: -2px; }
.afx-mega .afx-mega-link[aria-current=page] { background: color-mix(in srgb, var(--afx-mega-item-color) 10%, var(--afx-surface)); color: var(--afx-mega-item-color); font-weight: 600; }
.afx-mega .afx-mega-link[aria-disabled=true] { background: transparent; color: var(--afx-muted); opacity: .6; cursor: default; }
.afx-mega-link-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 1.125em; height: 1.4em; color: var(--afx-muted); }
.afx-mega-link-icon .afx-mega-icon-image { height: 1.125em; }
.afx-mega-link-text { display: flex; flex-direction: column; gap: .125em; min-width: 0; }
.afx-mega-description { color: var(--afx-muted); font-size: .875em; font-weight: 400; }
.afx-mega-badge { display: inline-block; margin-inline-start: .5em; padding: .125em .5em; border-radius: 999px; background: var(--afx-mega-badge-background); color: var(--afx-mega-badge-foreground); font-size: .72em; font-weight: 600; line-height: 1.4; vertical-align: .1em; }
.afx-mega .afx-mega-header { margin: .625em .625em .25em; padding: 0; color: var(--afx-muted); font-size: .75em; font-weight: 600; letter-spacing: .05em; line-height: 1.4; text-transform: uppercase; break-after: avoid; }
.afx-mega .afx-mega-content > :first-child > .afx-mega-header, .afx-mega .afx-mega-content > .afx-mega-header:first-child, .afx-mega .afx-mega-content > :first-child > .afx-mega-group > .afx-mega-header { margin-top: .25em; }
.afx-mega .afx-mega-separator { height: 0; margin: .375em .625em; border: 0; border-top: 1px solid var(--afx-border); opacity: 1; break-after: avoid; }

/* Not enough room for the labels: icons only, the label kept for screen readers. */
.afx-mega-icons .afx-mega-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.afx-mega.afx-mega-icons .afx-mega-top { padding-inline: .7em; }
.afx-mega-icons .afx-mega-chevron { display: none; }

/* Not even room for the icons: a menu button, the items stacked under the bar, and panels opening in place. */
.afx-mega .afx-mega-toggle { display: none; align-items: center; justify-content: center; align-self: center; flex: none; order: 2; width: 2.25em; height: 2.25em; margin: 0 0 0 auto; padding: 0; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); outline: 0; background: transparent; box-shadow: none; color: var(--afx-text); font: inherit; cursor: pointer; appearance: none; }
.afx-mega .afx-mega-toggle:hover { background: var(--afx-surface-subtle); }
.afx-mega .afx-mega-toggle:focus-visible { outline: 2px solid var(--afx-mega-color); outline-offset: 2px; }
.afx-mega-toggle svg { width: 1.125em; height: 1.125em; }
.afx-mega.afx-mega-collapsed .afx-mega-toggle { display: inline-flex; }
.afx-mega-collapsed > .afx-mega-bar { flex-wrap: wrap; row-gap: 0; padding-top: .5em; }
.afx-mega-collapsed:not(.afx-mega-expanded) > .afx-mega-bar { padding-bottom: .5em; }
.afx-mega-collapsed .afx-mega-end { order: 1; }
.afx-mega.afx-mega-collapsed .afx-mega-end:not(:empty) ~ .afx-mega-toggle { margin-inline-start: 0; }
.afx-mega-collapsed .afx-mega-list { display: none; order: 3; flex: 1 0 100%; flex-direction: column; overflow: visible; padding-bottom: .5em; }
.afx-mega-collapsed.afx-mega-expanded .afx-mega-list { display: flex; }
.afx-mega-collapsed .afx-mega-list > * { display: block; }
.afx-mega-collapsed .afx-mega-list > [hidden] { display: none; }
.afx-mega-collapsed .afx-mega-item { flex-direction: column; }
.afx-mega.afx-mega-collapsed .afx-mega-top { justify-content: flex-start; width: 100%; padding: .625em .75em; border-block: 0; border-inline-start: 3px solid transparent; }
.afx-mega.afx-mega-collapsed .afx-mega-active > .afx-mega-top { border-inline-start-color: var(--afx-mega-item-color); }
.afx-mega-collapsed .afx-mega-chevron { margin-inline-start: auto; }
/* A panel that is not shown as a popover is display: none in the browser's own styles. */
.afx-mega.afx-mega-collapsed .afx-mega-panel-open { display: block; }
.afx-mega.afx-mega-collapsed .afx-mega-panel { position: static; width: auto; max-width: none; max-height: none; padding: .25em 0 .5em 1.5em; overflow: visible; border: 0; border-radius: 0; background: transparent; box-shadow: none; animation: none; }
.afx-mega-collapsed .afx-mega-content { width: auto; }
@media (forced-colors: active) { .afx-mega .afx-mega-active > .afx-mega-top { border-bottom-color: Highlight; color: Highlight; } }

.afx { display: block; min-width: 0; color: var(--afx-text); text-align: start; }
.afx *, .afx *::before, .afx *::after { box-sizing: border-box; }
.afx .afx-field { display: flex; flex-direction: column; gap: .375em; min-width: 0; }

/* Label on the left, counter / range / selection count on the right. */
.afx .afx-head { display: flex; align-items: baseline; justify-content: space-between; gap: .75em; }
.afx .afx-label { display: block; margin: 0; padding: 0; color: var(--afx-text); font: inherit; font-size: .875em; font-weight: 600; line-height: 1.35; }
.afx .afx-required { color: var(--afx-danger); }
.afx .afx-meta { margin-inline-start: auto; color: var(--afx-muted); font-size: .8125em; line-height: 1.35; font-variant-numeric: tabular-nums; white-space: nowrap; }
.afx .afx-meta-limit { color: var(--afx-warning); font-weight: 600; }
.afx .afx-meta-invalid { color: var(--afx-danger); font-weight: 600; }

/* The visible control. The native input inside it is borderless. */
.afx .afx-anchor { position: relative; }
.afx .afx-box { display: flex; align-items: center; min-height: 2.5em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); background: var(--afx-surface); transition: border-color .15s, box-shadow .15s; }
.afx .afx-box:hover { border-color: var(--afx-border-strong); }
.afx .afx-box:focus-within { border-color: var(--afx-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--afx-accent) 22%, transparent); }
.afx .afx-invalid .afx-box { border-color: var(--afx-danger); }
.afx .afx-invalid .afx-box:focus-within { box-shadow: 0 0 0 3px color-mix(in srgb, var(--afx-danger) 22%, transparent); }
.afx .afx-readonly .afx-box { background: var(--afx-surface-subtle); }
.afx .afx-disabled .afx-box { border-color: var(--afx-border); background: var(--afx-surface-subtle); color: var(--afx-muted); cursor: not-allowed; }

.afx .afx-input { display: block; flex: 1; width: 100%; min-width: 0; max-width: none; margin: 0; padding: .5em .75em; border: 0; border-radius: inherit; outline: 0; background: transparent; box-shadow: none; color: inherit; font: inherit; line-height: 1.5; appearance: none; }
.afx .afx-input:focus, .afx .afx-input:focus-visible { outline: 0; box-shadow: none; }
.afx .afx-input::placeholder { color: var(--afx-placeholder); opacity: 1; }
.afx .afx-input:disabled { opacity: 1; cursor: not-allowed; -webkit-text-fill-color: currentColor; }
.afx textarea.afx-input { min-height: 4.5em; resize: vertical; }
.afx .afx-affix { flex: none; padding-inline-start: .75em; color: var(--afx-muted); line-height: 1.5; user-select: none; }
.afx .afx-affix + .afx-input { padding-inline-start: .375em; }
.afx .afx-affix-end { padding-inline: 0 .75em; }

.afx .afx-error, .afx .afx-hint { margin: 0; font-size: .8125em; line-height: 1.4; }
.afx .afx-error { color: var(--afx-danger); }
.afx .afx-hint { color: var(--afx-muted); }

/* Search box: a magnifier before the input, a clear button after it. */
.afx .afx-search-icon { display: inline-grid; flex: none; place-items: center; padding-inline-start: .75em; color: var(--afx-muted); }
.afx .afx-search-icon svg { width: 1em; height: 1em; }
.afx .afx-search-icon + .afx-input { padding-inline-start: .5em; }
.afx .afx-search .afx-box:focus-within .afx-search-icon { color: var(--afx-accent); }

/* Gravatar: a fixed-size avatar, square or round, with an initial while there is no image. */
.afx-gravatar { display: inline-grid; flex: none; place-items: center; overflow: hidden; border-radius: var(--afx-radius); background: var(--afx-surface-subtle); color: var(--afx-muted); font-weight: 600; line-height: 1; vertical-align: middle; }
.afx-gravatar-wrap { display: inline-flex; align-items: center; gap: .75em; max-width: 100%; }
.afx-gravatar-below { flex-direction: column; align-items: flex-start; text-align: start; gap: .5em; }
.afx-gravatar-details { display: flex; flex-direction: column; min-width: 0; line-height: 1.35; }
.afx-gravatar-name { overflow: hidden; text-overflow: ellipsis; color: var(--afx-text); font-weight: 600; }
.afx-gravatar-email { overflow: hidden; text-overflow: ellipsis; color: var(--afx-muted); font-size: .875em; }
.afx-gravatar-extra { overflow: hidden; text-overflow: ellipsis; color: var(--afx-muted); font-size: .875em; }
.afx-gravatar-extra:empty { display: none; }
.afx-gravatar-extra a { color: inherit; }
.afx-gravatar-round { border-radius: 50%; }
.afx-gravatar img { display: block; width: 100%; height: 100%; object-fit: cover; }

/* Multi-select: chips and a toggle inside the box, checkboxes in the popup. */
.afx .afx-select { position: relative; flex-wrap: wrap; gap: .25em; padding: .25em 2.125em .25em .3125em; cursor: pointer; }
.afx .afx-disabled .afx-select { cursor: not-allowed; }
.afx .afx-toggle { flex: 1 1 4em; min-width: 4em; min-height: 1.875em; margin: 0; padding: .125em .4375em; border: 0; border-radius: inherit; outline: 0; background: none; box-shadow: none; color: inherit; font: inherit; line-height: 1.5; text-align: start; cursor: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.afx .afx-toggle:hover, .afx .afx-toggle:disabled { background: none; opacity: 1; }
.afx .afx-placeholder { color: var(--afx-placeholder); }
.afx .afx-caret { position: absolute; inset-inline-end: .625em; top: .6875em; width: 1em; height: 1em; color: var(--afx-muted); pointer-events: none; transition: transform .15s; }
.afx .afx-open .afx-caret { transform: rotate(180deg); }

.afx .afx-chip { display: inline-flex; align-items: center; gap: .125em; max-width: 100%; padding: .125em .1875em .125em .625em; border-radius: 999px; background: color-mix(in srgb, var(--afx-accent) 13%, var(--afx-surface)); color: var(--afx-text); font-size: .8125em; line-height: 1.6; cursor: default; }
.afx .afx-chip-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.afx .afx-chip-remove { display: inline-grid; flex: none; place-items: center; width: 1.375em; height: 1.375em; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--afx-muted); font: inherit; line-height: 1; cursor: pointer; }
.afx .afx-chip-remove:hover { background: color-mix(in srgb, var(--afx-accent) 24%, transparent); color: var(--afx-text); }
.afx .afx-chip-remove:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: 1px; }
.afx .afx-chip-remove:disabled { opacity: .5; cursor: not-allowed; background: transparent; }
.afx .afx-chip-remove svg { width: .625em; height: .625em; }

.afx .afx-popup { position: absolute; z-index: var(--afx-popup-z); top: calc(100% + .25em); inset-inline: 0; overflow: hidden; border: 1px solid var(--afx-border); border-radius: calc(var(--afx-radius) + 2px); background: var(--afx-surface); box-shadow: var(--afx-shadow); animation: afx-pop .12s ease-out; }
.afx .afx-popup-up { top: auto; bottom: calc(100% + .25em); }
.afx .afx-filter { display: block; width: calc(100% - 1em); max-width: none; margin: .5em .5em .25em; padding: .375em .625em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); outline: 0; background: var(--afx-surface); box-shadow: none; color: inherit; font: inherit; font-size: .875em; line-height: 1.5; appearance: none; }
.afx .afx-filter:focus, .afx .afx-filter:focus-visible { border-color: var(--afx-accent); outline: 0; box-shadow: 0 0 0 3px color-mix(in srgb, var(--afx-accent) 22%, transparent); }
.afx .afx-filter::placeholder { color: var(--afx-placeholder); opacity: 1; }
.afx .afx-actions { display: flex; justify-content: space-between; gap: .5em; padding: .375em .625em; border-bottom: 1px solid var(--afx-border); }
.afx .afx-link { margin: 0; padding: .125em .25em; border: 0; border-radius: 4px; background: none; color: var(--afx-accent); font: inherit; font-size: .8125em; font-weight: 600; line-height: 1.5; cursor: pointer; }
.afx .afx-link:hover { background: none; text-decoration: underline; }
.afx .afx-link:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: 1px; }
.afx .afx-link:disabled { color: var(--afx-muted); opacity: .7; text-decoration: none; cursor: default; }
.afx .afx-options { max-height: 15em; padding: .25em; overflow: auto; overscroll-behavior: contain; }
.afx .afx-option { display: flex; align-items: center; gap: .625em; margin: 0; padding: .4375em .625em; border-radius: calc(var(--afx-radius) - 2px); color: var(--afx-text); font: inherit; font-size: .9375em; font-weight: 400; line-height: 1.4; cursor: pointer; user-select: none; }
.afx .afx-option:hover { background: var(--afx-surface-subtle); }
.afx .afx-check { flex: none; width: 1.0625em; height: 1.0625em; margin: 0; font: inherit; accent-color: var(--afx-accent); cursor: pointer; }
.afx .afx-check:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: 2px; }
.afx .afx-empty { margin: 0; padding: .75em; color: var(--afx-muted); font-size: .875em; text-align: center; }

/* Multi-column combo box: an input with buttons in the box, a grid of rows in the popup. */
.afx .afx-combo { padding-inline-end: .3125em; }
.afx .afx-combo .afx-input { text-overflow: ellipsis; }
.afx .afx-combo-button { display: inline-grid; flex: none; place-items: center; width: 1.75em; height: 1.75em; margin: 0; padding: 0; border: 0; border-radius: calc(var(--afx-radius) - 2px); background: transparent; box-shadow: none; color: var(--afx-muted); font: inherit; line-height: 1; cursor: pointer; }
.afx .afx-combo-button:hover { background: var(--afx-surface-subtle); color: var(--afx-text); }
.afx .afx-combo-button:disabled { background: transparent; color: var(--afx-muted); opacity: .6; cursor: not-allowed; }
.afx .afx-combo-button svg { width: 1em; height: 1em; transition: transform .15s; }
.afx .afx-combo-clear svg { width: .625em; height: .625em; }
.afx .afx-input-clear { margin-inline-end: .3125em; }
.afx .afx-open .afx-combo-toggle svg { transform: rotate(180deg); }

.afx .afx-popup-sized { inset-inline-end: auto; max-width: calc(100vw - 2em); }
.afx .afx-grid { max-height: 17em; overflow: auto; overscroll-behavior: contain; font-size: .9375em; }
.afx .afx-grid-headed { scroll-padding-top: 2.25em; }
.afx .afx-grid-body { min-width: var(--afx-grid-min, 0); }
.afx .afx-grid-head, .afx .afx-grid-row { display: grid; grid-template-columns: var(--afx-columns, minmax(0, 1fr)); }
.afx .afx-grid-cell { min-width: 0; padding: .4375em .75em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.afx .afx-grid-icon { display: block; width: 1.25em; height: 1.25em; background: currentColor; -webkit-mask: var(--afx-icon) center / contain no-repeat; mask: var(--afx-icon) center / contain no-repeat; }
.afx .afx-grid-head { position: sticky; z-index: 1; top: 0; border-bottom: 1px solid var(--afx-border); background: var(--afx-surface-subtle); color: var(--afx-muted); font-weight: 600; letter-spacing: .04em; text-transform: uppercase; user-select: none; }
.afx .afx-grid-head .afx-grid-cell { padding: .625em .9375em; font-size: .8em; line-height: 1.4; }
.afx .afx-grid-row { color: var(--afx-text); line-height: 1.4; cursor: pointer; user-select: none; }
.afx .afx-grid-row + .afx-grid-row { border-top: 1px solid color-mix(in srgb, var(--afx-border) 50%, transparent); }
.afx .afx-grid-row:hover { background: var(--afx-surface-subtle); }
.afx .afx-grid-active, .afx .afx-grid-active:hover { background: color-mix(in srgb, var(--afx-accent) 13%, var(--afx-surface)); }
.afx .afx-grid-selected { box-shadow: inset 3px 0 0 var(--afx-accent); }
.afx .afx-grid-selected .afx-grid-cell:first-child { font-weight: 600; }
.afx .afx-grid-foot { padding: .375em .75em; border-top: 1px solid var(--afx-border); background: var(--afx-surface-subtle); color: var(--afx-muted); font-size: .8125em; line-height: 1.5; }

/* Date picker: Tailwind palette, compact calendar and a trailing calendar button. */
.afx .afx-calendar { inset-inline-end: auto; width: 19em; max-width: calc(100vw - 1em); font-size: .9375em; }
.afx .afx-calendar-head { display: flex; align-items: center; gap: .25em; padding: .625em; }
.afx .afx-calendar-title, .afx .afx-calendar-nav, .afx .afx-calendar-cell { margin: 0; border: 0; border-radius: calc(var(--afx-radius) - 2px); background: transparent; box-shadow: none; color: var(--afx-text); font: inherit; cursor: pointer; }
.afx .afx-calendar-title { flex: 1; padding: .5em; font-weight: 600; text-align: left; }
.afx .afx-calendar-nav { display: grid; place-items: center; width: 2em; height: 2em; padding: 0; font-size: 1.25em; line-height: 1; }
.afx .afx-calendar-title:hover, .afx .afx-calendar-nav:hover, .afx .afx-calendar-cell:hover { background: var(--afx-surface-subtle); }
.afx .afx-calendar-title:disabled, .afx .afx-calendar-nav:disabled, .afx .afx-calendar-cell:disabled { background: transparent; color: var(--afx-muted); opacity: .4; cursor: default; }
.afx .afx-calendar-title:disabled { opacity: 1; color: var(--afx-text); }
.afx .afx-calendar-body { padding: 0 .625em .625em; }
.afx .afx-calendar-weekdays, .afx .afx-calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .125em; }
.afx .afx-calendar-weekdays { padding-bottom: .375em; color: var(--afx-muted); font-size: .8125em; text-align: center; line-height: 2; }
.afx .afx-calendar-cell { min-width: 0; height: 2.25em; padding: 0; line-height: 1.5; font-variant-numeric: tabular-nums; }
.afx .afx-calendar-other { color: var(--afx-muted); }
.afx .afx-calendar-today { box-shadow: inset 0 0 0 1px var(--afx-accent); color: var(--afx-accent); font-weight: 600; }
.afx .afx-calendar-selected, .afx .afx-calendar-selected:hover { background: var(--afx-accent); color: var(--afx-surface); font-weight: 600; }
.afx .afx-calendar-periods { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .375em; }
.afx .afx-calendar-periods .afx-calendar-cell { height: 4.5em; }

/* Date range: two date pickers joined by a separator, square where the three meet. Each picker keeps its
   label for assistive technology only, and the range shows one message for both. */
.afx .afx-range { position: relative; display: flex; align-items: stretch; }
/* A page's own spacing for date pickers (date-picker { margin-bottom }) must not reach the two inside a range. */
.afx .afx-range > .afx { flex: 1 1 0; margin: 0; }
.afx .afx-range .afx-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.afx .afx-range .afx-error, .afx .afx-range .afx-hint { display: none; }
.afx .afx-range-start .afx-box { border-start-end-radius: 0; border-end-end-radius: 0; }
.afx .afx-range-end .afx-box { border-start-start-radius: 0; border-end-start-radius: 0; }
.afx .afx-range .afx-box:focus-within { position: relative; z-index: 1; }
.afx .afx-range-separator { display: grid; flex: none; place-items: center; padding: 0 .875em; border-block: 1px solid var(--afx-border); background: var(--afx-surface-subtle); color: var(--afx-muted); font-size: .75em; font-weight: 600; letter-spacing: .06em; line-height: 1; text-transform: uppercase; user-select: none; transition: border-color .15s; }
.afx .afx-invalid .afx-range-separator { border-color: var(--afx-danger); }
.afx .afx-calendar-foot { display: flex; justify-content: center; padding: .5em; border-top: 1px solid var(--afx-border); }
.afx .afx-calendar-title:focus-visible, .afx .afx-calendar-nav:focus-visible, .afx .afx-calendar-cell:focus-visible, .afx .afx-date-toggle:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: -2px; }
.afx .afx-calendar-live { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* Time picker uses the same field chrome and popup motion as the date picker. */
.afx .afx-time-options { max-height: 15em; font-variant-numeric: tabular-nums; }
.afx .afx-time-active { outline: 2px solid var(--afx-accent); outline-offset: -2px; background: var(--afx-surface-subtle); }
.afx .afx-time-selected, .afx .afx-time-selected:hover { background: var(--afx-accent); color: var(--afx-surface); font-weight: 600; }
.afx .afx-time-toggle:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: -2px; }

/* Data table: a filter box, a bordered striped table, and a pager under it. */
.afx .afx-table { display: flex; flex-direction: column; gap: .75em; min-width: 0; }
.afx .afx-table-tools { display: flex; align-items: center; gap: .75em; }
.afx .afx-table-filter { flex: 1 1 auto; max-width: 24em; margin: 0; }
.afx .afx-table-steps { display: flex; gap: .25em; margin-inline-start: auto; }
.afx .afx-table-step { display: inline-grid; place-items: center; min-width: 2.25em; height: 2.25em; margin: 0; padding: 0 .5em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); background: var(--afx-surface); box-shadow: none; color: var(--afx-text); font: inherit; font-size: .875em; line-height: 1; cursor: pointer; }
.afx .afx-table-step:hover { border-color: var(--afx-border-strong); background: var(--afx-surface-subtle); }
.afx .afx-table-step:focus { border-color: var(--afx-accent); outline: 2px solid var(--afx-accent); outline-offset: 1px; }
.afx .afx-table-step:disabled { border-color: var(--afx-border); background: var(--afx-surface); color: var(--afx-muted); opacity: .5; cursor: default; }
.afx .afx-table-scroll { overflow-x: auto; border: 1px solid var(--afx-border); border-radius: calc(var(--afx-radius) + 2px); background: var(--afx-surface); }
.afx .afx-table-grid { width: 100%; margin: 0; border: 0; border-collapse: collapse; caption-side: top; border-spacing: 0; color: var(--afx-text); font: inherit; font-size: .9375em; line-height: 1.4; text-align: start; }
.afx .afx-table-caption { caption-side: top; padding: .625em .875em; border-bottom: 1px solid var(--afx-border); color: var(--afx-text); font-weight: 600; text-align: start; }
.afx .afx-table-grid th { padding: 0; border: 0; background: var(--afx-surface-subtle); font-weight: 600; text-align: start; white-space: nowrap; }
.afx .afx-table-grid td { padding: .5em .875em; border: 0; border-top: 1px solid color-mix(in srgb, var(--afx-border) 60%, transparent); text-align: start; vertical-align: top; overflow-wrap: break-word; }
.afx .afx-table-icon { display: block; width: 1.25em; height: 1.25em; background: currentColor; -webkit-mask: var(--afx-icon) center / contain no-repeat; mask: var(--afx-icon) center / contain no-repeat; }
.afx .afx-table-sort { display: flex; align-items: center; gap: .375em; width: 100%; margin: 0; padding: .75em 1.09375em; border: 0; border-radius: 0; background: transparent; box-shadow: none; color: var(--afx-muted); font: inherit; font-size: .8em; font-weight: 600; letter-spacing: .04em; line-height: 1.4; text-align: start; text-transform: uppercase; cursor: pointer; }
.afx .afx-table-sort:hover { background: transparent; color: var(--afx-text); }
.afx .afx-table-sort:focus-visible, .afx .afx-table-toggle:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: -2px; }
.afx .afx-table-sort svg { flex: none; width: .875em; height: .875em; opacity: 0; transition: transform .15s, opacity .15s; }
.afx .afx-table-sort:hover svg { opacity: .45; }
.afx .afx-table-grid th[aria-sort] .afx-table-sort { color: var(--afx-text); }
.afx .afx-table-grid th[aria-sort] svg { color: var(--afx-accent); opacity: 1; }
.afx .afx-table-grid th[aria-sort=descending] svg { transform: rotate(180deg); }
.afx .afx-table-grid tbody:nth-of-type(even) .afx-table-row { background: color-mix(in srgb, var(--afx-surface-subtle) 55%, var(--afx-surface)); }
.afx .afx-table-clickable .afx-table-row { cursor: pointer; }
.afx .afx-table-hover .afx-table-grid tbody .afx-table-row:hover { background: color-mix(in srgb, var(--afx-accent) 11%, var(--afx-surface)); }
.afx .afx-table-grid .afx-table-expander { width: 1%; padding: .25em 0 .25em .5em; vertical-align: middle; }
.afx .afx-table-toggle { display: inline-grid; place-items: center; width: 1.75em; height: 1.75em; margin: 0; padding: 0; border: 0; border-radius: calc(var(--afx-radius) - 2px); background: transparent; box-shadow: none; color: var(--afx-muted); font: inherit; line-height: 1; cursor: pointer; }
.afx .afx-table-toggle:hover { background: var(--afx-surface-subtle); color: var(--afx-text); }
.afx .afx-table-toggle svg { width: 1em; height: 1em; transition: transform .15s; }
.afx .afx-table-toggle[aria-expanded=true] svg { transform: rotate(90deg); }
.afx .afx-table-grid .afx-table-detail td { padding: .75em .875em 1em 2.75em; border-top: 0; box-shadow: inset 3px 0 0 var(--afx-accent); }
.afx .afx-table-status { color: var(--afx-muted); font-size: .9375em; }
.afx .afx-table-waiting { padding: 1em 0; text-align: center; }
.afx .afx-table-loading .afx-table-scroll { opacity: .6; transition: opacity .15s; }
.afx .afx-table-failed { color: var(--afx-danger); }
.afx .afx-table-pairs { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .25em 1.25em; margin: 0; padding: 0; }
.afx .afx-table-pairs > div { display: contents; }
.afx .afx-table-pairs dt { margin: 0; color: var(--afx-muted); font-size: .875em; font-weight: 600; }
.afx .afx-table-pairs dd { margin: 0; overflow-wrap: anywhere; }
.afx .afx-table-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.afx .afx-table-empty { display: flex; align-items: flex-start; gap: .75em; padding: 1em 1.125em; border: 1px solid color-mix(in srgb, var(--afx-warning) 35%, var(--afx-border)); border-inline-start: 4px solid var(--afx-warning); border-radius: var(--afx-radius); background: color-mix(in srgb, var(--afx-warning) 8%, var(--afx-surface)); color: var(--afx-text); font-size: .9375em; line-height: 1.5; }
.afx .afx-table-empty svg { flex: none; width: 1.375em; height: 1.375em; margin-top: .0625em; color: var(--afx-warning); }
.afx .afx-table-empty-title { font-weight: 600; }
.afx .afx-table-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5em 1em; }
.afx .afx-table-summary { color: var(--afx-muted); font-size: .875em; font-variant-numeric: tabular-nums; }
.afx .afx-table-pager { display: flex; flex-wrap: wrap; gap: .25em; }
.afx .afx-table-page { display: inline-grid; place-items: center; min-width: 2.25em; height: 2.25em; margin: 0; padding: 0 .5em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); background: var(--afx-surface); box-shadow: none; color: var(--afx-text); font: inherit; font-size: .875em; font-variant-numeric: tabular-nums; line-height: 1; cursor: pointer; }
.afx .afx-table-page:hover { border-color: var(--afx-border-strong); background: var(--afx-surface-subtle); }
.afx .afx-table-page:focus { border-color: var(--afx-accent); outline: 2px solid var(--afx-accent); outline-offset: 1px; }
.afx .afx-table-page:disabled { border-color: var(--afx-border); background: var(--afx-surface); color: var(--afx-muted); opacity: .5; cursor: default; }
.afx .afx-table-page[aria-current], .afx .afx-table-page[aria-current]:hover { border-color: var(--afx-accent); background: var(--afx-accent); color: var(--afx-surface); font-weight: 600; }
.afx .afx-table-page svg { width: 1em; height: 1em; }

/* Data table actions: a dropdown button in a narrow last column. */
.afx .afx-table-grid .afx-table-actions { width: 1%; padding-block: .1875em; padding-inline: .25em .5em; text-align: end; vertical-align: middle; white-space: nowrap; }
.afx .afx-table-grid th.afx-table-actions { padding: 0; }
.afx .afx-table-grid td.afx-table-actions-start { padding-inline: .5em .25em; text-align: start; }
.afx .afx-table-grid td.afx-table-actions { padding-block: 0; }
/* A row's menu button is compact, so the row is no taller than its text. */
.afx .afx-table-actions .afx-menu-button { gap: .375em; min-height: 0; padding: .1875em .4375em .1875em .625em; font-size: .8125em; line-height: 1.4; }
.afx .afx-table-actions .afx-menu-icon-only { width: 1.75em; height: 1.75em; padding: 0; font-size: 1em; }
.afx .afx-table-actions-title { display: block; padding: .75em 1.09375em; color: var(--afx-muted); font-size: .8em; font-weight: 600; letter-spacing: .04em; line-height: 1.4; text-transform: uppercase; }

/* Dropdown button: a button with a chevron, and a menu of links and commands in the top layer. */
.afx.afx-dropdown { display: inline-block; vertical-align: middle; }
.afx .afx-menu-button { display: inline-flex; align-items: center; justify-content: center; gap: .5em; min-height: 2.5em; margin: 0; padding: .4375em .75em .4375em .9375em; border: 1px solid var(--afx-border); border-radius: var(--afx-radius); outline: 0; background: var(--afx-surface); box-shadow: none; color: var(--afx-text); font: inherit; font-weight: 500; line-height: 1.4; white-space: nowrap; cursor: pointer; transition: border-color .15s, background-color .15s, box-shadow .15s; appearance: none; }
.afx .afx-menu-button:hover, .afx .afx-menu-button.afx-open { border-color: var(--afx-border-strong); background: var(--afx-surface-subtle); }
.afx .afx-menu-button:disabled { border-color: var(--afx-border); background: var(--afx-surface-subtle); color: var(--afx-muted); opacity: .7; cursor: not-allowed; }
.afx .afx-menu-primary { border-color: var(--afx-accent); background: var(--afx-accent); color: var(--afx-surface); }
.afx .afx-menu-primary:hover, .afx .afx-menu-primary.afx-open { border-color: color-mix(in srgb, var(--afx-accent) 85%, #000); background: color-mix(in srgb, var(--afx-accent) 85%, #000); }
.afx .afx-menu-subtle { border-color: transparent; background: transparent; }
.afx .afx-menu-subtle:hover, .afx .afx-menu-subtle.afx-open { border-color: transparent; background: var(--afx-surface-subtle); }
/* A focused button has a double border: its own, a gap, then a ring. In a table row the ring goes inside, where the scroll area cannot clip it. */
.afx .afx-menu-button:focus { border-color: var(--afx-accent); outline: 2px solid var(--afx-accent); outline-offset: 2px; }
.afx .afx-table-actions .afx-menu-button:focus { outline-width: 1px; outline-offset: -4px; }
.afx .afx-menu-icon-only { width: 2.25em; min-height: 2.25em; padding: 0; }
.afx .afx-menu-button svg { flex: none; width: 1em; height: 1em; }
.afx .afx-menu-chevron { margin-inline-end: -.125em; color: var(--afx-muted); transition: transform .15s; }
.afx .afx-menu-primary .afx-menu-chevron { color: inherit; }
.afx .afx-open .afx-menu-chevron { transform: rotate(180deg); }

.afx .afx-menu { position: fixed; z-index: var(--afx-popup-z); inset: auto; box-sizing: border-box; min-width: 11em; max-width: min(24em, calc(100vw - 16px)); width: max-content; height: auto; margin: 0; padding: .3125em; overflow: auto; overscroll-behavior: contain; border: 1px solid var(--afx-border); border-radius: calc(var(--afx-radius) + 2px); background: var(--afx-surface); box-shadow: var(--afx-shadow); color: var(--afx-text); font: inherit; line-height: 1.4; text-align: start; animation: afx-pop .12s ease-out; }
.afx .afx-menu:not(.afx-menu-open) { display: none; }
.afx .afx-menu-up { animation-name: afx-pop-up; }
.afx .afx-menu:focus { outline: 0; }
.afx .afx-menu-entry { display: block; }
.afx .afx-menu-item { display: flex; align-items: center; gap: .625em; width: 100%; min-height: 0; margin: 0; padding: .4375em .75em; border: 0; border-radius: calc(var(--afx-radius) - 2px); outline: 0; background: transparent; box-shadow: none; color: var(--afx-text); font: inherit; font-size: .9375em; font-weight: 400; line-height: 1.4; text-align: start; text-decoration: none; white-space: nowrap; cursor: pointer; user-select: none; appearance: none; }
.afx .afx-menu-item:hover, .afx .afx-menu-item:focus { background: color-mix(in srgb, var(--afx-accent) 11%, var(--afx-surface)); color: var(--afx-text); text-decoration: none; }
.afx .afx-menu-danger, .afx .afx-menu-danger:hover, .afx .afx-menu-danger:focus { color: var(--afx-danger); }
.afx .afx-menu-danger:hover, .afx .afx-menu-danger:focus { background: color-mix(in srgb, var(--afx-danger) 10%, var(--afx-surface)); }
.afx .afx-menu-item[aria-disabled=true], .afx .afx-menu-item[aria-disabled=true]:hover, .afx .afx-menu-item[aria-disabled=true]:focus { background: transparent; color: var(--afx-muted); opacity: .6; cursor: default; }
.afx .afx-menu-item[aria-disabled=true]:focus-visible { outline: 1px dashed var(--afx-border-strong); outline-offset: -1px; }
.afx .afx-menu-item-icon { display: block; flex: none; width: 1.125em; height: 1.125em; background: currentColor; -webkit-mask: var(--afx-icon) center / contain no-repeat; mask: var(--afx-icon) center / contain no-repeat; }
.afx .afx-menu-item-icon:not([style*="--afx-icon"]) { background: transparent; }
.afx .afx-menu:not(.afx-menu-iconic) .afx-menu-item-icon { display: none; }
.afx .afx-menu-item-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.afx .afx-menu-separator { display: block; height: 1px; margin: .3125em -.3125em; padding: 0; border: 0; background: var(--afx-border); color: inherit; opacity: 1; }
.afx .afx-menu-header { padding: .625em .75em .25em; color: var(--afx-muted); font-size: .75em; font-weight: 600; letter-spacing: .05em; line-height: 1.4; text-transform: uppercase; user-select: none; }
.afx .afx-menu-entry:first-child .afx-menu-header { padding-top: .375em; }
@media (forced-colors: active) {
    .afx .afx-menu { border-color: CanvasText; }
    .afx .afx-menu-item:focus { outline: 2px solid Highlight; outline-offset: -2px; }
    .afx .afx-menu-separator { background: CanvasText; }
}

/* Toasts: Mosaic's dark cards, the same on light and dark pages, stacked in a corner of the viewport. */
:where(:root) {
    --afx-toast-z: 2147483000;
    --afx-toast-offset: 16px;
    --afx-toast-gap: 8px;
    --afx-toast-min-width: 300px;
    --afx-toast-max-width: 380px;
    --afx-toast-radius: 8px;
    --afx-toast-border: rgb(255 255 255 / .15);
    --afx-toast-shadow: 0 2px 16px rgb(0 0 0 / .45);
    --afx-toast-title: #fff;
    --afx-toast-message: rgb(255 255 255 / .78);
    --afx-toast-success-accent: #6ccb5f;
    --afx-toast-success-background: #393d1b;
    --afx-toast-info-accent: #60cdff;
    --afx-toast-info-background: #2e2e2e;
    --afx-toast-warning-accent: #fce100;
    --afx-toast-warning-background: #433519;
    --afx-toast-error-accent: #ff99a4;
    --afx-toast-error-background: #442726;
}
.afx-toast-host, .afx-toast-host:popover-open { position: fixed; z-index: var(--afx-toast-z); inset: 0; width: auto; height: auto; max-width: none; max-height: none; margin: 0; padding: 0; overflow: visible; border: 0; background: none; color: inherit; pointer-events: none; }
.afx-toast-host::backdrop { display: none; }
.afx-toast-host .afx-toast-live { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.afx-toast-host .afx-toast-stack { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; gap: var(--afx-toast-gap); max-height: 100%; margin: 0; padding: calc(var(--afx-toast-offset) + env(safe-area-inset-top, 0px)) calc(var(--afx-toast-offset) + env(safe-area-inset-right, 0px)) calc(var(--afx-toast-offset) + env(safe-area-inset-bottom, 0px)) calc(var(--afx-toast-offset) + env(safe-area-inset-left, 0px)); overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; pointer-events: none; }
.afx-toast-host .afx-toast-top-left { top: 0; left: 0; align-items: flex-start; }
.afx-toast-host .afx-toast-top-right { top: 0; right: 0; align-items: flex-end; }
.afx-toast-host .afx-toast-bottom-left { bottom: 0; left: 0; align-items: flex-start; }
.afx-toast-host .afx-toast-bottom-right { bottom: 0; right: 0; align-items: flex-end; }

.afx-toast-host .afx-toast { --afx-toast-accent: var(--afx-toast-info-accent); --afx-toast-background: var(--afx-toast-info-background); box-sizing: border-box; display: grid; flex: none; grid-template-columns: auto auto minmax(0, 1fr) auto; align-items: start; width: max-content; min-width: min(var(--afx-toast-min-width), calc(100vw - 2 * var(--afx-toast-offset))); max-width: min(var(--afx-toast-max-width), calc(100vw - 2 * var(--afx-toast-offset))); margin: 0; padding: 0; border: 1px solid var(--afx-toast-border); border-radius: var(--afx-toast-radius); background: var(--afx-toast-background); box-shadow: var(--afx-toast-shadow); color: var(--afx-toast-title); font: 400 14px/1.35 "Segoe UI", system-ui, sans-serif; letter-spacing: normal; text-align: start; text-transform: none; pointer-events: auto; }
.afx-toast-host .afx-toast *, .afx-toast-host .afx-toast *::before, .afx-toast-host .afx-toast *::after { box-sizing: border-box; }
.afx-toast-host .afx-toast-success { --afx-toast-accent: var(--afx-toast-success-accent); --afx-toast-background: var(--afx-toast-success-background); }
.afx-toast-host .afx-toast-warning { --afx-toast-accent: var(--afx-toast-warning-accent); --afx-toast-background: var(--afx-toast-warning-background); }
.afx-toast-host .afx-toast-error { --afx-toast-accent: var(--afx-toast-error-accent); --afx-toast-background: var(--afx-toast-error-background); }
.afx-toast-host .afx-toast-exiting { pointer-events: none; }
.afx-toast-host .afx-toast-accent { display: block; align-self: stretch; width: 4px; margin: 8px 6px; border-radius: 2px; background: var(--afx-toast-accent); }
.afx-toast-host .afx-toast-icon { display: block; width: 16px; height: 16px; margin: 14px 0 0 8px; color: var(--afx-toast-accent); }
.afx-toast-host .afx-toast-text { min-width: 0; margin: 10px 8px 12px 12px; }
.afx-toast-host .afx-toast-title { margin: 0; color: var(--afx-toast-title); font-size: 14px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; white-space: pre-line; }
.afx-toast-host .afx-toast-message { margin: 2px 0 0; color: var(--afx-toast-message); font-size: 12.5px; font-weight: 400; line-height: 1.4; overflow-wrap: anywhere; white-space: pre-line; }
.afx-toast-host .afx-toast-close { display: grid; place-items: center; width: 28px; height: 28px; min-width: 0; min-height: 0; margin: 6px 6px 0 0; padding: 0; border: 0; border-radius: 4px; outline: 0; background: transparent; box-shadow: none; color: var(--afx-toast-message); font: inherit; line-height: 1; cursor: pointer; appearance: none; }
.afx-toast-host .afx-toast-close:hover { background: rgb(255 255 255 / .12); color: var(--afx-toast-title); }
.afx-toast-host .afx-toast-close:active { background: rgb(255 255 255 / .2); }
.afx-toast-host .afx-toast-close:focus-visible { outline: 2px solid var(--afx-toast-title); outline-offset: -2px; }
.afx-toast-host .afx-toast-close svg { display: block; width: 11px; height: 11px; }
@media (forced-colors: active) {
    .afx-toast-host .afx-toast { border-color: CanvasText; }
    .afx-toast-host .afx-toast-accent { forced-color-adjust: none; background: CanvasText; }
    .afx-toast-host .afx-toast-icon, .afx-toast-host .afx-toast-close { color: CanvasText; }
    .afx-toast-host .afx-toast-close:focus-visible { outline-color: Highlight; }
}

/* Drawer: a modal <dialog> pinned to one edge of the window. Placement sets which edge. */
.afx-drawer { box-sizing: border-box; margin: 0; padding: 0; border: 0; max-width: 100%; max-height: 100%; overflow: hidden; color: var(--afx-text); background: var(--afx-surface); box-shadow: var(--afx-shadow); font: inherit; text-align: start; }
.afx-drawer *, .afx-drawer *::before, .afx-drawer *::after { box-sizing: border-box; }
.afx-drawer:not([open]) { display: none; }
.afx-drawer[open] { display: flex; flex-direction: column; }
.afx-drawer:focus { outline: 0; }
.afx-drawer::backdrop { background: var(--afx-drawer-backdrop, rgb(15 23 42 / .45)); backdrop-filter: var(--afx-drawer-backdrop-filter, none); }
.afx-drawer[data-placement=top] { inset: 0 0 auto 0; width: 100%; height: var(--afx-drawer-size, 25rem); }
.afx-drawer[data-placement=bottom] { inset: auto 0 0 0; width: 100%; height: var(--afx-drawer-size, 25rem); }
.afx-drawer[data-placement=start] { inset-block: 0; inset-inline: 0 auto; width: var(--afx-drawer-size, 25rem); height: 100%; }
.afx-drawer[data-placement=end] { inset-block: 0; inset-inline: auto 0; width: var(--afx-drawer-size, 25rem); height: 100%; }

.afx-drawer-header { display: flex; flex: none; align-items: flex-start; gap: .75em; padding: 1em var(--afx-drawer-spacing, 1.5rem); border-bottom: 1px solid var(--afx-border); }
.afx-drawer-title { flex: 1 1 auto; min-width: 0; min-height: 1.5em; margin: 0; align-self: center; font: inherit; font-size: 1.125em; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.afx-drawer-title > * { margin: 0; font: inherit; }
.afx-drawer-actions { display: flex; flex: none; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: .25em; margin-inline-end: -.25em; }
.afx-drawer-close { display: inline-grid; flex: none; place-items: center; width: 2em; height: 2em; margin: 0; padding: 0; border: 0; border-radius: calc(var(--afx-radius) - 2px); background: transparent; box-shadow: none; color: var(--afx-muted); font: inherit; line-height: 1; cursor: pointer; }
.afx-drawer-close:hover { background: var(--afx-surface-subtle); color: var(--afx-text); }
.afx-drawer-close:focus-visible { outline: 2px solid var(--afx-accent); outline-offset: 1px; }
.afx-drawer-close svg { width: 1.125em; height: 1.125em; }
.afx-drawer-body { flex: 1 1 auto; min-height: 0; padding: var(--afx-drawer-spacing, 1.5rem); overflow: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.afx-drawer-body:focus { outline: 0; }
.afx-drawer-footer { display: flex; flex: none; flex-wrap: wrap; justify-content: flex-end; gap: .5em; padding: .875em var(--afx-drawer-spacing, 1.5rem); border-top: 1px solid var(--afx-border); }
.afx-drawer-footer:empty { display: none; }

/* The page behind a modal drawer does not scroll. The scrollbar's width stays reserved so nothing shifts. */
@supports (scrollbar-gutter: stable) {
    .afx-scroll-lock { scrollbar-gutter: var(--afx-scroll-lock-gutter, stable) !important; }
    .afx-scroll-lock body { overflow: hidden !important; }
}
@supports not (scrollbar-gutter: stable) {
    .afx-scroll-lock body { padding-right: var(--afx-scroll-lock-size, 0) !important; overflow: hidden !important; }
}

/* Slide and fade in from the chosen edge, and back out again; the backdrop fades with it. */
.afx-drawer-show::backdrop { animation: afx-drawer-fade var(--afx-drawer-show-duration, .25s) ease; }
.afx-drawer-hide::backdrop { animation: afx-drawer-fade var(--afx-drawer-hide-duration, .25s) ease reverse forwards; }
.afx-drawer-show[data-placement=top] { animation: afx-drawer-from-top var(--afx-drawer-show-duration, .25s) ease; }
.afx-drawer-hide[data-placement=top] { animation: afx-drawer-from-top var(--afx-drawer-hide-duration, .25s) ease reverse forwards; }
.afx-drawer-show[data-placement=bottom] { animation: afx-drawer-from-bottom var(--afx-drawer-show-duration, .25s) ease; }
.afx-drawer-hide[data-placement=bottom] { animation: afx-drawer-from-bottom var(--afx-drawer-hide-duration, .25s) ease reverse forwards; }
.afx-drawer-show[data-placement=end], .afx-drawer-show[data-placement=start]:dir(rtl) { animation: afx-drawer-from-end var(--afx-drawer-show-duration, .25s) ease; }
.afx-drawer-hide[data-placement=end], .afx-drawer-hide[data-placement=start]:dir(rtl) { animation: afx-drawer-from-end var(--afx-drawer-hide-duration, .25s) ease reverse forwards; }
.afx-drawer-show[data-placement=start], .afx-drawer-show[data-placement=end]:dir(rtl) { animation: afx-drawer-from-start var(--afx-drawer-show-duration, .25s) ease; }
.afx-drawer-hide[data-placement=start], .afx-drawer-hide[data-placement=end]:dir(rtl) { animation: afx-drawer-from-start var(--afx-drawer-hide-duration, .25s) ease reverse forwards; }
.afx-drawer-pulse { animation: afx-drawer-pulse .25s ease; }
@keyframes afx-drawer-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes afx-drawer-pulse { 50% { scale: 1.01; } }
@keyframes afx-drawer-from-top { from { opacity: 0; translate: 0 -100%; } to { opacity: 1; translate: 0 0; } }
@keyframes afx-drawer-from-bottom { from { opacity: 0; translate: 0 100%; } to { opacity: 1; translate: 0 0; } }
@keyframes afx-drawer-from-end { from { opacity: 0; translate: 100% 0; } to { opacity: 1; translate: 0 0; } }
@keyframes afx-drawer-from-start { from { opacity: 0; translate: -100% 0; } to { opacity: 1; translate: 0 0; } }
@media (prefers-reduced-motion: reduce) {
    .afx-drawer-show, .afx-drawer-hide, .afx-drawer-pulse, .afx-drawer-show::backdrop, .afx-drawer-hide::backdrop { animation: none !important; }
}
@media (forced-colors: active) {
    .afx-drawer { border: 1px solid CanvasText; }
}

/* Settings items: a Windows 11 Settings style card with an icon, label, description and control,
   optionally opening onto grouped rows. Every rule uses child combinators, so an item nested in
   another item's body is never styled by its parent's state. */
:where(:root) {
    --afx-settings-background: var(--afx-surface);
    --afx-settings-border: var(--afx-border);
    --afx-settings-separator: color-mix(in srgb, var(--afx-border) 70%, transparent);
    --afx-settings-hover-background: var(--afx-surface-subtle);
    --afx-settings-nested-background: transparent;
    --afx-settings-radius: var(--afx-radius);
    --afx-settings-padding: .75em;
    --afx-settings-gap: 4px;
    --afx-settings-label-size: .875em;
    --afx-settings-description-size: .8125em;
    --afx-settings-duration: .2s;
}
:where(settings-item, settings-row, settings-group) { display: block; }
:where(settings-item) + :where(settings-item) { margin-top: var(--afx-settings-gap); }
.afx-settings-item, .afx-settings-row, .afx-settings-group { min-width: 0; color: var(--afx-text); text-align: start; }
.afx-settings-item *, .afx-settings-row *, .afx-settings-group * { box-sizing: border-box; }
.afx-settings-item { box-sizing: border-box; border: 1px solid var(--afx-settings-border); border-radius: var(--afx-settings-radius); background: var(--afx-settings-background); container-type: inline-size; }
.afx-settings-row { container-type: inline-size; }

/* Icon | label and description | control | chevron. Margins rather than a gap, so a missing icon or control leaves no space. */
.afx-settings-line { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; grid-template-areas: "icon text control toggle"; align-items: center; }
.afx-settings-header { padding: var(--afx-settings-padding); border-radius: inherit; }
.afx-settings-icon { grid-area: icon; display: grid; place-items: center; width: var(--afx-settings-icon-size, 24px); height: var(--afx-settings-icon-size, 24px); margin-inline-end: .75em; overflow: hidden; }
.afx-settings-icon:empty { display: none; }
.afx-settings-icon > img, .afx-settings-icon > svg { display: block; width: 100%; height: 100%; object-fit: contain; }
.afx-settings-text { grid-area: text; display: flex; flex-direction: column; min-width: 0; }
.afx-settings-label { color: var(--afx-text); font-size: var(--afx-settings-label-size); font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.afx-settings-description { color: var(--afx-muted); font-size: var(--afx-settings-description-size); line-height: 1.4; overflow-wrap: anywhere; }
.afx-settings-description:empty { display: none; }
.afx-settings-control { grid-area: control; display: flex; align-items: center; justify-content: flex-end; gap: .5em; min-width: 0; margin-inline-start: .75em; font-size: .875em; }
.afx-settings-control:empty { display: none; }
.afx-settings-disabled > .afx-settings-line > .afx-settings-icon, .afx-settings-disabled > .afx-settings-line > .afx-settings-text { opacity: .55; }

/* Below 360px the control moves under the label. */
@container (max-width: 360px) {
    .afx-settings-line { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "icon text toggle" ". control ."; }
    .afx-settings-control { justify-content: flex-start; margin-inline-start: 0; margin-top: .5em; }
}

/* Expandable: the whole header toggles, the chevron button carries the keyboard focus and the state. */
.afx-settings-toggle { grid-area: toggle; display: inline-grid; place-items: center; width: 2em; height: 2em; margin: -.25em -.25em -.25em .5em; padding: 0; border: 0; border-radius: calc(var(--afx-radius) - 2px); outline: 0; background: transparent; box-shadow: none; color: var(--afx-muted); font: inherit; line-height: 1; cursor: inherit; appearance: none; }
button.afx-settings-toggle { appearance: none; }
.afx-settings-toggle:hover { background: transparent; }
.afx-settings-toggle:disabled { background: transparent; opacity: 1; cursor: inherit; }
.afx-settings-toggle svg { width: 1em; height: 1em; transition: transform var(--afx-settings-duration) ease; }
.afx-settings-open > .afx-settings-header > .afx-settings-toggle svg { transform: rotate(180deg); }
.afx-settings-expandable:not(.afx-settings-disabled) > .afx-settings-header { cursor: pointer; }
.afx-settings-expandable:not(.afx-settings-disabled) > .afx-settings-header:hover { background: var(--afx-settings-hover-background); }
.afx-settings-header:has(> .afx-settings-toggle:focus-visible) { outline: 2px solid var(--afx-accent); outline-offset: -2px; }
.afx-settings-open > .afx-settings-header,
.afx-settings-item:has(> .afx-settings-footer > :not([hidden], [style*="display: none"])) > .afx-settings-header { border-end-start-radius: 0; border-end-end-radius: 0; }

/* The body opens by animating its one grid row from 0fr to 1fr, so its height is never measured. */
.afx-settings-body { display: grid; grid-template-rows: 0fr; border-top: 0 solid var(--afx-settings-separator); border-end-start-radius: inherit; border-end-end-radius: inherit; background: var(--afx-settings-nested-background); transition: grid-template-rows var(--afx-settings-duration) ease; }
.afx-settings-open > .afx-settings-body { grid-template-rows: 1fr; border-top-width: 1px; }
.afx-settings-item:has(> .afx-settings-footer > :not([hidden], [style*="display: none"])) > .afx-settings-body { border-end-start-radius: 0; border-end-end-radius: 0; }
/* Clipped while closed and while opening; then visible, so a date picker's popup in a row can overflow it. */
.afx-settings-body-inner { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s linear var(--afx-settings-duration); }
.afx-settings-open > .afx-settings-body > .afx-settings-body-inner { overflow: visible; visibility: visible; transition-delay: 0s; animation: afx-settings-clip var(--afx-settings-duration); }
@keyframes afx-settings-clip { from, to { overflow: hidden; } }

/* Rows line up with the item's label: past the icon when there is one. */
.afx-settings-body { --afx-settings-indent: calc(var(--afx-settings-padding) + var(--afx-settings-icon-size, 24px) + .75em); }
.afx-settings-item:has(> .afx-settings-header > .afx-settings-icon:empty) > .afx-settings-body { --afx-settings-indent: var(--afx-settings-padding); }
.afx-settings-body-inner > * + * { border-top: 1px solid var(--afx-settings-separator); }
.afx-settings-body-inner > :not(settings-row) { margin: 0; padding: var(--afx-settings-padding) var(--afx-settings-padding) var(--afx-settings-padding) var(--afx-settings-indent); }
.afx-settings-row { padding: var(--afx-settings-padding) var(--afx-settings-padding) var(--afx-settings-padding) var(--afx-settings-indent, var(--afx-settings-padding)); }
.afx-settings-extra { margin-top: .5em; }
.afx-settings-extra:empty { display: none; }

/* Footer: full width under a separator, hidden when nothing visible is slotted in. */
.afx-settings-footer { padding: var(--afx-settings-padding); border-top: 1px solid var(--afx-settings-separator); font-size: .875em; }
.afx-settings-footer:not(:has(> :not([hidden], [style*="display: none"]))) { display: none; }

/* Group: a heading over a stack of items. */
.afx-settings-group-label { margin: 0 0 .5em; color: var(--afx-text); font-size: .875em; font-weight: 600; line-height: 1.4; }
.afx-settings-group + .afx-settings-group, :where(settings-group) + :where(settings-group) { margin-top: 1.5em; }

@media (prefers-reduced-motion: reduce) {
    .afx-settings-body, .afx-settings-body-inner, .afx-settings-toggle svg { transition: none; }
    .afx-settings-open > .afx-settings-body > .afx-settings-body-inner { animation: none; }
}
@media (forced-colors: active) {
    .afx-settings-item { border-color: CanvasText; }
    .afx-settings-open > .afx-settings-body, .afx-settings-body-inner > * + *, .afx-settings-footer { border-color: CanvasText; }
    .afx-settings-header:has(> .afx-settings-toggle:focus-visible) { outline-color: Highlight; }
}

/* Confirmation dialog (dialog.confirm) */
.afx-dialog { box-sizing: border-box; position: fixed; inset: 0; z-index: var(--afx-popup-z); width: min(var(--afx-dialog-width, 28rem), calc(100vw - 2rem)); height: fit-content; max-width: none; max-height: calc(100dvh - 2rem); margin: auto; padding: 0; overflow: auto; border: 1px solid var(--afx-border); border-radius: calc(var(--afx-radius) * 1.5); background: var(--afx-surface); box-shadow: var(--afx-shadow); color: var(--afx-text); font: inherit; text-align: start; }
.afx-dialog *, .afx-dialog *::before, .afx-dialog *::after { box-sizing: border-box; }
.afx-dialog:not([open]) { display: none; }
.afx-dialog:focus { outline: 0; }
.afx-dialog::backdrop { background: var(--afx-dialog-backdrop, rgb(15 23 42 / .45)); backdrop-filter: var(--afx-dialog-backdrop-filter, none); }
.afx-dialog-body { display: flex; align-items: flex-start; gap: 1em; padding: 1.5em 1.5em 1.25em; }
.afx-dialog-icon { display: grid; flex: none; place-items: center; width: 2.5em; height: 2.5em; border-radius: 999px; background: color-mix(in srgb, var(--afx-accent) 13%, var(--afx-surface)); color: var(--afx-accent); }
.afx-dialog-icon svg { display: block; width: 1.25em; height: 1.25em; }
.afx-dialog-danger .afx-dialog-icon { background: color-mix(in srgb, var(--afx-danger) 13%, var(--afx-surface)); color: var(--afx-danger); }
.afx-dialog-text { flex: 1 1 auto; min-width: 0; padding-top: .3125em; }
.afx-dialog-title { margin: 0; color: var(--afx-text); font: inherit; font-size: 1.0625em; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.afx-dialog-message { margin: .375em 0 0; color: var(--afx-muted); font-size: .9375em; line-height: 1.5; overflow-wrap: anywhere; white-space: pre-line; }
.afx-dialog-message:only-child { margin-top: .125em; color: var(--afx-text); font-size: 1em; }
.afx-dialog-footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .5em; padding: .875em 1.5em; border-top: 1px solid var(--afx-border); background: var(--afx-surface-subtle); }
.afx-dialog-button { display: inline-flex; align-items: center; justify-content: center; min-height: 2.375em; margin: 0; padding: .5em 1.125em; border: 1px solid var(--afx-border-strong); border-radius: var(--afx-radius); outline: 0; background: var(--afx-surface); box-shadow: none; color: var(--afx-text); font: inherit; font-size: .875em; font-weight: 600; line-height: 1.25; cursor: pointer; appearance: none; transition: background-color .12s ease, border-color .12s ease, box-shadow .12s ease; }
/* Bootstrap's [type=button] rule ties with one class and comes later: the element name outranks it. */
button.afx-dialog-button { appearance: none; }
.afx-dialog-button:hover { background: var(--afx-surface-subtle); }
.afx-dialog-button:focus { border-color: var(--afx-accent); outline: 2px solid var(--afx-accent); outline-offset: 2px; }
.afx-dialog-confirm { border-color: var(--afx-accent); background: var(--afx-accent); color: var(--afx-surface); }
.afx-dialog-confirm:hover { border-color: color-mix(in srgb, var(--afx-accent) 85%, #000); background: color-mix(in srgb, var(--afx-accent) 85%, #000); }
.afx-dialog-danger .afx-dialog-confirm { border-color: var(--afx-danger); background: var(--afx-danger); }
.afx-dialog-danger .afx-dialog-confirm:hover { border-color: color-mix(in srgb, var(--afx-danger) 85%, #000); background: color-mix(in srgb, var(--afx-danger) 85%, #000); }
.afx-dialog-danger .afx-dialog-confirm:focus { outline-color: var(--afx-danger); }
.afx-dialog[open] { animation: afx-dialog-in .18s cubic-bezier(.2, .9, .3, 1.15); }
.afx-dialog[open]::backdrop { animation: afx-drawer-fade .18s ease; }
.afx-dialog.afx-dialog-closing { animation: afx-dialog-out .12s ease-in forwards; }
.afx-dialog.afx-dialog-closing::backdrop { animation: afx-drawer-fade .12s ease-in reverse forwards; }
@keyframes afx-dialog-in { from { opacity: 0; transform: translateY(.5rem) scale(.96); } }
@keyframes afx-dialog-out { to { opacity: 0; transform: scale(.97); } }
@media (max-width: 30em) {
    .afx-dialog-footer { flex-direction: column-reverse; }
    .afx-dialog-button { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
    .afx-dialog, .afx-dialog::backdrop, .afx-dialog.afx-dialog-closing, .afx-dialog.afx-dialog-closing::backdrop { animation: none !important; }
}
@media (forced-colors: active) {
    .afx-dialog { border-color: CanvasText; }
    .afx-dialog-button:focus-visible { outline: 2px solid Highlight; outline-offset: 2px; }
}

@keyframes afx-pop { from { opacity: 0; transform: translateY(-4px); } }
@keyframes afx-pop-up { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: reduce) {
    .afx .afx-table-sort svg, .afx .afx-table-toggle svg { transition: none; }
    .afx .afx-box, .afx .afx-caret, .afx .afx-combo-button svg { transition: none; }
    .afx .afx-popup, .afx .afx-menu { animation: none; }
    .afx .afx-menu-button, .afx .afx-menu-chevron { transition: none; }
}
`;

const installed = new WeakSet();

/**
 * Add the stylesheet to a document once. A page that ships the CSS itself (for
 * example under a strict style-src policy) marks its own <link> or <style> with
 * `data-affinity-styles`, and nothing is injected.
 */
export function installStyles(document) {
    if (!document || installed.has(document)) return;
    installed.add(document);
    if (document.querySelector('[data-affinity-styles]')) return;
    const style = document.createElement('style');
    style.setAttribute('data-affinity-styles', '');
    style.textContent = ComponentStyles;
    // First in <head>, so the page's own stylesheets win any tie.
    (document.head ?? document.documentElement).prepend(style);
}
