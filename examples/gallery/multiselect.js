import { App } from '/src/affinity.js';

const people = () => [
    { Id: 1, Name: 'Ada Lovelace' },
    { Id: 2, Name: 'Grace Hopper' },
    { Id: 3, Name: 'Katherine Johnson' },
    { Id: 4, Name: 'Margaret Hamilton' },
    { Id: 5, Name: 'Alan Turing' }
];

class TeamApp extends App {
    People = people();
    // bind="object" (the default): the selected item objects.
    Selected = [];
    // bind="value": only each item's Id.
    ReviewerIds = [2, 4];
    Message = 'No selection event yet.';

    Clear() { this.Selected = []; this.ReviewerIds = []; }
    // New objects, same Ids: both selections survive.
    Reload() { this.People = people(); this.Message = 'Reloaded people as new objects.'; }
    Changed(args) {
        this.Message = (args.Item ? args.Item.Name + (args.IsSelected ? ' added. ' : ' removed. ') : '') +
            args.Items.length + ' selected.';
    }
}
new TeamApp().Mount('#app');