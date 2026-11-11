import { App } from '/src/affinity.js';

class PageApp extends App {
    Name = '';
    Clear() { this.Name = ''; }
}
const root = document.querySelector('#app');
new PageApp().Mount(root, JSON.parse(root.dataset.initialState));

// In Index.cshtml, let Razor HTML-encode the JSON:
// <section id="app" data-initial-state="@JsonSerializer.Serialize(Model.InitialState)">
//
// Use x-on:click in Razor, or escape @click as @@click.
// State injection is demonstrated here in the browser.
// Run the included .NET project for actual Razor rendering and form POST:
// dotnet run --project examples/RazorDemo --urls http://127.0.0.1:5180

