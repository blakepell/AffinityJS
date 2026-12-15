import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const port = Number(process.env.PORT ?? 5173);

// The endpoint behind the multi-column combo box example: GET /api/people?q=text
// answers the people whose name, hometown, state or country contains the text.
async function searchPeople(text, response) {
    const people = JSON.parse(await readFile(path.join(root, 'examples/people.json'), 'utf8'));
    const needle = text.trim().toLowerCase();
    const matches = people.filter(person => [person.Name, person.Hometown, person.State, person.Country].some(value => value.toLowerCase().includes(needle)));
    // A short pause stands in for a database, so the example shows its loading state.
    await new Promise(resolve => setTimeout(resolve, 150));
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(matches.slice(0, 25)));
}

// The endpoint behind the data table example: GET /api/players?Name=text answers
// details about one player that are not in the table itself.
async function playerDetails(name, response) {
    const lines = (await readFile(path.join(root, 'examples/player-data.csv'), 'utf8')).split(/\r?\n/).filter(line => line.trim()).slice(1);
    const players = lines.map(line => { const [Name, Level, Class, Group] = line.split(','); return { Name, Level: Number(Level), Class, Group }; });
    const player = players.find(candidate => candidate.Name === name);
    await new Promise(resolve => setTimeout(resolve, 250));
    if (!player) {
        response.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ Message: 'Unknown player' }));
        return;
    }
    const group = players.filter(candidate => candidate.Group === player.Group);
    const details = {
        'Group members': group.length,
        'Rank in group': group.filter(candidate => candidate.Level > player.Level).length + 1,
        [`Other ${player.Class} players`]: players.filter(candidate => candidate.Class === player.Class).length - 1,
        'Levels to cap': 51 - player.Level,
        'Looked up': new Date().toLocaleTimeString()
    };
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(details));
}

createServer(async (request, response) => {
    try {
        const url = new URL(request.url, 'http://localhost');
        const pathname = decodeURIComponent(url.pathname);
        if (pathname === '/api/people') return await searchPeople(url.searchParams.get('q') ?? '', response);
        if (pathname === '/api/players') return await playerDetails(url.searchParams.get('Name') ?? '', response);
        let filename = path.resolve(root, '.' + (pathname === '/' ? '/examples/index.html' : pathname));
        const relative = path.relative(root, filename);
        if (relative.startsWith('..') || path.isAbsolute(relative) || relative.split(path.sep).some(part => part.startsWith('.')) || relative.includes('node_modules')) {
            response.writeHead(403).end('Forbidden');
            return;
        }
        if ((await stat(filename)).isDirectory()) filename = path.join(filename, 'index.html');
        const content = await readFile(filename);
        response.writeHead(200, { 'Content-Type': (mime[path.extname(filename)] ?? 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(content);
    } catch {
        response.writeHead(404).end('Not found');
    }
}).listen(port, '127.0.0.1', () => console.log(`AffinityJS examples: http://127.0.0.1:${port}`));
