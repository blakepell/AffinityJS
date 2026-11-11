import { App } from '/src/affinity.js';

// Each person is { Id, Name, Hometown, State, Country }.
const people = await (await fetch('/examples/people.json')).json();

class PeoplePicker extends App {
    // Data supplied at load time: the first box filters this array in the browser.
    People = people;
    // One entry per column in the dropdown. A Width is any CSS grid track size.
    Columns = [
        { Field: 'Name', Title: 'Name', Width: '1.4fr' },
        { Field: 'Hometown', Title: 'Hometown', Width: '1.1fr' },
        { Field: 'State', Title: 'State', Width: '1.2fr' },
        { Field: 'Country', Title: 'Country', Width: '1fr' }
    ];
    // bind="object" (the default): the selected person.
    Lead = null;
    // bind="value": only the selected person's Id. The second box has no items;
    // it asks /api/people?q=... for matching rows after each pause in typing.
    ReviewerId = null;
    Message = 'No selection event yet.';

    Clear() { this.Lead = null; this.ReviewerId = null; }
    PickFirst() { this.Lead = this.People[0]; }
    Changed(role, args) {
        this.Message = args.Item
            ? role + ': ' + args.Item.Name + ' of ' + args.Item.Hometown + ', ' + args.Item.Country + '.'
            : role + ' cleared.';
    }
}
new PeoplePicker().Mount('#app');
