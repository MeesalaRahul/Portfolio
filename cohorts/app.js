const $ = (id) => document.getElementById(id)
const names = ['Access index', 'Screening index', 'Unit cost index', 'Service use index']
function predict(model, x) {
  let value = 0
  for (const tree of model.trees) {
    let n = tree[0]
    while (n[0] >= 0) n = tree[x[n[0]] <= n[1] ? n[2] : n[3]]
    value += n[4]
  }
  return value / model.trees.length
}
function setup(data) {
  if (!data.synthetic) throw Error('Wrong dataset')
  $('knobs').innerHTML = names
    .map(
      (n, i) =>
        '<label>' +
        n +
        '<output id="v' +
        i +
        '">50</output><input type="range" min="0" max="100" value="50" id="k' +
        i +
        '"></label>',
    )
    .join('')
  function update() {
    const x = names.map((n, i) => Number($('k' + i).value))
    x.forEach((v, i) => ($('v' + i).value = v))
    $('survival').textContent = predict(data.models.survival, x).toFixed(1) + '%'
    $('cost').textContent = Math.round(predict(data.models.cost, x)).toLocaleString('en-IN')
  }
  function chart() {
    const m = data.models[$('model').value],
      max = Math.ceil(Math.max(...m.pairs.flat()) / 10) * 10
    $('metrics').textContent =
      'R² ' + m.r2 + '   ·   MAE ' + m.mae + '   ·   ' + data.test + ' synthetic test cohorts'
    const points = m.pairs
      .map(
        ([actual, pred]) =>
          '<circle cx="' +
          (46 + (actual * 336) / max) +
          '" cy="' +
          (197 - (pred * 184) / max) +
          '" r="2.45" fill="#008b79" fill-opacity=".5"><title>Simulated ' +
          actual +
          ' / model ' +
          pred +
          '</title></circle>',
      )
      .join('')
    $('plot').innerHTML =
      '<svg viewBox="0 0 405 235" role="img" aria-label="Predictions versus synthetic targets"><path d="M46 13V197H382" fill="none" stroke="#72948e"/><path d="M46 197L382 13" stroke="#d06d32" stroke-dasharray="4 3"/>' +
      points +
      '<g font-size="14" fill="#294f50"><text x="173" y="225">Simulated value</text><text transform="translate(23 155) rotate(-90)">Model output</text><text x="31" y="211">0</text><text x="376" y="214" text-anchor="end">' +
      max +
      '</text></g></svg>'
    $('bars').innerHTML = m.importance
      .map(
        (v, i) =>
          '<div>' +
          names[i] +
          '<meter min="0" max="1" value="' +
          v +
          '"></meter><b>' +
          (v * 100).toFixed(1) +
          '%</b></div>',
      )
      .join('')
  }
  $('model').onchange = chart
  document.querySelector('#workspace form').oninput = update
  document.querySelector('#workspace form').onreset = () => setTimeout(update)
  update()
  chart()
  $('status').textContent = ''
  $('workspace').hidden = false
}
async function start() {
  // The assembled portfolio can be opened offline without making a file:// fetch.
  const embedded = $('model-data')
  const data = embedded
    ? JSON.parse(embedded.textContent)
    : await (await fetch('./model.json')).json()
  setup(data)
}
start().catch(() => {
  $('status').textContent = 'Could not load the model. Serve web/ over HTTP and check model.json.'
})
