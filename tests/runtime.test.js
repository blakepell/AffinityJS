import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, Component, Event as AffinityEvent } from '../src/affinity.js';
import { interpolation, evaluate, readParts } from '../src/expressions.js';
import '../examples/controls.js';

const cleanups = [];
let sequence = 0;
const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function mount(html, Type = App, data = {}) {
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main');
    root.innerHTML = html;
    document.body.append(root);
    const app = new Type();
    const errors = [];
    app.OnError.Subscribe((sender, args) => errors.push(args));
    app.Mount(root, data);
    cleanups.push(() => { app.Dispose(); window.close(); });
    return { window, root, app, errors, query: selector => root.querySelector(selector) };
}

function register(Type) {
    const tag = 'test-component-' + ++sequence;
    App.RegisterComponent(tag, Type);
    return tag;
}

afterEach(() => { cleanups.splice(0).reverse().forEach(cleanup => cleanup()); });

test('cloaks reveal bound roots, nested components and later structural content', () => {
    let loaded;
    class Child extends Component { Template = '<b x-cloak>{{Label}}</b>'; Label = 'Ready'; }
    const tag = register(Child);
    class Demo extends App {
        Name = 'Ada'; Show = false; Items = [];
        Template = `<p x-cloak>{{Name}}</p><${tag} x-cloak></${tag}><i x-if="Show" x-cloak>{{Name}}</i><span x-for="item of Items" x-cloak>{{item}}</span><template><em x-cloak>Inert</em></template>`;
        constructor() {
            super();
            this.OnLoaded.Subscribe(() => {
                loaded = {
                    cloaked: this.Element.hasAttribute('x-cloak') || !!this.Element.querySelector('[x-cloak]'),
                    text: this.Element.querySelector('p').textContent,
                    child: this.Element.querySelector('b').textContent
                };
            });
        }
    }
    const window = new Window();
    globalThis.document = window.document;
    const root = document.createElement('main');
    root.setAttribute('x-cloak', '');
    document.body.append(root);
    const app = new Demo();
    cleanups.push(() => { app.Dispose(); window.close(); });
    app.Mount(root);
    assert.deepEqual(loaded, { cloaked: false, text: 'Ada', child: 'Ready' });
    assert.ok(root.querySelector('template').content.querySelector('[x-cloak]'));
    app.Show = true;
    app.Items = ['One', 'Two'];
    app.Flush();
    assert.equal(root.querySelector('[x-cloak]'), null);
    assert.equal(root.querySelector('i').textContent, 'Ada');
    assert.deepEqual([...root.querySelectorAll('span')].map(node => node.textContent), ['One', 'Two']);
});

test('inline event assignments update declared fields and reject scope locals', async () => {
    class Demo extends App { Count = 0; Items = [1]; }
    const { app, query, errors } = mount('<button id="increment" @click="Count++">{{Count}}</button><button id="local" x-for="item of Items" @click="item = 4">Local</button>', Demo);
    query('#increment').click(); await settle();
    assert.equal(app.Count, 1);
    assert.equal(query('#increment').textContent, '1');
    query('#local').click();
    assert.match(errors[0].Error.message, /Cannot assign template scope name/);
    assert.deepEqual(app.Items, [1]);
});

test('x-model cannot replace application methods, events or framework properties', () => {
    const { app, root, window, errors } = mount('<input x-model="Dispose"><input x-model="OnError"><input x-model="Template">', class extends App { Template = '<input x-model="Dispose"><input x-model="OnError"><input x-model="Template">'; });
    const originalEvent = app.OnError;
    for (const input of root.querySelectorAll('input')) {
        input.value = 'replacement';
        input.dispatchEvent(new window.Event('input'));
    }
    assert.equal(typeof app.Dispose, 'function');
    assert.equal(app.OnError, originalEvent);
    assert.match(app.Template, /x-model/);
    assert.equal(errors.filter(args => /Cannot overwrite/.test(args.Error.message)).length, 3);
});

