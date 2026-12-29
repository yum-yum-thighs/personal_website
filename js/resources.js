(() => {
  const pink='#ff00ff',blue='#00ffff',ground=343,R=34.56,unit=1.9,g=9.81*unit
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const reset=document.getElementById('reset')
  const resets=[]
  reset.onclick=()=>resets.forEach(clear=>clear())
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
  // Local symbols also work when the portfolio is opened from disk.
  const icons={
    arXiv:'<text x="24" y="30" fill="white" stroke="none" font-family="Georgia,serif" font-size="17" text-anchor="middle">ar<tspan fill="#ff639b" font-size="21">X</tspan>iv</text>',
    prism:'<path d="M3 26L21 11L33 35H8L21 11M0 25L15 22L28 22"/><path d="M28 22L46 16" stroke="#ff5e92"/><path d="M28 22L46 24" stroke="#ffc76b"/><path d="M28 22L45 32" stroke="cyan"/>',
    PhET:'<text x="24" y="30" fill="#ffe355" stroke="none" font-family="Arial" font-size="17" font-weight="bold" text-anchor="middle">PhET</text>',
    MIT:'<text x="24" y="31" fill="#ff729d" stroke="none" font-family="Arial" font-size="21" font-weight="900" text-anchor="middle">MIT</text>',
    wave:'<path d="M5 7L15 23L5 40M43 7L33 23L43 40"/><path stroke="cyan" d="M15 23q2 -11 4 0t4 0t4 0t4 0h2"/><circle fill="#f0f" cx="15" cy="23" r="2"/><circle fill="#f0f" cx="33" cy="23" r="2"/>',
    ...window.experimentSymbols
  }
  function iconMarkup(symbol,stroke='currentColor'){
    if(!Object.hasOwn(icons,symbol))return ''
    return '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="'+stroke+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'+icons[symbol]+'</svg>'
  }
  function link(item){
    const el=document.createElement('a')
    el.href=item.url
    el.textContent=item.title
    if(/^https?:/.test(item.url)){el.target='_blank';el.rel='noopener noreferrer'}
    return el
  }
  function hang(sign){
    let x=0,y=0,a=0,vx=0,vy=0,w=0,drag=null,frame=0,last=0
    let width,height,limit
    function measure(){
      width=sign.offsetWidth
      height=sign.offsetHeight
      limit=Math.max(12,Math.min(135,(sign.parentElement.clientWidth-width)/2-12))
    }
    function draw(){
      sign.style.transform='translate('+x+'px,'+y+'px) rotate('+a+'rad)'
      // Counter-rotate each cord so its upper end stays fixed to the ceiling.
      for(const side of [-1,1]){
        const u=side*.34*width
        const dx=u*(1-Math.cos(a))-x-height/2*Math.sin(a)
        const dy=28+y+u*Math.sin(a)+height/2*(1-Math.cos(a))
        const cord='rotate('+(Math.atan2(dx,dy)-a)+'rad) scaleY('+Math.hypot(dx,dy)/28+')'
        sign.style.setProperty(side<0?'--left-cord':'--right-cord',cord)
      }
    }
    function tick(now){
      const dt=clamp((now-last)/1000,0,.04)
      last=now
      // Damped lateral swing, vertical stretch and torsion.
      vx-=dt*(51*x+3.6*vx)
      vy-=dt*(102*y+5.2*vy)
      w-=dt*(80*a+4*w)
      x+=vx*dt;y+=vy*dt;a+=w*dt
      if(Math.abs(x)>limit){x=Math.sign(x)*limit;vx*=-.4}
      if(y< -20){y=-20;vy*=-.35}
      if(reduced.matches || Math.hypot(x,y,width*a,vx,vy,width*w)<.35){
        x=y=a=vx=vy=w=frame=0
      }else frame=requestAnimationFrame(tick)
      draw()
    }
    function release(e){
      if(!drag || drag.id!==e.pointerId)return
      if(e.timeStamp-drag.time>85 || e.type==='pointercancel')vx=vy=w=0
      drag=null;last=performance.now();frame=requestAnimationFrame(tick)
    }
    sign.onpointerdown=e=>{
      if(drag || e.button!==0)return
      measure()
      cancelAnimationFrame(frame)
      sign.setPointerCapture(e.pointerId)
      const box=sign.getBoundingClientRect()
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,
        startX:x,startY:y,startA:a,lever:(e.clientX-box.left)/box.width-.5}
      vx=vy=w=0
    }
    sign.onpointermove=e=>{
      if(!drag || drag.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      const dt=clamp((e.timeStamp-drag.time)/1000,.008,.08)
      const X=clamp(drag.startX+dx,-limit,limit)
      const Y=clamp(drag.startY+dy,-18,120)
      const A=clamp(drag.startA+(dy*drag.lever*1.6-dx*.18)/width,-.28,.28)
      vx=clamp((X-x)/dt,-600,600);vy=clamp((Y-y)/dt,-450,450);w=clamp((A-a)/dt,-2,2)
      x=X;y=Y;a=A;drag.time=e.timeStamp
      draw()
    }
    sign.onpointerup=sign.onpointercancel=sign.onlostpointercapture=release
    sign.title='Drag and release to swing'
    new ResizeObserver(()=>{measure();x=clamp(x,-limit,limit);draw()}).observe(sign)
  }
  function setup(which,items){
    const root=document.getElementById(which), reverse=which==='mine'
    root.append(document.querySelector('#range').content.cloneNode(true))
    const get=q=>root.querySelector(q)
    hang(get('h1'))
    const [angle,speed]=root.querySelectorAll('input')
    const [degrees,velocity]=root.querySelectorAll('output')
    const canvas=get('canvas'),c=canvas.getContext('2d')
    const fire=get('.fire'),prev=get('.prev'),next=get('.next'),caption=get('.caption')
    const list=items.filter(item=>item.title && item.url && (item.url==='fluidity/index.html'||/^https?:\/\//i.test(item.url)||/^\.\.\/index\.html#experiment-[1-6]$/.test(item.url)))
    const group=reverse?'projects':'websites'
    for(const input of [angle,speed])input.setAttribute('aria-label',get('h1').textContent+' '+input.parentElement.firstChild.textContent.trim())
    if(reverse){angle.value=52;speed.value=48}
    const key='tahesin.range.1.'+which
    const balls=[],remaining=list.slice(),impacts=[]
    const marker=document.createElement('div')
    marker.className='aim-point'
    marker.setAttribute('aria-hidden','true')
    get('.stage').append(marker)
    function impact(x,y,strength){
      if(!reduced.matches&&strength>43)impacts.push({x,y,strength:Math.min(1,strength/95),age:0})
    }
    let selected=0,aiming=false,shown=null,last=0,raf=0,recoil=0,elapsed=0,accumulator=0,quiet=0,sleeping=false
    function save(){
      try{sessionStorage.setItem(key,JSON.stringify(balls.map(b=>[b.item.url,b.x,b.y,b.spin])))}catch{}
    }
    function inspect(b){
      if(shown)shown.el.classList.remove('inspected')
      shown=b
      caption.hidden=!b
      if(!b)return
      b.el.classList.add('inspected')
      get('.caption strong').textContent=b.item.title
      get('.caption span').textContent=b.item.description||'Open this link.'
    }
    function place(b){
      b.el.style.left=(reverse?640-b.x:b.x)/6.4+'%'
      b.el.style.top=b.y/3.8+'%'
      b.el.style.setProperty('--spin',Math.atan2(Math.sin(b.spin),Math.cos(b.spin))+'rad')
    }
    function spawn(item,x,y,vx=0,vy=0,spin=0){
      const el=link(item),b={item,x,y,vx,vy,el,spin,trail:[]}
      el.className=vx?'ball launched':'ball settled'
      el.setAttribute('aria-label',item.title)
      el.setAttribute('aria-description',item.description||'Open this link.')
      const icon=iconMarkup(item.symbol)
      if(icon)el.innerHTML=icon
      else el.textContent=item.title.slice(0,1)
      let touch=false,armed=false
      el.onpointerdown=e=>{touch=e.pointerType!=='mouse';armed=shown===b}
      el.onpointerenter=e=>{if(e.pointerType==='mouse')inspect(b)}
      el.onpointerleave=e=>{if(e.pointerType==='mouse' && shown===b)inspect(null)}
      el.onfocus=()=>inspect(b)
      el.onblur=()=>{if(shown===b)inspect(null)}
      el.onclick=e=>{
        if(touch && !armed && e.detail){e.preventDefault();inspect(b)}
      }
      get('.output').append(el);balls.push(b);place(b)
    }
    document.addEventListener('pointerdown',e=>{if(shown&&!shown.el.contains(e.target))inspect(null)})
    try{
      if(performance.getEntriesByType('navigation')[0]?.type==='reload')sessionStorage.removeItem(key)
      for(const [url,x,y,spin] of JSON.parse(sessionStorage.getItem(key)||'[]')){
        const i=remaining.findIndex(item=>item.url===url)
        if(i>=0 && Number.isFinite(x)&&Number.isFinite(y))spawn(remaining.splice(i,1)[0],x,y,0,0,Number.isFinite(spin)?spin:0)
      }
    }catch{}
    function controls(delta=0){
      const n=remaining.length
      selected=n?(selected+delta+n)%n:0
      const title=get('.nextTitle')
      marker.hidden=!n
      if(n && marker.dataset.title!==remaining[selected].title){
        const item=remaining[selected]
        marker.dataset.title=item.title
        marker.innerHTML=iconMarkup(item.symbol,'cyan')
      }
      if(n&&title.getAttribute('href')!==remaining[selected].url){
        const target=link(remaining[selected])
        target.className='nextTitle'
        target.title=remaining[selected].description||target.textContent
        title.replaceWith(target)
      }else if(!n){
        title.removeAttribute('href')
        title.removeAttribute('title')
        title.textContent='All '+group+' launched'
      }
      reset.hidden=!document.querySelector('.ball')
      get('.count').textContent=n+' / '+list.length+' left'
      fire.disabled=!list.length||recoil>0
      fire.textContent=n?'Fire':list.length?'Reload':'Empty'
      fire.setAttribute('aria-label',fire.textContent+' · '+get('h1').textContent)
      prev.disabled=next.disabled=n<2
      prev.hidden=next.hidden=list.length<2
      speed.disabled=angle.disabled=!n
      degrees.value=angle.value+'\u00b0';velocity.value=speed.value+' m/s'
      angle.setAttribute('aria-valuetext',degrees.value)
      speed.setAttribute('aria-valuetext',velocity.value)
    }
    function path(){
      const a=angle.value*Math.PI/180
      return {a,x:77+92*Math.cos(a),y:ground-42-92*Math.sin(a),vx:speed.value*unit*Math.cos(a),vy:-speed.value*unit*Math.sin(a)}
    }
    function line(x,y,u,v,col,width=1){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
      c.strokeStyle=col;c.lineWidth=width;c.stroke()
    }
    function circle(x,y,r,fill,border,width=2){
      c.beginPath();c.arc(x,y,r,0,Math.PI*2)
      c.fillStyle=fill;c.fill()
      if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
    }
    function paint(){
      const {a,x,y,vx,vy}=path()
      c.save();c.clearRect(0,0,640,380)
      if(reverse){c.translate(640,0);c.scale(-1,1)}
      // Fine subdivisions on the elevation dial are five degrees apart.
      c.save()
      c.translate(77,ground-42)
      c.beginPath();c.arc(0,0,116,-Math.PI/2,0);c.strokeStyle='#12555b';c.lineWidth=1.2;c.stroke()
      for(let j=0;j<=18;j++){
        const u=j*Math.PI/36,d=j%3?111:104
        line(d*Math.cos(u),-d*Math.sin(u),116*Math.cos(u),-116*Math.sin(u),j%3?'#206569':blue,1.5)
      }
      c.beginPath();c.arc(0,0,116,-a,0);c.strokeStyle=pink;c.lineWidth=2.5;c.stroke()
      circle(116*Math.cos(a),-116*Math.sin(a),4,pink)
      c.restore()
      line(0,ground,640,ground,blue,2)
      for(let i=0;i<=12;i++)line(i*52,ground,i*52,ground+(i%2?5:10),'#458888')
      if(remaining.length){
        // Stop at first contact with the ceiling, floor or opposite wall.
        const ceiling=vy*vy-2*g*(y-R)
        let end=Math.min((633-R-x)/vx,ceiling>=0?(-vy-Math.sqrt(ceiling))/g:
          (-vy+Math.sqrt(vy*vy+2*g*(ground-R-y)))/g)
        // Resting icons can intercept a shot before the wall or floor.
        for(const b of balls){
          if(!b.el.classList.contains('settled'))continue
          const begin=Math.max(0,(b.x-2*R-x)/vx)
          const until=Math.min(end,(b.x+2*R-x)/vx)
          const touching=t=>(x+t*vx-b.x)**2+(y+t*vy+g*t*t/2-b.y)**2<=4*R*R
          for(let t=begin;t<=until;t=Math.min(t+.02,until)){
            if(touching(t)){
              let lo=Math.max(begin,t-.02),hi=t
              for(let j=0;j<14;j++){
                const mid=(lo+hi)/2
                if(touching(mid))hi=mid
                else lo=mid
              }
              end=hi;break
            }
            if(t===until)break
          }
        }
        const endX=x+end*vx,endY=y+end*vy+g*end*end/2
        marker.style.left=(reverse?640-endX:endX)/6.4+'%'
        marker.style.top=endY/3.8+'%'
        // Heights are measured from the floor to the centre of the shot.
        // Draw the annotation upright even for the mirrored launcher.
        const peak=Math.min(end,-vy/g)
        const px=x+peak*vx,py=y+peak*vy+g*peak*peak/2
        c.save()
        c.setLineDash([4,6])
        line(px,py+8,px,ground,'#146368',1.35)
        line(px-40,py,px+40,py,'#17666b',1.35)
        c.setLineDash([])
        if(peak<end-.12&&py>44){
          circle(px,py,5,'#000',pink,2)
          c.save();c.translate(px,py-16)
          if(reverse)c.scale(-1,1)
          c.font=Math.max(20,12*640/canvas.clientWidth)+'px CMUNRM,serif';c.textAlign='center';c.fillStyle='#8ce6e7'
          c.fillText(((ground-py)/unit).toFixed(1)+' m',0,0)
          c.restore()
        }
        c.restore()
        for(let t=0;t<end;t+=.21){
          const X=x+t*vx,Y=y+t*vy+g*t*t/2
          if(Math.hypot(X-endX,Y-endY)>R+6&&Math.abs(t-peak)>.15){
            circle(X,Y,2.45,'#65e2ea')
          }
        }
      }
      for(const b of balls){
        for(const [x,y,when] of b.trail){
          const fade=1-(elapsed-when)/1.2
          if(fade>0)circle(x,y,3*fade,'rgba(255,0,255,'+fade*.9+')')
        }
      }
      for(const hit of impacts){
        const t=hit.age/.32
        c.beginPath();c.arc(hit.x,hit.y,5+36*hit.strength*Math.sqrt(t),0,Math.PI*2)
        c.strokeStyle='rgba(0,255,255,'+(1-t)**2+')';c.lineWidth=2.4;c.stroke()
      }
      c.save();c.translate(77,ground-42);c.rotate(-a)
      c.translate(-14*Math.sin(recoil*Math.PI),0)
      if(recoil>0){
        c.save();c.globalAlpha=recoil**2
        for(let j=-2;j<=2;j++)line(95,j*5,105+(1-recoil)*(j%2?38:52),j*18,blue,2)
        c.restore()
      }
      c.fillStyle='#101010';c.strokeStyle=blue;c.lineWidth=2.8
      const barrel=new Path2D('M-12 -22 L76 -15 L76 -20 H92 V20 H76 V15 L-12 22 Q-44 0 -12 -22Z')
      c.fill(barrel);c.stroke(barrel)
      line(76,-15,76,15,blue,2);line(30,-10,66,-7,pink,2)
      for(let i=0;i<4;i++)line(46+i*6,4,42+i*6,10,pink,1.45)
      c.restore()
      circle(77,ground-42,41,'#111',pink,3)
      for(let i=0;i<8;i++){
        const theta=i*Math.PI/4
        line(77,ground-42,77+33*Math.cos(theta),ground-42+33*Math.sin(theta),pink,2)
      }
      circle(77,ground-42,34,'transparent',pink)
      circle(77,ground-42,9,'#111',blue,3)
      circle(77,ground-42,2.7,blue)
      c.restore()
    }
    function integrate(dt){
      for(const b of balls){
        if(!reduced.matches&&Math.hypot(b.vx,b.vy)>30&&elapsed-(b.trail.at(-1)?.[2]??-1)>.09){
          b.trail.push([b.x,b.y,elapsed])
          if(b.trail.length>15)b.trail.shift()
        }
        b.y+=b.vy*dt+g*dt*dt/2;b.vy+=g*dt;b.x+=b.vx*dt
        b.spin+=(reverse?-1:1)*b.vx*dt/R
      }
      // Resolve equal-mass impacts, including shots that hit a resting pile.
      for(let pass=0;pass<6;pass++){
        for(const [i,b] of balls.entries()){
          for(let j=0;j<i;j++){
            const other=balls[j],dx=b.x-other.x,dy=b.y-other.y
            const d=Math.hypot(dx,dy)
            if(d>=2*R)continue
            const nx=d?dx/d:1,ny=d?dy/d:0,overlap=(2*R-d)/2
            b.x+=overlap*nx;b.y+=overlap*ny
            other.x-=overlap*nx;other.y-=overlap*ny
            const impulse=.8*Math.min(0,(b.vx-other.vx)*nx+(b.vy-other.vy)*ny)
            b.vx-=impulse*nx;b.vy-=impulse*ny
            other.vx+=impulse*nx;other.vy+=impulse*ny
          }
          const left=R+121*clamp((b.y-155)/140,0,1)
          if(b.x<left){b.x=left;if(b.vx<0)b.vx=absVelocity(b.vx)}
          if(b.x>633-R){impact(633,b.y,b.vx);b.x=633-R;if(b.vx>0)b.vx=-absVelocity(b.vx)}
          if(b.y<R){impact(b.x,0,-b.vy);b.y=R;b.vy=absVelocity(b.vy)}
          if(b.y>ground-R){
            impact(b.x,ground,b.vy)
            b.y=ground-R
            b.vy=b.vy>5?-b.vy*.36:0
            b.vx*=b.vy?.74:Math.exp(-1.65*dt)
          }
        }
      }
    }
    function absVelocity(v){return Math.abs(v)*.57}
    function animate(now){
      const dt=clamp((now-last)/1000,0,.05)
      last=now
      if(recoil>0){
        recoil=Math.max(0,recoil-4*dt)
        if(!recoil)controls()
      }
      for(const hit of impacts)hit.age+=dt
      while(impacts[0]?.age>=.32)impacts.shift()
      accumulator+=dt*7*80
      const steps=sleeping?0:reduced.matches?2400:Math.floor(accumulator)
      accumulator=sleeping||reduced.matches?0:accumulator-steps
      for(let i=0;i<steps;i++){integrate(1/80);elapsed+=1/80}
      quiet=balls.every(b=>Math.hypot(b.vx,b.vy)<1.4)?quiet+steps/80:0
      sleeping=quiet>.95 || elapsed>=30
      let moving=!sleeping
      for(const b of balls){
        const resting=b.y>=ground-R-.15 && Math.hypot(b.vx,b.vy)<3
        if(resting || sleeping){
          b.vx=b.vy=0
        }
        b.el.classList.toggle('settled',resting||sleeping)
        place(b)
      }
      paint()
      if(moving||recoil||impacts.length)raf=requestAnimationFrame(animate)
      else {raf=0;save()}
    }
    function wake(){
      for(const b of balls)b.trail=[]
      elapsed=quiet=0;sleeping=false
      if(!raf){last=performance.now();raf=requestAnimationFrame(animate)}
    }
    function resize(){
      const factor=Math.max(1,canvas.clientWidth/640*Math.min(3,devicePixelRatio))
      const w=Math.round(640*factor),h=Math.round(380*factor)
      if(canvas.width===w&&canvas.height===h)return
      canvas.width=w;canvas.height=h
      c.setTransform(factor,0,0,factor,0,0);paint()
    }
    function aim(e){
      if(!aiming||!remaining.length)return
      const box=canvas.getBoundingClientRect()
      const x=(e.clientX-box.left)/box.width*640
      const y=(e.clientY-box.top)/box.height*380
      const previous=angle.value
      angle.value=Math.round(Math.atan2(ground-42-y,(reverse?640-x:x)-77)*180/Math.PI)
      if(angle.value!==previous){controls();paint()}
    }
    canvas.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;aiming=true;canvas.setPointerCapture(e.pointerId);aim(e)}
    canvas.onpointermove=e=>{if(e.isPrimary)aim(e)}
    canvas.onlostpointercapture=()=>{aiming=false}
    angle.oninput=speed.oninput=()=>{controls();paint()}
    prev.onclick=()=>{controls(-1);paint()}
    next.onclick=()=>{controls(1);paint()}
    fire.onclick=()=>{
      if(recoil)return
      if(!remaining.length)return reload()
      const p=path()
      spawn(remaining.splice(selected,1)[0],p.x,p.y,p.vx,p.vy)
      recoil=reduced.matches?0:1;controls();save();wake()
    }
    function reload(resetAim=false){
      cancelAnimationFrame(raf)
      for(const b of balls)b.el.remove()
      balls.length=impacts.length=0
      remaining.splice(0,remaining.length,...list)
      selected=raf=recoil=accumulator=0
      if(resetAim){
        angle.value=reverse?52:49
        speed.value=reverse?48:41
      }
      inspect(null);controls();paint();save()
    }
    resets.push(()=>reload(true))
    controls();resize()
    if(balls.some(b=>b.y<ground-R-.2 && !balls.some(other=>other.y>b.y && Math.hypot(other.x-b.x,other.y-b.y)<2*R+.5)))wake()
    document.fonts.ready.then(paint)
    new ResizeObserver(resize).observe(canvas)
    addEventListener('pagehide',save)
  }
  async function load(){
    let data=JSON.parse(document.querySelector('#offline').textContent)
    if(location.protocol!=='file:'){
      try{
        const response=await fetch('links.json',{cache:'no-cache'})
        if(response.ok)data=await response.json()
      }catch(error){console.warn('Using local links',error)}
    }
    for(const group of ['other','mine'])setup(group,data[group]||[])
  }
  load()
})()
