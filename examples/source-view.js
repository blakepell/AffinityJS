// A deliberately small local source renderer: no CDN or runtime dependencies.
export const escapeHTML = text => String(text).replace(/[&<>"]/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

export function highlight(source, language = 'javascript') {
    const pattern = language === 'html' || language === 'cshtml'
        ? /<!--[\s\S]*?-->|<\/?[A-Za-z][^>]*>|\{\{[\s\S]*?\}\}/g
        : /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|from|export|class|extends|new|const|let|static|return|if|else|async|await|throw|this|super|get|set|true|false|null|undefined|void|public|private|using|namespace)\b|\b\d+(?:\.\d+)?\b/g;
    let result = '';
    let position = 0;
    for (const match of source.matchAll(pattern)) {
        result += escapeHTML(source.slice(position, match.index));
        const token = match[0];
        let type;
        if (/^(\/\/|\/\*|<!--)/.test(token)) type = 'comment';
        else if (token.startsWith('{{')) type = 'interpolation';
        else if (token.startsWith('<')) {
            result += token.split('\n').map(line => '<span class="tok-tag">' + escapeHTML(line).replace(
                /(&quot;[\s\S]*?&quot;|'[^']*')/g, '<span class="tok-string">$1</span>') + '</span>').join('\n');
            position = match.index + token.length;
            continue;
        } else if (/^["'`]/.test(token)) type = 'string';
        else if (/^\d/.test(token)) type = 'number';
        else type = 'keyword';
        // Close spans on every line so code line wrappers remain valid markup.
        result += token.split('\n').map(line => '<span class="tok-' + type + '">' + escapeHTML(line) + '</span>').join('\n');
        position = match.index + token.length;
    }
    return result + escapeHTML(source.slice(position));
}

export function renderCode(element, source, language) {
    // Highlight each line wrapper without changing the source used for copy/edit/run.
    const marked = highlight(source.trimEnd(), language);
    element.innerHTML = marked.split('\n').map(line => '<span class="code-line">' + (line || ' ') + '</span>').join('');
}

export const slug = text => text.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');

function inline(text) {
    let output = '';
    let cursor = 0;
    const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
    for (const match of text.matchAll(pattern)) {
        output += escapeHTML(text.slice(cursor, match.index));
        if (match[1]) output += '<code>' + escapeHTML(match[1]) + '</code>';
        else if (match[2]) output += '<strong>' + escapeHTML(match[2]) + '</strong>';
        else {
            const url = match[4];
            const safe = /^(https?:\/\/|\/|#|[.\w-]+(?:\/|$))/.test(url) && !url.includes(':') || /^https?:\/\//.test(url);
            // README anchors such as #events address sections of the reference view.
            const href = url.startsWith('#') ? '#docs/' + url.slice(1) : url;
            output += safe ? '<a href="' + escapeHTML(href) + '">' + escapeHTML(match[3]) + '</a>' : escapeHTML(match[3]);
        }
        cursor = match.index + match[0].length;
    }
    return output + escapeHTML(text.slice(cursor));
}

// README is the single reference source. Only a small Markdown subset is needed.
// Raw HTML is always escaped; fenced examples are displayed, never executed.
export function renderMarkdown(text, article, toc) {
    const lines = text.replace(/\r/g, '').split('\n');
    const html = [];
    const headings = [];
    for (let index = 0; index < lines.length;) {
        const line = lines[index];
        if (!line.trim()) { index++; continue; }
        if (line.startsWith('```')) {
            const language = line.slice(3).trim();
            const block = [];
            for (index++; index < lines.length && !lines[index].startsWith('```'); index++) block.push(lines[index]);
            index++;
            html.push('<pre><code>' + highlight(block.join('\n'), language) + '</code></pre>');
        } else if (/^#{1,3} /.test(line)) {
            const level = line.indexOf(' ');
            const title = line.slice(level + 1);
            const id = slug(title);
            html.push('<h' + level + ' id="' + id + '">' + inline(title) + '</h' + level + '>');
            if (level === 2 || title.startsWith('What x-key')) headings.push({ title, id });
            index++;
        } else if (line.startsWith('|') && /^\|[\s:|-]+\|$/.test(lines[index + 1] || '')) {
            const cells = row => row.slice(1, -1).split('|').map(cell => cell.trim());
            const header = cells(line);
            index += 2;
            const rows = [];
            while (index < lines.length && lines[index].startsWith('|')) rows.push(cells(lines[index++]));
            html.push('<div class="table-scroll"><table><thead><tr>' + header.map(cell => '<th>' + inline(cell) + '</th>').join('') +
                '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(cell => '<td>' + inline(cell) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
        } else if (/^[-*] /.test(line) || /^\d+\. /.test(line)) {
            const ordered = /^\d/.test(line);
            const rows = [];
            while (index < lines.length && (ordered ? /^\d+\. / : /^[-*] /).test(lines[index])) rows.push(lines[index++].replace(/^(?:[-*]|\d+\.) /, ''));
            const tag = ordered ? 'ol' : 'ul';
            html.push('<' + tag + '>' + rows.map(row => '<li>' + inline(row) + '</li>').join('') + '</' + tag + '>');
        } else {
            const paragraph = [line];
            for (index++; index < lines.length && lines[index].trim() && !/^(#|```|[-*] |\|)/.test(lines[index]); index++) paragraph.push(lines[index]);
            html.push('<p>' + inline(paragraph.join(' ')) + '</p>');
        }
    }
    article.innerHTML = html.join('\n');
    toc.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = 'ON THIS PAGE';
    toc.append(title);
    for (const heading of headings) {
        const link = document.createElement('a');
        link.href = '#docs/' + heading.id;
        link.textContent = heading.title;
        toc.append(link);
    }
}

