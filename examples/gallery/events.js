import { App, Component, Event } from '/src/affinity.js';

class SignalButton extends Component {
    Label = 'Choose';
    Chosen = new Event();
    Template = '<button @click="Choose()">{{Label}}</button>';
    Choose() { this.Chosen.Raise(this, { Value: 'Hello from the component' }); }
}
App.RegisterComponent('signal-button', SignalButton);

class EventApp extends App {
    Clicks = 0;
    EnterCount = 0;
    HoverText = 'Hover over the first button.';
    Message = 'Waiting for a custom event.';
    OnceMessage = 'Waiting for the once handler.';
    Hover() { this.HoverText = '@mouseover fired'; }
    Receive(sender, args) { this.Message = sender.Label + ': ' + args.Value; }
    Once() { this.OnceMessage = 'The handler ran and was removed.'; }
}
const app = new EventApp().Mount('#app');
// A programmatic subscription uses the same Event object.
const control = App.GetInstance(document.querySelector('signal-button'));
const unsubscribe = control.Chosen.Subscribe((sender, args) => console.log(args.Value));
app.RegisterCleanup(unsubscribe);

