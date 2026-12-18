const $ = (id) => document.getElementById(id)
function theme(light) {
  document.documentElement.classList.toggle('light', light)
  $('theme').textContent = light ? 'Dark mode' : 'Light mode'
  try {
    localStorage.setItem('rahul-theme', light ? 'light' : 'dark')
  } catch {}
}
try {
  theme(localStorage.getItem('rahul-theme') === 'light')
} catch {}
$('theme').onclick = () => theme(!document.documentElement.classList.contains('light'))
function menu(open) {
  $('nav').classList.toggle('shown', open)
  $('menu').setAttribute('aria-expanded', String(open))
}
$('menu').onclick = () => menu(!$('nav').classList.contains('shown'))
$('nav').onclick = () => menu(false)
document.onkeydown = (e) => {
  if (e.key === 'Escape') menu(false)
}
for (const btn of document.querySelectorAll('[data-filter]'))
  btn.onclick = () => {
    document
      .querySelectorAll('[data-filter]')
      .forEach((el) => el.setAttribute('aria-pressed', String(btn === el)))
    document
      .querySelectorAll('[data-topic]')
      .forEach(
        (el) =>
          (el.hidden = btn.dataset.filter !== 'all' && btn.dataset.filter !== el.dataset.topic),
      )
  }
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText('rahulmeesala18@gmail.com')
    $('copy').textContent = 'Email copied'
  } catch {
    $('copy').textContent = 'Select the email to copy'
  }
  setTimeout(() => ($('copy').textContent = 'Copy email'), 2600)
}
