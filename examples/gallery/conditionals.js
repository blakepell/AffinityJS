import { App } from '/src/affinity.js';
import '/examples/controls.js';

class ConditionalApp extends App {
    Visible = true;
}
new ConditionalApp().Mount('#app');

