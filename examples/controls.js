import { App, Component, Event } from '../src/affinity.js';

// Small components used by the examples. The reusable form controls
// (text-box, number-box, currency-box, masked-text-box, multi-select, multi-column-combo-box) live in src/components.

export class ClickCounter extends Component {
    static Inputs = { Label: { Type: String } };
    Label = 'Counter';
    Count = 0;
    CountChanged = new Event();
    Template = `<span class="counter"><button @click="Increment()">{{Label}}: {{Count}}</button></span>`;
    Increment() {
        this.Count++;
        this.CountChanged.Raise(this, { Count: this.Count });
    }
}

App.RegisterComponent('click-counter', ClickCounter);

export class CounterPanel extends Component {
    Title = 'Nested components';
    Left = 0;
    Right = 0;
    get Total() { return this.Left + this.Right; }
    SetLeft(value) { this.Left = value; }
    SetRight(value) { this.Right = value; }
    Template = `<h3>{{Title}}</h3><div class="actions">
        <click-counter label="Left" @count-changed="SetLeft($args.Count)"></click-counter>
        <click-counter label="Right" @count-changed="SetRight($args.Count)"></click-counter>
        </div><p>Panel total: {{Total}}</p>`;
}

App.RegisterComponent('counter-panel', CounterPanel);
