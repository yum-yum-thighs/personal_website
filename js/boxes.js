// Original navigation boxes, with the anchors kept focusable and usable offline.
(() => {
  const nav=document.querySelector('nav')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const items=Array.from(nav.querySelectorAll("a"),el=>({el,vx:0,vy:0}))
  let tick,last,floor,size,quiet=0,entryFrame=0
  const impact=nav.querySelector('#impact path')
  const ripples=[]
  // Pulses travel along the existing floor when a box lands.
  function wave(dt){
    if(!ripples.length)return
    const width=innerWidth-20
    let path='M0 16'
    for(let x=2;x<width;x+=3){
      let y=0
      for(const hit of ripples){
        const d=(Math.abs(x-hit.x)-hit.age*560)/18
        if(Math.abs(d)<4)y+=hit.strength*Math.exp(-d*d-hit.age*4)*Math.cos(d*2)
      }
      path+='L'+x+' '+(16+Math.min(14,Math.max(-14,y))).toFixed(2)
    }
    impact.setAttribute('d',path+'L'+width+' 16')
    for(const hit of ripples)hit.age+=dt
    while(ripples[0]?.age>.84)ripples.shift()
    if(!ripples.length)impact.removeAttribute('d')
  }
  function place(b){
    b.el.style.transform='translate('+b.x+'px,'+b.y+'px)'
  }
  function integrate(dt){
    for(const b of items){
      if(b.drag)continue
      b.vy+=1550*dt
      b.x+=dt*b.vx;b.y+=dt*b.vy
      if(b.y>=floor){
        b.y=floor
        if(b.vy>340&&!reduced.matches){
          ripples.push({x:b.x+size/2-10,age:0,strength:Math.min(10,b.vy/100)})
          b.el.animate([
            {boxShadow:'0 5px 14px -3px #00ffff9c, inset 0 -8px 14px -8px #00ffff77'},
            {boxShadow:'0 0 0 transparent'}
          ],{duration:280,easing:'ease-out'})
        }
        b.vy=b.vy>75?-b.vy*.60:0
        b.vx*=Math.exp(-8*dt)
        if(Math.abs(b.vx)<1)b.vx=0
      }
      if(b.y<0){b.y=0;b.vy=Math.abs(b.vy)*.6}
      if(b.x<10||b.x>innerWidth-size-10){
        b.x=Math.max(10,Math.min(innerWidth-size-10,b.x))
        b.vx*=-.68
      }
    }
    // Resolve each pair once per pass. A tile held under a pointer has infinite mass.
    for(let pass=0;pass<4;pass++)for(const [i,a] of items.entries())for(let j=0;j<i;j++){
      const b=items[j],dx=a.x-b.x,dy=a.y-b.y
      const depth=size-Math.max(Math.abs(dx),Math.abs(dy))
      if(depth<=0||a.drag&&b.drag)continue
      const horizontal=Math.abs(dx)>=Math.abs(dy)
      const axis=horizontal?'x':'y', velocity=horizontal?'vx':'vy'
      const sign=Math.sign(horizontal?dx:dy)||1
      const u=a.drag?0:b.drag?1:.5,v=1-u
      a[axis]+=sign*depth*u;b[axis]-=sign*depth*v
      const approach=(a[velocity]-b[velocity])*sign
      const impulse=-Math.min(0,approach)*(approach< -65?1.55:1)
      a[velocity]+=sign*impulse*u;b[velocity]-=sign*impulse*v
      for(const box of [a,b]){
        box.x=Math.max(10,Math.min(innerWidth-size-10,box.x))
        box.y=Math.max(0,Math.min(floor,box.y))
      }
    }
  }
  function step(now){
    // A frame can have a timestamp just before the pointer event that woke it.
    const dt=Math.max(0,Math.min(.05,(now-last)/1000))
    last=now
    const steps=Math.max(1,Math.ceil(dt*120))
    for(let i=0;i<steps;i++)integrate(dt/steps)
    items.forEach(place);wave(dt)
    // Only sleep after sustained contact, never at the apex of a bounce.
    const settled=items.every(a=>!a.drag && Math.abs(a.vx)<1 && Math.abs(a.vy)<22 &&
      (a.y>=floor-.1 || items.some(b=>b.y>a.y && b.y-a.y<=size+.1 && Math.abs(a.x-b.x)<size)))
    quiet=settled?quiet+dt:0
    if(!nav.hidden && (quiet<.17||ripples.length))tick=requestAnimationFrame(step)
    else tick=0
  }
  function wake(){
    quiet=0
    if(!tick){last=performance.now();tick=requestAnimationFrame(step)}
  }
  function layout(enter=false){
    cancelAnimationFrame(tick);tick=0
    ripples.length=0;impact.removeAttribute('d')
    cancelAnimationFrame(entryFrame);entryFrame=0
    nav.removeAttribute('data-entering')
    items.forEach(b=>{b.el.style.clipPath='';b.el.removeAttribute('data-lifted')})
    if(nav.hidden)return
    size=items[0].el.getBoundingClientRect().width
    floor=innerHeight*.9-size
    const gap=(innerWidth-size-30)/3
    items.forEach((b,i)=>{
      b.x=(innerWidth-size)/2+(i-1.5)*gap
      b.y=floor
      b.vx=b.vy=0;b.drag=null;place(b)
    })
    if(!enter||reduced.matches)return

    nav.setAttribute('data-entering','')
    const lineDuration=410, stagger=85, riseDuration=600
    const start=performance.now()
    function reveal(now){
      let complete=true
      items.forEach((b,i)=>{
        const progress=Math.max(0,Math.min(1,(now-start-lineDuration-i*stagger)/riseDuration))
        if(progress<1)complete=false
        // Reveal each tile above the baseline, then ease it into its resting position.
        const rise=Math.min(1,progress/.8)
        const ease=1-(1-rise)**3*(1+3*rise)
        const settle=Math.max(0,(progress-.8)/.2)
        const overshoot=Math.min(9,size*.09)
        b.y=floor+size-(size+overshoot)*ease+overshoot*settle**2*(3-2*settle)
        b.el.style.clipPath='inset(0 0 '+Math.max(0,b.y-floor)+'px 0)'
        place(b)
      })
      if(!complete)entryFrame=requestAnimationFrame(reveal)
      else {
        entryFrame=0
        nav.removeAttribute('data-entering')
        items.forEach(b=>{b.y=floor;b.el.style.clipPath='';place(b)})
      }
    }
    reveal(start)
  }
  for(const b of items){
    b.el.draggable=false
    b.el.onpointerdown=e=>{
      if(e.button!==0||b.drag||entryFrame)return
      b.el.setPointerCapture(e.pointerId)
      b.drag={id:e.pointerId,x:e.clientX,y:e.clientY,u:b.x,v:b.y,at:e.timeStamp}
      b.moved=false;b.vx=b.vy=0;wake()
    }
    b.el.onpointermove=e=>{
      if(!b.drag||b.drag.id!==e.pointerId)return
      const d=b.drag,x=e.clientX-d.x,y=e.clientY-d.y
      if(Math.hypot(x,y)>5)b.moved=true
      if(!b.moved)return
      if(!b.el.hasAttribute('data-lifted'))b.el.setAttribute('data-lifted','')
      const elapsed=Math.max(.012,(e.timeStamp-d.at)/1000)
      const X=Math.max(10,Math.min(innerWidth-size-10,d.u+x)),Y=Math.max(0,Math.min(floor,d.v+y))
      const speed=delta=>Math.max(-1800,Math.min(1800,delta/elapsed))
      b.vx=speed(X-b.x);b.vy=speed(Y-b.y)
      b.x=X;b.y=Y;d.at=e.timeStamp;place(b)
    }
    b.el.onlostpointercapture=e=>{
      if(!b.drag||b.drag.id!==e.pointerId)return
      if(e.timeStamp-b.drag.at>75||reduced.matches)b.vx=b.vy=0
      b.el.removeAttribute('data-lifted')
      b.drag=null;wake()
    }
    b.el.onclick=e=>{if(b.moved && e.detail)e.preventDefault()}
  }
  new MutationObserver(()=>layout(true)).observe(nav,{attributes:true,attributeFilter:['hidden']})
  addEventListener('resize',()=>layout())
  reduced.onchange=()=>layout()
  layout(true)
})()
