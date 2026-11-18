import { Event } from './events.js';
import { evaluate, interpolation, readParts, assign, validatePath, kebab, convert } from './expressions.js';
export { Event } from './events.js';

const instances = new WeakMap();
const registry = new Map();
const owners = new WeakMap();
// Markup a caller put between a component's tags, waiting for the component's <slot>.
const slots = new WeakMap();
const booleanAttributes = new Set(['disabled', 'checked', 'selected', 'multiple', 'required', 'readonly', 'hidden', 'autofocus', 'open']);
const propertyNames = { readonly: 'readOnly', autofocus: 'autofocus' };

function report(app, error, context = {}) {
    const state = instances.get(app);
    if (state.disposed) return;
    const args = { Error: error, ...context };
    if (app.OnError.Count) app.OnError.Raise(app, args);
    else if (state.parent) report(state.parent, error, context);
    else console.error('[AffinityJS]', args);
}

function guard(app, action, context) {
    try {
        const result = action();
        if (result?.then) Promise.resolve(result).catch(error => report(app, error, context));
        return result;
    } catch (error) { report(app, error, context); }
}

function group(app) {
    let active = true;
    const updates = [];
    const cleanups = [];
    return {
        Add(update, context) { updates.push(() => guard(app, update, context)); },
        Cleanup(cleanup) { cleanups.push(cleanup); },
        Update() { if (active) for (const update of updates) update(); },
        Dispose() {
            if (!active) return;
            active = false;
            for (const cleanup of cleanups.reverse()) guard(app, cleanup, { Phase: 'dispose' });
            updates.length = cleanups.length = 0;
        }
    };
}

function observe(app) {
    const state = instances.get(app);
    const descriptors = new Map(Object.entries(Object.getOwnPropertyDescriptors(app)));
    for (let proto = Object.getPrototypeOf(app); proto && proto !== App.prototype; proto = Object.getPrototypeOf(proto)) {
        for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
            if (!descriptors.has(key) && (descriptor.get || descriptor.set)) descriptors.set(key, descriptor);
        }
    }
    for (const [key, descriptor] of descriptors) {
        if (state.observed.has(key) || key === 'Template' || key === 'Element') continue;
        if ('value' in descriptor) {
            if (!descriptor.configurable || !descriptor.writable || typeof descriptor.value === 'function' || descriptor.value instanceof Event) continue;
            let value = descriptor.value;
            Object.defineProperty(app, key, {
                enumerable: descriptor.enumerable, configurable: true,
                get: () => value,
                set(next) { if (!Object.is(next, value)) { value = next; app.Invalidate(); } }
            });
        } else if (descriptor.set && descriptor.configurable !== false) {
            Object.defineProperty(app, key, {
                enumerable: descriptor.enumerable, configurable: true,
                get: descriptor.get ? () => descriptor.get.call(app) : undefined,
                set(value) { descriptor.set.call(app, value); app.Invalidate(); }
            });
        } else continue;
        state.observed.add(key);
    }
}

function writable(app, key, allowFunction = false) {
    if (['__proto__', 'prototype', 'constructor', 'Template', 'Element'].includes(key)) return false;
    for (let target = app; target && target !== App.prototype; target = Object.getPrototypeOf(target)) {
        const descriptor = Object.getOwnPropertyDescriptor(target, key);
        if (descriptor) return !!(descriptor.writable || descriptor.set) && (allowFunction || typeof app[key] !== 'function') && !(app[key] instanceof Event);
    }
    return false;
}

function inputDefinitions(app) {
    const inferred = {};
    for (const [name, value] of Object.entries(app)) {
        if (name.startsWith('_') || name === 'Template' || value instanceof Event || typeof value === 'function') continue;
        const type = Array.isArray(value) ? Array : value === null ? undefined
            : ({ number: Number, boolean: Boolean, string: String, object: Object })[typeof value];
        inferred[name] = type ? { Type: type } : {};
    }
    return { ...inferred, ...app.constructor.Inputs };
}

