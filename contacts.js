const button = document.querySelector('#revealContacts')
const panel = document.querySelector('#contactDetails')
const status = panel.querySelector('[role=status]')
const challenge = document.querySelector('#challenge')
const links = document.querySelector('#directLinks')
const tr = (ru, en) => document.documentElement.lang === 'ru' ? ru : en
const originalLabel = button.innerHTML
let current, widget

function reset() {
  current?.abort()
  current = undefined
  if (widget != null) window.turnstile.remove(widget)
  widget = undefined
  challenge.replaceChildren()
  links.replaceChildren()
  status.textContent = ''
  panel.hidden = true
  button.setAttribute('aria-expanded', 'false')
  button.innerHTML = originalLabel
}

function loadWidget() {
  if (window.turnstile) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload = resolve
    script.onerror = () => { script.remove(); reject() }
    document.head.append(script)
  })
}

async function reveal() {
  if (current) return reset()
  const request = current = new AbortController()
  panel.hidden = false
  button.setAttribute('aria-expanded', 'true')
  button.textContent = tr('Скрыть контакты', 'Hide contacts')
  status.textContent = tr('Проверка Cloudflare…', 'Checking with Cloudflare…')
  function fail() {
    if (request !== current) return
    reset()
    panel.hidden = false
    status.textContent = tr('Проверка не прошла. Попробуйте ещё раз или напишите в чат.',
      'Verification failed. Try again or use the chat.')
  }
  async function verify(token) {
    if (request !== current) return
    try {
      const response = await fetch('https://plnv-live.plnv-studio.workers.dev/contacts', {
        method: 'POST', body: token, credentials: 'omit', cache: 'no-store',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)])
      })
      if (!response.ok) return fail()
      const {phone, email, telegram} = await response.json()
      if (request !== current) return
      if (!/^\+\d{7,15}$/.test(phone) || !/^[\w.+-]+@[\w.-]+$/.test(email)
          || !/^\w{5,32}$/.test(telegram)) return fail()
      window.turnstile.remove(widget)
      widget = undefined
      status.textContent = tr('Контакты', 'Contacts')
      for (const [label, href] of [[phone, 'tel:' + phone], [email, 'mailto:' + email],
        ['Telegram · @' + telegram, 'https://t.me/' + telegram]]) {
        const link = document.createElement('a')
        link.href = href
        link.textContent = label
        link.rel = 'noreferrer'
        links.append(link)
      }
    } catch { fail() }
  }
  try {
    await loadWidget()
    if (request !== current) return
    widget = window.turnstile.render(challenge, {
      sitekey: '0x4AAAAAAHI_lnk6vhxT5CWq', action: 'portfolio_contacts',
      language: document.documentElement.lang, size: challenge.clientWidth < 300 ? 'compact' : 'normal',
      callback: verify, retry: 'never', 'error-callback': fail, 'timeout-callback': fail
    })
  } catch { fail() }
}

button.addEventListener('click', reveal)
window.addEventListener('pagehide', reset)
