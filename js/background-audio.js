(() => {
  const script = document.currentScript
  const title = 'The Chamber of Celestial Peace'
  let track = document.querySelector('#background-audio')
  let generatedSpeaker
  // Content pages share this player even when they have no custom audio UI.
  if (!track) {
    const stylesheet = document.createElement('link')
    stylesheet.rel = 'stylesheet'
    stylesheet.href = new URL('background-audio.css?v=1', script.src).href
    document.head.append(stylesheet)

    track = document.createElement('audio')
    track.id = 'background-audio'
    for (const [filename, type] of [
      ['background-audio.webm', 'audio/webm; codecs=opus'],
      ['background-audio.mp3', 'audio/mpeg']
    ]) {
      const source = document.createElement('source')
      source.src = new URL(filename + '?v=celestial', script.src).href
      source.type = type
      track.append(source)
    }
    track.loop = true
    track.preload = 'none'

    generatedSpeaker = document.createElement('button')
    generatedSpeaker.id = 'page-sound'
    generatedSpeaker.className = 'page-sound'
    generatedSpeaker.type = 'button'
    generatedSpeaker.hidden = true
    generatedSpeaker.innerHTML = `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true">
      <path d="M3 9h4l5-4v14l-5-4H3Z"/>
      <path class="waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9.3 9.3 0 0 1 0 13"/>
      <path class="muted" d="m16 10 5 5m0-5-5 5"/>
    </svg>`

    const location = script.dataset.placement
    if (location === 'resume') {
      generatedSpeaker.classList.add('resume-sound')
      document.querySelector('.bar .download').before(generatedSpeaker)
    } else {
      generatedSpeaker.classList.add(location === 'physics' ? 'physics-sound' : 'diary-sound')
      document.body.append(generatedSpeaker)
    }

    const credit = document.createElement('div')
    credit.className = 'music-credit'
    credit.textContent = 'Music · ' + title
    document.body.append(track, credit)
  }
  const controls = document.querySelector('#sound-controls')
  const toggle = document.querySelector('#sound-toggle')
  const speaker = document.querySelector('#lab-sound') || generatedSpeaker
  const buttons = [toggle, speaker].filter(Boolean)
  const media = document.querySelector('#media')
  const preference = 'tahesin.music'
  const position = preference + '.celestial.position'
  let enabled = true, away = false, interrupted = false
  let savedPosition = null
  track.volume = .24

  function update() {
    const playing = !track.paused
    if (toggle) toggle.textContent = playing ? 'Sound on' : 'Sound off'
    const label = playing ? 'Pause background music' : 'Play background music'
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(playing))
      button.setAttribute('aria-label', label)
      button.title = label + ' · ' + title
    }
  }
  function play() {
    if (enabled && !away && !interrupted && track.paused && !track.error) {
      track.play().catch(update)
    }
  }
  // Keep the gesture fallback available if the browser blocked autoplay.
  function begin(event) {
    if (!track.paused || event.target.closest?.('#sound-controls, #lab-sound, #page-sound, video')) return
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return
    play()
  }
  function switchAudio() {
    enabled = track.paused
    try {
      localStorage.setItem(preference, enabled ? 'on' : 'off')
      if (!enabled) sessionStorage.removeItem(position)
    } catch {}
    if (enabled) play()
    else track.pause()
  }
  function restore() {
    away = false
    let saved = null
    try {
      enabled = localStorage.getItem(preference) !== 'off'
      saved = sessionStorage.getItem(position)
    } catch {}
    savedPosition = saved === null ? null : Number(saved) || 0
    if (enabled && savedPosition !== null) {
      track.preload = 'auto'
      if (track.readyState >= 1) track.currentTime = savedPosition
    }
    if (document.body.dataset.state !== 'idle') play()
    update()
  }
  addEventListener('pagehide', () => {
    away = true
    try {
      if (enabled && (!track.paused || interrupted || savedPosition !== null)) {
        sessionStorage.setItem(position, track.readyState >= 1 ? track.currentTime : savedPosition || 0)
      }
      else sessionStorage.removeItem(position)
    } catch {}
    track.pause()
  })
  addEventListener('pageshow', event => { if (event.persisted) restore() })

  // Preview films own the audio until closed or replaced by a still.
  if (media) new MutationObserver(() => {
    const film = !!media.querySelector('video')
    if (film === interrupted) return
    interrupted = film
    if (film) track.pause()
    else play()
  }).observe(media, {childList:true})

  if (track.error) return
  if (controls) controls.hidden = false
  if (speaker) speaker.hidden = false
  for (const button of buttons) button.addEventListener('click', switchAudio)
  track.addEventListener('play', update)
  track.addEventListener('pause', update)
  track.addEventListener('loadedmetadata', () => {
    if (enabled && savedPosition !== null && Number.isFinite(track.duration)) {
      track.currentTime = savedPosition % track.duration
    }
  })
  track.addEventListener('error', () => {
    if (controls) controls.hidden = true
    if (speaker) speaker.hidden = true
  })
  restore()
  document.addEventListener('click', begin)
  document.addEventListener('pointerup', begin)
  document.addEventListener('keydown', begin)
})()
