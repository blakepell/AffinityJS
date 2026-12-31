# AffinityJS

A small class-oriented JavaScript UI library for standalone HTML and ASP.NET Core Razor Pages. No runtime dependencies, JSX, decorators, compilation, or reactive value wrappers. Public fields are bindable; getters and setters are optional.

## Run the examples

Requires Node.js 20 or newer for the development server. The browser library itself only needs a modern browser with ES module support.

```sh
npm start
```

Open **http://127.0.0.1:5173** for the **Example studio**. No npm installation is needed to run this server. Choose from 18 examples, use the live preview, and inspect the actual HTML, JavaScript, component, or Razor source with syntax highlighting and line numbers. Search by feature name or syntax. Each example has a stable URL such as `/#example/keyed`.

Select **Edit source**, change the HTML or JavaScript, then **Run** (or Ctrl/Command+Enter in the editor). **Reset** restores the original files and mounts a fresh example. Switching examples retains edits in memory for this browser tab; reloading discards them. Copy copies the current source. Component and Razor tabs are read-only references. The preview executes your HTML/JavaScript as trusted code with same-origin access; it is not an isolation boundary for untrusted programs. Razor source is displayed, not compiled in the browser.

The **Reference** tab renders this README with a table of contents. Individual examples live in `examples/gallery/`. The built-in components live in `src/components/`; small components used only by the examples live in `examples/controls.js`. No external font, CDN, or editor dependency is required.

To run the Razor example, install the .NET 10 SDK:

```sh
dotnet run --project examples/RazorDemo --urls http://127.0.0.1:5180
```

Open **http://127.0.0.1:5180**. This demo serves the same source modules directly from the repository, so run it from this checkout. For your own application, copy `src` into `wwwroot/js/affinity` and import `affinity.js` from there.

## A complete small app

```html
<section id="app">
    <label>Name <input x-model="Name"></label>
    <p>Hello, {{Name}}!</p>
    <input value="{{Name}}" readonly>
    <button @click="Clear()">Clear</button>
</section>

<script type="module">
    import { App } from './src/affinity.js';

    class GreetingApp extends App {
        Name = 'Blake';
        Clear() { this.Name = ''; }
    }

    const app = new GreetingApp();
    app.OnLoaded.Subscribe(() => console.log('Mounted'));
    app.OnError.Subscribe((sender, args) => console.error(args.Error));
    app.Mount('#app');
</script>
```

`Mount()` accepts an element or selector and returns the instance. It binds the element's contents. Keep unrelated server-rendered content outside that element. Multiple apps may coexist on different elements.

To prevent unfinished controls and `{{expressions}}` from flashing while JavaScript loads, add `x-cloak` to the app root (or individual bound elements) and include this CSS in the page's head, before the markup:

```html
<style>[x-cloak] { display: none !important; }</style>
<section id="app" x-cloak>
    <text-box x-model="Name"></text-box>
    <p>Hello, {{Name}}!</p>
</section>
```

Affinity removes `x-cloak` after the initial bindings and child components have updated, before `OnLoaded` fires. Cloaked elements in `x-if` and `x-for` templates are revealed when rendered. The CSS must load before JavaScript; adding it from a module would be too late to prevent the first flash. Cloaked content stays hidden if JavaScript cannot mount the app.

## Fields and updates

```javascript
class Example extends App {
    Name = '';
    People = [];
    Person = { Name: 'Ada' };

    // Optional native properties work too.
    get Greeting() { return `Hello, ${this.Name}`; }
    get Alias() { return this.Name; }
    set Alias(value) { this.Name = value.trim(); }

    Add(person) { this.People = [...this.People, person]; }
}
```

Fields are observed after derived-class initialization, during mounting. Ordinary top-level assignments schedule a batched microtask update. No `ref()`, `.value`, or app-instance proxy is needed. Internally, the library installs property descriptors. Computed getters reevaluate with bindings; keep them pure.

Nested objects and arrays are **not deeply observed**. Replace the field or explicitly invalidate:

```javascript
this.Person = { ...this.Person, Name: 'Grace' };
this.People = [...this.People, newPerson];

// Alternatively:
this.Person.Name = 'Grace';
this.People.push(newPerson);
this.Invalidate();
```

`x-model="Person.Name"` automatically invalidates after writing a nested path. Declare fields before mounting; adding a new field later does not automatically make assignments observable. `Flush()` applies pending changes synchronously when needed by integration code or tests.

The implementation reevaluates bindings on an owning app's update and only changes DOM values that need updating. It does not perform dependency tracking. One-way bindings avoid write-back listeners; they still refresh with state.

## Syntax at a glance

| Syntax | Meaning | Example |
| --- | --- | --- |
| `{{expression}}` | Read a value into text or an attribute; one-way | `<p>{{Name}}</p>` |
| `x-model` | Write user edits back to a declared field or path | `<input x-model="Name">` |
| `@event` / `x-on:event` | Run an expression when a native or component event fires | `<button @click="Save()">Save</button>` |
| `x-if` | Create the subtree when true; dispose it when false | `<div x-if="IsEnabled">...</div>` |
| `x-else` | Alternative subtree for the preceding sibling's `x-if` | `<p x-else>Disabled</p>` |
| `x-show` | Toggle CSS display while retaining the subtree and its state | `<div x-show="IsOpen">...</div>` |
| `x-cloak` | Hide unfinished markup until initial binding; requires the CSS rule above | `<section id="app" x-cloak>...</section>` |
| `x-for` | Repeat an element for each array item; introduce loop variables | `<p x-for="(person, index) of People">...</p>` |
| `x-key` | Identify a repeated row across updates, without assigning data | `<p x-for="person of People" x-key="person.Id">...</p>` |
| Component input | Set an inferred or declared public property | `<text-box max-length="100"></text-box>` |

Directive expressions do not need double braces: use `x-if="IsEnabled"`, not `x-if="{{IsEnabled}}"`. Use braces in ordinary attribute values and bound component inputs. Component tags must have a hyphen, be registered before mounting, and use explicit closing tags in HTML.

## Templates and binding syntax

Use existing HTML, a `Template` string field, or an `HTMLTemplateElement`:

```javascript
class Example extends App {
    Name = 'Ada';
    Template = '<p>{{Name}}</p>';
}

class FromTemplate extends App {
    Name = 'Grace';
    Template = document.querySelector('#person-template');
}
```

```html
<template id="person-template"><p>{{Name}}</p></template>
<p title="Hello, {{Name}}">{{Name}}</p>
<div class="card {{IsEnabled ? 'active' : 'inactive'}}"
     style="color: {{Color}}" data-person-id="{{Person.Id}}"
     aria-label="{{Name}}">{{Person.Name}}</div>
<input value="{{Name}}" disabled="{{!IsEnabled}}">
```

Interpolation works in normal text and attribute values. Text is not interpreted as HTML. A whole-value expression retains its native type when used as a component input; mixed text interpolation produces a string. Native DOM values and boolean attributes receive the corresponding property treatment, so `disabled="{{false}}"` enables the control. ARIA values are strings, as required by HTML.

Templates are fixed at mount time. Changing `Template` later does not replace the mounted DOM. Dynamic tag names, attribute names, HTML comments, script/style contents, and directives attached to `<template>` elements are not supported. Use a normal wrapper element for structural directives. An unused `<template>` is inert until supplied as a component/app template.

## Two-way forms

```html
<input x-model="Name">
<textarea x-model="Notes"></textarea>
<input type="checkbox" x-model="IsEnabled">
<input type="number" x-model="Age">
<input type="radio" value="small" x-model="Size">
<input type="radio" value="large" x-model="Size">
<select x-model="SelectedId">
    <option value="a">A</option><option value="b">B</option>
</select>
<select multiple x-model="SelectedIds">
    <option value="a">A</option><option value="b">B</option>
</select>
```

Text controls use `input`; checkboxes, radios, and selects use `change`. IME composition is respected. Checkboxes bind booleans. Number/range controls bind numbers, with an empty number field represented by `null`. Single selects and radios bind strings; multiple selects bind arrays of strings.

`x-model` accepts declared writable paths such as `Name` or `Person.Name`, not arbitrary expressions or bracket notation. Loop item properties can be edited with `x-model="person.Name"`; replacing the loop variable itself is unsupported. File inputs are excluded. Use `value="{{Name}}"` for one-way input binding.

## Events

```html
<button @click="Increment()">Increment</button>
<div @mouseover="ShowHint($event)">Hover</div>
<input @input="Search($event.target.value)">
<form @submit.prevent="Save()">...</form>
<button @click.stop="Select(person)">Select</button>
<input @keydown.enter="Accept()" @keydown.escape="Dismiss()">
<button @click.once="Initialize()">Initialize once</button>
<div @click.self="SelectContainer()">...</div>
```

Methods retain their owning instance as `this`; expressions execute when events fire. Native events are available as `$event`. Modifiers may be combined. Supported modifiers are `prevent`, `stop`, `once`, `self`, `enter`, and `escape`. `x-on:click` is an exact alias for `@click`. Call methods explicitly with parentheses.

Simple inline assignments to declared app fields also work: `@click="Count++"` or `@click="Name = ''"`. App methods are clearer for multiple steps. Loop variables, event locals, and built-in names cannot be reassigned through the template scope. Nested mutations still need `Invalidate()`; do them in a method. Methods, events, and framework properties cannot be overwritten by `x-model`.

| Modifier | Behavior |
| --- | --- |
| `.prevent` | Calls `preventDefault()` on the matching event. |
| `.stop` | Calls `stopPropagation()`. |
| `.once` | Removes the handler after the first event that passes its filters. |
| `.self` | Runs only when the event target is the element itself. |
| `.enter` | Runs only for a keyboard event with `key === 'Enter'`. |
| `.escape` | Runs only for a keyboard event with `key === 'Escape'`. |

These modifiers apply to native DOM events, not to component Event instances. For example, `@keydown.enter.once` ignores other keys and handles Enter once.

## Conditionals and loops

```html
<p x-if="IsEnabled">Enabled</p>
<p x-else>Disabled</p>
<p x-show="IsEnabled">Hidden without destroying its state</p>

<ul>
    <li x-for="(person, index) of People" x-key="person.Id">
        {{index + 1}}. {{person.Name}}
        <button @click="Remove(person)">Remove</button>
    </li>
</ul>

<div x-for="group of Groups" x-key="group.Id">
    <p x-for="person of group.People" x-key="person.Id">
        {{group.Name}}: {{person.Name}}
    </p>
</div>

<p x-for="person of People" x-key="person.Id" x-if="person.IsActive">
    {{person.Name}}
</p>
```

`x-if` creates/disposes its subtree. `x-else` must be the next sibling element. `x-show` toggles display without disposal. On an element containing both `x-for` and `x-if`, iteration establishes the loop scope first, then the condition runs per item.

Loops require arrays. Keys must be unique non-null strings, numbers, or booleans. Duplicate keys report an error without replacing the previous list. Without `x-key`, identity follows array indexes; supply keys whenever rows contain editable controls or component state.

