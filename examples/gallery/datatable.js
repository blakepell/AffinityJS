import { App } from '/src/affinity.js';

// The first CSV row is the heading; every later row is one player.
function parseCsv(text) {
    const [header, ...lines] = text.split(/\r?\n/).filter(line => line.trim());
    const columns = header.split(',');
    return lines.map(line => {
        const cells = line.split(',');
        return Object.fromEntries(columns.map((name, index) => [name, cells[index]]));
    });
}

const rows = parseCsv(await (await fetch('/examples/player-data.csv')).text());
const players = () => rows.map(row => ({ Name: row.CHAR_NAME, Level: Number(row.LEVEL), Class: row.CLASS_NAME, Group: row.GROUP_NAME }));

class PlayerTable extends App {
    Players = players();
    // The properties to show, and the heading for each.
    Columns = ['Name', 'Level', 'Class', 'Group'];
    Headers = ['Character', 'Level', 'Class', 'Group'];
    PageSize = '10';
    RowHover = true;
    HideNoResults = false;
    Events = [];

    // Receives a copy of each row as its page is displayed; the Players array is not changed.
    ProcessRow(row) {
        if (row.Level === 51) row.Level = '51 ★';
    }

    Log(name, text) { this.Events = [name + ': ' + text, ...this.Events].slice(0, 6); }
    Reload() { this.Players = players(); }
    Empty() { this.Players = []; }
}
new PlayerTable().Mount('#app');