/** Base for standalone applications and applications mounted into Razor-rendered HTML. */
export class App {
    OnLoaded = new Event();
    OnError = new Event();

    constructor() {
        instances.set(this, { observed: new Set(), mounted: false, disposed: false, dirty: false, queued: false, flushing: false, parent: null });
    }

    static RegisterComponent(name, type) {
        if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(name)) throw new TypeError('Component names must be lowercase and contain a hyphen.');
        if (!(type.prototype instanceof Component)) throw new TypeError('Components must extend Component.');
        if (registry.has(name) && registry.get(name) !== type) throw new Error('Component already registered: ' + name);
        registry.set(name, type);
    }

    get Element() { return instances.get(this).element ?? null; }

    /** Find an app or component mounted directly on an element. */
    static GetInstance(element) { return owners.get(element) ?? null; }

    Mount(target, initialData = {}) {
        const state = instances.get(this);
        if (state.mounted || state.disposed) throw new Error('An instance can only be mounted once. Create a new instance to remount.');
        const element = typeof target === 'string' ? document.querySelector(target) : target;
        if (!element || element.nodeType !== 1) throw new TypeError('Mount requires an existing element.');
        if (owners.has(element)) throw new Error('This element already has a mounted app.');
        state.element = element;
        const inputs = inputDefinitions(this);
        for (const [name, definition] of Object.entries(inputs)) {
            if (this[name] === undefined) {
                if (definition.DefaultFactory) this[name] = definition.DefaultFactory();
                else if ('Default' in definition) this[name] = typeof definition.Default === 'function' ? definition.Default : structuredClone(definition.Default);
            }
        }
        for (const [name, value] of Object.entries(initialData)) {
            if (!writable(this, name, this.constructor.Inputs?.[name]?.Type === Function)) throw new TypeError('Initial state must target a declared writable field: ' + name);
            this[name] = convert(value, inputs[name], name);
        }
        for (const [name, value] of Object.entries(this)) {
            if (value instanceof Event) value.SetErrorHandler(error => {
                if (name === 'OnError') console.error('[AffinityJS OnError handler]', error);
                else report(this, error, { Phase: 'event', Event: name });
            });
        }
        const template = this.Template;
        if (template != null && typeof template !== 'string' && !template.content) throw new TypeError('Template must be an HTML string or HTMLTemplateElement.');
        observe(this);
        owners.set(element, this);
        state.mounted = true;
        state.bindings = group(this);
        if (typeof template === 'string') element.innerHTML = template;
        else if (template?.content) element.replaceChildren(template.content.cloneNode(true));
        compileChildren(element, this, Object.create(null), state.bindings);
        state.dirty = true;
        this.Flush();
        element.removeAttribute('x-cloak');
        this.OnLoaded.Raise(this, { Element: element });
        return this;
    }

    Invalidate() {
        const state = instances.get(this);
        if (state.disposed || !state.mounted) return;
        state.dirty = true;
        if (!state.queued) {
            state.queued = true;
            queueMicrotask(() => { state.queued = false; this.Flush(); });
        }
    }

    /** Synchronously apply pending state updates. Normally updates are microtask-batched. */
    Flush() {
        const state = instances.get(this);
        if (!state.mounted || state.disposed || !state.dirty || state.flushing) return;
        state.dirty = false;
        state.flushing = true;
        try { state.bindings.Update(); }
        finally { state.flushing = false; }
    }

    /** Register resources owned by this instance, such as timers and subscriptions. */
    RegisterCleanup(cleanup) {
        const state = instances.get(this);
        if (!state.bindings || state.disposed) throw new Error('Register cleanup after mounting and before disposal.');
        state.bindings.Cleanup(cleanup);
        return cleanup;
    }

    Dispose() {
        const state = instances.get(this);
        if (state.disposed) return;
        state.bindings?.Dispose();
        state.disposed = true;
        if (state.element) owners.delete(state.element);
        for (const value of Object.values(this)) if (value instanceof Event) value.Clear();
    }
}

