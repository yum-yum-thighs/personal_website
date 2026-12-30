// Both images of the disk are traced from the same emitter orbits. Keep the
// lens table in the host so switching scenes or resetting reuses the solver.
function createGravityScene({
  c,lens,mouse,stars,centerline,reducedMotion,dot,glow,list,mix,smooth,clamp,view
}){
  const {sin,cos,exp,PI,random,hypot,abs}=Math,tau=2*PI
  let {W,S,halfStage,frozen}=view()
  const duration=7.4
  let age=0,yaw=-.19,pitch=.155,roll=0,coastX=0,coastY=0,press
  const infall=[]
  const debris=centerline.map(point=>{
    const x=point.x*1.46+4*(random()-.5),y=point.y*1.46+19+4*(random()-.5)
    const r=hypot(x,y),q=random()
    const a=Math.atan2(y,x)
    return {r,q,a,turn:2.6+q*2.9+.65*sin(2*a),noise:random(),start:1.48+r*.002+q*.38,
      end:3.25+r*.006+q*1.29,color:x+random()*110-55<0?0:1}
  })
  // The same mass samples drive the signature, the infall and the growing shadow.
  const dust=['#18f5ff','#ff38fb','#ffffff'].map(color=>{
    const tile=document.createElement('canvas')
    tile.width=tile.height=32
    const g=tile.getContext('2d'),ramp=g.createRadialGradient(16,16,0,16,16,16)
    ramp.addColorStop(0,'#fff');ramp.addColorStop(.2,color)
    ramp.addColorStop(.41,color+'99');ramp.addColorStop(1,color+'00')
    g.fillStyle=ramp;g.fillRect(0,0,32,32)
    return tile
  })
  const arrivals=debris.map(p=>p.end).sort((a,b)=>a-b)
  function massAt(time){
    let lo=0,hi=arrivals.length
    while(lo<hi){
      const mid=(lo+hi)>>1
      if(arrivals[mid]<time)lo=mid+1
      else hi=mid
    }
    return lo/arrivals.length
  }
  const plate=document.createElement('canvas'),paint=plate.getContext('2d')
  // Only the soft halo needs a blur. Keep the sharp ray image out of that pass.
  const bloom=document.createElement('canvas'),light=bloom.getContext('2d')
  bloom.width=540;bloom.height=348
  const steps=512
  const orbits=list(104,i=>{
    const u=i/103
    const r=6+16*u**1.15
    return {r,rate:.38*(6/r)**1.5,light:(.46+.54*random())*(1-u)**1.5,
      front:new Float32Array(2*steps),rear:new Float32Array(2*steps)}
  })
  const arcs=list(920,()=>({
    orbit:orbits[Math.floor(random()**1.4*orbits.length)],phase:random()*steps,
    length:(3+random()**2*49)*steps/384,energy:random(),fine:random()>.68
  }))
  function band(ctx){
    const grad=ctx.createLinearGradient(-4.5,0,4.5,0)
    for(const [at,col] of [[0,'#00deff00'],[.17,'#00cfff'],[.32,'#46ffff'],
       [.47,'#d0ffff'],[.57,'#ffbaff'],[.68,'#ff36fa'],[.84,'#ef00ffbd'],[1,'#6900ff00']])
      grad.addColorStop(at,col)
    return grad
  }
  let lastPitch=-1,preview=false,resolution=0
  // Sample evenly in the mean of orbital and projected azimuth. Near edge-on,
  // a small step around the disk can sweep a large angle around the shadow.
  // Convert uniform orbital motion back to this mesh for the moving strands.
  function meshIndex(phase){
    const a=phase*tau/steps,x=cos(a),y=sin(a),s=sin(lastPitch)
    return phase+Math.atan2((s-1)*x*y,x*x+s*y*y)*steps/(2*tau)
  }
  function optics(){
    // Keep the edge detail while tilting. Only thin out the radial samples.
    const moving=abs(coastY)>.01&&!frozen&&(mouse.down||!reducedMotion.matches)
    const pixels=size()*S*c.canvas.width/innerWidth
    const target=clamp(Math.ceil(pixels*1.25/20)*20,200,440)
    if(target===resolution&&moving===preview&&abs(pitch-lastPitch)<(moving?.004:.0003))return
    preview=moving
    if(target!==resolution){
      resolution=target
      plate.width=9*resolution
      plate.height=Math.round(5.8*resolution)
    }
    lastPitch=pitch
    const si=sin(pitch),co=cos(pitch)
    const angles=list(steps,i=>{
      const mid=tau*i/steps
      const a=mid+.5*Math.asin((1-si)/(1+si)*sin(2*mid))
      const x=cos(a),y=si*sin(a),z=co*sin(a)
      const projected=hypot(x,y)
      return {x:x/projected,y:y/projected,phi:Math.atan2(projected,z)}
    })
    paint.setTransform(resolution,0,0,resolution,plate.width/2,plate.height/2)
    paint.clearRect(-4.5,-2.9,9,5.8)
    paint.globalCompositeOperation='lighter'
    const color=band(paint)
    // Trace the direct and once-wrapped images of each physical annulus.
    for(const orbit of orbits){
      for(let j=0;j<steps;j++){
        const {x,y,phi}=angles[j]
        const b=lens.impact(orbit.r,phi)/SchwarzschildLens.critical
        const other=-lens.impact(orbit.r,tau-phi)/SchwarzschildLens.critical
        orbit.front[j*2]=x*b;orbit.front[j*2+1]=y*b
        orbit.rear[j*2]=x*other;orbit.rear[j*2+1]=y*other
      }
    }
    for(const key of ['rear','front']){
      paint.fillStyle=paint.strokeStyle=color
      let prev
      for(let i=0;i<orbits.length;i+=preview?2:1){
        const orbit=orbits[i]
        const path=new Path2D(),xy=orbit[key]
        for(let j=0;j<steps;j++)path.lineTo(xy[2*j],xy[2*j+1])
        path.closePath()
        const direct=key==='front'
        if(prev){
          const strip=new Path2D(path)
          strip.addPath(prev)
          paint.globalAlpha=orbit.light*(direct?.45:.22)
          paint.fill(strip,'evenodd')
        }
        paint.globalAlpha=orbit.light*(direct?.22:.068)
        paint.lineWidth=direct?.008:.005
        paint.stroke(path)
        prev=path
      }
    }
    // Bloom is computed only when the observer changes inclination.
    light.clearRect(0,0,bloom.width,bloom.height)
    light.drawImage(plate,0,0,bloom.width,bloom.height)
    light.globalCompositeOperation='lighter'
    light.globalAlpha=.55;light.filter='blur(9px)'
    light.drawImage(bloom,0,0)
    light.filter='blur(3px)';light.globalAlpha=1
    light.globalCompositeOperation='copy'
    light.drawImage(bloom,0,0)
    light.filter='none';light.globalCompositeOperation='source-over'
    paint.globalAlpha=.58
    paint.setTransform(1,0,0,1,0,0)
    paint.drawImage(bloom,0,0,plate.width,plate.height)
    paint.globalAlpha=1
  }
  function diskBase(radius){
    c.save();c.rotate(yaw);c.scale(radius,radius)
    const grad=band(c)
    const soft=c.createRadialGradient(0,0,.98,0,0,2.8)
    soft.addColorStop(0,'#000');soft.addColorStop(.3,'#000c');soft.addColorStop(1,'#0000')
    dot(0,0,2.8,soft)
    dot(0,0,1,'#000')
    c.globalCompositeOperation='lighter'
    const halo=c.createRadialGradient(0,0,.94,0,0,1.24)
    halo.addColorStop(0,'#9982ff00');halo.addColorStop(.17,'#c29dff48')
    halo.addColorStop(.2,'#e7ffffc0');halo.addColorStop(.23,'#ceaeff4a')
    halo.addColorStop(.4,'#9795ff20');halo.addColorStop(1,'#457bff00')
    dot(0,0,1.24,halo)
    c.strokeStyle=grad;c.lineWidth=.009;c.beginPath();c.arc(0,0,1,0,tau);c.stroke()
    c.drawImage(plate,-4.5,-2.9,9,5.8)
    c.restore()
  }
  // Group equal-width, similar-brightness paths before submitting them to
  // the canvas. Each strand keeps its own phase, length and orbital period.
  const batches=new Map()
  for(let i=0;i<arcs.length;i++){
    const arc=arcs[i],{fine,orbit,energy}=arc
    const exposure=orbit.light*(.12+.76*energy)*(fine?.96:.76)
    for(const rear of [false,true]){
      if(rear&&i%3!==0)continue
      const alpha=Math.round(16*exposure*(rear?.35:1))/16
      if(!alpha)continue
      const width=(fine?.0035:.009)*(rear?.56:1)
      const key=width+'/'+alpha
      if(!batches.has(key))batches.set(key,{fine,width,alpha,paths:[]})
      batches.get(key).paths.push({arc,path:rear?orbit.rear:orbit.front,index:i})
    }
  }
  // Leave more of the frame for the bending grid and infalling particles
  // while the shadow is small. Keep the same strands as the budget grows.
  let density=1,slowFrames=0,frames=0,steady=0
  function drawTrails(radius,mass,dt){
    if(dt>0&&mass===1&&!preview&&!mouse.down){
      if(dt>.022)slowFrames++
      if(++frames===30){
        if(slowFrames>2){density=Math.max(.28,density-.18);steady=0}
        else if(slowFrames===0&&++steady>=5){density=Math.min(1,density+.05);steady=0}
        frames=slowFrames=0
      }
    }
    const share=Math.min(density,preview ? .5 : .15+.85*mass*mass)
    const count=Math.ceil(arcs.length*share)
    c.save();c.rotate(yaw);c.scale(radius,radius)
    const grad=band(c)
    c.globalCompositeOperation='lighter'
    c.lineCap='round'
    for(const {fine,width,alpha,paths} of batches.values()){
      c.strokeStyle=fine?'#fff':grad
      c.lineWidth=width
      c.globalAlpha=Math.min(1,alpha/Math.sqrt(share))
      c.beginPath()
      for(const {arc,path,index} of paths){
        if(index>=count)break
        const {phase,length,orbit}=arc
        const t=phase+steps*(age*orbit.rate+roll)
        const start=meshIndex(t),end=meshIndex(t+length)
        for(let u=start;;u=Math.min(end,Math.floor(u)+2)){
          const sample=Math.floor(u),frac=u-sample
          const j=2*((sample%steps+steps)%steps),next=j+2===path.length?0:j+2
          const x=mix(path[j],path[next],frac),y=mix(path[j+1],path[next+1],frac)
          if(u===start)c.moveTo(x,y)
          else c.lineTo(x,y)
          if(u===end)break
        }
      }
      c.stroke()
    }
    c.restore()
  }
  // Flamm's paraboloid. Outside a circle of radius rs on the reference
  // grid, map each radial increment to the same proper distance. The embedding
  // has its own orthographic view, separate from the lensed image of the disk.
  const grid={rs:-1,spacing:0,reach:0,rows:[]}
  function buildGrid(rs,spacing,reach){
    // A camera drag only needs to project the existing surface again.
    if(grid.rs===rs&&grid.spacing===spacing&&grid.reach>=reach)return
    grid.rs=rs;grid.spacing=spacing;grid.reach=reach
    for(let j=0;j<reach;j++){
      const offset=(j+.5)*spacing
      const row=(grid.rows[j]??=[])
      row.length=0
      // Stop each half-line at the horizon. Increase the sample spacing
      // in the nearly flat outer region.
      const start=Math.sqrt(Math.max(0,rs*rs-offset*offset))
      for(let along=start;along<=(reach+1)*spacing;){
        const rho=Math.sqrt(offset*offset+along*along)
        const {r,z}=SchwarzschildSlice.at(Math.max(0,rho-rs),rs)
        row.push(offset*r/rho,along*r/rho,z)
        along+=Math.min(spacing*.8,rho*.12)
      }
    }
  }
  function spatialGrid(radius,mass){
    const rs=SchwarzschildSlice.horizon(radius)
    const tilt=.08+pitch,ct=cos(tilt),st=sin(tilt)
    const cr=cos(roll),sr=sin(roll)
    const extent=hypot(W,halfStage)
    const spacing=Math.max(.5*size(),24/S,extent/30)
    const reach=Math.ceil((extent+5*radius)/(spacing*ct))+1
    buildGrid(rs,spacing,reach)
    c.save()
    c.rotate(yaw)
    c.lineWidth=1/S
    c.strokeStyle='#00e6fa'
    c.globalAlpha=.14+.18*mass
    c.beginPath()
    // Reflect each half-line across the axes. Leave the throat open.
    for(let j=0;j<reach;j++){
      const row=grid.rows[j]
      for(let axis=0;axis<2;axis++)for(let side=-1;side<=1;side+=2){
        for(let sign=-1;sign<=1;sign+=2){
          for(let k=0;k<row.length;k+=3){
            const a=side*row[k],b=sign*row[k+1]
            const x=axis?b:a,y=axis?a:b
            const X=x*cr-y*sr,Y=(x*sr+y*cr)*ct+(3*rs-row[k+2])*st
            if(k===0)c.moveTo(X,Y)
            else c.lineTo(X,Y)
          }
        }
      }
    }
    c.stroke()
    c.restore()
    // Fade the outer edges once instead of shading every line segment.
    c.save()
    const edge=halfStage*.46
    const fade=c.createLinearGradient(0,-halfStage,0,-halfStage+edge)
    fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000')
    c.fillStyle=fade
    c.fillRect(-W,-halfStage,2*W,edge)
    c.scale(1,-1)
    c.fillRect(-W,-halfStage,2*W,edge)
    c.restore()
  }
  const streaks=list(24,()=>[])
  function infallFrame(age,radius){
    const scale=Math.min(W/425,halfStage/182)
    c.save();c.globalCompositeOperation='lighter'
    c.lineCap='round'
    // Adjacent pen samples overlap at screen resolution. Render one larger
    // sprite per triplet, keeping every sample for the mass calculation.
    const spread=smooth((age-1.6)/1.3)
    const sizeUnit=(1+.45*spread)*Math.max(.69,.92/S)
    for(let i=0;i<debris.length;i+=spread===1?3:1){
      const fade=i%3 ? 1-spread : 1
      const p=debris[i]
      if(age>=p.end)continue
      const u=clamp((age-p.start)/(p.end-p.start))
      const pull=u*u,rot=pull*p.turn
      const angle=p.a+rot
      const jitter=sin(PI*u)*p.noise
      const distance=scale*(p.r*(1-pull)+jitter*30)
      const x=distance*cos(angle),y=distance*sin(angle)*(1-.4*pull)
      if(x*x+y*y<radius*radius)continue
      const r=(1.24+1.88*p.noise)*sizeUnit*(.92+.13*cos(age*3+p.a*10))
      const opacity=fade*(.35+.58*p.q)*smooth((p.end-age)/.3)
      c.globalAlpha=opacity
      const hot=p.noise>.93
      if(u>.17){
        const arc=.022*rot
        const back=distance+scale*.013*p.r*u
        const group=(hot?2:p.color)*8+(p.noise>.5?4:0)+Math.floor(opacity*4)
        streaks[group].push(x,y,back*cos(angle-arc),back*sin(angle-arc)*(1-.4*pull))
      }
      c.drawImage(dust[hot?2:p.color],x-r,y-r,2*r,2*r)
    }
    for(let i=0;i<streaks.length;i++){
      const points=streaks[i]
      if(!points.length)continue
      c.beginPath()
      for(let j=0;j<points.length;j+=4){
        c.moveTo(points[j],points[j+1])
        c.lineTo(points[j+2],points[j+3])
      }
      c.strokeStyle=i>=16?'#ffffffad':i>=8?'#ff29f7bd':'#36fcffbd'
      c.lineWidth=sizeUnit*(i%8>=4?1.26:.82)
      c.globalAlpha=(i%4+.5)/4
      c.stroke()
      points.length=0
    }
    c.restore()
  }
  function kick(){
    if(age<duration-.6||view().frozen)return
    const r=hypot(mouse.x,mouse.y)
    if(r<size())return
    const a=Math.atan2(mouse.y,mouse.x)
    for(let i=0;i<28;i++)infall.push({r:r*(.97+.06*random()),a:a+.075*(random()-.5),v:.72+random()*.46})
    if(infall.length>168)infall.splice(0,28)
  }
  function matter(dt,radius){
    c.save()
    for(let i=infall.length-1;i>=0;i--){
      const p=infall[i],f=dt*p.v,k=(radius/p.r)**1.5
      p.r-=f*radius*(.61+1.25*k)
      p.a+=f*(.55+4.5*k)
      if(p.r<radius){infall.splice(i,1);continue}
      c.globalAlpha=.74*smooth((p.r-radius)/15)
      c.strokeStyle=i%3?'#00ffff':'#ff00ff';c.lineWidth=1/S
      c.beginPath();c.arc(0,0,p.r,p.a-.07*k,p.a);c.stroke()
      dot(p.r*cos(p.a),p.r*sin(p.a),1.15/S,'#fff')
    }
    c.restore()
  }
  // Cache only the stationary light and lattice. Rebuild them when the
  // camera or viewport changes. The foreground trails always run live.
  const layer=document.createElement('canvas')
  const texture=layer.getContext('2d',{alpha:false})
  let cached=''
  function saveLayer(){
    if(layer.width!==c.canvas.width||layer.height!==c.canvas.height){
      layer.width=c.canvas.width;layer.height=c.canvas.height
    }
    texture.drawImage(c.canvas,0,0)
  }
  function drawStars(radius,foreground){
    c.fillStyle='#b5fcff'
    for(const [x,y,r,o] of stars){
      const px=x*W+18*sin(yaw+o),py=y*halfStage+11*sin(pitch+o)
      const d2=px*px+py*py
      const k=1+1.65*radius*radius/(d2+radius*radius+1)
      // A foreground star must still pass behind the same shadow as a
      // background star, including the soft edge of the radial gradient.
      let visible=1
      if(foreground&&radius>0){
        const d=Math.sqrt(d2)*k/radius
        if(d<=1)continue
        const u=clamp((d-.98)/1.82)
        visible=u<.3?.2*u/.3:.2+.8*(u-.3)/.7
      }
      c.globalAlpha=visible*(.23+.17*sin(o+age*.77))*smooth((halfStage-abs(py))*S/40)
      c.fillRect(px*k,py*k,r/S,r/S)
    }
    c.globalAlpha=1
  }
  function size(){return Math.min(W*.245,halfStage*.385,180)}
  return {
    dispose(){layer.width=plate.width=bloom.width=0},
    down(){press={x:mouse.x,y:mouse.y};coastX=coastY=0},
    move(){
      if(press&&hypot(mouse.x-press.x,mouse.y-press.y)*S<4)return
      press=null
      coastX=mouse.dx*.042;coastY=mouse.dy*.024
      yaw+=mouse.dx*.005
      pitch=clamp(pitch+mouse.dy*.002,.067,.51)
      roll+=mouse.dx*.0016
    },
    up(e){if(press&&e.type==='pointerup')kick();press=null},
    draw(dt){
      ;({W,S,halfStage,frozen}=view())
      if(!mouse.down&&!reducedMotion.matches){
        yaw+=coastX*dt;pitch=clamp(pitch+coastY*dt,.067,.51)
      }
      coastX*=exp(-dt*5);coastY*=exp(-dt*5)
      age+=dt
      const mass=massAt(age),radius=size()*mass
      if(radius>1)optics()
      const stable=(mass===0||mass===1)&&!mouse.down&&abs(coastX)+abs(coastY)<.0001
      const key=stable?[mass,c.canvas.width,c.canvas.height,halfStage,yaw.toFixed(6),
        pitch.toFixed(6),roll.toFixed(6),lastPitch,preview].join('/'):''
      const reuse=key&&cached===key
      if(reuse){
        c.save();c.resetTransform();c.drawImage(layer,0,0);c.restore()
      }else{
        c.fillStyle='#000';c.fillRect(-W-1,-innerHeight/S,2*W+2,2*innerHeight/S)
      }
      c.save()
      c.beginPath();c.rect(-W,-halfStage,W*2,2*halfStage);c.clip()
      if(!reuse){
        if(!stable)drawStars(radius,false)
        spatialGrid(radius,mass)
        if(stable){
          if(radius>1)diskBase(radius)
          saveLayer()
        }
        cached=key
      }
      if(stable)drawStars(radius,true)
      // The core brightens only as the innermost strokes reach the centre.
      const spark=smooth((age-2.34)/1.12)*(1-smooth((age-3.58)/1.09))
      if(spark>0){
        c.save();c.globalCompositeOperation='lighter'
        glow(0,0,130*spark,'#d344ff',.6*spark)
        glow(0,0,58*spark,'#64ffff',spark)
        glow(0,0,29*spark,'#ffffff',spark)
        c.restore()
      }
      if(age<arrivals.at(-1))infallFrame(age,radius)
      if(radius>1){
        if(!stable)diskBase(radius)
        drawTrails(radius,mass,dt)
      }
      if(infall.length)matter(dt,radius)
      c.restore()
    }
  }
}
