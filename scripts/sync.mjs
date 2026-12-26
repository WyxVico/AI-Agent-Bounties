import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const owner = 'WyxVico';
const repo = 'AI-Agent-Bounties';
const root = fileURLToPath(new URL('../', import.meta.url));
const curated = JSON.parse(readFileSync(new URL('../entries.json', import.meta.url)));
const groups = { Games: 'Games', 'Data-Tools': 'Data tools', Other: 'Other challenges' };
const base = 'https://github.com/' + owner + '/';
const safeName = /^[A-Za-z0-9_.-]{1,100}$/;
const api = 'https://api.github.com';
const encodePath = s => s.split('/').map(encodeURIComponent).join('/');
const bounty = slug => 'https://make.fun/bounty/' + slug;

export function slugFrom(value) {
  return value?.match(/^https:\/\/make\.fun\/bounty\/([a-z0-9][a-z0-9-]*)(?:\/?(?:[?#].*)?)$/i)?.[1] || null;
}

export function eligible(r) {
  return r.owner?.login === owner && r.private === false && r.visibility === 'public' &&
    !r.fork && !r.disabled && safeName.test(r.name) && !/^\.+$/.test(r.name) &&
    ![owner.toLowerCase(), repo.toLowerCase()].includes(r.name.toLowerCase()) &&
    (r.topics?.includes('makefun') || !!slugFrom(r.homepage));
}

export function classify(r, slug) {
  const hints = [slug, ...r.topics, r.name].join('-').toLowerCase();
  if (/(?:^|-)(?:games?|rpg|kart-racer|escape-room|spot-the-difference|open-world)(?:-|$)/.test(hints)) return 'Games';
  if (/(?:^|-)(?:dashboard|data|analytics|radar|visualization|defi)(?:-|$)/.test(hints)) return 'Data-Tools';
  return 'Other';
}

async function github(path, optional = false) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'WyxVico-bounty-index' };
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  const res = await fetch(api + path, { headers, redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (optional && (res.status === 404 || res.status === 409)) return null;
  if (!res.ok) throw new Error('GitHub ' + res.status + ' on ' + path);
  return res.json();
}

export function selectPreview(files, preferred) {
  const images = files.filter(f => f.type === 'blob' && f.mode !== '120000' &&
    /^(?:screenshots?|previews?|docs|images|assets)\/[\w ./-]+\.(?:png|jpe?g|webp)$/i.test(f.path) &&
    !f.path.split('/').includes('..') && f.size <= 6000000).map(f => f.path);
  return [preferred, ...images.filter(p => /^screenshots?\//i.test(p)).sort(),
    ...images.filter(p => /\/(?:cover|preview|screenshot|hero)\./i.test(p)).sort()]
    .find(p => images.includes(p)) || null;
}

async function describe(r) {
  const path = '/repos/' + owner + '/' + r.name;
  let slug = slugFrom(r.homepage);
  if (!slug) {
    const readme = await github(path + '/readme', true);
    const md = Buffer.from(readme?.content || '', 'base64').toString('utf8');
    slug = md.match(/https:\/\/make\.fun\/(?:bounty|badge)\/([a-z0-9-]+)(?=[/\s?#)]|\.svg)/i)?.[1] || null;
  }
  const tree = await github(path + '/git/trees/' + encodeURIComponent(r.default_branch) + '?recursive=1', true);
  const files = tree?.tree || [];
  const [group, title, summary, preferred] = Object.hasOwn(curated, r.name) ? curated[r.name] : [];
  const shot = selectPreview(files, preferred);
  const fallback = r.name.replace(/[-_]+/g,' ').replace(/\b\w/g, c => c.toUpperCase());
  return {
    name: r.name, title: title || fallback, group: group || classify(r, slug),
    summary: summary || '', date: r.created_at.slice(0,10), slug,
    image: shot ? 'https://raw.githubusercontent.com/' + owner + '/' + r.name + '/' +
      encodeURIComponent(r.default_branch) + '/' + encodePath(shot) : null
  };
}

function link(e) { return '[' + e.title + '](' + base + e.name + ')'; }
function badge(e) {
  return e.slug ? '[![Rank](https://make.fun/badge/' + e.slug + '/' + owner + '/' + e.name +
    '/rank.svg)](' + bounty(e.slug) + '/leaderboard)' : '—';
}

export function render(entries) {
  const pages = new Map();
  const sections = Object.keys(groups).filter(g => entries.some(e => e.group === g));
  let index = '# AI Agent Bounties\n\n' +
    'My [make.fun](https://make.fun) entries, with links to the original repositories and live ranks. ' +
    'AI agents built the browser games for individual bounty challenges.\n\n' +
    '**' + entries.length + ' projects** · ' + sections.map(g => '[' + groups[g] + '](#' +
      groups[g].toLowerCase().replaceAll(' ', '-') + ')').join(' · ') + ' · [How this updates](GUIDE.md)\n';
  for (const group of sections) {
    index += '\n## ' + groups[group] + '\n\n| Preview | Project | Rank |\n| --- | --- | --- |\n';
    for (const e of entries.filter(item => item.group === group)) {
      const dir = group + '/' + e.name;
      const view = e.image ? '<a href="' + base + e.name + '"><img src="' + e.image +
        '" alt="' + e.title + '" width="230"></a>' : '—';
      const task = e.slug ? '[Bounty](' + bounty(e.slug) + ')' : '';
      index += '| ' + view + ' | **' + link(e) + '**' + (e.summary ? '<br>' + e.summary : '') +
        '<br>[Details](' + dir + '/)' + (task ? ' · ' + task : '') + ' | ' + badge(e) + ' |\n';
      const detail = ['[All entries](../../README.md)', '# ' + e.title, e.summary,
        '[Source and instructions](' + base + e.name + ')' + (task ? ' · ' + task + ' · ' + badge(e) : ''),
        e.image ? '![' + e.title + '](' + e.image + ')' : '', 'Repository created ' + e.date + ' (UTC).'];
      pages.set(dir + '/README.md', detail.filter(Boolean).join('\n\n') + '\n');
    }
  }
  pages.set('README.md', index);
  pages.set('catalog.json', JSON.stringify(entries, null, 2) + '\n');
  return pages;
}

async function sync() {
  const projects = new Map();
  for (let page = 1; ; page++) {
    const repos = await github('/users/' + owner + '/repos?type=owner&sort=full_name&per_page=100&page=' + page);
    for (const r of repos.filter(eligible)) projects.set(r.id, r);
    if (repos.length < 100) break;
  }
  if (!projects.size) throw Error('Empty discovery result. Keeping the existing index.');
  const items = [];
  for (const r of projects.values()) items.push(await describe(r));
  items.sort((a,b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  for (const [file, body] of render(items)) {
    mkdirSync(resolve(root, file, '..'), {recursive: true});
    writeFileSync(resolve(root, file), body);
  }
  console.log(items.length + ' public entries, ' + items.filter(e=>e.image).length +
    ' previews, ' + items.filter(e=>e.slug).length + ' bounty links.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await sync();
