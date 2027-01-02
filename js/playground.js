function createPlayground(files,preview){
  const get=id=>document.getElementById(id)
  const space=get('space'),pool=get('pool'),objects=get('objects')
  const canvas=space.querySelector('canvas'),ctx=canvas.getContext('2d')
  const pause=get('pause')
  const bodies=[],items=[]
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let width,height,scale,G,drag,selected,paused=reduced.matches
  let dirty=true,step=0,last=0,elapsed=0,frameId=0
  function invalidate(){
    dirty=true
    resume()
  }
  function select(b){
    selected=b
    for(const item of items){
      item.tile.classList.toggle('selected',b===item)
      item.el.classList.toggle('selected',b===item)
    }
  }
  function mass(b,m){
    b.m=m
    b.r=Math.max(22,Math.min(77,scale*(.052+.008*Math.sqrt(m))))
    b.el.style.setProperty('--tile',2*b.r+'px')
    for(const el of [b.tile,b.el]){
      el.querySelector('span').textContent=m+' m₀'
      el.title=b.title+' · Mass '+m+' in reference units (m₀)'
    }
    invalidate()
  }
  function resize(){
    const w=space.clientWidth,h=space.clientHeight,d=Math.min(devicePixelRatio,2)
    if(!w||!h||w===width&&h===height)return
    scale=Math.min(w,h)
    G=scale**3*.00032
    canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)
    for(const b of items){
      mass(b,b.m)
      if(width){
        // Scale about the centre so turning the device preserves orbital shape.
        const ratio=scale/Math.min(width,height)
        const mapX=x=>w/2+(x-width/2)*ratio
        const mapY=y=>(h-16)/2+(y-(height-16)/2)*ratio
        b.x=clamp(mapX(b.x),b.r,w-b.r)
        b.y=clamp(mapY(b.y),b.r,h-b.r-16)
        b.vx*=ratio;b.vy*=ratio
        for(const p of b.trail){p[0]=mapX(p[0]);p[1]=mapY(p[1])}
      }
    }
    width=w;height=h;invalidate()
  }
  function remove(b){
    if(bodies.includes(b))bodies.splice(bodies.indexOf(b),1)
    b.el.remove();b.tile.classList.remove('active');b.trail=[]
    if(selected===b)select(null)
    invalidate()
  }
  // Set tangential velocities in the centre-of-mass frame for a drop or preview.
  function launch(others,b){
    const total=others.reduce((s,o)=>s+o.m,0)
    if(!total)return
    const avg=k=>others.reduce((s,o)=>s+o[k]*o.m,0)/total
    const dx=b.x-avg('x'),dy=b.y-avg('y')
    const omega=Math.sqrt(G*(total+b.m)/(dx*dx+dy*dy+(scale*.02)**2)**1.5)
    const share=b.m/(total+b.m)
    const shiftX=avg('vx')-dy*omega*share,shiftY=avg('vy')+dx*omega*share
    for(const o of others){o.vx-=shiftX;o.vy-=shiftY}
    b.vx=-dy*omega*(1-share);b.vy=dx*omega*(1-share)
  }
  function setVelocity(system,b,gesture){
    b.vx=b.vy=0
    if(gesture&&!paused&&performance.now()-gesture.last<90&&Math.hypot(gesture.vx,gesture.vy)>.22*scale){
      b.vx=gesture.vx;b.vy=gesture.vy
    }else launch(system,b)
  }
  function place(b,x,y,gesture){
    remove(b)
    b.x=clamp(x,b.r,width-b.r);b.y=clamp(y,b.r,height-b.r-16)
    setVelocity(bodies,b,gesture)
    bodies.push(b);objects.append(b.el);b.tile.classList.add('active');select(b)
  }
  function start(e,b,fromPool){
    if(drag||e.button!==0)return
    const rect=space.getBoundingClientRect()
    const x=e.clientX-rect.left,y=e.clientY-rect.top
    drag={b,id:e.pointerId,x,y,ox:b.x,oy:b.y,fromPool,active:bodies.includes(b),last:e.timeStamp,vx:0,vy:0}
    e.currentTarget.setPointerCapture(e.pointerId)
    select(b)
  }
  function move(e){
    if(!drag||e.pointerId!==drag.id)return
    const d=drag,b=d.b,rect=space.getBoundingClientRect()
    const x=e.clientX-rect.left,y=e.clientY-rect.top
    if(!d.moved && Math.hypot(x-d.x,y-d.y)<5)return
    const first=!d.moved
    if(first){
      if(d.fromPool&&e.pointerType==='touch'&&Math.abs(x-d.x)>Math.abs(y-d.y))return
      d.moved=true
      if(!d.active)objects.append(b.el)
      b.el.classList.add('dragging')
    }
    const dt=Math.max(.01,(e.timeStamp-d.last)/1000)
    const X=d.fromPool?x:d.ox+x-d.x,Y=d.fromPool?y:d.oy+y-d.y
    d.vx=clamp((X-(first&&d.fromPool?d.x:b.x))/dt,-scale,scale)
    d.vy=clamp((Y-(first&&d.fromPool?d.y:b.y))/dt,-scale,scale)
    d.last=e.timeStamp;b.x=X;b.y=Y;invalidate()
    // A stationary hold changes the predicted launch from a flick to an orbit.
    clearTimeout(d.preview)
    d.preview=setTimeout(invalidate,95)
  }
  function finish(e){
    if(!drag||drag.id!==e.pointerId)return
    const d=drag,b=d.b
    clearTimeout(d.preview)
    drag=null;b.el.classList.remove('dragging')
    if(!d.moved){resume();return}
    b.skip=true
    if(e.type!=='pointerup' || b.y<0 || b.x<0 || b.x>width || (d.fromPool && b.y>height)){
      b.x=d.ox;b.y=d.oy
      if(!d.active)b.el.remove()
    }else if(b.y>height)remove(b)
    else place(b,b.x,b.y,d)
    invalidate()
  }
  for(const [i,file] of files.entries()){
    const tile=document.createElement('button')
    tile.className='piece'
    const title=file.title||file.name
    const img=new Image()
    img.loading='lazy';img.decoding='async'
    img.src=file.icon||file.thumbnail||file.poster||file.web;img.alt=title;img.draggable=false
    if(file.type==='website')tile.classList.add('project')
    if(file.url){
      const platform=file.platform?' on '+file.platform:''
      tile.setAttribute('aria-label','Open '+title+platform+' in a new tab')
      tile.title=title+platform+' ↗'
    }
    tile.append(img,document.createElement('span'));pool.append(tile)
    const el=tile.cloneNode(true)
    const b={el,tile,title,category:file.category||'digital',m:10+(i*23)%87,x:0,y:0,vx:0,vy:0,trail:[],color:['#00ffff','#ff00ff'][i%2]}
    items.push(b)
    for(const target of [tile,el]){
      target.onpointerdown=e=>{if(e.isPrimary){b.skip=false;start(e,b,target===tile)}}
      target.onpointermove=move
      target.onpointerup=target.onpointercancel=target.onlostpointercapture=finish
      target.onclick=e=>{
        if(e.detail && b.skip)return
        select(b);preview(file)
      }
      target.onkeydown=e=>{
        if(e.key==='Delete')remove(b)
        if(e.key===' '){
          e.preventDefault()
          if(!bodies.includes(b))place(b,width/2+Math.cos(i)*scale*.27,height/2+Math.sin(i)*scale*.27)
        }
      }
    }
  }
  // Fixed-step leapfrog integration with softened pairwise gravity.
  function kick(system,dt){
    for(let i=0;i<system.length;i++)for(let j=0;j<i;j++){
      const a=system[i],b=system[j],x=b.x-a.x,y=b.y-a.y
      const d2=x*x+y*y+(scale*.02)**2
      const f=G*dt/(d2*Math.sqrt(d2))
      a.vx+=x*f*b.m;a.vy+=y*f*b.m;b.vx-=x*f*a.m;b.vy-=y*f*a.m
    }
  }
  function integrate(system,dt){
    kick(system,dt/2)
    for(const b of system){b.x+=b.vx*dt;b.y+=b.vy*dt}
    for(let i=0;i<system.length;i++){
      const a=system[i]
      for(let j=0;j<i;j++){
        const b=system[j],dx=b.x-a.x,dy=b.y-a.y,r=Math.sqrt(dx*dx+dy*dy)
        const overlap=a.r+b.r-r
        if(overlap<=0)continue
        const nx=r?dx/r:1,ny=r?dy/r:0,u=a.m/(a.m+b.m),v=1-u
        const impulse=1.94*Math.min(0,(b.vx-a.vx)*nx+(b.vy-a.vy)*ny)
        a.x-=nx*overlap*v;a.y-=ny*overlap*v;b.x+=nx*overlap*u;b.y+=ny*overlap*u
        a.vx+=nx*impulse*v;a.vy+=ny*impulse*v;b.vx-=nx*impulse*u;b.vy-=ny*impulse*u
      }
    }
    for(const b of system){
      const x=clamp(b.x,b.r,width-b.r),y=clamp(b.y,b.r,height-b.r-16)
      if((b.x-x)*b.vx>0)b.vx*=-.95
      if((b.y-y)*b.vy>0)b.vy*=-.95
      b.x=x;b.y=y
    }
    kick(system,dt/2)
  }
  function advance(dt){
    integrate(bodies,dt)
    if(step++%5!==0)return
    for(const b of bodies){
      b.trail.push([b.x,b.y])
      if(b.trail.length>380)b.trail.shift()
    }
  }
  // Integrate copies, including collisions and wall bounces, without advancing the scene.
  function previewDrop(body){
    if(body.y<0||body.y>height||body.x<0||body.x>width)return
    const copy=({x,y,vx,vy,r,m})=>({x,y,vx,vy,r,m})
    const system=bodies.filter(o=>o!==body).map(copy)
    const b=copy(body)
    b.x=clamp(b.x,b.r,width-b.r)
    b.y=clamp(b.y,b.r,height-b.r-16)
    setVelocity(system,b,drag)
    if(!system.length&&!b.vx&&!b.vy)return
    system.push(b)
    // Bound the work for very crowded scenes while retaining the same time step.
    const steps=Math.min(720,Math.floor(16000/system.length**2))
    ctx.save()
    ctx.lineWidth=1.6;ctx.strokeStyle='cyan';ctx.globalAlpha=.84
    ctx.setLineDash([5,6])
    ctx.beginPath();ctx.moveTo(b.x,b.y)
    for(let i=1;i<=steps;i++){
      integrate(system,1/120)
      if(i%3===0||i===steps)ctx.lineTo(b.x,b.y)
    }
    ctx.stroke()
    ctx.translate(b.x,b.y)
    ctx.rotate(Math.atan2(b.vy,b.vx))
    ctx.fillStyle='magenta'
    ctx.fill(new Path2D('M9 0L-6 -5L-3 0L-6 5Z'))
    ctx.restore()
  }
  // Contours of the softened gravitational potential. Sample in screen space
  // and interpolate the crossing of each level along a cell's four edges.
  const levels=Array.from({length:15},(_,k)=>.72*1.18**k)
  let grid,band
  function contours(){
    const sources=drag?.moved&&!drag.active?[...bodies,drag.b]:bodies
    if(!sources.length)return
    const total=sources.reduce((sum,b)=>sum+b.m,0)
    const pitch=Math.max(8,Math.ceil(Math.max(width,height)/102))
    const cols=Math.ceil(width/pitch)+1,rows=Math.ceil(height/pitch)+1
    if(grid?.length!==rows*cols){
      grid=new Float32Array(rows*cols)
      band=new Uint8Array(rows*cols)
    }
    const soft=(scale*.02)**2
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      let value=0
      for(const body of sources){
        const dx=i*pitch-body.x,dy=j*pitch-body.y
        value+=body.m/Math.sqrt(dx*dx+dy*dy+soft)
      }
      const n=i+j*cols
      grid[n]=scale*value/total
      let k=0
      while(k<levels.length && grid[n]>=levels[k])k++
      band[n]=k
    }
    // Visit a cell once. Only levels between its lowest and highest
    // corners can cross it. Two paths share all fifteen levels' strokes.
    const major=new Path2D(),minor=new Path2D()
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
      const n=j*cols+i,A=band[n],B=band[n+1],C=band[n+1+cols],D=band[n+cols]
      if(A===B&&B===C&&C===D)continue
      const x=i*pitch,y=j*pitch,a=grid[n],b=grid[n+1],c=grid[n+1+cols],d=grid[n+cols]
      const end=Math.max(A,B,C,D)
      for(let k=Math.min(A,B,C,D);k<end;k++){
        const level=levels[k],path=k%3?minor:major
        const top=(A>k)!==(B>k),right=(B>k)!==(C>k),bottom=(C>k)!==(D>k)
        if(top)path.moveTo(x+pitch*(level-a)/(b-a),y)
        if(right){
          const py=y+pitch*(level-b)/(c-b)
          if(top)path.lineTo(x+pitch,py)
          else path.moveTo(x+pitch,py)
        }
        if(bottom){
          const px=x+pitch*(level-d)/(c-d)
          if(top===right)path.moveTo(px,y+pitch)
          else path.lineTo(px,y+pitch)
        }
        if((D>k)!==(A>k))path.lineTo(x,y+pitch*(level-a)/(d-a))
      }
    }
    ctx.save()
    const tint=ctx.createLinearGradient(width*.14,0,width*.86,height)
    tint.addColorStop(0,'#00ffff');tint.addColorStop(.48,'#56acff');tint.addColorStop(1,'#ff00ff')
    ctx.strokeStyle=tint
    ctx.globalAlpha=drag?.moved ? .40 : .24
    ctx.lineWidth=1.2;ctx.stroke(major)
    ctx.globalAlpha*=.64
    ctx.lineWidth=.85;ctx.stroke(minor)
    ctx.restore()
  }
  function draw(){
    ctx.clearRect(0,0,width,height)
    contours()
    ctx.save()
    ctx.lineCap='round'
    for(const b of bodies){
      if(drag?.moved&&drag.b===b)continue
      ctx.strokeStyle=ctx.fillStyle=b.color
      const points=b.trail
      // Batch the fading trail in short strokes. Dots mark equal time intervals.
      for(let j=1;j<points.length;j+=8){
        const k=j/points.length
        ctx.globalAlpha=.09+.84*k*k
        ctx.lineWidth=.85+k
        ctx.beginPath();ctx.moveTo(points[j-1][0],points[j-1][1])
        for(let n=j;n<Math.min(points.length,j+8);n++)ctx.lineTo(points[n][0],points[n][1])
        ctx.stroke()
        if(j%32===1){
          ctx.beginPath();ctx.arc(points[j][0],points[j][1],1.9,0,2*Math.PI);ctx.fill()
        }
      }
    }
    if(drag?.moved)previewDrop(drag.b)
    if(bodies.length>1&&!drag?.moved){
      const m=bodies.reduce((sum,b)=>sum+b.m,0)
      const avg=axis=>bodies.reduce((sum,b)=>sum+b.m*b[axis],0)/m
      ctx.translate(avg('x'),avg('y'));ctx.strokeStyle='#00ffff';ctx.globalAlpha=.8
      ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2)
      ctx.moveTo(-10,0);ctx.lineTo(10,0);ctx.moveTo(0,-10);ctx.lineTo(0,10);ctx.stroke()
    }
    ctx.restore()
    for(const b of items)if(b.el.isConnected)b.el.style.transform='translate('+ (b.x-b.r)+'px,'+(b.y-b.r)+'px)'
    const clear=get('clear'),action=bodies.length?'Clear':'Reset ↻'
    if(clear.textContent!==action)clear.textContent=action
    dirty=false
  }
  function sync(){pause.textContent=paused?'Play':'Pause'}
  reduced.onchange=()=>{if(reduced.matches){paused=true;sync()}}
  pause.onclick=()=>{paused=!paused;sync();resume()}
  function syncShelf(){
    if(!pool.clientWidth)return
    get('prev').disabled=get('next').disabled=pool.scrollWidth<=pool.clientWidth+1
  }
  new ResizeObserver(syncShelf).observe(pool)
  for(const [id,dir] of [['prev',-1],['next',1]])get(id).onclick=()=>{
    const end=pool.scrollWidth-pool.clientWidth
    const visible=pool.querySelectorAll('.piece:not([hidden])')
    const stride=visible.length>1?visible[1].offsetLeft-visible[0].offsetLeft:0
    if(!stride||end<=0)return
    const page=Math.max(1,Math.floor(pool.clientWidth/stride))*stride
    let left=pool.scrollLeft+dir*page
    if(dir<0 && pool.scrollLeft<=1)left=end
    if(dir>0 && pool.scrollLeft>=end-1)left=0
    pool.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  resize();sync()
  function restore(){
    for(const b of [...bodies])remove(b)
    if(items.length<2)return
    const a=items.find(b=>b.title==='Planet.png')||items[0],b=items.find(b=>b.title==='Crystal2.png'&&b!==a)||items.find(b=>b!==a)
    a.color='#ff00ff';b.color='#00ffff'
    mass(a,72);mass(b,30)
    const radius=Math.min(scale*.366,(height-16)/2-b.r-3,width/2-b.r-3)
    place(a,width/2-radius*b.m/a.m,height/2-8);place(b,width/2+radius,height/2-8)
    // Prefill a little less than one revolution for a continuous first frame.
    const omega=Math.sqrt(G*(a.m+b.m)/((b.x-a.x)**2+(scale*.02)**2)**1.5)
    for(let i=0;i<Math.min(1870,5.78*120/omega);i++)advance(1/120)
    select(a)
  }
  restore()
  get('clear').onclick=()=>{
    if(!bodies.length)restore()
    else for(const b of [...bodies])remove(b)
  }
  function frame(now){
    frameId=0
    if(get('gravity').hidden||get('viewer').open)return
    if(!paused&&!drag&&bodies.length&&scrollY<innerHeight){
      elapsed+=clamp((now-last)/1000,0,.05)
      while(elapsed>=1/120){advance(1/120);elapsed-=1/120}
      dirty=true
    }
    if(dirty)draw()
    last=now
    if(!paused&&!drag&&bodies.length)frameId=requestAnimationFrame(frame)
  }
  function resume(){
    if(frameId||get('gravity').hidden||get('viewer').open)return
    last=performance.now()
    frameId=requestAnimationFrame(frame)
  }
  get('viewer').addEventListener('close',resume)
  new ResizeObserver(resize).observe(space)
  resume()
  return {
    show(){resize();syncShelf();resume()},
    filter(category){
      for(const b of items)b.tile.hidden=category!=='all'&&category!==b.category
      pool.scrollTo({left:0,behavior:'instant'})
      syncShelf()
    },
    add(i){
      place(items[i],width/2+Math.cos(i)*scale*.27,height/2+Math.sin(i)*scale*.27)
      invalidate()
    }
  }
}
