(() => {
  const $ = s => document.querySelector(s)
  const canvas = $('canvas'), ctx = canvas.getContext('2d')
  const start = $('#start'), nav = $('nav')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const tau = Math.PI * 2, {sin, cos, random, exp} = Math
  const clamp = x => Math.min(1, Math.max(0, x))
  const ease = x => clamp(x)**2 * (3 - 2*clamp(x))
  let w,h,scale,ratio,frame,epoch,state

  function glow(c,x,y,r,color,power=1,aspect=1) {
    c.save()
    c.translate(x,y)
    c.scale(r,r*aspect)
    const light=c.createRadialGradient(0,0,0,0,0,1)
    for(const [at,a] of [[0,1],[.09,.65],[.32,.21],[.65,.043],[1,0]])
      light.addColorStop(at,'rgba('+color+','+a*power+')')
    c.fillStyle=light
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  function star(x,y,r) {
    glow(ctx,x,y,r*18,'255,116,22',.65)
    glow(ctx,x,y,r*33,'255,169,73',.8,.012)
    glow(ctx,x,y,r*5,'255,191,94')
    glow(ctx,x,y,r*2,'255,249,211')
    ctx.fillStyle='#fffef5'
    ctx.beginPath()
    ctx.arc(x,y,r*.62,0,tau)
    ctx.fill()
  }

  // Reuse pre-rendered light falloffs across the particle field.
  const lights=['255,147,44','82,178,255','255,225,161','160,225,255'].map(color=>{
    const sprite=document.createElement('canvas')
    sprite.width=sprite.height=64
    const c=sprite.getContext('2d')
    glow(c,32,32,32,color)
    glow(c,32,32,9,'255,250,240')
    return sprite
  })
  function spark(x,y,r,type,opacity=1) {
    ctx.globalAlpha=clamp(opacity)
    ctx.drawImage(lights[type],x-r,y-r,r*2,r*2)
    ctx.globalAlpha=1
  }
  const pairs=Array.from({length:460},(_,i)=>{
    // A few close pairs stay in the foreground after the distant field clears.
    const lead=i<7
    return {
      lead, a:lead?i*2.4:random()*tau,
      radius:lead?.23+i*.087:.1+random()**.68,
      bend:(random()>.5?1:-1)*(.26+random()*.78),
      life:lead?3.26-i*.155:.76+1.65*random()**1.7,
      size:lead?3.3:.55+random()**3*1.85,
      depth:.35+random()*.7
    }
  })
  function position(p,t,sign) {
    const u=clamp(t/p.life)
    const a=p.a+p.bend*(1-u)*(.45+sign*(1+u))
    const d=p.radius*(1-exp(-8*u))*(1+.23*sin(Math.PI*u))
    const z=1/(1-p.depth*.24*sin(t*2)*d)
    const radius=p.lead?scale:Math.hypot(w,h)*.51
    return [radius*d*cos(a)*z,radius*d*sin(a)*z*.86]
  }
  function burst(t) {
    const radius=Math.hypot(w,h)*.53
    if(t<1.15) {
      const intensity=exp(-4.8*t)
      ctx.globalAlpha=intensity
      glow(ctx,0,0,radius*1.7,'255,175,86')
      star(0,0,scale*(.14*intensity+.012))
      ctx.globalAlpha=1
      for(let i=0;i<2;i++){
        const d=radius*(1-exp(-(2.8+i)*t))
        ctx.strokeStyle='rgba(255,211,153,'+(.65*exp(-5*t))+')'
        ctx.lineWidth=1+4*intensity
        ctx.beginPath()
        ctx.ellipse(0,0,d,d*(i?.43:.93),-.24,0,tau)
        ctx.stroke()
      }
    }
    for(const p of pairs) {
      const age=t-p.life
      if(age>.42) continue
      const size=p.size*Math.min(1,scale/210)
      if(age>=0) {
        const [x,y]=position(p,p.life,1)
        const k=age/.42
        spark(x,y,size*(26+14*k),2,(1-k)**3)
        if(p.lead || size>1.4){
          ctx.strokeStyle='rgba(255,227,183,'+.55*(1-k)**3+')'
          ctx.lineWidth=1
          ctx.beginPath()
          ctx.arc(x,y,size*12*(1-(1-k)**3),0,tau)
          ctx.stroke()
          for(let j=0;j<8;j++){
            const a=p.a+j*2.4,d=size*(7+j)*Math.sqrt(k)
            spark(x+d*cos(a),y+d*sin(a),5,2,(1-k)**2)
          }
        }
        continue
      }
      for(const sign of [-1,1]) {
        const type=sign>0?0:1
        const [x,y]=position(p,t,sign)
        const steps=p.lead?16:4
        const span=Math.min(t,p.lead?.23:.072)
        const [tx,ty]=position(p,t-span,sign)
        const color=type?'100,189,255':'255,155,52'
        const tail=ctx.createLinearGradient(tx,ty,x,y)
        tail.addColorStop(0,'rgba('+color+',0)')
        tail.addColorStop(1,'rgba('+color+',.86)')
        ctx.strokeStyle=tail
        ctx.lineWidth=size*.78
        ctx.beginPath()
        ctx.moveTo(tx,ty)
        for(let j=steps-1;j>0;j--) ctx.lineTo(...position(p,t-span*j/steps,sign))
        ctx.lineTo(x,y)
        ctx.stroke()
        spark(x,y,size*7,type)
        if(p.lead) spark(x,y,size*3,type)
      }
    }
  }
  // Hand-lettered centerlines shared by the pen, wire and particle effects.
  const strokes=[
    'M41 32 C21 41 16 17 44 18.6 C61 18 77 33 79.4 24.5 C79 17.6 68 16.2 62 22 C54 29 46 46 37 58 C32 65 24 65 21 59',
    'M70 50 C68 44 57 51 53.6 59 C50 68 65 61 73 48 L64.8 61 C63 66 76 59 80 55',
    'M95.5 33 L77 63 C83 56 91 49 96 49 C101 49 86 63 91 63 C95 63 101 59 105 56',
    'M104 57 C117 58 125 43 113 49 C107 51 100 62 106 63 C112 65 121 58 127 53',
    'M125 55 Q131 47 138 47 C127 47 145 62 130 64 C124 65 122 61 126 59 Q132 65 149 56',
    'M154 48 L146 61 C144 67 158 58 163 53',
    'M166 48 L157 63 C167 54 176 47 178 49 C179 51 165 67 175 62 L186 56',
    'M158 42 L160 39',
    'M184 69 Q103 68 22 78'
  ]
  const letters=strokes.slice(0,7).map(()=>new Path2D())
  const glyphs=[0,1,2,3,4,5,6,5,-1]
  const ink=[], wire=[]
  for(const [index,d] of strokes.entries()){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d',d)
    const length=path.getTotalLength()
    const steps=Math.ceil(length*5.7)
    let prev=ink.at(-1)
    for(let j=0;j<=steps;j++){
      const u=j/steps,dist=u*length
      const pt=path.getPointAtLength(dist)
      const x=3*(pt.x-103.5),y=3*(pt.y-46)
      const glyph=glyphs[index]
      if(!j && prev && Math.hypot(prev.x-x,prev.y-y)>1){
        const count=Math.ceil(Math.hypot(prev.x-x,prev.y-y)*.88)
        for(let n=1;n<count;n++){
          const f=ease(n/count)
          ink.push({x:prev.x+(x-prev.x)*f,y:prev.y+(y-prev.y)*f-15*sin(Math.PI*f),r:0})
        }
      }
      const a=path.getPointAtLength(Math.max(0,dist-1))
      const b=path.getPointAtLength(Math.min(length,dist+1))
      const rising=clamp((a.y-b.y)*.83)
      const taper=clamp((1.6+Math.min(dist,length-dist))/4)
      const nib=index===7?11:index===8?7.2*sin(Math.PI*u)**.68:
        (index===0?12:11.7-5*rising)*taper
      if(glyph>=0){
        const outline=letters[glyph]
        outline.moveTo(x+nib,y)
        outline.ellipse(x,y,nib,nib*.52,0,0,tau)
      }
      if(index<7 && (j%4===0 || j===steps))wire.push([x,y,index,nib])
      ink.push({x,y,r:nib,glyph})
    }
  }
  const paper=document.createElement('canvas')
  const pen=paper.getContext('2d')
  let written=0
  const arrival=4.46, duration=4.65
  function tip(t,s) {
    if(t<3.52){
      const d=scale*.62*(1-exp(-3*t))*(1-ease((t-1.9)/1.62))
      return [d*cos(t*1.76),d*sin(t*1.76)*.66]
    }
    if(t<arrival) {
      const u=ease((t-3.52)/(arrival-3.52))
      return [s*ink[0].x*u,(s*ink[0].y-h*.02)*u-s*60*sin(Math.PI*u)]
    }
    const progress=clamp((t-arrival)/duration)
    const point=ink[Math.floor(progress*(ink.length-1))]
    return [s*point.x,s*point.y-h*.02]
  }
  // The local edit contains a forward structure-formation sequence, then
  // a separate zoom into a cluster, a held frame and a reversed copy.
  // Only play the forward views. A short dissolve marks the loop boundary.
  const skyWidth=896, skyHeight=308
  const startView=7.5, endView=19.85
  function texture() {
    const layer=document.createElement('canvas')
    layer.width=skyWidth
    layer.height=skyHeight
    return layer.getContext('2d')
  }
  const tint=texture(), opening=texture(), cmb=texture()
  const plain=opening.createLinearGradient(0,0,skyWidth,skyHeight)
  plain.addColorStop(0,'#88eaff')
  plain.addColorStop(.48,'#f0e3ff')
  plain.addColorStop(1,'#fa8de9')
  opening.fillStyle=plain
  opening.fillRect(0,0,skyWidth,skyHeight)
  cmb.drawImage(opening.canvas,0,0)
  const skyMap=new Image()
  let cmbReady=false,cmbStart=0
  const cmbHold=4400,dissolve=1500
  skyMap.onload=()=>{
    // Crop the central section of the measured Mollweide projection.
    // The texture never stretches the black outside of the sky map into the ink.
    const cropWidth=skyMap.naturalWidth*.38
    const cropHeight=cropWidth*skyHeight/skyWidth
    cmb.drawImage(skyMap,(skyMap.naturalWidth-cropWidth)/2,
      (skyMap.naturalHeight-cropHeight)/2,cropWidth,cropHeight,0,0,skyWidth,skyHeight)
    cmbReady=true
    if(state==='done'&&reduced.matches)draw(performance.now())
  }
  skyMap.src='js/cmb-planck.jpg'
  const movie=document.createElement('video')
  movie.muted=true
  movie.playsInline=true
  movie.preload='none'
  movie.defaultPlaybackRate=.58
  function startCosmicCycle(){
    movie.pause()
    cmbStart=performance.now()
    if(movie.readyState)movie.currentTime=startView
  }
  function syncMovie(){
    if(state!=='done' && state!=='playing'){
      movie.pause()
      return
    }
    if(reduced.matches){movie.pause();return}
    if(!movie.src){
      movie.preload='auto'
      movie.src='js/cosmos.webm'
    }
    startCosmicCycle()
  }
  movie.addEventListener('loadedmetadata',()=>{
    movie.currentTime=startView
    movie.playbackRate=movie.defaultPlaybackRate
  })
  movie.addEventListener('seeked',()=>{
    if(Math.abs(movie.currentTime-startView)<.2)opening.drawImage(movie,0,0)
    if(state==='done'&&reduced.matches)draw(performance.now())
  })
  movie.addEventListener('timeupdate',()=>{
    if(!movie.seeking&&movie.currentTime>=endView)startCosmicCycle()
  })
  function colorSignature(s) {
    const elapsed=performance.now()-cmbStart
    const still=reduced.matches||state==='playing'
    // Begin every loop with the CMB, then dissolve to the forward simulation.
    const next=still?0:ease((elapsed-cmbHold)/dissolve) * ease((endView-movie.currentTime)/.95)
    if(!still&&elapsed>=cmbHold&&movie.readyState>=2&&movie.paused&&!movie.seeking)
      movie.play().catch(()=>{})
    const time=movie.currentTime
    const visible=movie.readyState>=2&&!movie.seeking&&time>=startView-.06&&time<endView
    // Approach the smaller patch of sky, then hide the reset behind the
    // fully opaque movie so the return to the map never snaps backwards.
    const zoom=1+.65*ease(elapsed/(cmbHold+dissolve))*(still||movie.currentTime>endView-1?0:1)
    tint.drawImage(cmbReady?cmb.canvas:opening.canvas,skyWidth*(1-zoom)/2,
      skyHeight*(1-zoom)/2,skyWidth*zoom,skyHeight*zoom)
    if(visible&&next>0){
      tint.globalAlpha=next
      tint.drawImage(movie,0,0)
      tint.globalAlpha=1
    }
    // A gentle exposure lift preserves the measured blue/orange pattern.
    tint.globalCompositeOperation='screen'
    tint.globalAlpha=.14+.22*next
    tint.drawImage(tint.canvas,0,0)
    tint.globalAlpha=1
    tint.globalCompositeOperation='source-over'
    ctx.save()
    ctx.drawImage(paper,-w/2,-h*.46,w,h)
    ctx.globalCompositeOperation='source-in'
    // The flourish extends to y = 96. Include the whole ink mask.
    ctx.drawImage(tint.canvas,-276*s,-92*s-h*.02,552*s,192*s)
    ctx.restore()
  }

  function strokeWeight(){
    return 1-.32*ease((w-740)/460)
  }
  function signaturePaths(){
    const paths=letters.map(()=>new Path2D())
    const weight=strokeWeight()
    for(const {x,y,r,glyph} of ink){
      if(!(glyph>=0))continue
      const radius=r*weight
      paths[glyph].moveTo(x+radius,y)
      paths[glyph].ellipse(x,y,radius,radius*.52,0,0,tau)
    }
    return paths
  }
  function signature(t) {
    const s=Math.min(w/610,h/355,2.4)
    const progress=clamp((t-arrival)/duration)
    const count=Math.floor(progress*ink.length)
    if(count>written) {
      pen.setTransform(ratio*s,0,0,ratio*s,ratio*w/2,ratio*h*.44)
      pen.fillStyle='#5489b3'
      pen.beginPath()
      const weight=strokeWeight()
      for(let i=written;i<count;i++){
        const {x,y,r:radius}=ink[i]
        const r=radius*weight
        if(!r)continue
        pen.moveTo(x+r,y)
        pen.ellipse(x,y,r,r*.52,0,0,tau)
      }
      pen.fill()
      written=count
    }
    if(written) colorSignature(s)
    const fade=1-ease((t-arrival-duration)/.55)
    if(!fade) return
    const [x,y]=tip(t,s)
    const writing=t>arrival && ink[Math.max(0,count-1)].r>0
    const r=Math.min(7,Math.max(4,4*s))
    // Sample the actual trajectory in time, independent of display refresh rate.
    for(let j=38;j>0;j--){
      const u=j/38, prior=t-u*(writing?.105:.19)
      if(prior<0 || prior>arrival+duration) continue
      const [a,b]=tip(prior,s)
      const type=prior>arrival?3:0
      spark(a,b,r*(2-u),type,.47*(1-u)*fade)
      if(writing && ink[Math.floor(clamp((prior-arrival)/duration)*(ink.length-1))].r) {
        const drift=25*u*s
        spark(a+drift*sin(prior*439),b+drift*cos(prior*233),4,3,(1-u)*fade)
      }
    }
    if(writing) spark(x,y,r*10,3,.85*fade)
    ctx.globalAlpha=fade
    star(x,y,r*(writing?.7:.48))
    ctx.globalAlpha=1
  }
  const nameButton=$('#name')
  const sceneFromHash=()=>location.hash.match(/^#experiment-([1-6])$/)
  let lab
  function home(){
    change('done')
    nameButton.focus({preventScroll:true})
  }
  function leaveLab(){
    if(history.state?.fromSignature)history.back()
    else if(sceneFromHash())location.href='physics/index.html'
    else home()
  }
  function openLab(number){
    lab ||= createLetterScenes(canvas,ctx,letters,wire,leaveLab,
      tint.canvas,opening.canvas,signaturePaths,ink.filter(p=>p.glyph>=0))
    change('lab',number)
    $('#leave').focus({preventScroll:true})
  }
  nameButton.onclick=()=>{
    // Keep one history entry for the whole lab. Switching experiments
    // replaces its fragment, so Back always returns to the signature.
    openLab(0)
    try{history.pushState({fromSignature:true},'','#experiment-1')}catch{}
  }
  addEventListener('popstate',()=>{
    const match=sceneFromHash()
    if(match)openLab(Number(match[1])-1)
    else if(state==='lab')home()
  })
  // Reuse the pen's glow to light up the stroke nearest the pointer.
  let pointer
  nameButton.onpointermove=e=>{
    if(reduced.matches||e.pointerType==='touch')return
    pointer={x:e.clientX-w/2,y:e.clientY-h*.44}
  }
  nameButton.onpointerleave=()=>{pointer=null}
  function highlight(){
    if(reduced.matches)return
    const unit=Math.min(w/610,h/355,2.4)
    if(!pointer){
      // One pass of the writing light, directly on the underline.
      const u=(performance.now()-epoch-900)/1620
      if(u<=0||u>=1)return
      const x=(22+162*u-103.5)*3
      const y=(78-20*u+11*u*u-46)*3
      const a=sin(Math.PI*u)**2
      ctx.save()
      ctx.globalCompositeOperation='lighter'
      glow(ctx,x*unit,y*unit-h*.02,27,'100,206,255',.42*a)
      glow(ctx,x*unit,y*unit-h*.02,50,'214,251,255',.8*a,.04)
      spark(x*unit,y*unit-h*.02,10,3,a)
      ctx.restore()
      return
    }
    let best=52**2,point,at
    for(const [i,p] of wire.entries()){
      const dist=(unit*p[0]-pointer.x)**2+(unit*p[1]-pointer.y)**2
      if(dist<best){point=p;at=i;best=dist}
    }
    if(!point)return
    const x=point[0]*unit,y=point[1]*unit-h*.02
    const intensity=1-Math.sqrt(best)/52
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    glow(ctx,x,y,68,'108,219,255',intensity*.6)
    glow(ctx,x,y,94,'255,235,200',intensity,.023)
    spark(x,y,17,3,intensity)
    // Light travels both ways along the handwritten stroke under the pointer.
    const phase=(performance.now()/1100)%1
    for(const dir of [-1,1])for(let j=0;j<16;j++){
      const d=Math.floor(phase*135)-j
      const p=wire[at+dir*d]
      if(d<1||!p||p[2]!==point[2])continue
      spark(p[0]*unit,p[1]*unit-h*.02,Math.max(4,9*unit),dir>0?3:2,intensity*(1-phase)*(1-j/16)*.66)
    }
    ctx.restore()
  }
  let lastFrame=-Infinity
  function draw(now) {
    if(state==='lab') return
    if(state==='done' && !reduced.matches && now-lastFrame<(pointer?15:32)) {
      frame=requestAnimationFrame(draw)
      return
    }
    lastFrame=now
    ctx.setTransform(ratio,0,0,ratio,ratio*w/2,ratio*h*.46)
    ctx.clearRect(-w,-h,2*w,2*h)
    ctx.globalCompositeOperation='lighter'
    const t=Math.max(0,now-epoch)/1000
    if(state==='idle')return
    if(state==='done'){
      signature(arrival+duration+1)
      highlight()
    }
    else {
      if(t<3.7) burst(t)
      signature(t)
      if(t>=arrival+duration+.56) return change('done')
    }
    if(!reduced.matches) frame=requestAnimationFrame(draw)
  }
  function change(next,number=0) {
    cancelAnimationFrame(frame)
    if(next==='playing' && reduced.matches) next='done'
    if(state==='lab') lab.stop()
    pointer=null
    document.body.dataset.state=state=next
    nameButton.hidden=state!=='done'
    syncMovie()
    if(state==='lab')lab.start(number)
    start.hidden=state!=='idle'
    $('#home-links').hidden=nav.hidden=state!=='done'
    if(state==='playing'){
      paper.width=canvas.width
      written=0
    }
    epoch=performance.now()
    lastFrame=-Infinity
    draw(epoch)
  }
  function resize() {
    w=innerWidth; h=innerHeight
    scale=Math.min(w*.38,h*.42,365)
    const unit=Math.min(w/610,h/355,2.4)
    nameButton.style.width=unit*512+'px'
    nameButton.style.height=unit*196+'px'
    ratio=Math.min(devicePixelRatio,2)
    canvas.width=w*ratio; canvas.height=h*ratio
    paper.width=canvas.width
    paper.height=canvas.height
    written=0
    cancelAnimationFrame(frame)
    if(state==='lab') lab.resize()
    lastFrame=-Infinity
    draw(performance.now())
  }
  const introKey='tahesin.introSeen'
  function seenIntro(){
    try { return localStorage.getItem(introKey)==='1' }
    catch { return false }
  }
  function enter(play){
    try { localStorage.setItem(introKey,'1') } catch { /* Storage may be disabled. */ }
    change(play?'playing':'done')
  }
  start.onclick=()=>enter(true)
  canvas.addEventListener('click',()=>{
    if(state==='playing'&&performance.now()-epoch>250)change('done')
  })
  addEventListener('pageshow',e=>{
    if(e.persisted && (state==='idle'||state==='playing') && seenIntro()) change('done')
  })
  addEventListener('keydown',e=>{
    if(state==='playing'&&['Escape','Enter',' '].includes(e.key)){
      e.preventDefault();change('done')
    }
  })
  addEventListener('resize',resize)
  reduced.onchange=()=>{
    if(state!=='lab')change(reduced.matches?'done':state)
  }
  state='idle'
  epoch=performance.now()
  resize()

  const directScene=sceneFromHash()
  if(directScene)openLab(Number(directScene[1])-1)
  else if(reduced.matches || seenIntro())enter(false)
})()
