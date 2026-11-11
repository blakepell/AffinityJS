import { App } from '/src/affinity.js';

class GreetingApp extends App {
    // Ordinary fields. No wrappers or required getters/setters.
    Name = 'Blake';
    AliasText = 'Affinity';

    get Greeting() { return 'Hello, ' + this.Name + '!'; }
    get Alias() { return this.AliasText; }
    set Alias(value) { this.AliasText = value.trim(); }

    Clear() { this.Name = ''; }
}

new GreetingApp().Mount('#app');

