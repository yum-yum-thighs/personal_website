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
  const pairs=Array.from({length:innerWidth<600?290:460},(_,i)=>{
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
  const arrival=4.46, duration=3.65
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
  // The compact playback file contains only the forward structure-formation
  // and cluster views. A short dissolve marks the loop boundary.
  const skyWidth=896, skyHeight=308
  const startView=.05, endView=12.25
  function texture() {
    const layer=document.createElement('canvas')
    layer.width=skyWidth
    layer.height=skyHeight
    return layer.getContext('2d')
  }
  const tint=texture(), opening=texture(), cmb=texture()
  const plain=opening.createLinearGradient(0,0,skyWidth,skyHeight)
  plain.addColorStop(.09,'#00ffff')
  plain.addColorStop(.5,'#998aff')
  plain.addColorStop(.91,'#ff00ff')
  opening.fillStyle=plain
  opening.fillRect(0,0,skyWidth,skyHeight)
  cmb.drawImage(opening.canvas,0,0)
  const skyMap=new Image()
  let cmbReady=false,cycleStart=0,coolingStart=null
  const themeHold=1600,growthStart=3900,dissolve=1500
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
  // An embedded crop is available even when external media requests stall.
  const preview=new Image()
  preview.onload=()=>{
    if(cmbReady)return
    cmb.drawImage(preview,0,0,skyWidth,skyHeight)
    cmbReady=true
    if(state==='done'&&reduced.matches)draw(performance.now())
  }
  preview.src='data:image/jpeg;base64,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'
  skyMap.decoding='async'
  const movie=document.createElement('video')
  movie.muted=true
  movie.playsInline=true
  movie.preload='none'
  movie.defaultPlaybackRate=.8
  let movieFrame=0,paintedFrame=-1
  function decoded(){
    movieFrame++
    movie.requestVideoFrameCallback(decoded)
  }
  movie.requestVideoFrameCallback?.(decoded)
  function startCosmicCycle(){
    movie.pause()
    cycleStart=performance.now()
    coolingStart=null
    if(movie.readyState)movie.currentTime=startView
  }
  function syncMovie(){
    if(state!=='done' && state!=='playing'){
      movie.pause()
      return
    }
    if(reduced.matches){movie.pause();return}
    if(!skyMap.src)skyMap.src='js/cmb-planck.jpg?v=2'
    if(!movie.src){
      movie.preload='auto'
      movie.src='js/cosmos-forward.mp4?v=1'
    }
    startCosmicCycle()
  }
  movie.addEventListener('loadedmetadata',()=>{
    movie.currentTime=startView
    movie.playbackRate=movie.defaultPlaybackRate
  })
  // Hold the final structures while the bright regions cool and disappear.
  const cold=texture()
  const twilight=cold.createLinearGradient(0,0,skyWidth,skyHeight)
  twilight.addColorStop(0,'#355275')
  twilight.addColorStop(1,'#423956')
  cold.fillStyle=twilight
  cold.fillRect(0,0,skyWidth,skyHeight)
  function colorSignature(s) {
    const now=performance.now()
    const elapsed=state==='done'&&!reduced.matches?now-cycleStart:0
    const growth=elapsed-growthStart
    const ready=movie.readyState>=2&&!movie.seeking
    if(growth>=0 && coolingStart===null){
      if(movie.ended||movie.currentTime>=endView||growth>18000){
        movie.pause()
        coolingStart=now
      }else if(ready&&movie.paused){
        movie.play().catch(()=>{})
      }
    }
    const cooling=coolingStart===null?0:now-coolingStart
    const mapFade=ease((elapsed-themeHold)/dissolve)
    const structure=ready?ease(growth/dissolve):0
    tint.drawImage(opening.canvas,0,0)
    if(cmbReady&&mapFade>0&&structure<1){
      const zoom=1+.65*ease((elapsed-themeHold)/(growthStart+dissolve-themeHold))
      tint.globalAlpha=mapFade
      tint.drawImage(cmb.canvas,skyWidth*(1-zoom)/2,skyHeight*(1-zoom)/2,skyWidth*zoom,skyHeight*zoom)
    }
    if(structure>0){
      paintedFrame=movieFrame
      tint.globalAlpha=structure
      tint.drawImage(movie,0,0)
      tint.globalCompositeOperation='screen'
      tint.globalAlpha=.36*structure
      tint.drawImage(tint.canvas,0,0)
      tint.globalCompositeOperation='source-over'
    }
    if(cooling>0){
      // Heat death is illustrated with a nearly uniform, still legible glow.
      tint.globalAlpha=ease(cooling/4200)
      tint.drawImage(cold.canvas,0,0)
      tint.globalAlpha=ease((cooling-5300)/2100)
      tint.drawImage(opening.canvas,0,0)
      if(cooling>=7400)startCosmicCycle()
    }
    tint.globalAlpha=1
    ctx.save()
    if(state==='done'){
      // Limit the source-in composite to the ink instead of the entire screen.
      ctx.beginPath()
      ctx.rect(-276*s,-92*s-h*.02,552*s,192*s)
      ctx.clip()
    }
    ctx.drawImage(paper,-w/2,-h*.46,w,h)
    ctx.globalCompositeOperation='source-in'
    // The flourish extends to y = 96. Include the whole ink mask.
    ctx.drawImage(tint.canvas,-276*s,-92*s-h*.02,552*s,192*s)
    ctx.restore()
  }

  function signatureScale(){
    return Math.min(w/610,h/420,2.4)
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
    const s=signatureScale()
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
      tint.canvas,opening.canvas,signaturePaths,ink.filter(p=>p.glyph>=0),signatureScale)
    change('lab',number)
    $('#lab').focus({preventScroll:true})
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
    const unit=signatureScale()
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
  let hadPointer=false
  function draw(now) {
    if(state==='lab') return
    // Draw glints and transitions at display cadence. Once the video fills
    // the signature, reuse the previous result until a new frame arrives.
    if(state==='done' && !pointer && !hadPointer && written && !reduced.matches &&
       now-cycleStart>growthStart+dissolve && now-cycleStart<growthStart+18000 &&
       coolingStart===null && !movie.paused && movie.currentTime<endView &&
       movie.requestVideoFrameCallback && paintedFrame===movieFrame) {
      frame=requestAnimationFrame(draw)
      return
    }
    hadPointer=!!pointer
    ctx.setTransform(ratio,0,0,ratio,ratio*w/2,ratio*h*.46)
    ctx.clearRect(-w,-h,2*w,2*h)
    ctx.globalCompositeOperation='lighter'
    const t=Math.max(0,now-epoch)*1.32/1000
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
    draw(epoch)
  }
  function resize() {
    w=innerWidth; h=innerHeight
    scale=Math.min(w*.38,h*.42,365)
    const unit=signatureScale()
    nameButton.style.width=unit*512+'px'
    nameButton.style.height=unit*196+'px'
    // Supersample thin curves on small 1x displays and use native pixels on phones.
    const budget=Math.sqrt(3800000/(w*h))
    ratio=Math.max(Math.min(2,devicePixelRatio),Math.min(budget,Math.max(1.5,devicePixelRatio),3))
    canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio)
    paper.width=canvas.width
    paper.height=canvas.height
    written=0
    cancelAnimationFrame(frame)
    if(state==='lab') lab.resize()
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
  let resizeFrame
  addEventListener('resize',()=>{
    if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()})
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)movie.pause()
  })
  reduced.onchange=()=>{
    if(state!=='lab')change(reduced.matches?'done':state)
  }
  state='idle'
  epoch=performance.now()
  resize()

  // A refresh restarts the entrance. Preserve links opened directly to a lab.
  const reloading=performance.getEntriesByType('navigation')[0]?.type==='reload'
  if(reloading && history.state?.fromSignature && sceneFromHash()){
    history.replaceState(null,'',location.pathname+location.search)
  }
  const directScene=sceneFromHash()
  if(directScene)openLab(Number(directScene[1])-1)
  else if(reduced.matches || (!reloading && seenIntro()))enter(false)
})()
