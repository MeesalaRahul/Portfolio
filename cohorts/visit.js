// Questions and quotations remain in this document only, independent of both model endpoints.
function visitAdvice(a) {
  if (a[0] === 'Yes')
    return [
      'Seek emergency care now',
      'Call your local emergency number for vomiting blood, black tarry stools or sudden confusion. Do not drive yourself or wait to finish these questions.',
    ]
  if (a[1] === 'Yes' || a[2] === 'Yes')
    return [
      'Seek urgent medical care today',
      'New yellowing of the eyes or skin and prolonged vomiting each need urgent assessment. Contact an urgent care service now.',
    ]
  if (a.slice(3, 6).includes('Yes'))
    return [
      'Arrange a medical appointment promptly',
      'Discuss the symptoms you reported, how long they have lasted and whether they are getting worse. Several conditions can cause these symptoms.',
    ]
  if (a.slice(6).includes('Yes'))
    return [
      'Discuss follow-up with your clinician',
      'Ask about appropriate monitoring for your medical history. Seek care promptly for new or changing symptoms.',
    ]
  return [
    'Discuss any concerns with your clinician',
    'These answers cannot rule out cancer or another illness. Mention any uncertain answers or symptoms, especially if they persist or get worse.',
  ]
}
function budget(values) {
  if (values.every((x) => x === '')) return null
  if (values.some((v) => !Number.isFinite(Number(v)) || Number(v) < 0 || Number(v) > 1e8))
    throw Error('Check the quoted amounts.')
  const [tests, care, other, insurance] = values.map((x) => Math.round(Number(x) * 100))
  if (values.slice(0, 3).every((v) => v === '')) return null
  return Math.max(0, tests + care + other - insurance) / 100
}
if (typeof module !== 'undefined') module.exports = { visitAdvice, budget }
if (typeof document !== 'undefined') {
  const by = (id) => document.getElementById(id)
  const prompts = [
    'Are you vomiting blood, passing black tarry stools or suddenly confused?',
    'Have your eyes or skin recently turned yellow?',
    'Have you been vomiting for longer than two days?',
    'Have you noticed a lump, swelling or persistent pain in the upper right abdomen?',
    'Have you lost weight without trying, lost your appetite or felt full unusually quickly?',
    'Have you experienced persistent tiredness or other symptoms that are getting worse?',
    'Have you been told you have chronic hepatitis B or C?',
    'Have you been diagnosed with cirrhosis or another chronic liver disease?',
  ]
  let step = 0,
    answers = Array(8).fill('')
  const base = by('warning').textContent
  const ranges = [
    [0, 3],
    [3, 6],
    [6, 8],
  ]
  function progress() {
    const n = answers.filter(Boolean).length
    by('progress').value = n
    by('answered').textContent = n + ' of 8 answered'
    const urgent = answers.slice(0, 3).includes('Yes')
    by('warning').textContent = urgent ? visitAdvice(answers).join('. ') : base
    by('warning').classList.toggle('immediate', urgent)
  }
  function draw(focus = true) {
    const [lo, hi] = ranges[step]
    by('stage').textContent = 'Step ' + (step + 1) + ' of 3'
    by('questionsTitle').textContent = ['Urgent symptoms', 'Other symptoms', 'Medical history'][
      step
    ]
    by('prev').hidden = step === 0
    by('continue').textContent = step === 2 ? 'View summary' : 'Continue'
    by('questions').replaceChildren()
    for (let i = lo; i < hi; i++) {
      const field = document.createElement('fieldset'),
        legend = document.createElement('legend')
      legend.textContent = prompts[i]
      field.append(legend)
      for (const option of ['Yes', 'No', 'Unsure']) {
        const label = document.createElement('label'),
          input = document.createElement('input')
        input.type = 'radio'
        input.name = 'q' + i
        input.value = option
        input.checked = answers[i] === option
        input.required = true
        input.onchange = () => {
          answers[i] = option
          progress()
        }
        label.append(input, option)
        field.append(label)
      }
      by('questions').append(field)
    }
    progress()
    if (focus) by('questionsTitle').focus()
  }
  function summary() {
    const [heading, advice] = visitAdvice(answers)
    by('nextAction').textContent = heading
    by('explanation').textContent = advice
    by('notes').replaceChildren()
    answers.forEach((answer, i) => {
      const item = document.createElement('li')
      item.textContent = prompts[i] + ' — ' + answer
      by('notes').append(item)
    })
    by('steps').hidden = true
    by('results').hidden = false
    by('nextAction').focus()
    by('warning').scrollIntoView({ block: 'start' })
  }
  by('visit').onsubmit = (e) => {
    e.preventDefault()
    if (step === 2) summary()
    else {
      step++
      draw()
    }
  }
  by('prev').onclick = () => {
    if (step > 0) {
      step--
      draw()
    }
  }
  function edit() {
    step = 0
    by('results').hidden = true
    by('steps').hidden = false
    draw()
  }
  by('edit').onclick = edit
  by('print').onclick = () => window.print()
  const defaultBalance = by('balance').textContent
  by('costs').onsubmit = (e) => e.preventDefault()
  by('costs').oninput = () => {
    if (!by('costs').checkValidity()) {
      by('balance').textContent = 'Use a nonnegative amount with up to two decimal places.'
      return
    }
    const amount = budget([...new FormData(by('costs')).values()])
    by('balance').textContent =
      amount === null
        ? defaultBalance
        : 'Estimated total · ' +
          new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount)
  }
  by('clear').onclick = () => {
    answers.fill('')
    by('notes').replaceChildren()
    by('nextAction').textContent = ''
    by('explanation').textContent = ''
    by('costs').reset()
    by('balance').textContent = defaultBalance
    edit()
  }
  draw(false)
}
