import { App } from '/src/affinity.js';

class FormApp extends App {
    Name = 'Blake';
    Seats = 2;
    Enabled = true;
    Plan = 'team';
    Language = 'js';
    Skills = ['html', 'js'];
    Notes = '';
    Status = 'Your changes stay in this preview.';

    Save() { this.Status = 'Saved ' + this.Name + ' with ' + this.Seats + ' seats.'; }
}
new FormApp().Mount('#app');