test('x-show wins over bound styles regardless of attribute order on elements and components', async () => {
    class Child extends Component { Template = '<span>Child</span>'; }
    const tag = register(Child);
    class Demo extends App { Visible = false; Color = 'red'; Display = 'flex'; }
    const { app, root, errors } = mount('<p x-show="Visible" style="display: {{Display}}; color: {{Color}}">First</p><p style="display: {{Display}}" x-show="Visible">Second</p><' + tag + ' x-show="Visible" style="display: {{Display}}"></' + tag + '>', Demo);
    const elements = [...root.children];
    assert.ok(elements.every(element => element.style.display === 'none'));
    app.Color = 'blue'; await settle();
    assert.ok(elements.every(element => element.style.display === 'none'));
    app.Visible = true; await settle();
    assert.ok(elements.every(element => element.style.display === 'flex'));
    app.Display = 'grid'; await settle();
    assert.ok(elements.every(element => element.style.display === 'grid'));
    app.Visible = false; await settle();
    assert.ok(elements.every(element => element.style.display === 'none'));
    assert.equal(errors.length, 0);
});

test('plain field assignments, computed getters, native setters and initial state', async () => {
    class Demo extends App {
        Name = 'Initial';
        get Greeting() { return 'Hello ' + this.Name; }
        get Alias() { return this.Name; }
        set Alias(value) { this.Name = value.trim(); }
    }
    const { app, query, errors } = mount('<p>{{Greeting}}</p>', Demo, { Name: 'Razor' });
    assert.equal(query('p').textContent, 'Hello Razor');
    app.Alias = ' Next ';
    await settle();
    assert.equal(query('p').textContent, 'Hello Next');
    assert.equal(errors.length, 0);
    assert.throws(() => { app.Greeting = 'invalid'; }, TypeError);
});

test('interpolation retains types and parses quoted delimiters and object literals', () => {
    const app = { Items: [1, 2], Value: 3 };
    assert.equal(readParts(interpolation('{{Items}}'), app), app.Items);
    assert.equal(readParts(interpolation('value: {{Value + 1}}'), app), 'value: 4');
    assert.equal(readParts(interpolation('{{"}}"}}'), app), '}}');
    assert.deepEqual(readParts(interpolation('{{({ Name: "A" })}}'), app), { Name: 'A' });
    assert.throws(() => interpolation('{{Value'), SyntaxError);
    assert.throws(() => evaluate('Missing', app), ReferenceError);
});

test('text stays escaped; boolean, class, style, ARIA and value bindings update', async () => {
    class Demo extends App { Text = '<img src=x>'; Enabled = false; Color = 'red'; }
    const { app, query } = mount('<p title="Value {{Text}}" class="x {{Enabled ? \'on\' : \'off\'}}" style="color: {{Color}}" aria-label="{{Text}}">{{Text}}</p><input disabled="{{Enabled}}" value="{{Text}}">', Demo);
    assert.equal(query('img'), null);
    assert.equal(query('input').disabled, false);
    assert.equal(query('p').textContent, '<img src=x>');
    app.Enabled = true;
    app.Color = 'blue';
    await settle();
    assert.equal(query('input').disabled, true);
    assert.equal(query('p').className, 'x on');
    assert.equal(query('p').style.color, 'blue');
    assert.equal(query('p').getAttribute('aria-label'), '<img src=x>');
});

test('DOM handlers bind this, run only on events, and support modifiers', async () => {
    class Demo extends App { Count = 0; Increment() { this.Count++; } }
    const { app, query, window } = mount('<form @submit.prevent="Increment()"><button type="button" @click.once="Increment()">Go</button><input x-on:keydown.enter="Increment()"></form>', Demo);
    assert.equal(app.Count, 0);
    query('button').click(); query('button').click();
    assert.equal(app.Count, 1);
    const event = new window.Event('submit', { cancelable: true });
    query('form').dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
    query('input').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    query('input').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
    assert.equal(app.Count, 3);
    await settle();
});

test('x-model updates text, nested fields, checkbox, number, textarea and select', async () => {
    class Demo extends App { Name = 'A'; Person = { Name: 'B' }; Checked = false; Age = 2; Id = 'b'; Notes = ''; }
    const { app, query, window } = mount('<input id="name" x-model="Name"><input id="nested" x-model="Person.Name"><input type="checkbox" x-model="Checked"><input type="number" x-model="Age"><textarea x-model="Notes"></textarea><select x-model="Id"><option value="a">A</option><option value="b">B</option></select><p>{{Person.Name}}</p>', Demo);
    for (const [selector, value] of [['#name', 'C'], ['#nested', 'D'], ['textarea', 'memo'], ['input[type=number]', '7']]) {
        const input = query(selector); input.value = value; input.dispatchEvent(new window.Event('input'));
    }
    query('input[type=checkbox]').checked = true;
    query('input[type=checkbox]').dispatchEvent(new window.Event('change'));
    query('select').value = 'a'; query('select').dispatchEvent(new window.Event('change'));
    await settle();
    assert.equal(app.Name, 'C'); assert.equal(app.Person.Name, 'D'); assert.equal(app.Age, 7);
    assert.equal(app.Checked, true); assert.equal(app.Notes, 'memo'); assert.equal(app.Id, 'a');
    assert.equal(query('p').textContent, 'D');
});

