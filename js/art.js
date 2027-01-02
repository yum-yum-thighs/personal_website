(async () => {
  const get = id => document.getElementById(id)
  const viewer = get('viewer'), media = get('media'), download = get('download')
  const gallery = get('gallery'), gravity = get('gravity')
  const filters=get('filters'),formats=get('media-filters')
  let current, playground, kind="all", gesture, zoomed=false, galleryY=0
  let files = window.localArt?.['./gallery.json'] || []
  if(location.protocol !== 'file:'){
    try {
      const response = await fetch('gallery.json',{cache:'no-cache'})
      if(response.ok) files = await response.json()
    } catch { /* Offline fallback */ }
  }
  const sites=(window.artWebsites||[]).filter(site=>site.title && /^https?:\/\//i.test(site.url))
    .map(site=>({...site,type:'website'}))
  // Keep external videos out of the local viewer's playback and download sequence.
  const reel={
    title:'Mother Mary · Video & editing',
    url:'https://www.instagram.com/share/F4xAXCjIJ',
    type:'video', category:'digital', platform:'Instagram',
    poster:'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
      <g fill="none" stroke-width="2.5" stroke-linejoin="round">
        <rect x="55" y="25" width="50" height="50" rx="12" stroke="cyan"/>
        <path d="M56 40h48M69 25l8 15m8-15 8 15" stroke="magenta"/>
        <path d="M74 49v17l15-8.5z" stroke="white"/>
      </g>
    </svg>`)
  }
  const digitalWork=[reel,...files]
  const title = file => file.title || file.name.replace(/\.[^.]+$/,'').replace(/_?(\d+)$/,' $1')
  let category='all'
  function mode(orbit){
    if(orbit&&!gallery.hidden)galleryY=window.scrollY
    gallery.hidden=orbit
    gravity.hidden=!orbit
    if(orbit){
      get('tools').append(filters)
      playground ||= createPlayground([...digitalWork,...sites],preview)
      playground.show()
    }else{
      formats.before(filters)
      window.scrollTo(0,galleryY)
    }
  }
  get('gallery-mode').onclick=()=>{mode(false);get('orbit-mode').focus({preventScroll:true})}
  get('orbit-mode').onclick=()=>{mode(true);get('gallery-mode').focus()}
  function preview(file){
    if(file.url){
      window.open(file.url,'_blank','noopener,noreferrer')
      return
    }
    current=files.indexOf(file)
    setZoom(false)
    const video=file.type==='video'
    const el=document.createElement(video?'video':'img')
    get('zoom').hidden=video
    if(video){
      el.controls=true
      el.playsInline=true
      if(file.poster)el.poster=file.poster
    }else{
      el.decoding='async'
      el.alt=title(file)
      el.draggable=false
      if(file.width&&file.height)el.style.aspectRatio=file.width+'/'+file.height
      el.onerror=()=>{
        if(el.getAttribute('src')!==file.web){
          el.src=file.web
        }else el.alt=title(file)+' · Preview unavailable'
      }
    }
    el.src=file.web
    download.href=file.highRes||file.web
    download.download=file.name
    get('art-title').textContent=title(file)
    media.querySelector('video')?.pause()
    media.replaceChildren(el)
    media.scrollTo(0,0)
    if(!viewer.open)viewer.showModal()
    if(video)el.play().catch(()=>{})
  }
  function setZoom(value){
    zoomed=value
    media.classList.toggle('zoomed',zoomed)
    get('zoom').textContent=zoomed?'Fit':'Zoom +'
    get('zoom').setAttribute('aria-pressed',String(zoomed))
    if(zoomed){
      const image=media.querySelector('img')
      if(!image)return
      const file=files[current]
      const width=media.clientWidth,height=media.clientHeight
      const ratio=file.width/file.height||image.naturalWidth/image.naturalHeight||1
      image.style.width=2*Math.min(width,height*ratio)+'px'
      image.src=file.highRes||file.web
      media.scrollLeft=(media.scrollWidth-media.clientWidth)/2
      media.scrollTop=(media.scrollHeight-media.clientHeight)/2
    }else media.querySelector('img')?.style.removeProperty('width')
  }
  get('zoom').onclick=()=>setZoom(!zoomed)
  viewer.onclick=e=>{
    if(e.target===viewer || e.target.closest('#close'))viewer.close()
  }
  viewer.onclose=()=>{
    media.querySelector('video')?.pause()
    media.replaceChildren()
    gesture=null
  }
  function step(direction){
    const subset=files.filter(f=>kind==='all'||f.type===kind)
    if(!gallery.hidden&&subset.length){
      preview(subset[(subset.indexOf(files[current])+direction+subset.length)%subset.length])
    }else preview(files[(current+direction+files.length)%files.length])
  }
  media.onpointerdown=e=>{
    if(!e.target.matches('img')||!e.isPrimary||e.button!==0)return
    e.preventDefault()
    media.setPointerCapture(e.pointerId)
    gesture={x:e.clientX,y:e.clientY,left:media.scrollLeft,top:media.scrollTop}
  }
  media.onpointermove=e=>{
    if(!gesture||!media.hasPointerCapture(e.pointerId)||!zoomed)return
    media.scrollLeft=gesture.left+gesture.x-e.clientX
    media.scrollTop=gesture.top+gesture.y-e.clientY
  }
  media.onpointerup=e=>{
    if(!gesture||!e.isPrimary)return
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
    gesture=null
    if(Math.hypot(dx,dy)<7){
      if(zoomed)setZoom(false)
      else viewer.close()
    }else if(!zoomed&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))step(dx<0?1:-1)
  }
  media.onpointercancel=media.onlostpointercapture=()=>{gesture=null}
  function filterGallery(){
    const digital=category==='digital'
    const projects=category!=='all'&&!digital
    formats.hidden=!digital
    for(const option of formats.children)option.setAttribute('aria-pressed',String(option.dataset.kind===kind))
    for(const tile of get('grid').children)tile.hidden=kind!=='all'&&tile.dataset.kind!==kind
    get('grid').hidden=projects
    gallery.querySelector('h2').hidden=category!=='all'
    gallery.querySelector('.web-links').hidden=digital
    for(const link of gallery.querySelectorAll('.web-links a'))link.hidden=projects&&link.dataset.category!==category
  }
  for(const button of formats.children)button.onclick=()=>{
    kind=button.dataset.kind
    filterGallery()
  }
  for(const button of filters.children)button.onclick=()=>{
    category=button.dataset.category
    kind='all'
    for(const option of filters.children)option.setAttribute('aria-pressed',String(option===button))
    get('guide').textContent=category==='game'||category==='website'
      ? 'Drag into orbit · Tap to open' : 'Drag into orbit · Tap to preview'
    filterGallery()
    playground.filter(category)
  }
  get('previous').onclick=()=>step(-1)
  get('following').onclick=()=>step(1)
  viewer.onkeydown=e=>{
    if(e.target.matches('video'))return
    if(!zoomed&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      step(e.key==='ArrowLeft'?-1:1)
    }
  }
  get('add-orbit').onclick=()=>{
    viewer.close()
    mode(true)
    playground.add(digitalWork.indexOf(files[current]))
    get('gallery-mode').focus({preventScroll:true})
    window.scrollTo({top:0,behavior:'instant'})
  }
  for(const file of digitalWork){
    const tile=document.createElement('button')
    if(file.url)tile.setAttribute('aria-label','Open '+title(file)+' on '+file.platform+' in a new tab')
    tile.dataset.kind=file.type
    const aspect=file.width/file.height||1.6
    tile.style.setProperty('--aspect',aspect)
    const image=new Image()
    image.alt=''
    image.loading='lazy'
    image.decoding='async'
    image.src=file.poster||file.thumbnail||file.web
    const caption=document.createElement('span')
    caption.textContent=title(file)
    const label=document.createElement('small')
    label.textContent=file.platform?file.platform+' ↗':file.type==='video'?'▷ Film':file.width+' × '+file.height
    tile.append(image,caption,label)
    tile.onclick=()=>preview(file)
    get('grid').append(tile)
  }
  for(const site of sites){
    const link=document.createElement('a')
    link.dataset.category=site.category
    link.href=site.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    const icon=new Image()
    icon.src=site.icon
    icon.alt=''
    link.append(icon,site.title+' ↗︎')
    document.querySelector('.web-links').append(link)
  }
  mode(true)
})()
