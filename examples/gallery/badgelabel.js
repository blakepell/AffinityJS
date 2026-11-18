import { App } from '/src/affinity.js';

class BadgeLabelApp extends App {
    Text = 'Notifications';
    Count = 1284;
    BadgeColor = '';
    BadgePosition = 'top-right';
    ShowZero = false;

    Add(amount) { this.Count = Math.max(0, (this.Count ?? 0) + amount); }
    Clear() { this.Count = 0; }
}

new BadgeLabelApp().Mount('#app');