test('one-way value binding does not write back and invalid model expressions report errors', () => {
    class Demo extends App { Name = 'A'; }
    const { app, query, window, errors } = mount('<input id="one" value="{{Name}}"><input id="bad" x-model="Name + 1">', Demo);
    query('#one').value = 'B'; query('#one').dispatchEvent(new window.Event('input'));
    assert.equal(app.Name, 'A');
    assert.equal(errors.length, 1);
    assert.match(errors[0].Error.message, /writable property path/);
});

test('IME composition does not commit partial text or overwrite the composing input', async () => {
    class Demo extends App { Name = ''; }
    const { app, query, window } = mount('<input x-model="Name">', Demo);
    const input = query('input');
    input.dispatchEvent(new window.Event('compositionstart'));
    input.value = 'あ'; input.dispatchEvent(new window.Event('input'));
    app.Invalidate(); await settle();
    assert.equal(app.Name, ''); assert.equal(input.value, 'あ');
    input.dispatchEvent(new window.Event('compositionend'));
    assert.equal(app.Name, 'あ');
});

test('typed literal, expression, boolean, array and object inputs update', async () => {
    class Child extends Component {
        static Inputs = { MinLength: { Type: Number }, IsEnabled: { Type: Boolean }, Items: { Type: Array }, Person: { Type: Object } };
        MinLength = 0; IsEnabled = false; Items = []; Person = {};
        Template = '<p>{{MinLength}} / {{IsEnabled}} / {{Items.length}} / {{Person.Name}}</p>';
    }
    const tag = register(Child);
    class Demo extends App { Minimum = 3; Enabled = true; People = [{ Id: 1 }]; Person = { Name: 'Ada' }; }
    const { app, root, errors } = mount(`<${tag} min-length="2" is-enabled="false" items="{{People}}" person="{{Person}}"></${tag}><${tag} min-length="{{Minimum}}" is-enabled="{{Enabled == true}}" items="{{People}}" person="{{Person}}"></${tag}>`, Demo);
    const [first, second] = [...root.querySelectorAll(tag)].map(App.GetInstance);
    assert.equal(first.MinLength, 2); assert.equal(first.IsEnabled, false);
    assert.equal(second.MinLength, 3); assert.equal(second.Items, app.People); assert.equal(second.Person, app.Person);
    app.Minimum = 5; app.Enabled = false; await settle();
    assert.equal(second.MinLength, 5); assert.equal(second.IsEnabled, false);
    assert.equal(errors.length, 0);
});

test('component custom events resolve the parent loop scope and dispose subscriptions', async () => {
    class Child extends Component { Picked = new AffinityEvent(); Template = '<button @click="Pick()">Pick</button>'; Pick() { this.Picked.Raise(this, { Value: 7 }); } }
    const tag = register(Child);
    class Demo extends App { Items = [{ Id: 2 }]; Result = ''; Choose(id, value) { this.Result = id + ':' + value; } }
    const { app, query } = mount(`<${tag} x-for="item of Items" x-key="item.Id" @picked="Choose(item.Id, $args.Value)"></${tag}>`, Demo);
    const child = App.GetInstance(query(tag));
    query('button').click(); assert.equal(app.Result, '2:7');
    app.Items = []; await settle();
    assert.equal(child.Picked.Count, 0);
    assert.equal(query(tag), null);
});

