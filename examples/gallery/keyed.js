import { App } from '/src/affinity.js';
import '/examples/controls.js';

class PeopleApp extends App {
    People = [
        { Id: 1, Name: 'Ada', IsActive: true },
        { Id: 2, Name: 'Grace', IsActive: true },
        { Id: 3, Name: 'Alan', IsActive: true }
    ];
    Reverse() { this.People = [...this.People].reverse(); }
    Replace() { this.People = this.People.map(person => ({ ...person })); }
    ToggleAda() {
        this.People = this.People.map(person =>
            person.Id === 1 ? { ...person, IsActive: !person.IsActive } : person);
    }
}
new PeopleApp().Mount('#app');