export class Component extends App {}

function compileChildren(parent, app, locals, bindings) {
    for (const node of [...parent.childNodes]) {
        // x-else may already have been consumed by its preceding x-if.
        if (node.parentNode === parent) guard(app, () => compile(node, app, locals, bindings), { Phase: 'compile', Element: node });
    }
}

function compile(node, app, locals, bindings) {
    if (node.nodeType === 3) {
        if (!node.data.includes('{{')) return;
        const parts = interpolation(node.data);
        bindings.Add(() => {
            const value = String(readParts(parts, app, locals) ?? '');
            if (node.data !== value) node.data = value;
        }, { Phase: 'text', Expression: node.data, Element: node });
        return;
    }
    if (node.nodeType !== 1 || ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(node.tagName)) return;
    if (node.hasAttribute('x-for')) return compileFor(node, app, locals, bindings);
    if (node.hasAttribute('x-if')) return compileIf(node, app, locals, bindings);
    if (node.hasAttribute('x-else')) throw new SyntaxError('x-else must immediately follow x-if.');
    if (node.localName === 'slot') return compileSlot(node, app, locals, bindings);
    const componentType = registry.get(node.localName);
    if (componentType) return compileComponent(node, componentType, app, locals, bindings);
    for (const attribute of [...node.attributes]) {
        const { name, value } = attribute;
        if (name.startsWith('@') || name.startsWith('x-on:')) bindEvent(node, name, value, app, locals, bindings);
        else if (value.includes('{{') && !['x-model', 'x-show'].includes(name)) {
            const parts = interpolation(value);
            bindings.Add(() => setDOM(node, name, readParts(parts, app, locals)), { Phase: 'attribute', Expression: value, Element: node });
        }
    }
    bindShow(node, app, locals, bindings);
    compileChildren(node, app, locals, bindings);
    if (node.hasAttribute('x-model')) bindModel(node, node.getAttribute('x-model'), app, locals, bindings);
    if (node.hasAttribute('x-cloak')) bindings.Add(() => node.removeAttribute('x-cloak'), { Phase: 'cloak', Element: node });
}

function bindShow(node, app, locals, bindings) {
    if (!node.hasAttribute('x-show')) return;
    const expression = node.getAttribute('x-show');
    const style = node.getAttribute('style');
    const styleParts = style?.includes('{{') ? interpolation(style) : null;
    const display = node.style.display;
    bindings.Add(() => {
        // Reapply the author's current style before overriding visibility. Attribute
        // order must not allow style interpolation to undo x-show.
        if (styleParts) setDOM(node, 'style', readParts(styleParts, app, locals));
        node.style.display = evaluate(expression, app, locals) ? (styleParts ? node.style.display : display) : 'none';
    }, { Phase: 'show', Expression: expression, Element: node });
}

function setDOM(node, name, value) {
    if (booleanAttributes.has(name)) {
        const enabled = !!value;
        node[propertyNames[name] ?? name] = enabled;
        node.toggleAttribute(name, enabled);
    } else if (name === 'value' && 'value' in node) {
        const next = String(value ?? '');
        if (node.value !== next) node.value = next;
    } else if (value == null) node.removeAttribute(name);
    else if (node.getAttribute(name) !== String(value)) node.setAttribute(name, String(value));
}

function eventInfo(name) {
    const [event, ...modifiers] = name.replace(/^@|^x-on:/, '').split('.');
    const allowed = new Set(['prevent', 'stop', 'once', 'enter', 'escape', 'self']);
    for (const modifier of modifiers) if (!allowed.has(modifier)) throw new SyntaxError('Unknown event modifier: ' + modifier);
    return { event, modifiers };
}