test('component x-model uses Value and ValueChanged with independent instance state', async () => {
    const { app, root, errors } = mount('<multi-select items="{{People}}" x-model="Selected"></multi-select><multi-select items="{{People}}"></multi-select>', class extends App { People = [{ Id: 1, Name: 'A' }]; Selected = []; });
    const [first, second] = [...root.querySelectorAll('multi-select')].map(App.GetInstance);
    first.Toggle(app.People[0]); await settle();
    assert.equal(app.Selected.length, 1); assert.equal(second.Value.length, 0);
    app.Selected = []; await settle(); assert.equal(first.Value.length, 0);
    assert.equal(errors.length, 0);
});

test('conditional disposal removes listeners and creates fresh component instances', async () => {
    class Child extends Component { Count = 0; Template = '<button @click="Increment()">{{Count}}</button>'; Increment() { this.Count++; } }
    const tag = register(Child);
    class Demo extends App { Show = true; }
    const { app, query } = mount(`<${tag} x-if="Show"></${tag}><p x-else>Hidden</p>`, Demo);
    const first = App.GetInstance(query(tag)); const button = query('button'); button.click();
    app.Show = false; await settle(); button.click();
    assert.equal(first.Count, 1); assert.equal(query('p').textContent, 'Hidden');
    app.Show = true; await settle(); assert.notEqual(App.GetInstance(query(tag)), first);
});

test('keyed loops preserve nodes and component state when reordered and replaced', async () => {
    class Demo extends App { Items = [{ Id: 1, Name: 'One' }, { Id: 2, Name: 'Two' }]; }
    const { app, root, errors } = mount('<div x-for="(item, index) of Items" x-key="item.Id" data-id="{{item.Id}}"><p>{{index}}:{{item.Name}}</p><click-counter label="{{item.Name}}"></click-counter></div>', Demo);
    const node = root.querySelector('[data-id="1"]'); const counter = App.GetInstance(node.querySelector('click-counter'));
    counter.Increment(); app.Items = [{ Id: 2, Name: 'Second' }, { Id: 1, Name: 'First' }]; await settle();
    assert.equal(root.querySelector('[data-id="1"]'), node); assert.equal(counter.Count, 1);
    assert.equal(node.querySelector('p').textContent, '1:First'); assert.equal(counter.Label, 'First');
    assert.equal(errors.length, 0);
});

test('nested loops and x-for with x-if have correct lexical scope and clean removal', async () => {
    class Demo extends App { Groups = [{ Id: 1, Name: 'A', Items: [{ Id: 1, Name: 'B', Show: true }, { Id: 2, Name: 'C', Show: false }] }]; }
    const { app, root, errors } = mount('<div x-for="group of Groups" x-key="group.Id"><p x-for="item of group.Items" x-key="item.Id" x-if="item.Show">{{group.Name}}/{{item.Name}}</p></div>', Demo);
    assert.equal(root.textContent, 'A/B'); app.Groups = []; await settle(); assert.equal(root.textContent, ''); assert.equal(errors.length, 0);
});

test('duplicate keys report without destroying the previous rendered list', async () => {
    class Demo extends App { Items = [{ Id: 1 }]; }
    const { app, query, errors } = mount('<p x-for="item of Items" x-key="item.Id">{{item.Id}}</p>', Demo);
    const original = query('p'); app.Items = [{ Id: 2 }, { Id: 2 }]; await settle();
    assert.equal(query('p'), original); assert.match(errors[0].Error.message, /Duplicate x-key/);
});

test('explicit Invalidate refreshes nested mutations in child inputs', async () => {
    class Demo extends App { People = [{ Id: 1, Name: 'Before' }]; }
    const { app, query } = mount('<multi-select items="{{People}}"></multi-select>', Demo);
    App.GetInstance(query('multi-select')).Open();
    app.People[0].Name = 'After'; app.Invalidate(); await settle();
    assert.match(query('multi-select').textContent, /After/);
});

test('children load before the parent, templates work, and remount is explicit', () => {
    const order = [];
    class Child extends Component { constructor() { super(); this.OnLoaded.Subscribe(() => order.push('child')); } Template = '<p>child</p>'; }
    const tag = register(Child);
    class Demo extends App { constructor() { super(); this.OnLoaded.Subscribe(() => order.push('parent')); } Template = `<${tag}></${tag}>`; }
    const { app, root } = mount('', Demo);
    assert.deepEqual(order, ['child', 'parent']);
    assert.throws(() => app.Mount(root), /only be mounted once/);
    app.Dispose(); assert.equal(App.GetInstance(root), null);
});

