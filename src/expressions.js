import { Event } from './events.js';

const cache = new Map();
const globals = { Math, JSON, Number, String, Boolean, Array, Object, Date, Intl, NaN, Infinity, undefined };
const forbidden = new Set(["__proto__", "prototype", "constructor"]);

export function scope(app, locals = Object.create(null), extra = {}) {
    return new Proxy(Object.create(null), {
        has: (_, key) => key !== "$scope",
        set(_, key, value) {
            // Bare event assignments (Count++, Name = '') target declared app state.
            if (Object.hasOwn(extra, key) || key in locals || Object.hasOwn(globals, key)) {
                throw new TypeError(`Cannot assign template scope name: ${String(key)}`);
            }
            assign(String(key), value, app, locals);
            return true;
        },
        get(_, key) {
            if (key === Symbol.unscopables) return undefined;
            if (Object.hasOwn(extra, key)) return extra[key];
            if (key in locals) return locals[key];
            if (key in app) {
                const value = app[key];
                return typeof value === "function" ? value.bind(app) : value;
            }
            if (Object.hasOwn(globals, key)) return globals[key];
            throw new ReferenceError(`Unknown template name: ${String(key)}`);
        }
    });
}

export function evaluate(expression, app, locals, extra) {
    let compiled = cache.get(expression);
    if (!compiled) {
        // Templates are trusted application code, not a security sandbox.
        compiled = new Function("$scope", `with ($scope) { return (${expression}); }`);
        if (cache.size >= 1000) cache.clear();
        cache.set(expression, compiled);
    }
    return compiled.call(app, scope(app, locals, extra));
}

/** Split interpolation while respecting quoted strings and balanced delimiters. */
export function interpolation(source) {
    const parts = [];
    let start = 0;
    while (start < source.length) {
        const open = source.indexOf("{{", start);
        if (open < 0) { parts.push(source.slice(start)); break; }
        if (open > start) parts.push(source.slice(start, open));
        let cursor = open + 2;
        let quote = null;
        let escaped = false;
        const stack = [];
        for (; cursor < source.length; cursor++) {
            const char = source[cursor];
            if (quote) {
                if (escaped) escaped = false;
                else if (char === "\\") escaped = true;
                else if (char === quote) quote = null;
                continue;
            }
            if (!stack.length && source.startsWith("}}", cursor)) break;
            if (char === "'" || char === '"' || char === "`") quote = char;
            else if ("({[".includes(char)) stack.push(char);
            else if (")}]".includes(char)) {
                const expected = { ")": "(", "}": "{", "]": "[" }[char];
                if (stack.pop() !== expected) throw new SyntaxError("Unbalanced interpolation expression.");
            }
        }
        if (cursor >= source.length) throw new SyntaxError(`Unclosed interpolation: ${source}`);
        const expression = source.slice(open + 2, cursor).trim();
        if (!expression) throw new SyntaxError("An interpolation cannot be empty.");
        parts.push({ expression });
        start = cursor + 2;
    }
    return parts;
}

export function readParts(parts, app, locals) {
    if (parts.length === 1 && typeof parts[0] !== "string") {
        return evaluate(parts[0].expression, app, locals);
    }
    return parts.map(part => typeof part === "string" ? part : String(evaluate(part.expression, app, locals) ?? "")).join("");
}

export function validatePath(path) {
    const keys = path.trim().split(".");
    if (!keys.every(key => /^[A-Za-z_$][\w$]*$/.test(key) && !forbidden.has(key))) {
        throw new SyntaxError(`x-model requires a writable property path: ${path}`);
    }
    return keys;
}

export function assign(path, value, app, locals) {
    const keys = validatePath(path);
    let target;
    if (keys[0] in locals) {
        if (keys.length === 1) throw new TypeError("Bind a loop item's property, not the loop variable itself.");
        target = locals;
    } else target = app;
    for (const key of keys.slice(0, -1)) {
        target = target[key];
        if (target == null) throw new TypeError(`Cannot assign ${path}: its parent is null.`);
    }
    const last = keys.at(-1);
    if (!(last in target)) throw new ReferenceError(`Undeclared binding property: ${path}`);
    if (typeof target[last] === 'function' || target[last] instanceof Event ||
        (target === app && ['Template', 'Element'].includes(last))) {
        throw new TypeError(`Cannot overwrite a method, event, or framework property: ${path}`);
    }
    target[last] = value;
    app.Invalidate();
}

export const kebab = name => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

export function convert(value, definition, name) {
    const type = definition?.Type;
    let result = value;
    if (value == null) {
        if (definition?.Validate && !definition.Validate(value)) throw new TypeError(`Invalid input: ${name}`);
        return value;
    }
    if (type === Number) {
        if (typeof value !== "number" && typeof value !== "string") throw new TypeError(`${name} must be a number.`);
        result = Number(value);
        if (!Number.isFinite(result)) throw new TypeError(`${name} must be a finite number.`);
    } else if (type === Boolean) {
        if (value === "" || value === "true" || value === true) result = true;
        else if (value === "false" || value === false) result = false;
        else throw new TypeError(`${name} must be true or false.`);
    } else if (type === String) result = String(value);
    else if (type === Array && !Array.isArray(value)) throw new TypeError(`${name} must be an array.`);
    else if (type === Object && (typeof value !== "object" || Array.isArray(value))) throw new TypeError(`${name} must be an object.`);
    else if (type === Function && typeof value !== "function") throw new TypeError(`${name} must be a function.`);
    if (definition?.Validate && !definition.Validate(result)) throw new TypeError(`Invalid input: ${name}`);
    return result;
}
