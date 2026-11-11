import { App } from '/src/affinity.js';

// The first CSV row is the heading; every later row is one player.
function parseCsv(text) {
    const [header, ...lines] = text.split(/\r?\n/).filter(line => line.trim());
    const columns = header.split(',');
    const rows = lines.map(line => {
        const cells = line.split(',');
        return Object.fromEntries(columns.map((name, index) => [name, cells[index]]));
    });
    return { columns, rows };
}

const { columns, rows } = parseCsv(await (await fetch('/examples/player-data.csv')).text());

class PlayerGrid extends App {
    // CHAR_NAME becomes "Char Name".
    Columns = columns.map(name => name.toLowerCase().replace(/(^|_)(\w)/g, (_, gap, letter) => (gap && ' ') + letter.toUpperCase()));
    // Search is lower-cased once here, so a keystroke is one includes() per row.
    Players = rows.map((row, index) => ({
        Id: index,
        Name: row[columns[0]],
        Level: Number(row[columns[1]]),
        Class: row[columns[2]],
        Group: row[columns[3]],
        Search: (row[columns[0]] + ' ' + row[columns[2]] + ' ' + row[columns[3]]).toLowerCase()
    }));
    Needle = '';
    Count = rows.length;
    Elapsed = 'ready';
    QueryText = '';

    get Query() { return this.QueryText; }
    set Query(value) {
        const start = performance.now();
        this.QueryText = value;
        this.Needle = value.trim().toLowerCase();
        this.Count = this.Needle ? this.Players.filter(player => player.Search.includes(this.Needle)).length : this.Players.length;
        // Updates are batched into a microtask. Queue the measurement after it.
        this.Invalidate();
        queueMicrotask(() => { this.Elapsed = (performance.now() - start).toFixed(1) + ' ms'; });
    }
}
new PlayerGrid().Mount('#app');