test('HTMLTemplateElement is cloned rather than consumed', () => {
    const window = new Window(); globalThis.document = window.document;
    const template = document.createElement('template'); template.innerHTML = '<p>{{Name}}</p>';
    class Demo extends App { Name = 'Template'; Template = template; }
    const { root } = mount('', Demo);
    assert.equal(root.textContent, 'Template'); assert.equal(template.content.childNodes.length, 1); window.close();
});

test('DOM async errors and child event errors reach the application OnError', async () => {
    class Child extends Component { Changed = new AffinityEvent(); Template = '<button @click="Fail()">Child</button>'; constructor() { super(); this.Changed.Subscribe(async () => { throw new Error('child failure'); }); } Fail() { this.Changed.Raise(this); } }
    const tag = register(Child);
    class Demo extends App { async Fail() { throw new Error('async failure'); } }
    const { query, errors } = mount(`<button id="parent" @click="Fail()">Parent</button><${tag}></${tag}>`, Demo);
    query('#parent').click(); query(tag + ' button').click(); await settle();
    assert.deepEqual(errors.map(args => args.Error.message).sort(), ['async failure', 'child failure']);
});

test('OnError handler errors are logged without recursively raising OnError', async () => {
    const original = console.error; const logged = []; console.error = (...args) => logged.push(args);
    try {
        class Demo extends App { Fail() { throw new Error('original'); } }
        const { app, query, errors } = mount('<button @click="Fail()">Fail</button>', Demo);
        app.OnError.Subscribe(async () => { throw new Error('handler failure'); });
        query('button').click(); await settle();
        assert.equal(errors.length, 1); assert.equal(logged.length, 1);
    } finally { console.error = original; }
});

test('Event subscription supports unsubscription and isolates throwing handlers', async () => {
    const event = new AffinityEvent(); const errors = []; event.SetErrorHandler(error => errors.push(error));
    let count = 0; const unsubscribe = event.Subscribe(() => count++);
    event.Subscribe(async () => { throw new Error('failure'); });
    event.Raise(null); unsubscribe(); event.Raise(null); await settle();
    assert.equal(count, 1); assert.equal(errors.length, 2);
});

test('initial state rejects attempts to overwrite methods or framework members', () => {
    const window = new Window(); const root = window.document.createElement('div');
    try {
        assert.throws(() => new App().Mount(root, { Dispose: 'bad' }), /declared writable field/);
        assert.throws(() => new App().Mount(root, { OnError: 'bad' }), /declared writable field/);
    } finally { window.close(); }
});

test('component field inputs infer their types without requiring metadata', async () => {
    class Child extends Component { MinLength = 1; IsEnabled = true; Template = '<p>{{MinLength}}/{{IsEnabled}}</p>'; }
    const tag = register(Child);
    class Demo extends App { Minimum = 2; Show = true; }
    const { app, query, errors } = mount(`<${tag} min-length="{{Minimum}}" is-enabled="false" x-show="Show"></${tag}>`, Demo);
    const child = App.GetInstance(query(tag));
    assert.equal(child.MinLength, 2); assert.equal(child.IsEnabled, false);
    app.Minimum = 4; app.Show = false; await settle();
    assert.equal(child.MinLength, 4); assert.equal(query(tag).style.display, 'none');
    app.Show = true; await settle(); assert.equal(query(tag).style.display, '');
    assert.equal(errors.length, 0);
});

test('input defaults are independent and function defaults remain callable', () => {
    const callback = () => 42;
    class Child extends Component {
        static Inputs = { Items: { Type: Array, Default: [] }, Provider: { Type: Function, Default: callback }, Options: { Type: Object, DefaultFactory: () => ({ Enabled: true }) } };
        Items; Provider; Options;
    }
    const tag = register(Child);
    const { root, errors } = mount(`<${tag}></${tag}><${tag}></${tag}>`);
    const [first, second] = [...root.querySelectorAll(tag)].map(App.GetInstance);
    first.Items.push(1); first.Options.Enabled = false;
    assert.equal(second.Items.length, 0); assert.equal(second.Options.Enabled, true); assert.equal(first.Provider(), 42);
    assert.equal(errors.length, 0);
});

