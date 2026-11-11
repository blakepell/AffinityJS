import { App } from '../src/affinity.js';
import './controls.js';

export const samplePeople = [
    { Id: 1, Name: 'Ada Lovelace' }, { Id: 2, Name: 'Grace Hopper' },
    { Id: 3, Name: 'Alan Turing' }, { Id: 4, Name: 'Katherine Johnson' },
    { Id: 5, Name: 'Margaret Hamilton' }
];

export class PeopleApp extends App {
    Name = 'Blake';
    IsEnabled = true;
    MinimumLength = 2;
    People = samplePeople.map(person => ({ ...person }));
    SelectedPeople = [];
    Budget = 2500;
    ShowCounter = true;
    Lifecycle = 'Waiting for OnLoaded';
    LastError = '';
    HoverMessage = 'Move your pointer over the greeting.';
    LastCount = 0;
    Notes = '';
    SelectedId = '1';
    AliasText = 'Affinity';
    Groups = [{ Name: 'Languages', Items: ['JavaScript', 'C#'] }, { Name: 'Hosting', Items: ['HTML', 'Razor Pages'] }];
    #nextId = 6;

    get Greeting() { return 'Hello, ' + this.Name + '!'; }
    get Alias() { return this.AliasText; }
    set Alias(value) { this.AliasText = value.trim(); }

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => { this.Lifecycle = 'OnLoaded fired after children mounted'; });
        this.OnError.Subscribe((sender, args) => { this.LastError = args.Phase + ': ' + args.Error.message; });
    }

    Clear() { this.Name = ''; }
    ShowHint() { this.HoverMessage = '@mouseover fired'; }
    CounterChanged(count) { this.LastCount = count; }
    ToggleCounter() { this.ShowCounter = !this.ShowCounter; }
    Reverse() { this.People = [...this.People].reverse(); }
    Add() { this.People = [...this.People, { Id: this.#nextId++, Name: 'Person ' + this.#nextId }]; }
    Remove(person) { this.People = this.People.filter(item => item.Id !== person.Id); }
    Mutate() { this.People.push({ Id: this.#nextId++, Name: 'Added with Invalidate' }); this.Invalidate(); }
    Fail() { throw new Error('Example synchronous error'); }
    async FailAsync() { await Promise.resolve(); throw new Error('Example asynchronous error'); }
    Save() { this.Notes = 'Saved locally: ' + this.Name; }
}

export class TemplateApp extends App {
    Message = 'This app uses an HTML <template>.';
    Template = document.querySelector('#greeting-template');
}
