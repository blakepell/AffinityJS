import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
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

createServer(async (request, response) => {
    try {
        const url = new URL(request.url, 'http://localhost');
        const pathname = decodeURIComponent(url.pathname);
        if (pathname === '/api/people') return await searchPeople(url.searchParams.get('q') ?? '', response);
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