test('input validation routes conversion failures and preserves the last valid value', async () => {
    class Child extends Component { static Inputs = { Minimum: { Type: Number, Validate: value => value >= 0 } }; Minimum = 1; }
    const tag = register(Child);
    class Demo extends App { Minimum = 2; }
    const { app, query, errors } = mount(`<${tag} minimum="{{Minimum}}"></${tag}>`, Demo);
    app.Minimum = -1; await settle();
    assert.equal(App.GetInstance(query(tag)).Minimum, 2); assert.equal(errors[0].Phase, 'input');
});

test('nested components resolve handlers in their immediate owner', () => {
    const inner = register(class extends Component { Chosen = new AffinityEvent(); Template = '<button @click="Chosen.Raise(this, { Value: 3 })">Pick</button>'; });
    class Outer extends Component {
        Count = 0;
        Template = `<${inner} @chosen="Select($args.Value)"></${inner}><p>{{Count}}</p>`;
        Select(value) { this.Count = value; }
    }
    const outer = register(Outer);
    const { app, query, errors } = mount(`<${outer}></${outer}>`, class extends App { Count = 99; });
    query('button').click();
    const child = App.GetInstance(query(outer)); child.Flush();
    assert.equal(child.Count, 3); assert.equal(app.Count, 99); assert.equal(query('p').textContent, '3');
    assert.equal(errors.length, 0);
});

test('slotted markup is compiled in the caller scope, repeats per loop item, and falls back when empty', async () => {
    class Card extends Component {
        Title = '';
        Template = '<h3>{{Title}}</h3><div class="extra"><slot>none</slot></div>';
    }
    App.RegisterComponent('slot-card-' + ++sequence, Card);
    const tag = 'slot-card-' + sequence;
    class Demo extends App { People = [{ Id: 1, Name: 'Ada', Note: 'first' }, { Id: 2, Name: 'Bob', Note: '' }]; }
    const { app, root } = mount(`<${tag} x-for="person of People" x-key="person.Id" title="{{person.Name}}"> <em x-if="person.Note">{{person.Note}}</em> </${tag}><${tag} title="plain"></${tag}>`, Demo);
    await settle();
    const extras = [...root.querySelectorAll('.extra')];
    assert.equal(extras[0].querySelector('em').textContent, 'first');
    assert.equal(extras[1].querySelector('em'), null);
    assert.equal(extras[2].textContent, 'none');
    app.People = [{ Id: 1, Name: 'Ada', Note: 'changed' }, { Id: 2, Name: 'Bob', Note: 'now' }];
    await settle();
    assert.deepEqual([...root.querySelectorAll('.extra em')].map(e => e.textContent), ['changed', 'now']);
});

test('named slots receive elements marked slot="name", the rest go to the default slot, and empty ones stay empty', async () => {
    class Panel extends Component {
        Template = '<header><slot name="head">no head</slot></header><main><slot>no body</slot></main><footer><slot name="foot"></slot></footer>';
    }
    const tag = register(Panel);
    class Demo extends App { Title = 'Hello'; Show = true; }
    const { root, app, errors } = mount(`<${tag} id="full"><h1 slot="head">{{Title}}</h1> <p>body {{Title}}</p> <button slot="foot" x-if="Show" @click="Title = 'Clicked'">go</button></${tag}><${tag} id="bare"></${tag}><${tag} id="headonly"><i slot="head">only</i></${tag}>`, Demo);
    await settle();
    const full = root.querySelector('#full');
    assert.equal(full.querySelector('header').textContent, 'Hello');
    assert.equal(full.querySelector('main').textContent.trim(), 'body Hello');
    assert.equal(full.querySelector('main h1'), null);
    assert.equal(full.querySelector('footer button').textContent, 'go');
    // Slotted markup keeps working in the caller's scope.
    full.querySelector('footer button').click();
    await settle();
    assert.equal(full.querySelector('header').textContent, 'Clicked');
    app.Show = false;
    await settle();
    assert.equal(full.querySelector('footer button'), null);
    const bare = root.querySelector('#bare');
    assert.equal(bare.querySelector('header').textContent, 'no head');
    assert.equal(bare.querySelector('main').textContent, 'no body');
    assert.equal(bare.querySelector('footer').childNodes.length, 0);
    const headOnly = root.querySelector('#headonly');
    assert.equal(headOnly.querySelector('header').textContent, 'only');
    assert.equal(headOnly.querySelector('main').textContent, 'no body');
    assert.equal(errors.length, 0);
});