function bindEvent(node, name, expression, app, locals, bindings) {
    const { event, modifiers } = eventInfo(name);
    const handler = nativeEvent => {
        if (modifiers.includes('self') && nativeEvent.target !== node) return;
        if (modifiers.includes('enter') && nativeEvent.key !== 'Enter') return;
        if (modifiers.includes('escape') && nativeEvent.key !== 'Escape') return;
        if (modifiers.includes('prevent')) nativeEvent.preventDefault();
        if (modifiers.includes('stop')) nativeEvent.stopPropagation();
        if (modifiers.includes('once')) node.removeEventListener(event, handler);
        guard(app, () => evaluate(expression, app, locals, { $event: nativeEvent }), { Phase: 'dom-event', Expression: expression, Element: node });
    };
    node.addEventListener(event, handler);
    bindings.Cleanup(() => node.removeEventListener(event, handler));
}

function bindModel(node, path, app, locals, bindings) {
    validatePath(path);
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName)) throw new TypeError('x-model requires an input, textarea, select, or registered component.');
    if (node.type === 'file') throw new TypeError('File inputs do not support x-model.');
    const context = { Phase: 'model', Expression: path, Element: node };
    let composing = false;
    const read = () => {
        if (node.type === 'checkbox') return node.checked;
        if (node.tagName === 'SELECT' && node.multiple) return [...node.selectedOptions].map(option => option.value);
        if (node.type === 'number' || node.type === 'range') return node.value === '' ? null : node.valueAsNumber;
        return node.value;
    };
    const handler = () => {
        if (composing || (node.type === 'radio' && !node.checked)) return;
        guard(app, () => assign(path, read(), app, locals), context);
    };
    const event = node.tagName === 'SELECT' || ['checkbox', 'radio'].includes(node.type) ? 'change' : 'input';
    const start = () => { composing = true; };
    const end = () => { composing = false; handler(); };
    node.addEventListener(event, handler);
    node.addEventListener('compositionstart', start);
    node.addEventListener('compositionend', end);
    bindings.Cleanup(() => {
        node.removeEventListener(event, handler);
        node.removeEventListener('compositionstart', start);
        node.removeEventListener('compositionend', end);
    });
    bindings.Add(() => {
        if (composing) return;
        const value = evaluate(path, app, locals);
        if (node.type === 'checkbox') node.checked = !!value;
        else if (node.type === 'radio') node.checked = String(value) === node.value;
        else if (node.tagName === 'SELECT' && node.multiple) {
            if (!Array.isArray(value)) throw new TypeError('A multiple select requires an array.');
            for (const option of node.options) option.selected = value.map(String).includes(option.value);
        } else setDOM(node, 'value', value);
    }, context);
}

function compileIf(node, app, locals, parent) {
    const expression = node.getAttribute('x-if');
    node.removeAttribute('x-if');
    let alternative = node.nextElementSibling;
    if (alternative?.hasAttribute('x-else')) {
        alternative.removeAttribute('x-else');
        alternative.remove();
    } else alternative = null;
    const anchor = node.ownerDocument.createComment('x-if');
    node.replaceWith(anchor);
    let current = null;
    let child = null;
    let last;
    const clear = () => { child?.Dispose(); current?.remove(); child = current = null; };
    parent.Cleanup(clear);
    parent.Add(() => {
        const condition = !!evaluate(expression, app, locals);
        if (condition !== last) {
            clear();
            last = condition;
            const template = condition ? node : alternative;
            if (template) {
                current = template.cloneNode(true);
                anchor.after(current);
                child = group(app);
                compile(current, app, locals, child);
            }
        }
        child?.Update();
    }, { Phase: 'if', Expression: expression, Element: anchor });
}

