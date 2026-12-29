(() => {
  const track = document.querySelector('#background-audio')
  const controls = document.querySelector('#sound-controls')
  const toggle = document.querySelector('#sound-toggle')
  const speaker = document.querySelector('#lab-sound')
  const buttons = [toggle, speaker].filter(Boolean)
  const media = document.querySelector('#media')
  const preference = 'tahesin.music'
  const position = preference + '.position'
  let enabled = true, away = false, interrupted = false
  track.volume = .24

  function update() {
    const playing = !track.paused
    if (toggle) toggle.textContent = playing ? 'Sound on' : 'Sound off'
    const label = playing ? 'Pause background music' : 'Play background music'
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(playing))
      button.setAttribute('aria-label', label)
      button.title = label + ' · Forgotten Dawn'
    }
  }
  function play() {
    if (enabled && !away && !interrupted && track.paused && !track.error) {
      track.play().catch(update)
    }
  }
  // Keep the gesture fallback available if the browser blocked autoplay.
  function begin(event) {
    if (!track.paused || event.target.closest?.('#sound-controls, #lab-sound, video')) return
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return
    play()
  }
  function switchAudio() {
    enabled = track.paused
    try { localStorage.setItem(preference, enabled ? 'on' : 'off') } catch {}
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
    if (enabled && saved !== null) {
      track.currentTime = Number(saved) || 0
      if (document.body.dataset.state !== 'idle') play()
    }
    update()
  }
  addEventListener('pagehide', () => {
    away = true
    try {
      if (enabled && (!track.paused || interrupted)) sessionStorage.setItem(position, track.currentTime)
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
  speaker.hidden = false
  for (const button of buttons) button.addEventListener('click', switchAudio)
  track.addEventListener('play', update)
  track.addEventListener('pause', update)
  track.addEventListener('error', () => {
    if (controls) controls.hidden = true
    speaker.hidden = true
  })
  restore()
  document.addEventListener('click', begin)
  document.addEventListener('pointerup', begin)
  document.addEventListener('keydown', begin)
})()
