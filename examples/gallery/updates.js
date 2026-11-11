import { App } from '/src/affinity.js';

class UpdateApp extends App {
    Person = { Name: 'Ada' };
    Items = [{ Id: 1, Name: 'First item' }];
    #nextId = 2;

    Replace() { this.Person = { ...this.Person, Name: 'Grace' }; }
    Mutate() {
        this.Person.Name = 'Katherine';
        this.Invalidate(); // Nested objects are not deeply observed.
    }
    Add() {
        const id = this.#nextId++;
        this.Items.push({ Id: id, Name: 'Item ' + id });
        this.Invalidate();
    }
}
new UpdateApp().Mount('#app');

