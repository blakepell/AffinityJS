# CSJS

Run `npm run dev`, then open **http://localhost:5173** for the Examples dashboard. Requires Node 22 or newer; there are no packages to install. Files reload on save. Use `npm run dev -- --port 8080` or `PORT` to change the port. The development server binds to your computer's loopback interface. Stop it with **Ctrl+C**, **Ctrl+X**, or **q**. Terminal input settings are restored and the file watcher, reload streams, and HTTP connections are closed. Piped input also accepts `q` or `exit` followed by Enter, and the server stops when its input closes. Run `npm test` for compiler, template, source-loading, and server shutdown checks.

The dashboard links to two runnable examples:

- `examples/profile.html`: the original profile, conditionals, arrays, and dynamic styling demo.
- `examples/click-list.html`: a button with `x-click="AddItem()"` calls a CSJS method that appends items to a list rendered with `x-for`.

The profile example keeps its inline `Program` and HTML template. Its library and model are loaded in document order:

```html
<script type="text/csharp" src="../lib/stdlib.csjs"></script>
<script type="text/csharp" src="./Person.csjs"></script>
<script type="text/csharp" id="Program">
    public class Program {
        public Person Who;
        void OnLoaded() {
            this.Who = new Person("Blake", "Pell", 48, 182.6, "#4f46e5");
        }
    }
</script>
<script type="module" src="../src/runtime.js"></script>
```

`text/csjs` is also accepted. External sources resolve relative to the document URL (including `<base>`). All sources load before compilation and share a lexical scope. Keep dependencies before the classes that use them. Opening `index.html` directly from disk is unsupported: ES modules and source fetching require HTTP. Static hosting works without a build step.

## Language design

CSJS is a small, dynamically typed language with C# style declarations and JavaScript expressions. It is not a C# implementation. Types currently document intent and are erased; access modifiers are accepted but do not enforce visibility. Fields default to `null`. Use `this.Member` inside class methods. Constructors, static members, typed method parameters with defaults, typed local declarations, both `string[] names` and `string names[]`, and `foreach (Type item in expression)` are supported. Expressions, object/array literals, control flow, calls, and backtick strings use JavaScript semantics. Use explicit semicolons. The small standard library currently supplies `Console.WriteLine` and an `Exception` class with `Message`; it is extended with ordinary CSJS classes.

Keep future features in the appropriate layer:

- `src/compiler.js`: the tokenizer protects comments and string literals; the parser produces class/member nodes; emission turns those nodes into JavaScript. `parse()` exposes this structure for tooling. Syntax errors carry source names, lines and columns.
- Body transforms handle statement sugar. `compile(sources, { transforms: [customTransform, ...defaultTransforms] })` adds a rule returning `{ consumed, code }` for matched tokens, or `null`. Add structural features such as inheritance or properties to the parser and AST instead of introducing global text replacements.
- `src/runtime.js`: source loading, source display, compilation, lifecycle, and diagnostics. `OnLoaded()` runs before rendering and can return a promise; `OnError(error)` receives initialization/rendering errors once an instance exists. `window.csjsReady` resolves to the instance, and the document emits `csjs:ready` on success.
- `src/template.js`: HTML binding is independent of language compilation. `{{ expression }}` interpolates text or attributes, `x-for="item in collection"` introduces a branch-local variable, and adjacent `x-if="expression"` / `x-else` elements select a branch. Loops nest and their children inherit locals. Put a conditional pair inside a repeated wrapper when using both together. Prototype methods and `this` are available in expressions. All CSJS directives and event attributes use the `x-` prefix.

`x-click="AddItem()"` attaches a native click listener. The expression can call a method on the Program instance, use loop locals, or access the native event as `$event` (for example, `x-click="Select(item, $event)"`). A handler's returned promise is awaited before the template is rendered again from the same Program instance. Event and rendering errors go through `OnError` and the visible error panel. Use `type="button"` for buttons in forms when submission is not intended; native event behavior is preserved.

Rendering runs after initialization and after successful click handlers. It replaces the target's contents; it does not yet track state changes outside event handlers, preserve child DOM state/focus, or provide components or two-way binding. Text values are inserted as text, never parsed as HTML. The source panel retains source formatting and highlights tokens.

`x-cloak` hides initial content with the `[x-cloak] { display: none !important; }` rule in the example stylesheet. Rendering removes it from the target and rendered elements after success; initialization failures reveal the error panel. `v-cloak` and `v-for` are Vue conventions, not standard HTML or JavaScript. CSJS uses `x-cloak` and `x-for`.

The next language features should have explicit grammar and AST nodes, accompanying diagnostics, and focused behavior tests. Candidates include properties, inheritance, and imports. Generics, overloads, C# interpolation, namespaces, regular-expression literals, automatic semicolon insertion, and type checking are outside the current subset. All classes and methods need typed declarations; JavaScript is used for expressions and statement bodies. Invalid generated JavaScript also produces a visible error, but its location refers to generated code; source maps are not implemented.

CSJS scripts and template expressions execute with the page's JavaScript privileges using `Function`. They must be trusted, and the hosting content security policy must allow dynamic compilation. The profile example retains the original Tailwind CDN styling, so its visual presentation requires internet access. The dashboard and click example use local styles and work offline when served over HTTP.
