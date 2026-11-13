import { App } from '/src/affinity.js';

class PillApp extends App {
    Text = 'Deployment pending';
    Type = 'Info';
    Foreground = '';
    Background = '';

    Reset() { this.Foreground = ''; this.Background = ''; }
}

new PillApp().Mount('#app');