function compileFor(node, app, locals, parent) {
    const expression = node.getAttribute('x-for');
    const match = expression.match(/^\s*(?:\(\s*([\w$]+)\s*,\s*([\w$]+)\s*\)|([\w$]+))\s+of\s+([\s\S]+)$/);
    if (!match) throw new SyntaxError('Use x-for="item of Items" or "(item, index) of Items".');
    const itemName = match[1] ?? match[3];
    const indexName = match[2];
    if (![itemName, ...(indexName ? [indexName] : [])].every(name => /^[A-Za-z_$][\w$]*$/.test(name))) throw new SyntaxError('Invalid loop variable.');
    const keyExpression = node.getAttribute('x-key');
    node.removeAttribute('x-for');
    node.removeAttribute('x-key');
    const anchor = node.ownerDocument.createComment('x-for');
    node.replaceWith(anchor);
    let records = new Map();
    const remove = record => {
        record.bindings.Dispose();
        let cursor = record.start;
        while (cursor) { const next = cursor.nextSibling; cursor.remove(); if (cursor === record.end) break; cursor = next; }
    };
    parent.Cleanup(() => { for (const record of records.values()) remove(record); records.clear(); });
    parent.Add(() => {
        const items = evaluate(match[4], app, locals);
        if (!Array.isArray(items)) throw new TypeError('x-for requires an array.');
        const keys = new Set();
        const entries = items.map((item, index) => {
            const local = Object.assign(Object.create(locals), { [itemName]: item });
            if (indexName) local[indexName] = index;
            const key = keyExpression ? evaluate(keyExpression, app, local) : index;
            if (keyExpression && (key == null || !['string', 'number', 'boolean'].includes(typeof key))) throw new TypeError('x-key must produce a non-null string, number, or boolean.');
            if (keys.has(key)) throw new Error('Duplicate x-key: ' + key);
            keys.add(key);
            return { local, key };
        });
        for (const [key, record] of records) if (!keys.has(key)) { remove(record); records.delete(key); }
        const nextRecords = new Map();
        let previous = anchor;
        for (const { key, local } of entries) {
            let record = records.get(key);
            if (!record) {
                const start = node.ownerDocument.createComment('item');
                const end = node.ownerDocument.createComment('/item');
                const clone = node.cloneNode(true);
                previous.after(start, clone, end);
                record = { start, end, locals: local, bindings: group(app) };
                // Retain ownership even if compilation fails, so disposal always works.
                records.set(key, record);
                guard(app, () => compile(clone, app, local, record.bindings), { Phase: 'loop-compile', Element: clone });
            } else {
                Object.assign(record.locals, local);
                if (previous.nextSibling !== record.start) {
                    moveRecord(record, previous);
                }
            }
            record.bindings.Update();
            previous = record.end;
            nextRecords.set(key, record);
        }
        records = nextRecords;
    }, { Phase: 'for', Expression: expression, Element: anchor });
}

function moveRecord(record, previous) {
    const container = previous.parentNode;
    const before = previous.nextSibling;
    if (typeof container.moveBefore === 'function') {
        // Atomic moves preserve focus, selection, animation and native element state.
        let cursor = record.start;
        while (cursor) {
            const next = cursor.nextSibling;
            container.moveBefore(cursor, before);
            if (cursor === record.end) break;
            cursor = next;
        }
    } else {
        const document = previous.ownerDocument;
        const active = document.activeElement;
        const selection = active && typeof active.selectionStart === 'number'
            ? [active.selectionStart, active.selectionEnd, active.selectionDirection] : null;
        const range = document.createRange();
        range.setStartBefore(record.start);
        range.setEndAfter(record.end);
        const fragment = range.extractContents();
        const restoreFocus = active && fragment.contains(active);
        previous.after(fragment);
        if (restoreFocus) {
            active.focus({ preventScroll: true });
            if (selection) active.setSelectionRange(...selection);
        }
    }
}

/**
 * A component's <slot> receives the markup its caller wrote between the component's tags.
 * That markup is compiled in the caller's scope (its fields and loop variables), not the
 * component's. With nothing supplied, the slot's own children are shown instead.
 */
function compileSlot(node, app, locals, bindings) {
    const supplied = slots.get(app);
    // <slot> takes the unnamed markup; <slot name="x"> takes the caller's elements marked slot="x".
    const fragment = supplied?.Fragments.get(node.getAttribute('name') || '');
    const content = fragment ? supplied : null;
    const nodes = content ? [...fragment.cloneNode(true).childNodes] : [...node.childNodes];
    node.replaceWith(...nodes);
    const owner = content?.Owner ?? app;
    const scope = content ? content.Locals : locals;
    for (const child of nodes) guard(owner, () => compile(child, owner, scope, bindings), { Phase: 'compile', Element: child });
}

