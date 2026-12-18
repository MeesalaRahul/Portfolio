'use strict'
const $ = (id) => document.getElementById(id)
const norm = (s) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const films = window.FILMS.map(([title, year, genres, cast, tags, v], id) => ({
  id,
  title,
  year,
  genres,
  cast,
  tags,
  v,
  key: title + '|' + year,
  norm: norm(title),
  actors: norm(cast.join(' ')),
}))
const lookup = new Map(films.map((f) => [f.key, f]))
const storage = 'film-shelf:watchlist:1'
let saved = new Set()
try {
  for (const k of JSON.parse(localStorage.getItem(storage) || '[]')) {
    const f = lookup.get(k) || films.find((x) => x.title === k)
    if (f) saved.add(f.key)
  }
} catch {}
let selected = films[0],
  list = false,
  limit = 10,
  results = [],
  visible = 6,
  recs = []
function el(tag, text, cls, click) {
  const node = document.createElement(tag)
  node.textContent = text
  if (cls) node.className = cls
  if (click) node.onclick = click
  return node
}
$('count').textContent = films.length.toLocaleString('en-US') + ' films · Local collection'
$('genre').add(new Option('All genres', ''))
for (const g of [...new Set(films.flatMap((f) => f.genres))].sort())
  $('genre').add(new Option(g, g))
function watch(f) {
  return el('button', saved.has(f.key) ? '✓ Saved · Remove' : '+ Watchlist', 'save', () => {
    if (saved.has(f.key)) saved.delete(f.key)
    else saved.add(f.key)
    try {
      localStorage.setItem(storage, JSON.stringify([...saved]))
    } catch {
      alert('Storage unavailable. Saves last until this page closes.')
    }
    render()
  })
}
function pick(f, fill = true) {
  selected = f
  list = false
  limit = 10
  $('genre').value = ''
  if (fill) $('search').value = f.title
  $('hits').replaceChildren()
  // Rank the query only, so adding titles does not create a quadratic matrix.
  const terms = Object.keys(f.v)
  recs = []
  for (const other of films) {
    if (other.id === f.id) continue
    let score = 0
    for (const term of terms) if (Object.hasOwn(other.v, term)) score += other.v[term] * f.v[term]
    if (score > 0)
      recs.push({
        f: other,
        score: Math.min(1, +score.toFixed(6)),
        gap: Math.abs(other.year - f.year),
      })
  }
  recs.sort((a, b) => b.score - a.score || a.gap - b.gap || a.f.id - b.f.id)
  render()
}
function feature() {
  const root = $('feature')
  root.replaceChildren()
  if (!selected) return
  const f = selected
  const info = el('div', '')
  info.append(
    el('div', 'Selected film', 'overline'),
    el('h2', f.title),
    el('p', [f.year, ...f.genres].join(' · ')),
    el('p', f.cast.length ? f.cast.join(', ') : f.tags.join(' · ')),
  )
  root.append(info, watch(f))
}
function render() {
  $('saved').textContent = 'Watchlist (' + saved.size + ')'
  $('discovery').hidden = list
  $('saved').classList.toggle('selected', list)
  $('explore').classList.toggle('selected', !list)
  feature()
  const g = $('genre').value
  const matches = (list ? [...saved].map((k) => ({ f: lookup.get(k) })) : recs).filter(
    ({ f }) => !g || f.genres.includes(g),
  )
  $('heading').textContent = list
    ? 'Your watchlist'
    : selected
      ? 'More like ' + selected.title
      : 'Recommendations'
  const root = $('shelf')
  root.replaceChildren()
  if (!matches.length)
    root.append(
      el(
        'p',
        g
          ? 'No matches here. Choose another genre.'
          : list
            ? 'Save a movie from Discover.'
            : 'Try another title or actor.',
      ),
    )
  for (const { f, score } of matches.slice(0, limit)) {
    const card = el('article', ''),
      poster = el('div', '', 'poster')
    const hue = (f.id * 83 + 210) % 360
    poster.style.setProperty('--a', 'hsl(' + hue + ' 65% 26%)')
    poster.style.setProperty('--b', 'hsl(' + ((hue + 59) % 360) + ' 64% 55%)')
    const detail = el('div', '')
    detail.append(el('h3', f.title), el('small', f.year + ' · ' + f.genres[0]))
    poster.append(el('span', list ? 'Saved' : Math.round(score * 100) + '% match', 'score'), detail)
    const shared = list ? f.genres : Object.keys(f.v).filter((t) => Object.hasOwn(selected.v, t))
    card.append(
      poster,
      el('p', (list ? '' : 'Shared · ') + shared.slice(0, 4).join(', ')),
      watch(f),
      el('button', 'Find similar', 'find', () => {
        pick(f)
        window.scrollTo(0, 0)
      }),
    )
    root.append(card)
  }
  $('more').hidden = limit >= matches.length
}
function showHits() {
  const root = $('hits')
  root.replaceChildren()
  if (!results.length) {
    root.append(el('p', 'No matching movies. Check the spelling or search for part of a title.'))
    return
  }
  root.append(el('small', results.length.toLocaleString() + ' matches · Select a film'))
  for (const f of results.slice(0, visible)) {
    const b = el('button', f.title + ' (' + f.year + ')', 'hit', () => pick(f))
    b.append(el('small', f.genres[0]))
    root.append(b)
  }
  if (visible < results.length)
    root.append(
      el('button', 'More results', 'find', () => {
        visible += 12
        showHits()
      }),
    )
}
function search() {
  const q = norm($('search').value)
  if (!q) {
    results = []
    pick(films[0], false)
    return
  }
  visible = 6
  const rank = (f) => (f.norm === q ? 0 : f.norm.startsWith(q) ? 1 : f.norm.includes(q) ? 2 : 3)
  results = films.filter(
    (f) => f.norm.includes(q) || (f.norm + f.year).includes(q) || f.actors.includes(q),
  )
  results.sort((a, b) => rank(a) - rank(b) || b.year - a.year || a.title.length - b.title.length)
  if (results.length) pick(results[0], false)
  else {
    selected = null
    recs = []
    render()
  }
  if (results.length !== 1 || results[0].norm !== q) showHits()
}
$('search').oninput = search
$('search').onkeydown = (e) => {
  if (e.key === 'Enter' && results.length) pick(results[0])
  if (e.key === 'Escape') $('hits').replaceChildren()
}
$('more').onclick = () => {
  limit += 10
  render()
}
$('random').onclick = () => pick(films[Math.floor(Math.random() * films.length)])
$('genre').onchange = () => {
  limit = 10
  render()
}
$('explore').onclick = () => {
  list = false
  limit = 10
  $('genre').value = ''
  render()
}
$('saved').onclick = () => {
  list = true
  limit = 10
  $('genre').value = ''
  render()
}
pick(selected, false)
