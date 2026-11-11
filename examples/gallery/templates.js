import { App } from '/src/affinity.js';

class GreetingApp extends App {
    Message = 'This template is cloned for each instance.';
    Template = document.querySelector('#greeting-template');
}
new GreetingApp().Mount('#first');
new GreetingApp().Mount('#second', { Message: 'Independent state, same template.' });

// A Template string works too:
// Template = '<p>{{Message}}</p>';
// Without Template, Mount binds the HTML already inside the target.

