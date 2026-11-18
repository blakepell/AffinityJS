import { App } from '/src/affinity.js';

class DrawerApp extends App {
    Basic = false;
    Wide = false;
    Dismissable = false;
    Bare = false;
    Actions = false;
    Long = false;
    Form = false;
    Outer = false;
    Inner = false;
    Placement = 'end';
    Starred = false;
    Name = 'Ada Lovelace';
    Saved = 'Ada Lovelace';
    Paragraphs = Array.from({ length: 24 }, (_, index) => index + 1);
    LastEvent = '';

    get AnyOpen() { return this.Basic || this.Wide || this.Dismissable || this.Bare || this.Actions || this.Long || this.Form || this.Outer; }

    OpenBasic(placement) { this.Placement = placement; this.Basic = true; }
    Log(text) { this.LastEvent = text; }

    // Hiding can veto a close. Set $args.Cancel before returning (an async handler is too late).
    Guard(args) {
        this.LastEvent = 'Hiding ' + args.Reason;
        if (this.Name !== this.Saved) args.Cancel = true;
    }
    Save() { this.Saved = this.Name; this.Form = false; }
    Discard() { this.Name = this.Saved; this.Form = false; }
}

new DrawerApp().Mount('#app');
