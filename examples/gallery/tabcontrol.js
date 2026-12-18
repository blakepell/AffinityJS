import { App } from '/src/affinity.js';

class TabsDemo extends App {
    // Source viewer
    Source = 'html';
    Copied = false;
    Snippets = {
        html: '<tab-control accent="#6d28d9" x-model="Selected">\n    <tab-item label="HTML">...</tab-item>\n    <tab-item label="JavaScript" accent="#eab308">...</tab-item>\n    <button slot="end" class="afx-tabs-action">Copy</button>\n</tab-control>',
        js: "class Demo extends App {\n    Selected = 'HTML';\n}\n\nnew Demo().Mount('#app');"
    };

    // Accents
    Accent = '#16a34a';
    WarningAccent = '#d97706';
    Bordered = true;
    HasErrors = true;

    // Status and split button
    QueryTab = 'query';
    Query = 'SELECT Name, Hometown FROM People WHERE Country = \'USA\'';
    Results = 'Run the query to see results.';
    Status = 'Ready';
    Running = false;
    History = [];
    RunItems = [{ Text: 'Run selection' }, { Text: 'Explain plan' }, '-', { Text: 'Run and export CSV' }];

    // Dynamic tabs
    Document = 'welcome';
    Documents = [{ Id: 1, Title: 'Notes' }];
    #next = 2;
    #copied;

    Copy() {
        navigator.clipboard?.writeText(this.Snippets[this.Source]).catch(() => {});
        this.Copied = true;
        clearTimeout(this.#copied);
        this.#copied = setTimeout(() => { this.Copied = false; }, 1500);
    }

    async Run(how) {
        this.Running = true;
        await new Promise(resolve => setTimeout(resolve, 700));
        const rows = 3 + Math.floor(Math.random() * 20);
        this.Running = false;
        this.Status = `${how}: ${rows} rows`;
        this.Results = `${how} returned ${rows} rows at ${new Date().toLocaleTimeString()}.`;
        this.History = [`${new Date().toLocaleTimeString()} · ${how} · ${rows} rows`, ...this.History];
        this.QueryTab = 'results';
    }

    Add() {
        const doc = { Id: this.#next++, Title: 'Untitled ' + (this.Documents.length + 1) };
        this.Documents = [...this.Documents, doc];
        this.Document = 'doc-' + doc.Id;
    }

    Close(doc) { this.Documents = this.Documents.filter(other => other !== doc); }
}

new TabsDemo().Mount('#app');
