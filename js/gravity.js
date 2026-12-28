// Both images of the disk are traced from the same emitter orbits. Keep the
// lens table in the host so switching scenes or resetting reuses the solver.
function createGravityScene({
  c,lens,mouse,stars,centerline,reducedMotion,dot,line,glow,list,mix,smooth,clamp,view
}){
  const {sin,cos,exp,PI,random,hypot,abs}=Math,tau=2*PI
  let {W,S,halfStage,frozen}=view()
  const duration=7.4
  let age=0,yaw=-.19,pitch=.155,roll=0,coastX=0,coastY=0,press
  const infall=[]
  const debris=centerline.map(point=>{
    const x=point.x*1.46+4*(random()-.5),y=point.y*1.46+19+4*(random()-.5)
    const r=hypot(x,y),q=random()
    return {x,y,r,q,a:Math.atan2(y,x),noise:random(),start:1.48+r*.002+q*.38,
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
  plate.width=1620;plate.height=1044
  const resolution=180,steps=384
  const orbits=list(104,i=>{
    const u=i/103
    const r=6+16*u**1.15
    return {r,rate:.38*(6/r)**1.5,light:(.46+.54*random())*(1-u)**1.5,
      front:new Float32Array(2*steps),rear:new Float32Array(2*steps)}
  })
  const arcs=list(920,()=>({
    orbit:orbits[Math.floor(random()**1.4*orbits.length)],phase:random()*steps,
    length:3+Math.floor(random()**2*49),energy:random(),fine:random()>.68
  }))
  function band(ctx){
    const grad=ctx.createLinearGradient(-4.5,0,4.5,0)
    for(const [at,col] of [[0,'#00deff00'],[.17,'#00cfff'],[.32,'#46ffff'],
       [.47,'#d0ffff'],[.57,'#ffbaff'],[.68,'#ff36fa'],[.84,'#ef00ffbd'],[1,'#6900ff00']])
      grad.addColorStop(at,col)
    return grad
  }
  let lastPitch=-1,preview=false
  function optics(){
    // While tilting, trace every other annulus at preview resolution.
    // Restore the complete disk as soon as the camera settles.
    const moving=abs(coastY)>.01&&!frozen&&(mouse.down||!reducedMotion.matches)
    if(moving===preview&&abs(pitch-lastPitch)<(moving?.006:.001))return
    if(moving!==preview){
      preview=moving
      plate.width=preview?810:1620
      plate.height=preview?522:1044
    }
    lastPitch=pitch
    const si=sin(pitch),co=cos(pitch)
    const angles=list(steps,i=>{
      const a=tau*i/steps,x=cos(a),y=si*sin(a),z=co*sin(a)
      const projected=hypot(x,y)
      return {x:x/projected,y:y/projected,phi:Math.atan2(projected,z)}
    })
    const scale=preview?resolution/2:resolution
    paint.setTransform(scale,0,0,scale,plate.width/2,plate.height/2)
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
    paint.globalAlpha=.58;paint.filter=preview?'blur(4px)':'blur(9px)'
    paint.setTransform(1,0,0,1,0,0)
    paint.drawImage(plate,0,0)
    paint.filter=preview?'blur(13px)':'blur(26px)';paint.globalAlpha=.32
    paint.drawImage(plate,0,0)
    paint.filter='none';paint.globalAlpha=1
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
  function drawTrails(radius){
    c.save();c.rotate(yaw);c.scale(radius,radius)
    const grad=band(c)
    c.globalCompositeOperation='lighter'
    // Differential Keplerian rotation is measured in the emitter's azimuth,
    // so features move through both lensed images of the same orbit.
    c.lineCap='round'
    for(let i=0;i<arcs.length;i+=preview?2:1){
      const {orbit,phase,length,energy,fine}=arcs[i]
      const j0=phase+steps*(age*orbit.rate+roll)
      const start=Math.floor(j0),frac=j0-start
      const exposure=orbit.light*(.12+.76*energy)
      c.strokeStyle=fine?'#fff':grad
      for(let image=0;image<2;image++){
        if(image&&i%3!==0)continue
        const path=image?orbit.rear:orbit.front
        c.lineWidth=(fine?.0035:.009)*(image?.56:1)
        c.globalAlpha=exposure*(image?.35:1)*(fine?.96:.76)
        c.beginPath()
        let j=2*((start%steps+steps)%steps)
        for(let k=0;k<=length;k++){
          const next=j+2===path.length?0:j+2
          c.lineTo(mix(path[j],path[next],frac),mix(path[j+1],path[next+1],frac))
          j=next
        }
        c.stroke()
      }
    }
    c.restore()
  }
  // A sparse 4-D reference lattice. The projected grid is illustrative,
  // independent of the Schwarzschild light paths used for the disk.
  function spacetime(radius,mass){
    const base=Math.min(W*.157,halfStage*.235)
    const ca=cos(yaw*.68),sa=sin(yaw*.68)
    const cw=cos(.18+roll*.36),sw=sin(.18+roll*.36)
    const cp=cos(pitch),sp=sin(pitch)
    const bend=radius*radius*1.22
    const grid=c.createLinearGradient(0,-halfStage,0,halfStage)
    grid.addColorStop(0,'#00ffff00');grid.addColorStop(.23,'#00e6fa')
    grid.addColorStop(.77,'#00e6fa');grid.addColorStop(1,'#00ffff00')
    // Skip offscreen segments without losing curves that cross the viewport.
    let prevX,prevY,prevMask
    function project(x,y,z,w,first){
      const v=x*cw-w*sw,u=x*sw+w*cw
      const h=y*cp-z*sp,d=z*cp+y*sp
      const scale=base/Math.max(.46,1+.078*d+.058*u)
      const px=((v+.33*z)*ca-(h+.35*w)*sa)*scale
      const py=((h+.35*w)*ca+(v+.33*z)*sa)*scale
      const k=1+bend/(px*px+py*py+.4*bend+1)
      const X=px*k,Y=py*k
      const mask=(X<-W-2?1:X>W+2?2:0)|(Y<-halfStage-2?4:Y>halfStage+2?8:0)
      if(!first&&!(mask&prevMask)){
        if(prevMask)c.moveTo(prevX,prevY)
        c.lineTo(X,Y)
      }else if(first&&!mask)c.moveTo(X,Y)
      prevMask=mask;prevX=X;prevY=Y
    }
    const reach=Math.ceil(Math.max(W,halfStage)/base)+5
    c.save()
    for(const [z,w,light] of [[2,1.6,.055],[2,0,.085],[0,0,.28]]){
      c.beginPath()
      for(let j=-reach;j<=reach;j++){
        const offset=j+.5
        for(let axis=0;axis<2;axis++){
          for(let i=-reach*6;i<=reach*6;i++){
            const k=i/6
            project(axis?k:offset,axis?offset:k,z,w,i===-reach*6)
          }
        }
      }
      c.globalAlpha=light*(.56+.44*mass)
      c.strokeStyle=grid;c.lineWidth=.86/S;c.stroke()
    }
    for(const alongTime of [false,true]){
      c.beginPath()
      for(let x=-8.5;x<=8.5;x+=2)for(let y=-8.5;y<=8.5;y+=2){
        for(let k=0;k<=8;k++)project(x,y,alongTime?2:k/4,alongTime?k/5:0,k===0)
      }
      c.strokeStyle=alongTime?'#f0f':grid;c.lineWidth=.85/S
      c.globalAlpha=.09+.075*mass;c.stroke()
    }
    c.restore()
  }
  function infallFrame(age,radius){
    const scale=Math.min(W/425,halfStage/182)
    c.save();c.globalCompositeOperation='lighter'
    c.lineCap='round'
    for(const p of debris){
      if(age>=p.end)continue
      const u=clamp((age-p.start)/(p.end-p.start))
      const pull=u*u,rot=pull*(2.6+p.q*2.9+.65*sin(2*p.a))
      const angle=p.a+rot
      const jitter=sin(PI*u)*p.noise
      const distance=scale*(p.r*(1-pull)+jitter*30)
      const x=distance*cos(angle),y=distance*sin(angle)*(1-.4*pull)
      if(x*x+y*y<radius*radius)continue
      const r=(1.24+1.88*p.noise)*Math.max(.69,.92/S)*(.92+.13*cos(age*3+p.a*10))
      const opacity=smooth((p.end-age)/.3)
      c.globalAlpha=(.35+.58*p.q)*opacity
      const hot=p.noise>.93
      if(u>.17){
        const arc=.022*rot
        const back=distance+scale*.013*p.r*u
        line(x,y,back*cos(angle-arc),back*sin(angle-arc)*(1-.4*pull),hot?'#ffffffad':p.color?'#ff29f7bd':'#36fcffbd',r*.52)
      }
      c.drawImage(dust[hot?2:p.color],x-r,y-r,2*r,2*r)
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
    dispose(){layer.width=plate.width=0},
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
      c.save()
      c.beginPath();c.rect(-W,-halfStage,W*2,2*halfStage);c.clip()
      if(radius>1)optics()
      const stable=(mass===0||mass===1)&&!mouse.down&&abs(coastX)+abs(coastY)<.0001
      const key=stable?[mass,c.canvas.width,c.canvas.height,halfStage,yaw.toFixed(6),
        pitch.toFixed(6),roll.toFixed(6),lastPitch,preview].join('/'):''
      if(key&&cached===key){
        c.save();c.resetTransform();c.drawImage(layer,0,0);c.restore()
      }else{
        if(!stable)drawStars(radius,false)
        spacetime(radius,mass)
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
        drawTrails(radius)
      }
      if(infall.length)matter(dt,radius)
      c.restore()
    }
  }
}
