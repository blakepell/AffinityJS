import { App } from '/src/affinity.js';
import '/examples/controls.js';

class NestedApp extends App {
    Groups = [
        { Name: 'Languages', Items: ['JavaScript', 'C#'] },
        { Name: 'Hosting', Items: ['Standalone HTML', 'Razor Pages'] }
    ];
}
new NestedApp().Mount('#app');

