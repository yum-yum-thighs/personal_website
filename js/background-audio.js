(() => {
  const track = document.querySelector('#background-audio')
  const controls = document.querySelector('#sound-controls')
  const toggle = document.querySelector('#sound-toggle')
  const speaker = document.querySelector('#lab-sound')
  const preference = 'tahesin.music'
  let enabled = true
  try { enabled = localStorage.getItem(preference) !== 'off' } catch {}
  track.volume = .24

  function update() {
    const playing = !track.paused
    toggle.textContent = playing ? 'Sound on' : 'Sound off'
    for (const button of [toggle, speaker]) {
      const label = playing ? 'Pause background music' : 'Play background music'
      button.setAttribute('aria-pressed', String(playing))
      button.setAttribute('aria-label', label)
      button.title = label + ' · Forgotten Dawn'
    }
  }
  function play() {
    track.play().catch(update)
  }
  function stopWaiting() {
    document.removeEventListener('click', begin)
    document.removeEventListener('keydown', begin)
  }
  function begin(event) {
    if (event.target.closest?.('#sound-controls, #lab-sound')) return
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return
    stopWaiting()
    if (enabled && track.paused) play()
  }
  function switchAudio() {
    stopWaiting()
    enabled = track.paused
    try { localStorage.setItem(preference, enabled ? 'on' : 'off') } catch {}
    if (enabled) play()
    else track.pause()
  }

  if (track.error) return
  controls.hidden = speaker.hidden = false
  for (const button of [toggle, speaker]) button.addEventListener('click', switchAudio)
  track.addEventListener('play', update)
  track.addEventListener('pause', update)
  track.addEventListener('error', () => {
    stopWaiting()
    controls.hidden = speaker.hidden = true
  })
  update()
  document.addEventListener('click', begin)
  document.addEventListener('keydown', begin)
})()