Keyed updates preserve nodes and component instances. Where available, [`moveBefore()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/moveBefore) preserves native DOM state during moves. The fallback explicitly restores focus and text selection, but browsers may still fire blur/focus events and reset other native state during those fallback moves.

### What x-key actually does

Consider the exact combination:

```html
<p x-for="person of People" x-key="person.Id" x-if="person.IsActive">
    {{person.Name}}
</p>
```

There are three separate jobs, in this order:

1. `x-for` reads `People` and creates a row scope with a variable called `person` for each array item.
2. `x-key` reads `person.Id` and uses that value as the row's identity within this loop.
3. `x-if` reads that row's `person.IsActive` and creates the paragraph only when it is true.

**A key does not set a value, create a variable, set the HTML `id`, or automatically send a property to an inner control.** It is bookkeeping for the renderer. The expression can read the loop scope because `x-for` created that scope. If a child needs the ID, pass it explicitly, for example `person-id="{{person.Id}}"` on a component with a `PersonId` field. Use `data-id="{{person.Id}}"` if you want an actual DOM attribute.

Suppose Ada has ID 1 and Grace has ID 2. If you reverse the array, the renderer moves the existing rows using those IDs. Ada's counter, input DOM node, and child component instances stay with Ada. Replacing an object with a new object having the same ID also reuses the row and updates its bindings to the new object.

Without `x-key`, the first row is identified as index 0. After reversing, that same row now displays a different person while retaining its old child state. Using `x-key="index"` has the same positional behavior. Use a stable unique record ID for reorderable, insertable, or removable lists.

Keys must be unique **within one loop**, including items whose `x-if` is false. Different loops can use the same keys. Do not generate a random key or use an editable display name as a key. Changing a key means removing the old row and creating a new one; state resets. Removing an item disposes its row. Turning `x-if` false disposes the conditional subtree even though the loop still retains the item's key. Turning it true creates fresh contents; keys do not override conditional disposal. Use `x-show` if hidden controls must retain their state.

An `x-else` belongs to a sibling `x-if`; for per-item alternatives, put the `x-if` / `x-else` pair inside the repeated wrapper rather than after an element that has `x-for`. `x-key` only has meaning on the same element as `x-for`; it is not a general-purpose attribute for child controls.

Try **Example studio → Lists & stable keys**: increment a counter, reverse the list, replace the objects, and toggle Ada's visibility. Each action demonstrates a different identity or lifetime rule.

## Components and typed inputs

```javascript
import { App, Component, Event } from './src/affinity.js';

class ChoiceBox extends Component {
    MinLength = 2;
    IsEnabled = true;
    Items = [];
    SelectionChanged = new Event();

    Template = `<button x-for="item of Items" x-key="item.Id"
        disabled="{{!IsEnabled}}" @click="Choose(item)">{{item.Name}}</button>`;

    Choose(item) {
        this.SelectionChanged.Raise(this, { Item: item });
    }
}

App.RegisterComponent('choice-box', ChoiceBox);
```

```html
<choice-box min-length="2" items="{{People}}"></choice-box>
<choice-box min-length="{{MinimumLength}}"
    is-enabled="{{Value == true}}" items="{{People}}"
    @selection-changed="PersonSelected($args.Item)"></choice-box>
```

Public fields automatically become available as inputs, with types inferred from their initial values. `MinLength` maps to `min-length`; `IsEnabled` maps to `is-enabled`. Function fields, event fields, `Template`, and underscore-prefixed fields are not inferred as inputs. Use private `#fields` for component internals.

Optional metadata overrides inference, adds validation, or supplies defaults for undefined fields:

```javascript
static Inputs = {
    MinLength: { Type: Number, Default: 2, Validate: value => value >= 0 },
    IsEnabled: { Type: Boolean, Default: true },
    Items: { Type: Array, DefaultFactory: () => [] },
    Provider: { Type: Function }
};
```

Supported types are `String`, `Number`, `Boolean`, `Array`, `Object`, and `Function`. Boolean literals accept `true`, `false`, or an empty attribute (true); numeric literals must be finite. Arrays, objects, and callbacks are passed using whole-value expressions. Null is permitted unless rejected by `Validate`.

Defaults only apply to undefined fields. `DefaultFactory` is called per instance; `Default` values are cloned when possible, while a function-valued `Default` remains a callback. A `Default` function is never treated as a factory. Metadata-declared inputs should have a field or a default. Every component instance receives its own field initializers.

Input bindings update from the parent. They do not implicitly write back. Objects and arrays are passed by reference; replace values and raise events when parent notification is needed. Component templates resolve against the component; input expressions and caller event handlers resolve against the parent, including its loop scope. Components can contain registered child components.

### Slots

A component whose `Template` contains a `<slot></slot>` shows the markup its caller wrote between the component's tags at that spot. The slotted markup is compiled in the **caller's** scope: it can read the caller's fields and loop variables, use `x-if` and `x-for`, and bind events, as if it had been written in the caller's own template. With no markup supplied, the slot's own children are shown (nothing, if it has none). There is one default slot, and it can appear more than once in a template. A component can also have named slots: `<slot name="footer"></slot>` in the template receives the caller's elements marked `slot="footer"`, and an unnamed `<slot>` receives everything else. A named slot that the caller does not fill shows its own children, or nothing.

```javascript
class InfoCard extends Component {
    Title = '';
    Template = `<h3>{{Title}}</h3><div class="extra"><slot>No details.</slot></div>`;
}
```

```html
<info-card title="{{person.Name}}" x-for="person of People" x-key="person.Id">
    <a href="mailto:{{person.Email}}">{{person.Email}}</a>
</info-card>
```

Slots only apply to components that have a `Template`; a component that compiles its existing contents keeps them as its own.

### Custom events and component form binding

```javascript
SelectionChanged = new Event();
// Inside a component method:
this.SelectionChanged.Raise(this, { Item: item });

// Outside a component:
const control = App.GetInstance(document.querySelector('choice-box'));
const unsubscribe = control.SelectionChanged.Subscribe((sender, args) => {
    console.log(args.Item);
});
unsubscribe();
// Alternatively: control.SelectionChanged.Unsubscribe(theSameHandler);
```

Caller markup receives `$sender` and `$args` for component events, and `$event` for native DOM events. DOM modifiers do not apply to component events. Event names map to kebab-case.

Custom editable components use a `Value` field and a `ValueChanged` event:

```javascript
Value = [];
ValueChanged = new Event();

// Inside a method after making an edit:
this.ValueChanged.Raise(this, { Value: this.Value });
```

```html
<multi-select items="{{People}}" x-model="SelectedPeople"></multi-select>
```

`<multi-select>` is one of the [built-in components](#built-in-components); its source in `src/components/multi-select/` is a complete example of this contract.

## Built-in components

Importing `affinity.js` registers these form controls and display components. They are ordinary components built on the public API, in `src/components/`, one folder each.

| Tag | Class | Value |
| --- | --- | --- |
| `<text-box>` | `TextBox` | String |
| `<number-box>` | `NumberBox` | Number, or `null` when empty |
| `<currency-box>` | `CurrencyBox` | Number of US dollars, or `null` when empty |
| `<date-picker>` | `DatePicker` | Date-only ISO string (`YYYY-MM-DD`), or `null` when empty or invalid |
| `<date-range>` | `DateRange` | `{ Start, End }`, each a date-only ISO string or `null` |
| `<time-picker>` | `TimePicker` | Time-only string (`HH:mm`), or `null` when empty or invalid |
| `<masked-text-box>` | `MaskedTextBox` | String of the characters entered, or the formatted text |
| `<search-box>` | `SearchBox` | String typed so far |
| `<multi-select>` | `MultiSelect` | Array of item objects, or of their IDs |
| `<multi-column-combo-box>` | `MultiColumnComboBox` | One item object or its ID, or `null` when empty |
| `<data-table>` | `DataTable` | None (displays an array) |
| `<pill-control>` | `Pill` | None (display only) |
| `<badge-label>` | `BadgeLabel` | None (display only) |
| `<shield-badge>` | `Shield` | None (display only) |
| `<carousel-control>` | `Carousel` | — |
| `<tab-control>` / `<tab-item>` | `TabControl` / `TabItem` | String, the selected tab's name |
| `<mega-menu>` / `<mega-menu-item>` | `MegaMenu` / `MegaMenuItem` | None (navigation) |
| `<drawer-panel>` | `Drawer` | Boolean, whether it is open |
| `<dropdown-button>` | `DropdownButton` | None (a menu of actions) |
| `<settings-item>` | `SettingsItem` | Boolean, whether an expandable item is open |
| `<settings-row>`, `<settings-group>` | `SettingsRow`, `SettingsGroup` | None (layout) |
| `<gravatar-image>` | `Gravatar` | None (display only) |

```html
<text-box label="Title" max-length="100" x-model="Title"></text-box>
<number-box label="Quantity" min="1" max="99" x-model="Quantity"></number-box>
<currency-box label="Amount" x-model="Amount"></currency-box>
<masked-text-box label="Phone" mask="phone" x-model="Phone"></masked-text-box>
<multi-select label="Team" items="{{People}}" x-model="Team"></multi-select>
<multi-column-combo-box label="Lead" items="{{People}}" columns="{{Columns}}" x-model="Lead"></multi-column-combo-box>
```

Each control puts its label above the box on the left and a small status above it on the right: a character counter, the allowed range, or the number selected. A hint or an error message goes below. To use the runtime without the components, import `core.js` instead of `affinity.js`.

### Shared inputs

| Input | Meaning |
| --- | --- |
| `label` | Text above the control, linked to it for assistive technology. |
| `hint` | Help text below the control. |
| `error` | An error message from the caller, such as a server validation result. Shown in place of the hint. |
| `name` | Form field name. When set, the value is submitted with an enclosing form. |
| `is-required` | Marks the label with an asterisk and validates that a value is present. |
| `is-enabled` | `false` disables the control. |
| `placeholder` | Text shown while the control is empty. |
| `is-read-only`, `prefix`, `suffix` | Text, number, currency and masked text boxes. A prefix or suffix is short text inside the box, such as `suffix="kg"`. |
| `show-clear` | Text, number, currency, masked text, search boxes and date pickers show a clear button when editable and non-empty. Set to `false` to hide it. |

The entry boxes' clear button uses the multi-column combo box style and keeps focus in the input. `Clear()` also clears the value from code: text and masked text become `''`, and number and currency become `null`. Clearing raises `ValueChanged`; leaving the field or pressing Enter commits the edit as usual.

### Text box

```html
<text-box label="Project name" max-length="40" is-required x-model="Name"></text-box>
<text-box label="Code" min-length="4" max-length="8" x-model="Code"></text-box>
<text-box label="Notes" multiline rows="4" max-length="500" x-model="Notes"></text-box>
<text-box label="Email" type="email" autocomplete="email" x-model="Email"></text-box>
```

With `max-length`, a counter such as `5/100` appears above the box on the right, and the browser stops input at the limit. With only `min-length` it reads `3 / min 5`. The counter turns amber at the limit and red when the length is invalid. Set `show-counter="false"` to hide it. `type` accepts the text-like input types: `text`, `email`, `password`, `tel`, `url` and `search`.

### Number box

```html
<number-box label="Quantity" min="1" max="99" x-model="Quantity"></number-box>
<number-box label="Weight" decimals="2" suffix="kg" x-model="Weight"></number-box>
<number-box label="Discount" min="0" max="100" step="5" suffix="%" x-model="Discount"></number-box>
```

| Input | Default | Meaning |
| --- | --- | --- |
| `min`, `max` | none | Optional bounds. Either may be set alone. |
| `decimals` | `0` | Decimal places accepted. `0` means whole numbers only. |
| `step` | `1` | Amount added or removed by Arrow Up and Arrow Down. |
| `allow-negative` | `true` | Accept a leading minus sign. A `min` of zero or more also rules it out. |
| `use-grouping` | `false` | Show thousands separators when the box does not have focus. |
| `show-range` | `true` | Show the range above the box on the right when `min` or `max` is set. |

Characters that cannot be part of the number are dropped as they are typed or pasted, and the caret stays where it was. A value outside the range is flagged while typing and clamped when the edit is committed. The control is a text input with a numeric keyboard hint rather than `type="number"`, which avoids that type's scroll-wheel changes and inconsistent parsing.

### Currency box

```html
<currency-box label="Invoice amount" name="Amount" is-required x-model="Amount"></currency-box>
<currency-box label="Deposit" min="0" max="500" x-model="Deposit"></currency-box>
<currency-box label="Adjustment" allow-negative x-model="Adjustment"></currency-box>
```

A number box preset for US dollars: a `$` prefix, two decimal places, and no negative amounts unless `allow-negative` is set. Without focus it shows `1,234.50`; while editing it shows `1234.50`. Every number box input applies. The value is a JavaScript number rounded to cents. With a `name`, the form receives the plain text `1234.50`, which model-binds to a C# `decimal`; do money arithmetic on the server in `decimal`.

### Date picker

```html
<date-picker label="Date of birth" name="BirthDate" is-required
    min="1900-01-01" max="2026-12-31" x-model="BirthDate"></date-picker>
```

Initialize `BirthDate` to an ISO date such as `'1990-06-15'`, or `null`. The input displays `MM/DD/YYYY` and accepts that format or an ISO date. A `name` posts the ISO value; dates use local calendar arithmetic without UTC conversion. Invalid or partial text stays visible for correction while the bound value is `null`. Impossible dates and dates outside the inclusive `min` / `max` limits produce validation messages; out-of-range dates are not selectable in the calendar.

The label, red required asterisk, hint, error and validation methods follow the other form controls. `show-clear` defaults to `true`: the X appears to the left of the far-right calendar button. `is-read-only` allows reading and copying but prevents editing; `is-enabled="false"` disables the input and omits its named value from form submission. Both prevent opening the calendar.

Click the heading to switch from days to months, then years. Previous / next animate the current calendar page, respecting reduced-motion preferences. Today selects today's date when allowed. Alt + Arrow Down opens from the input. In the calendar, arrow keys move by day or row, Home / End move to the start / end of a week (or period list), and Page Up / Down browse pages. Enter or Space selects the focused button. Escape closes and returns focus to the input; Tab and clicking outside dismiss the popup when leaving the control.

`ValueChanged` raises `{ Value }` as text changes or a date is selected; `x-model` listens to it. `ValueCommitted` raises `{ Value }` when a changed edit is committed on blur / Enter, or a calendar selection is made. `Open()`, `Close(focus = false)`, `Focus()`, `Clear()` and `Commit()` are also available through `App.GetInstance(element)`.

The Components → Date picker example demonstrates required, bounded, optional, read-only and disabled dates, parent updates, events and form submission.

### Date range

```html
<date-range label="Credit date range" is-required x-model="Range"></date-range>
```

A start date and an end date entered as one field, for the date range of a report or a search: two date pickers joined by a separator, with square corners where the three parts meet. Initialize `Range` to `{ Start: '2026-07-01', End: '2026-11-30' }`; either date may be `null`. Each half is a `<date-picker>`, so typing, the calendar and its keyboard work as described above.

When the page keeps the two dates in separate fields, bind `start` and `end` and handle `ValueChanged`, which raises `{ Value, Start, End }`:

```html
<date-range label="Credit date range" start="{{StartDate}}" end="{{EndDate}}"
    start-name="StartDate" end-name="EndDate" @value-changed="SetRange($args)"></date-range>
```

```js
SetRange(args) { this.StartDate = args.Start; this.EndDate = args.End; }
```

`start-name` and `end-name` post the two ISO dates with a form. `min` and `max` are inclusive and apply to both dates, and `is-required` requires both. The end date may not come before the start date. One message is shown for the range, naming the date it is about (`Start date: This field is required.`), once focus has left both dates or `Validate()` is called. `separator` replaces the text between the dates (`to`); `start-placeholder`, `end-placeholder`, `show-clear`, `is-read-only` and `is-enabled` are passed to both pickers. The words `Start date` and `End date` and the order message are `Messages.RangeStart`, `Messages.RangeEnd` and `Messages.RangeOrder`.

`ValueCommitted` raises `{ Value, Start, End }` when a changed date is committed. `Focus()` focuses the date that needs attention, `Clear()` empties both, and `StartPicker` / `EndPicker` are the two `DatePicker` instances.

The Components → Date range example demonstrates a required range, limits, separate fields, read-only and disabled ranges, parent updates and form submission.

### Time picker

```html
<time-picker label="Start time" name="Start" x-model="Start"></time-picker>
<time-picker label="Appointment" interval="15" allow-custom="false"
    min="09:00" max="17:00" format="24h" x-model="Appointment"></time-picker>
<time-picker label="Flexible time" allow-custom x-model="Flexible"></time-picker>
<time-picker label="Special slots" times="{{Slots}}" allow-custom="false" x-model="Special"></time-picker>
```

Initialize bound values to a time such as `'09:30'`, or `null`. `Value` and named form values always use 24-hour `HH:mm` strings without dates or timezone conversion. Typed input accepts `9:30 AM`, `9:30 PM`, or `21:30`. Partial or invalid text stays visible for correction while the bound value is `null`.

| Property | Default | Behavior |
| --- | --- | --- |
| `Interval` / `interval` | `30` | Minutes between presets: 48 half-hour choices across a full day; `15` gives 96. Whole numbers 1–1440 are supported; invalid intervals fall back to 30. |
| `AllowCustom` / `allow-custom` | `true` | Accept any valid minute within the bounds, including times between presets. `false` validates typed and bound values against the dropdown choices. |
| `Times` / `times` | `null` | Optional array of `HH:mm` presets, e.g. `Slots = ['08:10', '09:40', '13:05']`. Replaces interval generation; sorted, deduplicated and filtered to valid times within the bounds. An empty array gives no presets. |
| `Min`, `Max` / `min`, `max` | Full day | Inclusive `HH:mm` limits. Generated presets start at `Min`. Same-day ranges only; `Min > Max` gives no available times. |
| `Format` / `format` | `'12h'` | Use `'24h'` for 24-hour display. Both input formats remain accepted. |
| `Placeholder` / `placeholder` | Automatic | Defaults to `h:mm AM/PM` or `HH:mm` based on display format. |
| `ShowClear` / `show-clear` | `true` | Shows the X before the clock button when populated. |

Shared field properties include `Label`, `Hint`, `Name`, `Error`, `IsRequired`, `IsReadOnly`, and `IsEnabled`. Read-only and disabled controls prevent editing and opening; disabled named values are omitted from form posts. `Validate()` shows errors and returns validity. Changing preset settings preserves the current value and validates it under the new settings; it does not round custom times.

The popup shares the date picker's theme, opening animation and reduced-motion support. Arrow Down or Alt + Arrow Down opens it; arrows browse presets, Home / End jump to the first / last, Page Up / Down move eight entries, and Enter selects. Focus stays in the input with an active-descendant listbox. Escape, Tab, or clicking outside closes it.

`ValueChanged` raises `{ Value }` on edits and selections for `x-model`. `ValueCommitted` raises `{ Value }` when changed text is committed on blur / Enter / opening, or a preset is selected. Methods include `Open()`, `Close(focus = false)`, `Focus()`, `Clear()`, `Commit()`, and `Select(value)` while open. The Components → Time picker demo includes a live property playground, parent resets, events, and form submission.

### Search box

```html
<search-box watermark="Find an example…" debounce="200" x-model="Query" @searched="Run($args.Value)"></search-box>
```

A magnifier, a watermark while empty, and a clear button once there is text. `Value` follows every keystroke. `Searched` (`$args.Value`) is raised after the user pauses (`debounce` milliseconds, 0 for immediately), on Enter, and when the box is cleared. Escape clears a non-empty box (and raises `Cleared`); on an empty box it is left for the page. The clear button keeps focus in the input. `show-clear="false"` hides the button; `Clear()`, `Search()` and `Focus()` are available from code.

### Pill

```html
<pill-control text="Deployment pending" type="Warning"></pill-control>
<pill-control text="Custom" foreground="#ffffff" background="#6d28d9"></pill-control>
```

`Text` supplies the label. `Type` defaults to `Info` and accepts `Info`, `Warning`, `Error`, `Critical` and `Debug` (case insensitive). Tailwind blue, amber, red, rose and slate colours adapt to the page's light or dark colour scheme. `Foreground` and `Background` independently override the preset with CSS colours or theme variables; clear either to restore its preset. Customize `--afx-pill-info-foreground`, `--afx-pill-info-background` and equivalent variables for the other lowercase preset names. `Pill` is exported from `affinity.js`.

### Badge label

```html
<badge-label text="Inbox" count="{{Unread}}"></badge-label>
<badge-label text="Followers" count="12850" badge-color="#16a34a" badge-position="right"></badge-label>
```

`Text` is the label. `Count` is the number in the badge, formatted with commas and no decimals (`12850` shows `12,850`; fractions are dropped, not rounded). The badge is hidden while `Count` is `null` or `0`; add `show-zero` to show a zero. `BadgeColor` sets the badge background with any CSS colour or theme variable; blank uses `--afx-badge-background` (red), and the number is drawn in `--afx-badge-foreground` (white). `BadgePosition` is `top-right` (default), raised over the top-right corner of the text like a phone notification badge, or `right`, vertically centred after the text. The badge takes its own width, so it does not overlap the content beside it. `BadgeLabel` and `formatBadgeCount(number)` are exported from `affinity.js`.

### Shield

```html
<shield-badge label="build" value="passing" value-background="#16a34a"></shield-badge>
<shield-badge label="version">v{{Version}}</shield-badge>
<shield-badge label="license" value="MIT" label-background="#1f2937" value-background="#eab308" value-foreground="#111" corner-radius="8"></shield-badge>
```

A GitHub-style badge: a label on the left joined to a value on the right, ported from the Mosaic WPF `Shield`. `Label` and `Value` are text. Markup between the tags (an icon, a link, bound text) is [slotted](#slots) into the right side in place of `Value`. `LabelBackground` and `LabelForeground` colour the left side, `ValueBackground` and `ValueForeground` the right, with any CSS colour or theme variable; blank uses `--afx-shield-label-background` (`#555`), `--afx-shield-label-foreground` (white), `--afx-shield-value-background` (CornflowerBlue, `#6495ed`) and `--afx-shield-value-foreground` (white). `CornerRadius` (pixels, default `2`) rounds only the four outer corners; the join stays square. With no label, the value is shown alone and rounded all round. `Shield` is exported from `affinity.js`.

### Carousel

Each direct child element is one slide. Use images with descriptive alt text or wrap
each slide's content in a single element.

```html
<carousel-control id="screens" aria-label="Product screenshots" interval="5000">
    <img src="overview.png" alt="Project overview">
    <img src="details.png" alt="Project details">
</carousel-control>
```

The carousel stays on the selected slide by default. Add `auto-rotate` to advance
every `interval` milliseconds (default 5000). Manual navigation restarts the interval.
Bind `auto-rotate="{{Rotate}}"` to a checkbox to let readers pause.

Call `App.GetInstance(document.getElementById('screens')).Show()` to open the current
slide in a modal. Close it with Escape, the backdrop, the close button or `Hide()`.
Add `overlay` to the tag to keep the carousel hidden and paused between openings.
Use `Previous()`, `Next()`, `Select(index)` and the zero-based `SelectedIndex`
to navigate from code.

### Tab control

```html
<tab-control accent="#6d28d9" x-model="Selected" aria-label="Source files">
    <tab-item label="HTML" name="html">...</tab-item>
    <tab-item label="JavaScript" name="js" accent="#eab308">...</tab-item>
    <tab-item x-for="doc of Documents" x-key="doc.Id" name="{{'doc-' + doc.Id}}" label="{{doc.Title}}">...</tab-item>
    <span slot="end">{{Status}}</span>
    <button slot="end" class="afx-tabs-action" @click="Copy()">Copy</button>
</tab-control>
```

A row of tabs, styled like the studio's source tabs, with the selected tab's panel underneath. Each `<tab-item>` directly inside the control is a tab: `Label` is its text and the markup between its tags is its panel. Tabs follow the markup, so `x-for` and `x-if` add, remove and reorder them. Unselected panels are hidden, not removed, so their state is kept. Nested tab controls keep to their own tabs.

`Value` is the selected tab's key: its `name`, or else its label. `x-model` binds it, and `ValueChanged` is raised with `{ Value, Tab, Index }`. When the control loads, a blank or unknown name selects the first enabled tab. After that, a name that no enabled tab has keeps the current tab and sets the bound field back. A tab can be added and selected in the same update. When the selected tab is removed or disabled, the tab that takes its place is selected. `Select(tab)` takes a `<tab-item>`, an index or a key. `Tabs`, `SelectedTab` and `SelectedIndex` describe the current tabs. `is-enabled="{{false}}"` on a tab dims it and stops it being chosen.

`Accent` on the control colours the selected tab's text and underline, with any CSS colour or theme variable. When it is blank, the control uses `--afx-tabs-accent` if a page or container sets it, and otherwise `--afx-accent`. `accent` on a `<tab-item>` overrides the control's accent for that tab.

Elements marked `slot="end"` sit at the right of the tab line, on the same line, and are compiled in the page's scope. Use them for status text, buttons or menus. The `afx-tabs-action` class draws a small outlined button like the studio's Copy button, and its hover colour follows the selected tab's accent. A `<dropdown-button>` in the end slot is made the same size. Wrap an `afx-tabs-action` button and an icon-only `<dropdown-button>` in `<span class="afx-tabs-split">` to make a split button whose menu part shows a chevron.

`Bordered` draws the control as a card with a border, rounded corners and padded panels. Panel padding is `--afx-tabs-padding`. `AriaLabel` names the list of tabs. The control uses `role="tablist"`, `tab` and `tabpanel`. Only the selected tab is in the Tab order. The arrow keys move to and select the next or previous enabled tab, and wrap around. Home and End go to the first and last. `TabControl` and `TabItem` are exported from `affinity.js`.

### Mega menu

```html
<mega-menu current="{{Path}}" accent="#066fd1" aria-label="Main" @item-click="Go($args)">
    <a slot="start" href="/">Acme</a>
    <mega-menu-item label="Home" url="/" icon="/icons/home.svg"></mega-menu-item>
    <mega-menu-item label="Forms" columns="2" match="/forms">
        <h6>Inputs</h6>
        <a href="/forms/elements">Form elements</a>
        <a href="/forms/mask">Input mask <span class="afx-mega-badge">New</span></a>
        <hr>
        <a href="/forms/layout">Form layouts</a>
    </mega-menu-item>
    <span slot="end">...</span>
</mega-menu>

<mega-menu items="{{Menu}}" current="{{Path}}"></mega-menu>
```

A navigation bar of top-level items whose panels hold links in one to three columns, like the top menu of an admin template. Each `<mega-menu-item>` has a `Label` and, if you want one, an `Icon`: an image URL drawn in the text colour, or a class list for an icon font such as `ti ti-forms`. `slot="icon"` takes an inline SVG instead. The markup between an item's tags is its panel: links, buttons, headings (`h1` to `h6`), `<hr>` separators, and `<div class="afx-mega-group">` blocks that keep a heading with its links. The `afx-mega-badge` class draws a small "New" badge. `Columns` (1, 2 or 3) sets the number of columns in the panel, and `Columns` on the menu is the default. Links fill each column down, then across. An item with a `Url` and nothing in its panel is a plain link.

`Items` builds the same menu from data, for an app that sends down only the pages a user may open. Each top-level entry is `{ Text, Icon, Columns, Match, Name, Url, Accent, Items }`. Each panel entry is a link `{ Text, Url, Badge, Description, Icon, Target }`, a command `{ Text, Command }` or `{ Text, Action: args => … }`, a group `{ Text, Items: [links] }` drawn as a heading over its links, a heading `{ Header }`, or a separator (`'-'` or `{ Separator: true }`). Any entry may have `Hidden` and `Disabled`, as values or functions of the entry. A top-level item whose panel ends up empty and that has no `Url` is not shown, and empty groups, stray headings and stray separators are dropped. Items written in markup come after the data ones.

`Current` is the address of the current page; blank uses the browser's address, and follows `popstate` and `hashchange`. A top-level item is underlined in the accent colour while the current page is one of its panel's links, its own `Url`, or in its `Match` area. `Match` is a comma-separated list of prefixes that end on a whole segment, so `/forms` covers `/forms/validation` but not `/formsets`. The link to the current page gets `aria-current="page"` and is drawn in the accent colour. Paths are compared without a trailing slash, `index.html` or the query string. A hash in a link must match too, so hash-routed links such as `#/forms/combobox` work. `Area` names the active item outright by its `name` (or else its label), for a server that knows the section. Call `Refresh()` after changing links some other way.

`Accent` colours the underline and the current link. When it is blank, the menu uses `--afx-mega-accent` if a page sets it, and otherwise `--afx-accent`. `accent` on an item overrides it for that item. Badges use `--afx-mega-badge-foreground` and `--afx-mega-badge-background`, and the column width is `--afx-mega-column-width` (`12.5em`).

Clicking an item opens its panel under the bar, in the top layer so nothing clips it. Only one panel is open at a time. `OpenOnHover` also opens panels when the pointer rests on an item. A click outside, Escape or Tab out closes it. `ItemClick` is raised with `{ Item, Text, Href, Command, Top, Event }` when a link or command is chosen; call `Event.preventDefault()` to route in the page instead of following the link. `OpenChanged` is raised with `{ Item, IsOpen }`. `Open(item, focus)` takes a `<mega-menu-item>`, a position or a key, and `Close()` closes the panel. `MenuItems`, `OpenItem` and `ActiveItem` describe the items.

When the items do not fit, the labels are hidden (kept for screen readers and shown as tooltips) if every item has an icon. If they still do not fit, the bar collapses behind a menu button, the items stack under it, and panels open in place. `CollapseWidth` (pixels) collapses the bar below that width whatever fits. `slot="start"` (a brand) and `slot="end"` (search, a user menu) sit at the ends of the bar.

The menu is a `<nav>` named by `AriaLabel`, with buttons that use `aria-expanded` and `aria-controls`, and plain links, as in the disclosure pattern for site navigation. The Left and Right arrow keys move between items, and Home and End go to the first and last. If a panel is open, moving to another item opens that item's panel. Down and Up open a panel at its first or last link and move through its links. Escape closes the panel and returns focus to its item. `MegaMenu` and `MegaMenuItem` are exported from `affinity.js`.

### Gravatar

```html
<gravatar-image email="{{User.Email}}" size="64" fallback="identicon"></gravatar-image>
```

Shows the [Gravatar](https://gravatar.com) picture for an email address. The address is trimmed, lower-cased and hashed (SHA-256) in the browser, so only the hash is sent to gravatar.com. `size` is the width and height in CSS pixels (the image is requested at twice that for high-density screens). `fallback` is what Gravatar draws for an address with no picture (`mp`, `identicon`, `monsterid`, `retro`, `robohash`, `blank`) or `404` to show the address's initial instead. `rating` is `g`, `pg`, `r` or `x`; `rounded="false"` gives a square; `alt` overrides the accessible name. Markup between the tags (a link or a line of text) is [slotted](#slots) under the email, in the email's colour. `show-details` (off by default) shows `name` and the email beside the avatar, for a card or list; `details-position` is `right` (default) or `below`. `Loaded` and `Failed` are raised with `{ Url }`. Hashing uses Web Crypto, which needs https or localhost; elsewhere the initial is shown. `gravatarHash(email)` is exported for your own use.

### Toast notifications

Toasts are not a tag: call them from any script. `toast` is exported from `affinity.js` (and is `Affinity.toast` in the classic script build).

```javascript
import { toast } from './src/affinity.js';

toast.info('This is a test');                              // stays until its close button is pressed
toast.error('Object reference not set.', 'NullException'); // message first, title second
toast.success('Your changes were saved.', 'Saved', 4000);  // closes itself after 4000 ms
toast.warning('Reconnecting…', null, 0, 'bottom-left');    // skip the title with null

toast.show(message, title, severity, duration, position);  // the general form
```

| Argument | Default | Meaning |
| --- | --- | --- |
| `message` | required | String. Shown as text, never parsed as HTML; line breaks are kept. |
| `title` | none | String shown in bold above the message. `null`, `undefined` or blank leaves the title row out. |
| `severity` | `info` | `toast.show` only: `success`, `info`, `warning` or `error`. The four shortcut methods set it for you. |
| `duration` | `0` | `0` (or omitted) stays open until closed and has a close button. A positive number of milliseconds closes the toast after that long; timed toasts have no close button. |
| `position` | `toast.defaultPosition` | `top-right`, `top-left`, `bottom-right` or `bottom-left`. Set `toast.defaultPosition` to change the default for every call. |

Toasts in the same corner stack with an 8px gap, the newest nearest the corner, and close the gap when one leaves. They slide up and fade in over 180 ms and fade out over 150 ms (no motion when the user prefers reduced motion). The cards use the same dark palette on light and dark pages: green, blue, yellow and red accents with a matching icon. Information and success toasts are announced politely to screen readers, warnings and errors assertively; a toast never takes focus.

Each call returns a handle:

```javascript
const notice = toast.error('The connection was lost.', 'Offline');
notice.dismiss();                    // safe to call more than once
const reason = await notice.closed;  // 'timeout', 'closed-by-user' or 'programmatic'
```

The handle also carries `message`, `title`, `severity`, `duration`, `position` and the card `element`. `toast.dismissAll()` closes every toast, and `toast.activeCount` counts the open ones, including any still fading out. `toast.Shown` is raised with `{ Toast }` for each new toast and `toast.AllDismissed` when the last one has gone. `toast.dispose()` removes everything at once, settles every handle and clears those subscriptions; the next call starts afresh.

Invalid arguments throw before anything is shown: a `TypeError` for a message or title that is not a string, a `RangeError` for an unknown severity or corner or a negative or non-numeric duration. Toasts are pinned to the corners of the browser window, not of any container: where the browser supports popovers they sit in its top layer, above every `z-index` and unaffected by a `transform` or `filter` on `<html>` or `<body>`. While a modal `<dialog>` is open, toasts move into it so they stay visible and clickable. A page running inside a same-origin `<iframe>` gets the frame's corners by default; set `toast.document = window.top.document` to use the whole window's (the studio example does this). Restyle with `--afx-toast-z`, `--afx-toast-offset`, `--afx-toast-gap`, `--afx-toast-min-width`, `--afx-toast-max-width`, `--afx-toast-radius`, `--afx-toast-shadow`, and `--afx-toast-<severity>-accent` / `--afx-toast-<severity>-background`.

### Drawer

`<drawer-panel>` is a panel that slides in over the page from one edge of the window. The page behind it is dimmed, stops scrolling and cannot take focus. Use it for menus, filters and secondary content. It is a port of the `<wa-drawer>` component from [Web Awesome](https://github.com/shoelace-style/webawesome) (MIT), with the same behaviour and animations in AffinityJS's own styling.

```html
<button @click="Filters = true">Filters</button>

<drawer-panel label="Filters" x-model="Filters">
    <p>Anything goes in the body, including other components.</p>
    <button slot="footer" data-drawer="close">Close</button>
    <button slot="footer" @click="Apply()" autofocus>Apply</button>
</drawer-panel>
```

`x-model` binds a Boolean field to whether the drawer is open. It writes back however the drawer closes: its close button, Escape, a click outside, or `Hide()`. A plain `open="{{Filters}}"` is one-way, because the drawer re-reads the field on every update and cannot write it; use it only for a drawer the user cannot close. A literal `open` attribute opens the drawer when it is mounted, with no animation.

| Attribute | Default | Meaning |
| --- | --- | --- |
| `label` | none | The title in the header, and the drawer's accessible name. Always give one. |
| `placement` | `end` | The edge it slides in from: `end`, `start`, `top` or `bottom`. `start` and `end` follow the page's direction, so they swap on a right-to-left page. |
| `without-header` | off | Remove the header and its close button. `label` then names the drawer for screen readers only. |
| `light-dismiss` | off | Close when the dimmed page is clicked. Without it the drawer pulses to show the click was noticed. |
| `close-label` | `Close` | The close button's accessible name, for other languages. |

**Slots.** The default slot is the body, which is the part that scrolls. Mark elements with `slot="label"` (a title made of markup, replacing `label`), `slot="header-actions"` (buttons beside the close button) or `slot="footer"` (a footer, hidden when nothing is slotted in). Slotted markup runs in your page's scope like any other slot. An element with `autofocus` takes focus when the drawer opens, and so does the input inside a component with it, such as `<text-box autofocus>`; otherwise focus goes to the drawer itself. When it closes, focus returns to the element that had it.

**Buttons without script.** Any element inside the drawer with `data-drawer="close"` closes it. Any element on the page with `data-drawer="open some-id"` opens the `<drawer-panel id="some-id">`.

**Events and methods.**

| Member | Meaning |
| --- | --- |
| `Showing` | `{ Cancel }`, before it opens. Set `$args.Cancel = true` to stop it. |
| `Shown` | After it has opened and the animation has finished. |
| `Hiding` | `{ Source, Reason, Cancel }`, when it is asked to close. `Source` is the element that asked (the drawer element itself for Escape, a click outside and `Hide()`); `Reason` is `close-button`, `close-attribute`, `escape`, `light-dismiss` or `programmatic`. Set `$args.Cancel = true` to keep it open; it pulses. |
| `Hidden` | After it has closed and the animation has finished. |
| `Show()`, `Hide()`, `Toggle()` | Open or close it. Each returns a promise that resolves `true` when the drawer finished opening or closing, and `false` if it was already in that state or a handler cancelled it. `Value` and `IsOpen` tell whether it is open. |

A handler cancels by setting `Cancel` before it returns, so an `async` handler cannot cancel. Only use `Hiding` to stop data loss (an unsaved form): the user expects Escape and the close button to work. A cancelled close puts an `x-model` field back to `true`.

**Behaviour.** Escape closes only the drawer opened most recently, so stacked drawers close one at a time; a date picker or other popup that is open inside the drawer takes the Escape first. The page stops scrolling while any drawer is open, and the scrollbar's width stays reserved so the page does not shift. The drawer slides and fades in over 250 ms and out again, with the backdrop fading alongside, and does not move at all when the user prefers reduced motion. A drawer that is disposed while open releases the page.

**Styling.** Set these on the tag, a container or `:root`: `--afx-drawer-size` (the width of a `start` or `end` drawer and the height of a `top` or `bottom` one, `25rem`; it shrinks to fit a small screen), `--afx-drawer-spacing` (`1.5rem`), `--afx-drawer-backdrop` (the dimming colour), `--afx-drawer-backdrop-filter` (for example `blur(4px)`), `--afx-drawer-show-duration` and `--afx-drawer-hide-duration` (`.25s`). The surface, text, border, shadow and radius use the shared `--afx-*` variables. The drawer is a native modal `<dialog class="afx-drawer">` with `.afx-drawer-header`, `-title`, `-actions`, `-close`, `-body` and `-footer` inside it.

### Dropdown button

`<dropdown-button>` is a button with a chevron that opens a menu of links and commands. Separators and headings divide the menu into groups. A menu can be given an object as its `data`, such as a table row, and its links and commands are filled in from it, so one list of actions serves every row.

```html
<dropdown-button label="Actions" items="{{Actions}}" data="{{person}}"
    @item-click="Run($args.Command, $args.Data)"></dropdown-button>
```

```javascript
Actions = [
    { Header: 'Record' },
    { Text: 'View', Url: '/people/{Id}' },
    { Text: 'Edit', Url: '/people/{Id}/edit?name={Name}', Icon: EditIcon },
    { Text: 'Map', Url: person => mapUrl(person), Target: '_blank' },
    '-',
    { Text: 'Email', Command: 'email', Disabled: person => !person.Email },
    { Text: 'Archive', Action: person => this.Archive(person), Hidden: person => person.Archived },
    { Separator: true },
    { Text: 'Delete', Danger: true, Action: (person, args) => this.Delete(person) }
];
```

| Entry property | Meaning |
| --- | --- |
| `Text` | The entry's text. |
| `Url` | Makes the entry a link. `{Name}` and `{Address.City}` are replaced by those properties of `data`, URL-encoded. A function `(data, item)` returns the URL itself, unencoded. |
| `Target` | The link's target, such as `_blank` (which also sets `rel="noopener noreferrer"`). |
| `Action` | A function `(data, args)` run when the entry is chosen, before `ItemClick`. `this` is whatever it was where you wrote it, so an arrow function in a class field reaches your app. |
| `Command` | A name passed to `ItemClick` as `$args.Command`, for handling in a page method instead of a function on the entry. |
| `Icon` | An image URL, such as an SVG data URL, drawn in the text colour before the text. |
| `Danger` | Red text, for destructive actions. |
| `Disabled`, `Hidden` | Grey the entry out, or leave it out. |
| `Separator: true`, or the string `'-'` | A line between groups. Separators at the start or end, or next to one another after hidden entries are removed, are dropped. |
| `Header` | A small heading over the entries after it. |

`Text`, `Url`, `Disabled` and `Hidden` may each be a function of `(data, item)`. An entry with neither `Url` nor `Action` is still a command: `ItemClick` tells you which one was chosen.

| Attribute | Default | Meaning |
| --- | --- | --- |
| `label` | none | The text on the button. Without it the button shows a vertical “more” icon, for table rows and other tight spaces, named “More actions” for screen readers. |
| `aria-label` | none | The button's accessible name, when it should differ from `label`. |
| `items` | `[]` | The menu entries. |
| `data` | `null` | The object that URLs are filled from and that actions receive. |
| `variant` | `default` | `default` (bordered), `primary` (filled with the accent colour) or `subtle` (no border until hovered). |
| `align` | `start` | Which edge of the button the menu lines up with: `start` or `end`. |
| `show-chevron` | `true` | Show the chevron after the label. |
| `is-enabled` | `true` | `false` disables the button. |

**Markup between the tags.** Links and buttons written inside the tags become menu entries after any `items`, and `<hr>` becomes a separator. They are compiled in your page's scope, like any other slot, so they can use loop variables and call your methods, which suits server-rendered Razor links:

```html
<dropdown-button label="Share">
    <a href="/people/{{person.Id}}/share">Share link</a>
    <button @click="Print(person)">Print</button>
    <hr>
    <button aria-disabled="true">Export (coming soon)</button>
</dropdown-button>
```

**Events and methods.** `ItemClick` is raised with `{ Item, Data, Command, Href, Event }` for an entry from `items` (`@item-click` in markup). `Event` is the click: call `$args.Event.preventDefault()` to stop a link from navigating. `OpenChanged` is raised with `{ IsOpen }`. `Open()`, `Close(focus)`, `Toggle()`, `Focus()` and `IsOpen` work from code. `formatUrl(template, data)` is exported for filling URLs the same way elsewhere.

**Behaviour.** The menu follows the WAI-ARIA menu button pattern. Enter, Space or Arrow Down opens it at the first entry and Arrow Up at the last; Arrow keys, Home and End move between entries, typing a letter jumps to the next entry that starts with it, and Escape closes it and returns focus to the button. A click outside or Tab closes it. Choosing an entry closes the menu; a disabled entry does nothing but can still be reached by the arrow keys. The menu sits in the browser's top layer where popovers are supported (and is `position: fixed` where they are not), so a scrolling table, a drawer or `overflow: hidden` does not clip it. It opens below the button, or above it when there is more room there, stays on screen, and follows the button as the page scrolls.

**Styling.** The button is `.afx-menu-button` (with `.afx-menu-primary`, `.afx-menu-subtle` or `.afx-menu-icon-only`), the menu `.afx-menu`, its entries `.afx-menu-item`, separators `.afx-menu-separator` and headings `.afx-menu-header`. Colours, radius and shadow come from the shared `--afx-*` variables.

### Settings item

`<settings-item>` is one row of a settings page, like the Windows 11 Settings app: an icon, a label with a description under it, and the setting's control on the right. It is a port of the `SettingsItem` control from Mosaic (WPF), and adds an expandable mode that opens onto grouped `<settings-row>` lines. `<settings-group>` stacks items under a heading.

```html
<settings-group label="Appearance">
    <settings-item label="Dark mode" description="Use a dark colour scheme." icon="/img/moon.svg">
        <input type="checkbox" slot="control" x-model="Dark">
    </settings-item>
    <settings-item label="Sign-in email" description="Where we send sign-in links.">
        <span slot="control">{{Email}}</span>
        <p slot="footer">We never share this address.</p>
    </settings-item>
</settings-group>

<settings-item label="Notifications" description="Choose which alerts you receive" expandable x-model="NotificationsOpen">
    <span slot="control">{{EnabledCount}} of 3 enabled</span>
    <settings-row label="Email alerts" description="Sent to your primary address">
        <input type="checkbox" slot="control" x-model="EmailAlerts">
    </settings-row>
    <settings-row label="Desktop banners">
        <input type="checkbox" slot="control" x-model="Banners">
    </settings-row>
</settings-item>
```

| Attribute | Default | Meaning |
| --- | --- | --- |
| `label` | none | The bold text. `slot="label"` replaces it with markup. |
| `description` | none | Smaller muted text under the label. Hidden when empty. `slot="description"` replaces it with markup. |
| `icon` | none | An image URL, drawn `icon-size` pixels square. `slot="icon"` takes an inline SVG or other markup instead. With no icon, its column takes no space. |
| `icon-size` | `24` | The icon's width and height in pixels. |
| `expandable` | off | Adds a chevron and shows the default slot in a body that opens under the header. Without it, the default slot is not rendered. |
| `expanded` | off | Starts an expandable item open, with no events. Use `x-model` to follow it. |
| `is-enabled` | `true` | `false` dims the icon and text and stops the user opening or closing it. Slotted controls are yours to disable. |

**Slots.** `slot="control"` is the control on the right; it moves under the label when the item is narrower than 360px. `slot="footer"` is full-width content under a separator, hidden while nothing visible is slotted in (so `x-show` or `hidden` on the footer element hides the whole section). In an expandable item the default slot holds the rows. Slotted markup runs in your page's scope.

**Expanding.** `x-model` binds a Boolean field to whether the item is open (`Value`, also `Expanded`). A click anywhere on the header opens or closes it, except on the header's own control, so a master switch there keeps its click. The chevron is a real button: it takes keyboard focus (the whole header shows the focus ring), Enter and Space toggle, and it carries `aria-expanded`. The body opens with a 200 ms height animation, none when the user prefers reduced motion, and is `inert` while closed so its controls cannot take focus.

| Member | Meaning |
| --- | --- |
| `Expanding` | `{ Value, Cancel }`, before it opens (`Value` true) or closes. Set `$args.Cancel = true` to keep it as it is; a bound field is put back. |
| `ValueChanged` | `{ Value }`, after it opened or closed. |
| `Toggle()`, `Expand()`, `Collapse()` | Open or close it through the same path as a click, raising both events, even when `is-enabled` is false. Each returns `false` if a handler cancelled it. |

**`<settings-row>`** takes the same `label`, `description`, `icon`, `icon-size`, `is-enabled`, `slot="icon"`, `slot="label"`, `slot="description"` and `slot="control"`. Its default slot is full-width content under its label, such as a slider. It has no card of its own: inside an item's body, rows are separated by lines and indented to line up with the item's label (past its icon, when it has one). Any other element in the body gets the same padding and separator, so a custom row works too.

**`<settings-group>`** has a `label` heading (an ARIA heading of level `heading-level`, `3`) that also names the group. With `accordion`, opening one of its items closes the others.

**Accessibility.** A form control in a `control` slot with no `aria-label`, `aria-labelledby` or `<label>` of its own is given the label as its name and the description as its description, including controls that an `x-if` adds later. Buttons and links keep their own text. The open body is a region named by the label.

**Styling.** Set these on the tag, a container or `:root`: `--afx-settings-background` (the card, `--afx-surface`), `--afx-settings-border`, `--afx-settings-separator`, `--afx-settings-hover-background` (an expandable header under the mouse), `--afx-settings-nested-background` (the open body, transparent), `--afx-settings-radius` (`--afx-radius`), `--afx-settings-padding` (`.75em`), `--afx-settings-gap` (`4px` between stacked items), `--afx-settings-label-size` (`.875em`), `--afx-settings-description-size` (`.8125em`) and `--afx-settings-duration` (`.2s`). Inside are `.afx-settings-item` with `.afx-settings-header`, `-icon`, `-label`, `-description`, `-control`, `-toggle`, `-body`, `-body-inner` and `-footer`; a row is `.afx-settings-row`.

### Masked text box

```html
<masked-text-box label="Phone" mask="phone" is-required x-model="Phone"></masked-text-box>
<masked-text-box label="ZIP+4" mask="zip4" name="Zip" x-model="Zip"></masked-text-box>
<masked-text-box label="Mobile" mask="phone" include-literals x-model="Mobile"></masked-text-box>
<masked-text-box label="Part number" mask=">LL-0000" x-model="Part"></masked-text-box>
```

An input that guides entry through a fixed format. While it has focus the whole mask is shown with a prompt in each open position, `(___) ___-____`, and the caret steps over the literals as you type. Characters that do not fit their position are dropped as they are typed or pasted, so pasting `317-555-1234` or `(317) 555-1234` both give `(317) 555-1234`. Backspace and Delete clear a position without shifting the rest; pressing Backspace just after a literal clears the character before it. When the box is empty its placeholder shows the empty mask, unless `placeholder` is set.

| Input | Default | Meaning |
| --- | --- | --- |
| `mask` | none | A mask string, or the name of one in `Masks`. |
| `prompt-char` | `_` | The character shown in each open position. |
| `include-literals` | `false` | Bind the formatted text, `(317) 555-1234`, instead of only the characters entered, `3175551234`. |
| `custom-characters` | none | Extra mask characters, each mapped to the characters it accepts: `{{ { P: 'AaPp' } }}`. |
| `autocomplete` | `off` | The native autocomplete hint. |

| Mask character | Accepts |
| --- | --- |
| `0` | A digit, required. |
| `9` | A digit, optional. |
| `#` | A digit, space, `+` or `-`, optional. |
| `L` / `?` | A letter, required / optional. |
| `A` / `a` | A letter or digit, required / optional. |
| `&` / `C` | Any character, required (not a space) / optional. |
| `[abc]` | One of the listed characters, required: `00:00 [AP]M`. |
| `>` / `<` / `\|` | Convert the letters that follow to upper case / lower case / stop converting. |
| `\` | The next character is a literal: `\0` shows a zero. |

Any other character is a literal. The named masks are `phone` `(000) 000-0000`, `phone-ext` `(000) 000-0000 x99999`, `zip` `00000`, `zip4` `00000-9999`, `ssn` `000-00-0000`, `ein` `00-0000000`, `credit-card` `0000 0000 0000 0000`, `date` `00/00/0000` and `time` `00:00`. A mask only checks the kind of character in each position: `date` accepts `99/99/9999`, so validate ranges yourself and report them through `error`. Add your own names once at startup:

```javascript
import { Masks } from './src/affinity.js';
Masks['canadian-postal'] = '>L0L 0L0';
```

Optional positions can make a part variable in length: with `099.099.099.099` and `include-literals`, typing `192.168.1.1` works, because a literal typed while optional positions remain ends that part, and the unused positions are left out of the value. The value holds the text up to the last character entered. An optional section left empty is left out, so `zip4` gives `46201` or `462041234`, and literals that end the mask are kept, so `00:00 [AP]M` gives `09:30 PM`. A value from the parent may be in either form; it is read like pasted text. With a `name`, a hidden field posts the value in the bound form. Leaving the box with some but not all required positions filled reports `Fill in the complete format: (___) ___-____`; without focus such a value keeps its prompts so the gap stays visible. The component instance also offers `RawValue`, `MaskedValue`, `IsComplete` and `IsEmpty`. On a phone the keyboard is numeric when every position takes only digits.

### Multi-select

```html
<multi-select label="Team" items="{{People}}" x-model="Team"></multi-select>
<multi-select label="Reviewers" items="{{People}}" bind="value" x-model="ReviewerIds"></multi-select>
<multi-select label="Countries" items="{{Countries}}" value-field="Code" text-field="Title"
    bind="value" filterable x-model="CountryCodes"></multi-select>
```

A dropdown of checkboxes. Selected items appear in the box as chips with a remove button.

| Input | Default | Meaning |
| --- | --- | --- |
| `items` | `[]` | Objects, or plain strings and numbers. |
| `value-field` | `Id` | The property that identifies an item. |
| `text-field` | `Name` | The property shown to the user. |
| `bind` | `object` | What the value holds: `object` for the selected item objects, `value` for only their `value-field`. |
| `filterable` | `false` | Show a text filter above the options. |
| `show-select-all` | `true` | Show the Select all and Clear actions. Select all applies to the filtered options. |
| `placeholder` | `Select…` | Text shown when nothing is selected. |

Choose `bind="object"` when the page works with the records themselves, and `bind="value"` when the model stores foreign keys, as a Razor page model with `List<int> TeamIds` does. In both modes an item is identified by its `value-field`, compared with `===`, so a selection survives `items` being reloaded as new objects. Keep the key type consistent: the number `1` and the string `"1"` are different keys. With a `name`, one hidden field per selected key is submitted, which ASP.NET binds to a list.

`SelectionChanged` supplies `{ Value, Items, Item, IsSelected }`: the bound value, the selected item objects whichever way the value is bound, and the item that was just toggled (`null` for Select all and Clear). The component instance also offers `Keys`, `SelectedItems`, `Toggle(item)`, `SelectAll()`, `Clear()`, `Open()` and `Close()`.

Keyboard: Enter, Space or Arrow Down opens the list; Arrow keys, Home and End move between options; Space toggles one; Escape closes and returns focus to the box. Pressing outside or tabbing away also closes it.

### Multi-column combo box

```html
<multi-column-combo-box label="Team lead" items="{{People}}" columns="{{Columns}}" x-model="Lead"></multi-column-combo-box>
<multi-column-combo-box label="Reviewer" source="/api/people" columns="{{Columns}}"
    bind="value" name="ReviewerId" x-model="ReviewerId"></multi-column-combo-box>
```

```javascript
Columns = [
    { Field: 'Name', Title: 'Name', Width: '1.4fr' },
    { Field: 'Hometown', Title: 'Hometown' },
    { Field: 'State', Title: 'State' },
    { Field: 'Country', Title: 'Country', Width: 140 }
];
```

A text input whose dropdown is a grid. Typing filters the rows; one row is picked. Each column is `{ Field, Title, Width, Type }`: `Title` defaults to the field name, a numeric `Width` is a fixed number of pixels, a string `Width` is any CSS grid track size, and a column without one shares the remaining space. `Type: 'icon'` shows the field, an image URL such as an SVG data URL, as an icon drawn in the current text color (its shape is used as a mask), and leaves the column out of the default `filter-fields`. When fixed widths do not fit, the grid scrolls sideways under a header that stays in place. Without `columns` the dropdown is a single unheaded column of `text-field`.

The rows come from one of two places.

- **`items`**, an array supplied by the page. Typing filters it in the browser immediately, matching the text anywhere in any column, without regard to case. `filter-fields` narrows the search to the fields you name.
- **`source`**, a URL. Once typing pauses for `delay` milliseconds the control requests `GET {source}?q={text}` and lists the JSON array it answers, or the `Items` array of a JSON object. The server does the filtering and decides how many rows to return. A newer request cancels an older one, so a slow answer never replaces a later one. Opening the dropdown without typing asks for `q=` (empty) once and keeps the answer.

Set both and `items` is the list shown before anything is typed. For anything a URL cannot express, such as a POST, extra headers or a client-side cache, pass `load` instead of `source`:

```html
<multi-column-combo-box label="Reviewer" load="{{SearchPeople}}" columns="{{Columns}}" x-model="Reviewer"></multi-column-combo-box>
```

```javascript
async SearchPeople(text, signal) {
    const response = await fetch('/api/people/search', { method: 'POST', body: JSON.stringify({ text }), signal });
    return response.json();
}
```

| Input | Default | Meaning |
| --- | --- | --- |
| `items` | `[]` | Objects, or plain strings and numbers. |
| `columns` | `[]` | The grid's columns, each `{ Field, Title, Width, Type }`; `Type` is `text` (the default) or `icon`. |
| `value-field` | `Id` | The property that identifies an item. |
| `text-field` | `Name` | The property shown in the box for the selected item. |
| `bind` | `object` | What the value holds: `object` for the selected item, `value` for only its `value-field`. |
| `filter-fields` | `[]` | Fields searched in `items`. Empty means every column's field except icon columns. |
| `source` | none | A URL that answers the rows matching the typed text. |
| `load` | none | A function `(text, signal) => items`, or a promise of them, used instead of requesting `source`. |
| `query-param` | `q` | The query string parameter that carries the typed text to `source`. |
| `delay` | `250` | Milliseconds typing must pause before `source` or `load` is asked. |
| `min-length` | `0` | Characters required before any rows are listed. |
| `text` | none | Shown for a `bind="value"` value whose item is not loaded yet. |
| `popup-width` | none | A CSS width for the dropdown, such as `36em`. By default it is as wide as the box. |
| `max-rows` | `100` | The most rows rendered at once. The footer says when there are more. `0` renders all. |
| `show-clear`, `show-footer` | `true` | The clear button in the box, and the row count under the grid. |

The value follows the same rule as multi-select: `bind="object"` holds the item, `bind="value"` holds its `value-field`, and in both an item is identified by that field compared with `===`. With a `name`, one hidden field carries the key in a form post. A server-searched box bound to an ID cannot know the name of a value it was given until that row is loaded, so render it alongside the ID: `x-model="ReviewerId" text="{{ReviewerName}}"`.

Text typed without picking a row is never the value. Closing the dropdown discards it and shows the selection again; emptying the box and leaving it clears the selection. `SelectionChanged` supplies `{ Value, Item }`, with `Item` null when cleared. `LoadFailed` supplies `{ Error, Text }` when `source` or `load` fails; the dropdown shows a message, and the error is logged to the console if nothing subscribes. The component instance also offers `Key`, `SelectedItem`, `IsLoading`, `Select(item)`, `Clear()`, `Open()`, `Close()` and `Refresh()`, which forgets the rows received from the server.

Keyboard: typing or Arrow Down opens the dropdown; the arrow keys move the highlight, which starts on the first match; Enter picks the highlighted row and does not submit a form while the dropdown is open; Escape closes and restores the previous text. Pressing outside or tabbing away also closes it.

In a Razor Page a named handler makes a convenient endpoint, `source="?handler=People"`:

```csharp
public JsonResult OnGetPeople(string q) => new(
    _people.Where(person => person.Name.Contains(q ?? "", StringComparison.OrdinalIgnoreCase)).Take(25),
    new JsonSerializerOptions { PropertyNamingPolicy = null });   // keep PascalCase property names
```

### Data table

```html
<data-table items="{{Players}}" columns="{{Columns}}" headers="{{Headers}}" page-size="10" row-hover
    details-url="/api/players" details-key="Name" row-processor="{{ProcessRow}}"
    @on-row-click="Selected($args.Item)" @on-column-sort="Sorted($args.Column, $args.Direction)"></data-table>
```

```javascript
Players = [{ Name: 'Brindel', Level: 51, Class: 'Shaman', Group: 'Bloodlust' }, /* … */];
Columns = ['Name', 'Level', 'Class', 'Group'];          // the properties to show, in order
Headers = ['Character', 'Level', 'Class', 'Group'];     // the heading for each

ProcessRow(row, index) { if (row.Level === 51) row.Level = '51 ★'; }
```

A table over an array of objects with a filter box above it and a pager below. Only the rows of the current page are in the document, so the size of the array does not affect rendering. Buttons that act on the data, such as Add or Refresh, belong to the page around the table.

| Input | Default | Meaning |
| --- | --- | --- |
| `items` | `[]` | The array of objects to show. |
| `source` | none | A function `({ Page, PageSize, Sort, Direction, Filter, Signal })` that answers one page as `{ Entries, Total }`, or a promise of it. When set, the server filters, sorts and pages, and `items` is unused. |
| `columns` | `[]` | The property names shown, in order. Empty shows every property of the first item. |
| `headers` | `[]` | The heading for each column, by position. A missing heading shows the property name. |
| `icon-columns` | `[]` | The columns whose values are image URLs, such as SVG data URLs, drawn as icons in the text color instead of as text. The filter does not search them. |
| `page-size` | `10` | Rows per page. |
| `details-url` | none | A URL asked for a row's details the first time the row is expanded. Rows only expand when this is set. |
| `details-key` | none | The row property sent to `details-url`: `GET {details-url}?{details-key}={value}`. |
| `row-hover` | `false` | Highlight the row under the pointer. |
| `hide-no-results` | `false` | Leave the space empty instead of showing the “No results” callout. |
| `row-processor` | none | A function `(row, index)` that may change a row before it is displayed. |
| `caption` | none | A caption above the table, announced by assistive technology. |
| `show-filter` | `true` | Show the filter box. |
| `filter-placeholder` | `Filter…` | The text in the empty filter box. |
| `debounce` | `250` | Milliseconds typing must pause before the rows are filtered. |
| `actions` | `[]` | Menu entries for a [dropdown button](#dropdown-button) in a last column of every row. Each row's menu receives the row's item as its `data`. |
| `actions-header` | none | The heading over the actions column. |
| `actions-label` | none | The text on each row's actions button. Empty shows a “more” icon. |

**Filtering.** The filter is a [search box](#search-box). It keeps the rows that contain the text in any displayed column, without regard to case. The searchable text of each row is built once per array, so a keystroke costs one string search per row, and nothing is filtered until typing pauses. Escape or the clear button shows every row again.

**Sorting.** Clicking a heading sorts by that column; clicking it again reverses the order. Numbers sort by value, other values as text with digits in numeric order, and empty values last. Filtering and sorting return to page 1 and never change `items`.

**Details.** With `details-url`, a row gets an expander and a click anywhere on it opens the details. The first time, the control requests the URL and shows `Loading…`; the answer is kept, so reopening the row does not ask again. A JSON object is listed as names and values; any other answer is shown as text. Changing page, filter or sort collapses the open rows.

**Paging on the server.** For more rows than belong in the browser, pass `source` instead of `items`: a function that answers one page.

```html
<data-table source="{{LoadOrders}}" columns="{{Columns}}" headers="{{Headers}}" page-size="25"></data-table>
```

```javascript
LoadOrders = async ({ Page, PageSize, Sort, Direction, Filter, Signal }) => {
    const query = new URLSearchParams({ page: Page, size: PageSize, sort: Sort ?? '', dir: Direction ?? '', q: Filter });
    const response = await fetch(`/api/orders?${query}`, { signal: Signal });
    return response.json();   // { Entries: [...one page of rows...], Total: 1234 }
};
```

The table asks for the first page when it appears and again whenever the page, the sort or the filter changes; `Sort` and `Direction` are `null` until a heading is clicked, so the server applies its own order. Write `source` as an arrow function (or bind it) because the table calls it on its own. `Signal` aborts a request a newer one has replaced, so a slow answer never overwrites a later one. While a request is out, `Loading` is true and the table is dimmed; the first page shows `Loading…` instead of the “No results” callout. `Total` is the number of rows matching the filter, so the summary reads `1–25 of 1,234` without “filtered from”. A failed request raises `OnError` with `Phase: 'load'` and is not retried until `Refresh()`, which also asks for the current page again, for example after the server's data changed. Sorting and filtering happen entirely on the server: the `columns` the table sends are the only names it knows, so check `Sort` against the columns you allow before it reaches a query. `OnFilterChanged` reports the rows of the page on display, and its `Count` is the total before the new filter's page arrives.

**Row processor.** `row-processor` receives a shallow copy of each row as its page is displayed, so it can reformat or add values without altering `items`. It may change the copy, return a replacement object, or return a promise; an asynchronous processor's changes appear when it finishes. It runs once per row per page view, not on every update: call `Refresh()` if what it depends on changes. Filtering and sorting use the original values.

| Event | Arguments | Raised |
| --- | --- | --- |
| `OnRowClick` | `{ Row, Item, Index }` | A row is clicked. |
| `OnCellClick` | `{ Row, Item, Index, Column, Value }` | A cell is clicked, before `OnRowClick`. |
| `OnRowExpanded` | `{ Row, Item, Index, Detail }` | A row is expanded and its details have arrived. |
| `OnFilterChanged` | `{ Filter, Items, Count }` | The filter text was applied. `Items` are the matching items. |
| `OnColumnSort` | `{ Column, Direction }` | A heading was clicked. `Direction` is `asc` or `desc`. |
| `OnRowAction` | `{ Row, Item, Index, Action, Command, Href, Event }` | An entry of a row's actions menu was chosen. `Action` is the entry. Clicking in the actions column does not click or expand the row. |

`Item` is the object from `items`; `Row` is the displayed copy after `row-processor`; `Index` is the row's position in the filtered, sorted list. In markup the events are `@on-row-click`, `@on-cell-click`, `@on-row-expanded`, `@on-filter-changed`, `@on-column-sort` and `@on-row-action`.

Replace `items` with a new array to show new data: the table returns to page 1 and forgets loaded details. After changing the array in place, call `Refresh()`. The component instance also offers `Page`, `PageCount`, `TotalCount`, `Filter`, `SortColumn`, `SortDirection`, `GoToPage(page)`, `Sort(column, direction)`, `SetFilter(text)` and `CollapseAll()`. Cells and details are rendered as text; they cannot contain caller markup. A failed details request shows a message in the row; handle it with `@on-error` on the table (`$args.Phase` is `details`), otherwise it is logged to the console.

The filter and sort events are notifications: the table has already filtered or sorted its own view when they are raised. A handler does not need to change `items`, and replacing `items` in one returns the table to page 1.

### Events on built-in components

The components render ordinary elements inside their tag, with no shadow DOM, so native events from the inner control bubble through the tag. Nothing is re-emitted or forwarded, and `$event.target` is the real input:

```html
<text-box label="Search" x-model="Query" @keydown.enter="Search()" @focusout="Touched()"></text-box>
```

This is how web component libraries treat native events, and it removes the need for an attribute pass-through such as Vue's fallthrough attributes or a React `inputProps` object. `focus` and `blur` do not bubble in any browser; use `@focusin` and `@focusout`. On a number or currency box the native `input` event carries the text being typed, so read values from the component events:

| Event | Arguments | Raised |
| --- | --- | --- |
| `ValueChanged` | `{ Value }` | On every edit. `x-model` listens to this. |
| `ValueCommitted` | `{ Value }` | When an edit is finished, on blur or Enter, if the value changed. Text, number, currency and masked text boxes. |
| `SelectionChanged` | `{ Value, Items, Item, IsSelected }` | After the selection changes. Multi-select. |
| `SelectionChanged` | `{ Value, Item }` | After the selection changes. Multi-column combo box. |
| `LoadFailed` | `{ Error, Text }` | When `source` or `load` fails. Multi-column combo box. |

`ValueCommitted` is the place to save or recalculate once per edit instead of once per keystroke: `@value-committed="Save($args.Value)"`.

### Validation

Built-in checks cover `is-required`, text length, number range, valid dates and date limits, and a partly filled mask. A message appears below the control after the user leaves it, not while they are still typing. `error` shows a caller's message immediately and takes precedence.

```javascript
const boxes = [...form.querySelectorAll('text-box, number-box, currency-box, date-picker, date-range, masked-text-box, multi-select, multi-column-combo-box')].map(App.GetInstance);
const valid = boxes.map(box => box.Validate()).every(Boolean);   // show all messages, then decide
```

`Validate()` reveals the control's message and returns `IsValid`. `IsValid` can be read at any time without changing what is displayed. To reword or translate the messages and labels, replace entries of the exported `Messages` object once at startup:

```javascript
import { Messages } from './src/affinity.js';
Messages.Required = 'Required';
Messages.MinLength = length => `Use ${length} or more characters.`;
```

### Styling and themes

The components add one `<style data-affinity-styles>` element to the document when the first one mounts. Control text inherits the page's font and size. Colors follow the page's `color-scheme`, so `color-scheme: dark` on `:root` or any container switches them to dark. Restyle with custom properties on `:root`, a container, or a single tag:

```css
:root { --afx-accent: #0f766e; --afx-radius: 4px; }
```

| Property | Used for |
| --- | --- |
| `--afx-accent` | Focus ring, checkboxes, chips, links, and the highlighted and selected grid rows |
| `--afx-text`, `--afx-muted`, `--afx-placeholder` | Text colors |
| `--afx-border`, `--afx-border-strong` | Box border, at rest and on hover |
| `--afx-surface`, `--afx-surface-subtle` | Box and popup background; disabled, read-only and hover background |
| `--afx-danger`, `--afx-warning` | Invalid state; counter at its limit |
| `--afx-radius`, `--afx-shadow`, `--afx-popup-z` | Corner radius, popup shadow, popup stacking order |

The tags are block elements that fill their container; set width and spacing on the tag itself. A page whose Content Security Policy forbids inline styles can link the stylesheet instead: `npm run build` writes `build/affinity.css`, and a `<link rel="stylesheet" href="affinity.css" data-affinity-styles>` in the page stops the components from injecting their own. The same text is exported as `ComponentStyles`.

### CSS frameworks (Tailwind, Bootstrap)

The components do not depend on a CSS framework. They render their own `afx-` prefixed classes and carry their own stylesheet, so the same build works on a plain page, a Tailwind page and a Bootstrap page. Their look does not change with the framework, apart from text that inherits the page's font.

On a Bootstrap 5.3 site, the controls keep their own palette by default. To have them take the site's Bootstrap theme instead, opt in with one attribute on `<html>`, `<body>` or any container:

```html
<html lang="en" data-afx-theme="bootstrap">
```

The controls keep their shapes and spacing, and take their accent, text, border, surface, danger, warning and pill colors, radius and popup shadow from Bootstrap's `--bs-*` variables. A custom Bootstrap theme (a different `--bs-primary`, for example) carries over, and `data-bs-theme="dark"`, on the page or a nested container, switches them to Bootstrap's dark colors. Shields and toasts keep their own colors. A page's own `--afx-*` properties still win over the bridge. Outside an opted-in element, the controls keep their default palette, so one page can mix the two.

`/examples/bootstrap.html?ex=tabcontrol` shows any gallery example on a Bootstrap page. Its checkboxes switch Bootstrap, the theme bridge and dark mode on and off.

#### Rules for new controls

Each new control has to follow these rules to look the same on every page:

1. **One stylesheet.** All control CSS goes in `ComponentStyles` (`src/components/shared/styles.js`), under the control's own root class. Do not write a framework-specific copy of a control or of its CSS.
2. **Prefixed classes only.** Every class in a template starts with `afx-`. Bootstrap and Tailwind own names such as `active`, `show`, `collapse`, `btn`, `badge` and `hidden`.
3. **Tokens, not literal colors.** Colors, radius and shadow come from `--afx-*` properties. A new shared token gets a default in the `:where(:root)` block (with a `light-dark()` value) and a mapping in the Bootstrap theme bridge just below it.
4. **Style every element the template renders.** Bootstrap's Reboot and Tailwind's preflight restyle bare elements, and the framework's stylesheet loads after ours, so it wins any tie. Reach each element with a selector stronger than one class: `.afx .afx-name` (most controls) or `button.afx-name`. A lone `.afx-name` ties with Reboot's `[type=button]` and loses. Set every property those resets touch:

   | Element | Set explicitly |
   | --- | --- |
   | `button`, `input`, `select`, `textarea` | `margin`, `padding`, `border`, `border-radius`, `background`, `color`, `font: inherit` (or a `font-size`), `line-height`, `appearance` |
   | `a` | `color`, `text-decoration` |
   | `h1`–`h6`, `p` | `margin`, `font-size`, `font-weight`, `line-height` |
   | `ul`, `ol` | `margin`, `padding`, `list-style` |
   | `hr` | `margin`, `border`, `height`, `color`, `opacity: 1` |
   | `table`, `caption`, `th` | `border-collapse`, `caption-side`, `text-align` |
   | `label` | `display`, `margin` |
   | `img`, `svg` | `display`, `vertical-align` (or place them in a flex container) |
   | `dialog` | `margin`, `padding`, `border`, `color`, `background`, `max-width`, `max-height` |

   Content that a page puts in a slot is the page's, and follows the page's styles.
5. **Don't show `[hidden]` elements.** Bootstrap hides them with `display: none !important`. Use `[hidden]` only to hide.
6. **Test on Bootstrap.** Add the control's gallery example to the list in `examples/bootstrap.html` and `tests/browser/bootstrap.spec.js`. That spec compares every element inside the controls between a plain page and a Bootstrap page, and fails on any difference.

### Writing your own field

`Field` and `InputField` are exported for controls that should share this layout and behavior. A typed input only describes how text and value convert; `CurrencyBox` is a few field defaults on top of `NumberBox`.

```javascript
import { App, InputField, inputTemplate, inputAttributes } from './src/affinity.js';

class PercentBox extends InputField {
    Value = null;
    Suffix = '%';
    Template = inputTemplate(`<input type="text" inputmode="decimal" ${inputAttributes}>`);
    Parse(text) { return text.trim() === '' || isNaN(text) ? null : Number(text) / 100; }
    Format(value) { return value == null ? '' : String(Math.round(value * 10000) / 100); }
}
App.RegisterComponent('percent-box', PercentBox);
```

Override `Check()` to return a validation message, and `Meta` to show a status above the box on the right.

## Lifecycle, errors and disposal

```javascript
app.OnLoaded.Subscribe((sender, args) => console.log(args.Element));
app.OnError.Subscribe((sender, args) => {
    console.error(args.Error, args.Phase, args.Expression, args.Element);
});

app.RegisterCleanup(() => clearInterval(timer)); // after mounting
app.Dispose();
```

`OnLoaded` fires once after initial rendering. Initially mounted children load before their parent; children created later by a conditional or loop load when created. Create a new app/component instance to remount. `Dispose()` removes owned bindings, native listeners, component instances, event subscriptions, and registered cleanup resources. It leaves remaining root markup in place and releases the root's ownership.

Expression, input-conversion, event, and lifecycle-handler errors reach `OnError`. Unhandled component errors propagate to the parent; unhandled root errors are logged. Async handlers are observed and rejected promises are routed through the same pipeline. Errors thrown by `OnError` handlers are logged directly to avoid recursion. Event handlers run in subscription order; async handlers are not awaited in sequence. Disposal clears the instance's event subscriptions.

Invalid `Mount()` arguments or initial-state fields throw synchronously. Initial state cannot overwrite methods, events, or framework members. Callbacks are allowed only on explicitly declared `Function` inputs.

## Public API reference

`Component` inherits the complete `App` API. PascalCase names are intentional.

| API | Contract |
| --- | --- |
| `new App()` / `new Component()` | Base classes for your application or reusable control. Declare fields before mounting. |
| `Template` | Optional fixed HTML string or HTMLTemplateElement; otherwise existing root contents are compiled. |
| `Mount(target, initialData = {})` | Mount once on an existing element or selector, apply initial fields, render, then raise OnLoaded. Returns the instance. |
| `Element` | Mounted root element; null before mounting. |
| `Invalidate()` | Schedule a microtask update; use after nested object or array mutation. |
| `Flush()` | Apply pending changes synchronously. Does nothing when there are no pending changes. |
| `RegisterCleanup(callback)` | Register resource disposal after mounting, often inside OnLoaded. Returns the callback. |
| `Dispose()` | Release owned bindings, listeners, children, events and cleanup callbacks. Repeated calls are safe; create a new instance to remount. |
| `App.RegisterComponent(tag, Type)` | Register a Component subclass under a lowercase hyphenated tag before mounting. |
| `App.GetInstance(element)` | Return the app/component mounted directly on this element, or null. Does not search ancestors. |
| `OnLoaded` | Event with `{ Element }`, raised once after initial rendering and child mounting. |
| `OnError` | Event with `{ Error, Phase, Expression?, Element?, Event? }`; available context depends on the failing operation. |
| `static Inputs` | Optional input metadata containing Type, Validate, Default, or DefaultFactory. |
| `event.Subscribe(handler)` | Add a `(sender, args)` handler and return an unsubscribe function. |
| `event.Unsubscribe(handler)` | Remove the same function reference. |
| `event.Raise(sender, args = {})` | Invoke current handlers; observe rejected promises without awaiting them in sequence. |
| `event.Count` | Number of currently registered handlers. |
| `event.Clear()` | Remove all handlers. |
| `event.SetErrorHandler(callback)` | Configure failure reporting for a standalone Event. Mount configures owned events automatically. |

Framework disposal leaves nonstructural rendered markup in place, but removes owned loop rows and conditional subtrees as it releases their bindings. It is not a mechanism for restoring the original template. Clear or replace the root before mounting a new instance with existing markup, or supply a fresh Template.

## Razor Pages integration

```cshtml
@using System.Text.Json
<section id="app" data-initial-state="@JsonSerializer.Serialize(Model.InitialState)">
    <input x-model="Name">
    <p>Hello, {{Name}}</p>
    <button x-on:click="Clear()">Clear</button>
    <button @@click="Clear()">Also clear</button>
</section>
<script type="module">
    import { PeopleApp } from '/examples/app.js';
    const root = document.querySelector('#app');
    new PeopleApp().Mount(root, JSON.parse(root.dataset.initialState));
</script>
```

`Mount(root, initialData)` applies data to declared writable state before rendering and `OnLoaded`. Preserve PascalCase when serializing the DTO. Use Razor's normal HTML attribute encoding; do not wrap this JSON in `Html.Raw`. The browser decodes the attribute before `JSON.parse` reads it. Pass only information intended for the browser.

Razor uses `@` for C# transitions, so `x-on:click` avoids escaping, or write `@@click` to render `@click`. See Microsoft's [Razor syntax reference](https://learn.microsoft.com/en-us/aspnet/core/mvc/views/razor#razor-syntax) and [server-to-JavaScript encoding guidance](https://learn.microsoft.com/en-us/aspnet/core/security/cross-site-scripting).

Browser state is a copy, not a live C# object. Saving is explicit: an ordinary form POST, as shown in `examples/RazorDemo`, or your own request to a handler/API. The example preserves Razor's generated input `name` and antiforgery token. It echoes a submitted name without persisting it. There is no required ASP.NET package or client router.

## Expressions and deployment limits

Templates are trusted developer code. Expressions support property access, method calls, comparisons, arithmetic, boolean operators, ternaries, and JavaScript object/array literals. Known built-ins include `Math`, `JSON`, `Number`, `String`, `Boolean`, `Array`, `Object`, `Date`, and `Intl`. Missing names produce errors. Interpolation scanning supports balanced delimiters and quoted strings; regex literals, comments, and nested template literals inside interpolation are outside the supported grammar.

Expression evaluation uses `new Function` and therefore requires a Content Security Policy that permits dynamic evaluation (`unsafe-eval`), or a deployment without that restriction. This evaluator is **not a sandbox**; never accept templates from untrusted users. Ordinary interpolated text is escaped through DOM text nodes. URL/style attribute values still require appropriate application validation. `x-model` assignment uses a restricted path resolver and does not evaluate assignment strings.

The runtime has no router, virtual DOM, server-side renderer, hydration protocol, or deep reactivity. It is intended for modest interactive pages and reusable controls. For very large lists, use pagination or application-level virtualization.

## Verification

```sh
npm install
npm test
npm run test:browser
npm run test:razor
```

Tests need Node.js 20+; Razor tests also need the .NET 10 SDK. On Windows, browser tests use installed Microsoft Edge. Set `PW_CHANNEL` to `chrome` to use Chrome, or `chromium` after running `npx playwright install chromium`. On other platforms the default is Playwright Chromium; install it with that command first.

Browser tests launch and stop their development servers automatically. They exercise real typing, focus and selection preservation, the built-in components with keyboard and pointer, keyed state, events, mobile layout, and Razor form submission with special characters. Screenshots are saved under `artifacts/` and failure traces under `test-results/`; both are ignored by Git.
