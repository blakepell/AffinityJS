import { App, gravatarHash } from '/src/affinity.js';

// <gravatar-image> is built in. Importing affinity.js registers it.
class AvatarApp extends App {
    People = [
        { Name: 'Blake Pell', Email: 'blakepell@hotmail.com' },
        { Name: 'Blake Pell', Email: 'blakepell@gmail.com' },
        { Name: 'B. Pell', Email: 'bpell@indiana.edu', Disabled: true },
        { Name: 'D. Barrett', Email: 'dbbarret@iu.edu', Account: 'ADS\\dbbarret' }
    ];
    Custom = '';
    AddError = '';
    Size = 80;
    Fallback = 'identicon';
    Rounded = true;
    ShowDetails = true;
    Position = 'right';

    // Replacing the array (rather than pushing) refreshes the x-for list.
    Add() {
        const email = this.Custom.trim();
        if (!email) return;
        if (!/^\S+@\S+\.\S+$/.test(email)) { this.AddError = 'Enter a complete email address.'; return; }
        if (this.People.some(person => person.Email.toLowerCase() === email.toLowerCase())) { this.AddError = 'That address is already in the list.'; return; }
        this.People = [...this.People, { Name: '', Email: email }];
        this.Custom = '';
        this.AddError = '';
        this.LookUpName(email);
    }

    // Gravatar publishes a public profile per address (looked up by hash, not by email).
    // Addresses without a profile simply keep showing the email.
    async LookUpName(email) {
        try {
            const response = await fetch('https://api.gravatar.com/v3/profiles/' + await gravatarHash(email));
            if (!response.ok) return;
            const name = (await response.json()).display_name;
            if (name) this.People = this.People.map(person => person.Email === email ? { ...person, Name: name } : person);
        } catch { /* offline or blocked: no name */ }
    }
}
new AvatarApp().Mount('#app');