// Take the markup between a component's tags, ignoring surrounding whitespace. Elements marked
// slot="name" are set aside for the component's <slot name="name">; everything else is the
// default slot. Returns a map of slot name ('' for the default) to fragment, or null when the
// caller supplied nothing.
function takeSlotContent(node) {
    const blank = child => child.nodeType === 3 && !child.data.trim();
    const groups = new Map();
    for (const child of [...node.childNodes]) {
        const name = child.nodeType === 1 ? child.getAttribute('slot') || '' : '';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(child);
    }
    const fragments = new Map();
    for (const [name, nodes] of groups) {
        while (nodes.length && blank(nodes[0])) nodes.shift();
        while (nodes.length && blank(nodes.at(-1))) nodes.pop();
        if (!nodes.length) continue;
        const fragment = node.ownerDocument.createDocumentFragment();
        fragment.append(...nodes);
        fragments.set(name, fragment);
    }
    return fragments.size ? fragments : null;
}

function compileComponent(node, type, app, locals, parent) {
    const component = new type();
    instances.get(component).parent = app;
    const inputs = inputDefinitions(component);
    const inputNames = new Map(Object.keys(inputs).map(name => [kebab(name), name]));
    const events = new Map(Object.entries(component).filter(([, value]) => value instanceof Event).map(([name, value]) => [kebab(name), value]));
    const child = group(app);
    parent.Cleanup(() => { child.Dispose(); component.Dispose(); });
    const initial = {};
    for (const { name, value } of [...node.attributes]) {
        if (name.startsWith('@') || name.startsWith('x-on:')) {
            const info = eventInfo(name);
            const event = events.get(info.event);
            if (event) {
                if (info.modifiers.length) throw new SyntaxError('Component events do not support DOM modifiers.');
                child.Cleanup(event.Subscribe((sender, args) => guard(app, () => evaluate(value, app, locals, { $sender: sender, $args: args }), { Phase: 'component-event', Expression: value, Element: node })));
            } else bindEvent(node, name, value, app, locals, child);
        } else if (inputNames.has(name)) {
            const property = inputNames.get(name);
            const parts = interpolation(value);
            initial[property] = convert(readParts(parts, app, locals), inputs[property], property);
            if (value.includes('{{')) child.Add(() => {
                component[property] = convert(readParts(parts, app, locals), inputs[property], property);
            }, { Phase: 'input', Expression: value, Element: node });
        } else if (name === 'x-model') {
            validatePath(value);
            if (!('Value' in component) || !(component.ValueChanged instanceof Event)) throw new TypeError('Component x-model requires Value and a ValueChanged Event.');
            initial.Value = evaluate(value, app, locals);
            child.Add(() => { component.Value = convert(evaluate(value, app, locals), inputs.Value, 'Value'); }, { Phase: 'model-input', Expression: value, Element: node });
            child.Cleanup(component.ValueChanged.Subscribe((sender, args) => guard(app, () => assign(value, args.Value, app, locals), { Phase: 'model-output', Expression: value, Element: node })));
        } else if (name !== 'x-show' && value.includes('{{')) {
            const parts = interpolation(value);
            child.Add(() => setDOM(node, name, readParts(parts, app, locals)), { Phase: 'attribute', Expression: value, Element: node });
        }
    }
    bindShow(node, app, locals, child);
    const fragments = component.Template != null ? takeSlotContent(node) : null;
    if (fragments) slots.set(component, { Fragments: fragments, Owner: app, Locals: locals });
    component.Mount(node, initial);
    parent.Add(() => { child.Update(); component.Invalidate(); component.Flush(); }, { Phase: 'component', Element: node });
}
