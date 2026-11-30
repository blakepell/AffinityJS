import { App } from '/src/affinity.js';

// Menu icons are image URLs, drawn in the text colour. Inline SVG keeps the example self-contained.
const icon = path => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`);
const Icons = {
    View: icon('<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),
    Edit: icon('<path d="M10.5 2.5l3 3L6 13H3v-3z"/>'),
    Mail: icon('<rect x="1.75" y="3.25" width="12.5" height="9.5" rx="1.5"/><path d="M2 4l6 5 6-5"/>'),
    Copy: icon('<rect x="5.25" y="5.25" width="8.5" height="8.5" rx="1.5"/><path d="M10.75 5.25v-2a1 1 0 0 0-1-1h-6.5a1 1 0 0 0-1 1v6.5a1 1 0 0 0 1 1h2"/>'),
    Archive: icon('<rect x="1.75" y="2.75" width="12.5" height="3" rx=".75"/><path d="M2.75 5.75v6.5a1 1 0 0 0 1 1h8.5a1 1 0 0 0 1-1v-6.5M6.5 8.5h3"/>'),
    Delete: icon('<path d="M2.5 4h11M6 4V2.5h4V4M4 4l.75 9.5h6.5L12 4"/>')
};

const people = (await (await fetch('/examples/people.json')).json()).slice(0, 12).map(person => ({ ...person, Archived: person.Id === 3 }));

class DropdownDemo extends App {
    People = people;
    SelectedId = '1';
    FollowLinks = false;
    LastChoice = '';
    Columns = ['Name', 'Hometown', 'Country'];

    get Selected() { return this.People.find(person => String(person.Id) === this.SelectedId) ?? this.People[0]; }

    // Links are filled in from the menu's data: {Id} becomes the selected person's Id.
    // Commands run their Action with that data, or are handled through @item-click.
    RecordActions = [
        { Header: 'Record' },
        { Text: 'View profile', Url: '#people/{Id}', Icon: Icons.View },
        { Text: 'Edit', Url: '#people/{Id}/edit?name={Name}', Icon: Icons.Edit },
        { Text: 'Open map in a new tab', Url: person => 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(person.Hometown + ', ' + person.Country), Target: '_blank' },
        '-',
        { Header: 'Share' },
        { Text: 'Email', Command: 'email', Icon: Icons.Mail },
        { Text: 'Copy name', Icon: Icons.Copy, Action: person => this.Copy(person) },
        { Separator: true },
        { Text: 'Delete', Danger: true, Icon: Icons.Delete, Action: person => this.Log('Delete ' + person.Name + '? (Nothing was deleted.)') }
    ];

    NewItems = [
        { Text: 'Person', Command: 'new-person' },
        { Text: 'Organization', Command: 'new-organization' },
        '-',
        { Text: 'Import from CSV…', Command: 'import' },
        { Text: 'Import from Salesforce', Disabled: true }
    ];

    ViewItems = [
        { Text: 'Cards', Command: 'cards' },
        { Text: 'Table', Command: 'table' },
        { Text: 'Map', Command: 'map' }
    ];

    // Shared by every row; Text, Url, Disabled and Hidden may be functions of the row's data.
    RowActions = [
        { Text: 'Open', Url: '#people/{Id}', Icon: Icons.View },
        { Text: 'Edit', Url: '#people/{Id}/edit', Icon: Icons.Edit },
        { Text: person => 'Email ' + person.Name.split(' ')[0], Command: 'email', Icon: Icons.Mail, Disabled: person => person.Archived },
        '-',
        { Text: 'Archive', Icon: Icons.Archive, Hidden: person => person.Archived, Action: person => this.SetArchived(person, true) },
        { Text: 'Restore', Icon: Icons.Archive, Hidden: person => !person.Archived, Action: person => this.SetArchived(person, false) },
        { Text: 'Delete', Danger: true, Icon: Icons.Delete, Action: person => this.Log('Delete ' + person.Name + '? (Nothing was deleted.)') }
    ];

    /** Every menu reports here. Links are stopped unless "Follow links" is ticked. */
    Chosen(args) {
        const text = typeof args.Item.Text === 'function' ? args.Item.Text(args.Data) : args.Item.Text;
        const who = args.Data?.Name ? ' for ' + args.Data.Name : '';
        if (args.Href) {
            if (!this.FollowLinks) args.Event.preventDefault();
            this.Log(`${text}${who}: ${this.FollowLinks ? 'opened' : 'would open'} ${args.Href}`);
        } else if (args.Command) this.Log(`${text}${who}: command "${args.Command}"`);
    }

    // The table's event names the row as Item and the menu entry as Action.
    TableAction(args) { this.Chosen({ ...args, Item: args.Action, Data: args.Item }); }

    Intercept(event, text) {
        if (!this.FollowLinks) event.preventDefault();
        this.Log(text);
    }

    Copy(person) {
        navigator.clipboard?.writeText(person.Name).catch(() => {});
        this.Log('Copied "' + person.Name + '"');
    }

    // A nested change, so Invalidate; replacing People would send the table back to page 1.
    SetArchived(person, archived) {
        person.Archived = archived;
        this.Invalidate();
        this.Log((archived ? 'Archived ' : 'Restored ') + person.Name);
    }

    Log(text) { this.LastChoice = text; }
}

new DropdownDemo().Mount('#app');
