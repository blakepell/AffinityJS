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

// 5,000 orders that live on a pretend server: the table only ever holds one page of them.
const statuses = ['Open', 'Shipped', 'Delivered', 'Returned'];
const customers = ['Avery', 'Blake', 'Casey', 'Devon', 'Emery', 'Finley', 'Harper', 'Jordan', 'Morgan', 'Quinn'];
const orders = Array.from({ length: 5000 }, (_, index) => ({
    Id: index + 1, Customer: customers[(index * 7) % customers.length] + ' ' + (index % 97), Status: statuses[index % statuses.length], Total: ((index * 37) % 1000) + 0.99
}));

class ServerTable extends App {
    Columns = ['Id', 'Customer', 'Status', 'Total'];
    Headers = ['Order', 'Customer', 'Status', 'Total'];
    Requests = [];

    // The table's source: what a fetch to a server would answer, after a delay.
    Load = async ({ Page, PageSize, Sort, Direction, Filter, Signal }) => {
        this.Requests = [`page ${Page}, sort ${Sort ?? '-'} ${Direction ?? ''}, filter "${Filter}"`, ...this.Requests].slice(0, 6);
        await new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, 300);
            Signal.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); });
        });
        const needle = Filter.toLowerCase();
        let rows = needle ? orders.filter(order => (order.Customer + ' ' + order.Status).toLowerCase().includes(needle)) : orders;
        if (Sort) {
            const sign = Direction === 'desc' ? -1 : 1;
            rows = [...rows].sort((a, b) => (a[Sort] < b[Sort] ? -1 : a[Sort] > b[Sort] ? 1 : 0) * sign);
        }
        return { Entries: rows.slice((Page - 1) * PageSize, Page * PageSize), Total: rows.length };
    };

    Log(name, text) { this.Requests = [name + ': ' + text, ...this.Requests].slice(0, 6); }
}
new ServerTable().Mount('#server');
