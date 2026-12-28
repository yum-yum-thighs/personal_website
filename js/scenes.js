function createLetterScenes(canvas,c,letters,wire,exit,signatureTexture,openingTexture,signaturePaths,centerline){
  const $=s=>document.querySelector(s)
  const lab=$('#lab'), choices=$('#choices'), hint=$('#hint')
  const {sin,cos,sqrt,exp,PI,random,hypot,abs}=Math, tau=2*PI
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
  const smooth=x=>clamp(x)**2*(3-2*clamp(x))
  const mix=(a,b,k)=>a+(b-a)*k
  const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  let W,H,S,Y,D,halfStage,frame,last,scene,active=false,index=0,t,accent
  const mouse={x:0,y:0,down:false,dx:0,dy:0}
  function line(x,y,X,Z,color,width=1){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Z);c.stroke()
  }
  function dot(x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  function glow(x,y,r,col,opacity=1){
    c.save();c.globalAlpha*=opacity
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
  }
  function stroke(path,color,width){
    c.lineWidth=width;c.strokeStyle=color;c.stroke(path)
  }
  function sample(path){
    const el=document.createElement('canvas');el.width=530;el.height=200
    const g=el.getContext('2d');g.translate(265,100);g.fill(path)
    const data=g.getImageData(0,0,530,200).data,pts=[]
    for(let x=0;x<530;x+=2)for(let y=0;y<200;y+=2)
      if(data[(y*530+x)*4+3]>100)pts.push([x-265,y-100])
    return pts
  }
  const points=letters.map(sample)
  const bounds=points.map(ps=>{
    const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1])
    const l=Math.min(...xs),r=Math.max(...xs),a=Math.min(...ys),b=Math.max(...ys)
    return {x:(l+r)/2,y:(a+b)/2,w:r-l,h:b-a}
  })
  const stars=list(925,()=>[random()*2-1,random()*2-1,.25+random()**6*1.6,random()*6])
  const probeControl=$('#field-probe')
  const pendulums=$('#pendulums'),fieldControl=$('#field-strength')
  for(const [i,name] of Array.from('TAHESIN').entries()){
    const button=document.createElement('button')
    button.textContent='Release '+name+' and letters to its '+(i<3?'left':'right')
    button.onclick=()=>scene.lift(i)
    pendulums.append(button)
  }
  function cradle(){
    const r=40
    let L,rail
    const maxAngle=Math.asin(.82)
    function fit(){
      const free=halfStage*2
      // Project the same swing at every viewport size. Resizing cannot do work.
      L=Math.min(clamp(free*.56-2*r,184,460),(W-7*r-14)/sin(maxAngle))
      rail=-(L+2*r)/2
    }
    const balls=list(7,i=>({x:(i-3)*2*r,a:0,v:0}))
    const makeTiles=texture=>signaturePaths().map((path,i)=>{
      const b=bounds[i],tile=document.createElement('canvas')
      tile.width=(b.w+10)*3;tile.height=(b.h+10)*3
      const g=tile.getContext('2d')
      g.scale(3,3);g.translate(5+b.w/2-b.x,5+b.h/2-b.y)
      g.clip(path);g.drawImage(texture,-276,-92,552,192)
      return tile
    })
    const tiles=makeTiles(fromName?signatureTexture:openingTexture)
    const mass=1,gravity=9.81,length=gravity/10,damping=.03
    const inertia=mass*length*length,weight=mass*gravity*length
    const acceleration=b=>-gravity/length*sin(b.a)-damping*b.v
    const kinetic=b=>.5*inertia*b.v*b.v
    const potential=b=>weight*(1-cos(b.a))
    const energy=b=>kinetic(b)+potential(b)
    const readouts=Object.fromEntries(['letter','angle','speed','momentum','acceleration','kinetic','potential','lagrangian','hamiltonian','total'].map(key=>[key,$('#cradle-'+key)]))
    let held=-1,opened=false,grabX=0,grabY=0,press,hit,tracked=0
    const energyMeter=$('#energy-meter')
    const history=[],trace=energyMeter.querySelector('canvas')
    const traceCtx=trace.getContext('2d')
    // The plot follows the entire system, including during a transfer between tiles.
    function plotEnergy(T,V){
      const now=history.at(-1)
      if(now&&now.t===t)history.pop()
      history.push({t,T,V})
      while(history.length>1&&history[1].t<t-4)history.shift()
      const w=trace.clientWidth,h=trace.clientHeight
      if(!w||!h)return
      const d=Math.min(2,devicePixelRatio)
      if(trace.width!==Math.round(w*d)||trace.height!==Math.round(h*d)){
        trace.width=Math.round(w*d);trace.height=Math.round(h*d)
      }
      const g=traceCtx
      g.setTransform(d,0,0,d,0,0)
      g.clearRect(0,0,w,h)
      const peak=Math.max(.01,...history.map(s=>s.T+s.V))
      const y=value=>h-3-value*(h-6)/peak
      g.fillStyle='#103539'
      for(let i=0;i<5;i++)g.fillRect(Math.round((w-6)*i/4)+2,2,1,h-4)
      g.fillRect(0,h-3,w,1)
      for(const [key,color] of [['T','#00ffff'],['V','#ff61ed']]){
        g.strokeStyle=g.fillStyle=color
        g.beginPath()
        for(const s of history)g.lineTo(w-3+(s.t-t)*(w-6)/4,y(s[key]))
        g.lineWidth=1.5;g.stroke()
        g.beginPath();g.arc(w-3,y(key==='T'?T:V),2.4,0,tau);g.fill()
        energyMeter.querySelector('.'+key).textContent=(key==='T'?T:V).toFixed(2)+' J'
      }
    }
    let lastReading=-Infinity
    function updateEquations(){
      if(!frozen&&t-lastReading<.034 && t>=lastReading)return
      lastReading=t
      // Follow the pendulum carrying the greatest mechanical energy.
      const strongest=balls.reduce((best,b,i)=>energy(b)>energy(balls[best])?i:best,tracked)
      if(held>=0)tracked=held
      else if(energy(balls[strongest])>energy(balls[tracked])+1e-5)tracked=strongest
      const b=balls[tracked],T=kinetic(b),V=potential(b)
      const totalT=balls.reduce((sum,b)=>sum+kinetic(b),0)
      const totalV=balls.reduce((sum,b)=>sum+potential(b),0)
      plotEnergy(totalT,totalV)
      const values={angle:b.a,speed:b.v,momentum:inertia*b.v,
        acceleration:acceleration(b),kinetic:T,potential:V,lagrangian:T-V,
        hamiltonian:T+V,total:totalT+totalV}
      readouts.letter.value='TAHESIN'[tracked]+(held>=0?' (held)':'')
      for(const [key,value] of Object.entries(values))readouts[key].value=(Math.abs(value)<.0005?0:value).toFixed(3)
    }
    fit()
    function pull(){
      if(held<0)return
      const b=balls[held]
      b.a=clamp(Math.atan2(mouse.x-grabX-b.x,Math.max(1,mouse.y-grabY-rail-r)),-maxAngle,maxAngle)
      b.v=0
      balls.forEach((p,i)=>{
        if(i<held && p.a>b.a || i>held && p.a<b.a){p.a=b.a;p.v=0}
      })
    }
    function lift(i){
      opened=true
      tracked=i
      const dir=i<3?-1:1
      balls.forEach((b,j)=>{
        b.a=(j-i)*dir>=0?dir*maxAngle*.84:0
        b.v=0
      })
      hit=null;needsFrame=true
    }
    return {
      resize(){fit();lastReading=-Infinity},lift,
      down(){
        opened=true
        const distance=balls.map(b=>Math.max(abs(mouse.x-b.x-L*sin(b.a)),abs(mouse.y-rail-r-L*cos(b.a))))
        held=distance.indexOf(Math.min(...distance))
        grabX=grabY=0;press=null
        if(distance[held]<=Math.max(r+5,22/S)){
          const b=balls[held]
          grabX=mouse.x-b.x-L*sin(b.a);grabY=mouse.y-rail-r-L*cos(b.a)
          press={x:mouse.x,y:mouse.y}
        }else held=mouse.x<0?0:6
        pull()
      },move(){
        if(press&&hypot(mouse.x-press.x,mouse.y-press.y)*S>5)press=null
        pull()
      },up(e){
        if(press&&e.type==='pointerup')lift(held)
        held=-1;press=null
      },
      draw(dt){
        const intro=opened||reducedMotion.matches?3:t
        if(intro<2.66){
          balls[0].a=-maxAngle*.84*smooth((intro-1.94)/.72)
          dt=0
        }
        const n=Math.max(1,Math.ceil(dt*320))
        const h=dt/n,drag=exp(-.5*damping*h)
        for(let j=0;j<n;j++){
          balls.forEach((b,i)=>{
            if(i===held)return
            // Split the linear drag around a velocity-Verlet pendulum step.
            b.v=b.v*drag-h*.5*gravity/length*sin(b.a)
            b.a+=b.v*h
            b.v=(b.v-h*.5*gravity/length*sin(b.a))*drag
          })
          for(let pass=0;pass<7;pass++)for(let i=0;i<6;i++){
            const a=balls[i],b=balls[i+1]
            if(a.a<=b.a)continue
            const angle=held===i?a.a:held===i+1?b.a:(a.a+b.a)/2
            a.a=b.a=angle
            if(a.v>b.v){
              if(held===i)b.v=-b.v*.84
              else if(held===i+1)a.v=-a.v*.84
              else {
                // A single pulse marks the transfer through the touching tiles.
                if(!reducedMotion.matches&&a.v-b.v>.48&&(!hit||t-hit.time>.16)){
                  hit={time:t,dir:a.v+b.v>0?1:-1,first:i}
                }
                ;[a.v,b.v]=[b.v,a.v]
              }
            }
          }
        }
        updateEquations()
        const home=Math.min(innerWidth/610,innerHeight/355,2.4)/S
        const baseline=(innerHeight*.44-Y)/S
        const beam=smooth((intro-.26)/.84)
        const size=2*r-2
        const retract=smooth(intro/.54)
        if(retract<1){
          c.save();c.translate(0,baseline);c.scale(home,home)
          c.globalAlpha=(fromName?1:smooth(intro/.16))*(1-retract)
          c.beginPath();c.moveTo(-244,96)
          c.quadraticCurveTo(0,59,242,69)
          c.quadraticCurveTo(0,85,-244,96)
          c.clip();c.drawImage(fromName?signatureTexture:openingTexture,-276,-92,552,192)
          c.restore()
        }
        c.save();c.globalAlpha=beam
        line(-W*beam,rail,W*beam,rail,'#00ffff',Math.max(1.6,1/S))
        c.restore()
        balls.forEach((b,i)=>{
          const X=b.x+L*sin(b.a),y=rail+r+L*cos(b.a)
          const pulse=hit?Math.max(0,1-abs((t-hit.time)*36-(i-hit.first)*hit.dir)/2.7):0
          const active=held===i||document.activeElement===pendulums.children[i]
          const u=clamp((intro-.13-i*.045)/1.04)
          const travel=u*u*u*(10+u*(-15+6*u))
          const turn=smooth((intro-1.12-i*.044)/.51)
          const k=smooth((intro-.91-i*.045)/.25)
          const cord=smooth((intro-.95-i*.033)/.46)
          c.save()
          if(cord){
            const width=Math.max(1/S,1.5)
            if(abs(b.a)>.045&&!reducedMotion.matches){
              c.save()
              c.globalAlpha=active?.65:.28*abs(b.a)/maxAngle
              c.setLineDash([2/S,5/S])
              c.beginPath();c.arc(b.x,rail+r,L,PI/2,PI/2-b.a,b.a>0)
              c.lineWidth=width;c.strokeStyle='#00ffff';c.stroke()
              c.restore()
            }
            line(b.x,rail,mix(b.x,X,cord),mix(rail,y-r,cord),'#00ffff',width)
            dot(b.x,rail,(4+pulse*2)*cord,tracked===i?'#ff00ff':'#00ffff')
          }
          const box=bounds[i],tile=tiles[i]
          const scale=mix(home,57/Math.max(box.w,box.h),travel)
          const px=mix(box.x*home,X,travel)
          const py=mix(box.y*home+baseline,y,travel)-sin(PI*travel)*(36+7*(3-i))
          c.translate(px,py)
          c.scale(Math.max(.001,abs(cos(PI*turn))),1)
          if(k){
            c.globalAlpha=k
            c.fillStyle=active?'#003333':'#111';c.fillRect(-size/2,-size/2,size,size)
            if(pulse){
              c.fillStyle='rgba(0,255,255,'+.18*pulse+')'
              c.fillRect(-size/2,-size/2,size,size)
            }
            c.strokeStyle=active||pulse>.55?'#00ffff':'#ff00ff';c.lineWidth=2.4
            c.strokeRect(-size/2,-size/2,size,size)
          }
          c.globalAlpha=fromName?1:smooth(intro/.24)
          const width=tile.width*scale/3,height=tile.height*scale/3
          if(turn<.5){
            c.drawImage(tile,-width/2,-height/2,width,height)
          }else{
            c.fillStyle='#ff00ff';c.textAlign='center';c.textBaseline='middle'
            c.font='48px CMUNRM,serif'
            c.fillText('TAHESIN'[i],0,3)
          }
          c.restore()
        })
      }
    }
  }

  function field(){
    let current=.78,target=.78,phase=0,sliderY,sliderHalf
    fieldControl.value=78
    fieldControl.oninput=()=>{
      needsFrame=true
      target=Number(fieldControl.value)/100
      if(frozen||reducedMotion.matches){
        current=target
        updateField()
      }
      fieldControl.setAttribute('aria-valuetext',(target*10).toFixed(1)+' amperes')
    }
    const samples=[]
    function segment(x,y){
      const last=samples.at(-1)
      if(!last){samples.push([x,y]);return}
      const n=Math.ceil(hypot(x-last[0],y-last[1])/2)
      for(let j=1;j<=n;j++)samples.push([mix(last[0],x,j/n),mix(last[1],y,j/n)])
    }
    segment(-1600,-64);segment(-360,-64)
    wire.forEach(([x,y,letter],i)=>{
      if(i && letter===1 && wire[i-1][2]===0){
        for(let j=1;j<=80;j++){
          const u=j/80
          segment(mix(-376,-153,u),mix(59,18,u)+64*sin(PI*u))
        }
      }
      segment(x*1.52,y*1.52)
    })
    segment(380,46);segment(1600,46)
    const lead=new Path2D()
    samples.forEach(([x,y])=>lead.lineTo(x,y))
    // Resample by distance so pulses keep a uniform speed through bends.
    const pulses=[]
    let next=0
    for(let i=1;i<samples.length;i++){
      const [x,y]=samples[i-1],[X,Y]=samples[i]
      const length=hypot(X-x,Y-y)
      for(;next<length;next+=1)pulses.push([mix(x,X,next/length),mix(y,Y,next/length)])
      next-=length
    }
    // The canvas uses an oblique projection. The filament itself stays at
    // z = 0. Close the loop well outside the drawing, 3 m below the word.
    const shear=.38
    const project=([x,y,z])=>[x-shear*z,-y]
    const circuit=new Filament([
      [-4000,64],...samples.filter(([x])=>abs(x)<=380).map(([x,y])=>[x,-y]),
      [4000,-46],[4000,-3000],[-4000,-3000]
    ])
    const maxCurrent=10,response=5
    const probe={x:46,y:-69,z:44}
    const coordinates=$('#probe-coords')
    let trace,traceDirty=true,probeField,fieldPerAmp,ax,ay,potentialPerAmp,grab
    const probePoint=()=>[probe.x+shear*probe.z,-probe.y,probe.z]
    // Re-evaluate the same wire integral only when the probe moves.
    function placeProbe(x,y){
      const limit=Math.max(0,W-30/S)
      // Snap the physical location to the same millimetres as the readout.
      probe.x=Math.round(clamp(x,-limit,limit)+shear*probe.z)-shear*probe.z
      probe.y=Math.round(clamp(y,-halfStage+25/S,sliderY-36/S))
      traceDirty=true
      const field=circuit.at(...probePoint(),true)
      probeField=field.b
      ;[ax,ay]=project(field.a)
      fieldPerAmp=hypot(...probeField)
      potentialPerAmp=hypot(ax,ay)
      probeControl.style.left=innerWidth/2+probe.x*S+'px'
      probeControl.style.top=Y+probe.y*S+'px'
      coordinates.value='('+probePoint().map(Math.round).join(', ')+')'
      needsFrame=true
    }
    probeControl.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      probeControl.setPointerCapture(e.pointerId)
      grab={x:e.clientX-S*probe.x,y:e.clientY-S*probe.y}
    }
    probeControl.onpointermove=e=>{
      if(grab&&probeControl.hasPointerCapture(e.pointerId))
        placeProbe((e.clientX-grab.x)/S,(e.clientY-grab.y)/S)
    }
    probeControl.onlostpointercapture=()=>{grab=null;needsFrame=true}
    probeControl.onkeydown=e=>{
      const step=e.shiftKey?1:10
      const move={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key]
      if(!move)return
      e.preventDefault();e.stopPropagation()
      placeProbe(probe.x+move[0],probe.y+move[1])
    }
    const fieldOutputs=Object.fromEntries(['current','rate','strength-value','electric','faraday','ampere','bx','by','bz'].map(key=>[key,$('#field-'+key)]))
    function signed(value){
      return (abs(value)<.005?0:value).toFixed(2)
    }
    function updateField(){
      const I=current*maxCurrent,dI=response*(target-current)*maxCurrent
      const [bx,by,bz]=probeField.map(v=>v*I*1e6)
      const readings={current:I,rate:dI,bx,by,bz,'strength-value':abs(I)*fieldPerAmp*1e6,
        electric:abs(dI)*potentialPerAmp*1e6,faraday:-dI*probeField[2]*1e6,ampere:Filament.mu0*I*1e6}
      for(const [key,value] of Object.entries(readings)){
        const out=fieldOutputs[key],next=signed(value)
        if(out.value!==next)out.value=next
      }
      return dI
    }
    const toggle=$('#map-toggle'),key=$('#map-key')
    let contours,lastCurrent,lines
    toggle.onclick=()=>{
      const on=toggle.getAttribute('aria-pressed')!=='true'
      toggle.setAttribute('aria-pressed',String(on))
      key.hidden=!on
      needsFrame=true
    }
    function drawContours(amps){
      if(key.hidden||abs(amps)<.01)return
      const edge=sliderY-21/S
      if(!contours){
        contours=normalFieldGrid(circuit,probe.z,shear,W,-halfStage,edge)
        lastCurrent=null
      }
      if(amps!==lastCurrent){
        lines=[5,10,20].map(value=>[contours(value/amps),contours(-value/amps)])
        lastCurrent=amps
      }
      c.save()
      c.beginPath()
      c.rect(-W,-halfStage,W*2,halfStage+edge)
      c.clip()
      c.lineCap='round'
      const gradient=color=>{
        const g=c.createLinearGradient(0,-halfStage,0,edge)
        g.addColorStop(0,color+'00');g.addColorStop(.15,color)
        g.addColorStop(.85,color);g.addColorStop(1,color+'00')
        return g
      }
      const positive=gradient('#14eeff'),negative=gradient('#ff39eb')
      lines.forEach(([plus,minus],i)=>{
        c.globalAlpha=.23+i*.095
        stroke(plus,positive,1/S)
        stroke(minus,negative,1/S)
      })
      c.restore()
    }
    function mapField(){
      contours=null
      sliderY=Math.min(halfStage-28/S,clamp(halfStage*.75,192,340))
      sliderHalf=Math.min(345,W-59/S)
      prepareLoops()
      placeProbe(probe.x,probe.y)
      fieldControl.style.top=Y+sliderY*S+'px'
      fieldControl.style.width=2*sliderHalf*S+11+'px'
    }
    function curve(points){
      const path=new Path2D()
      for(const point of points)path.lineTo(...project(point))
      return path
    }
    const adjust=()=>{
      fieldControl.value=abs(mouse.x)<9?0:clamp(mouse.x/sliderHalf,-1,1)*100
      fieldControl.oninput()
    }
    const arrow=new Path2D('M10 0L-7 -3L-4 0L-7 3Z')
    // Precompute three field lines near each straight lead. Their shape
    // is independent of I. Reversing current reverses their orientation.
    const loops=[]
    function prepareLoops(){
      loops.length=0
      for(const side of [-1,1]){
        const first=side<0?436:430
        const gap=Math.max(180,(W-first)*.64)
        for(let x=first;x<W-35;x+=gap){
          for(const r of [32,53,76]){
            const {near,far}=circuit.trace([side*x,side<0?64:-46,r])
            if(!far.length)continue
            const arrows=[near,far].map(points=>{
              const i=Math.floor(points.length*.38)
              const [x,y]=project(points[i]),[u,v]=project(points[i+1])
              return {x,y,angle:Math.atan2(v-y,u-x)}
            })
            loops.push({front:curve(near),back:curve(far),arrows,main:r===53})
          }
        }
      }
    }
    function wind(front,power){
      if(power<1e-5)return
      c.save()
      const gain=sqrt(power)
      for(const loop of loops){
        c.globalAlpha=gain*(front?.96:.54)*(loop.main?1:.58)
        stroke(front?loop.front:loop.back,'#00ffff',(loop.main?1.4:1)/S)
        if(!loop.main)continue
        const {x,y,angle}=loop.arrows[front?0:1]
        c.save()
        c.translate(x,y);c.rotate(angle+(current<0?PI:0))
        const size=Math.min(1.35,.68/S)
        c.scale(size,size);c.fillStyle='#00ffff';c.fill(arrow)
        c.restore()
      }
      c.restore()
    }
    // A cylindrical conductor with a narrow specular highlight. Its highlight
    // follows the local normal so the bent wire stays rounded around corners.
    const metalWidth=5
    const glint=new Path2D(),rim=new Path2D()
    for(let i=0;i<samples.length;i++){
      const [x,y]=samples[i]
      const before=samples[Math.max(0,i-2)],after=samples[Math.min(samples.length-1,i+2)]
      const dx=after[0]-before[0],dy=after[1]-before[1],norm=hypot(dx,dy)||1
      let nx=-dy/norm,ny=dx/norm
      if(nx+ny>0){nx=-nx;ny=-ny}
      glint.lineTo(x+nx*1.45,y+ny*1.45)
      rim.lineTo(x-nx*1.7,y-ny*1.7)
    }
    mapField()
    fieldControl.oninput()
    return {resize:mapField,down:adjust,move:adjust,draw(dt){
      current=reducedMotion.matches?target:mix(current,target,1-exp(-dt*response))
      if(abs(current-target)<1e-7)current=target
      if(!reducedMotion.matches||mouse.down)phase+=current*dt
      const dI=updateField()
      const power=abs(current),color='#00ffff'
      drawContours(current*maxCurrent)
      if(traceDirty){
        const {near,far}=circuit.trace(probePoint())
        trace={near:curve(near),far:curve(far)}
        traceDirty=false
      }
      if(power>.002){
        c.save()
        const fade=c.createRadialGradient(probe.x,probe.y,0,probe.x,probe.y,Math.min(225,halfStage*.72))
        fade.addColorStop(0,'#00ffff')
        fade.addColorStop(.5,'#00eeee8c')
        fade.addColorStop(1,'#00ffff00')
        c.globalAlpha=sqrt(power)*.8
        c.beginPath()
        c.rect(-W,-halfStage,2*W,halfStage+sliderY-22/S)
        c.clip()
        stroke(trace.near,fade,1.35/S)
        c.globalAlpha*=.52
        stroke(trace.far,fade,1/S)
        c.restore()
      }
      wind(false,power)
      c.lineCap=c.lineJoin='round'
      c.shadowBlur=0
      c.globalAlpha=1
      stroke(lead,'#26002c',metalWidth+4)
      stroke(lead,'#7c147d',metalWidth+1)
      stroke(lead,'#df36d4',metalWidth)
      stroke(rim,'#7f1584',1.35)
      stroke(glint,'#ffd2ff',1.45)
      stroke(lead,'#ff83f5',.65)
      c.globalCompositeOperation='lighter'
      const stride=228
      for(let j=((phase*320)%stride+stride)%stride;j<pulses.length;j+=stride){
        const i=Math.floor(j),dir=Math.sign(current)
        const [x,y]=pulses[i]
        if(abs(x)>W+10)continue
        for(let k=0;k<19;k++){
          const p=pulses[i-dir*k]
          if(!p)break
          c.globalAlpha=power*(1-k/19)**2
          dot(...p,Math.max(1.8,1.15/S),'#ff76ff')
        }
        c.globalAlpha=power
        glow(x,y,10,'#ff26ff',.36)
        dot(x,y,Math.max(1.9,1.25/S),'#fff')
      }
      c.globalAlpha=1;c.globalCompositeOperation='source-over'

      wind(true,power)
      // The probe displays the projected magnetic vector in cyan and the
      // induced electric component in magenta while the current is changing.
      const probeUnit=1/S
      c.save()
      c.translate(probe.x,probe.y)
      c.scale(probeUnit,probeUnit)
      dot(0,0,8,'#001112dd')
      c.strokeStyle=grab?'#ff58f1':'#96ffff';c.lineWidth=1.2
      c.beginPath();c.arc(0,0,7,0,tau);c.stroke()
      for(let j=0;j<4;j++){
        line(0,6,0,11,c.strokeStyle,1.2);c.rotate(PI/2)
      }
      dot(0,0,1.6,'#ffffff')
      c.restore();c.save()
      c.shadowColor='#000';c.shadowBlur=3
      function vector(dx,dy,length,color,label){
        if(!length||hypot(dx,dy)<1e-15)return
        const angle=Math.atan2(dy,dx),vx=cos(angle),vy=sin(angle)
        const room=Math.min((W-Math.sign(vx)*probe.x)*S/(abs(vx)||1e-6),
          ((vy<0?halfStage:sliderY)-Math.sign(vy)*probe.y)*S/(abs(vy)||1e-6))
        const extent=Math.min(length,Math.max(14,room-12))
        const endX=probe.x+vx*extent*probeUnit,endY=probe.y+vy*extent*probeUnit
        line(probe.x,probe.y,endX,endY,color,probeUnit*1.4)
        c.save();c.translate(endX,endY);c.rotate(angle);c.scale(.55*probeUnit,.64*probeUnit)
        c.fillStyle=color;c.fill(arrow);c.restore()
        c.fillStyle=color;c.font=(11*probeUnit)+'px monospace'
        c.textAlign=vx<-.2?'right':'left';c.textBaseline='middle'
        c.fillText(label,clamp(endX+(vx*8+(vx<-.2?-9:9))*probeUnit,-W+12/S,W-12/S),
          clamp(endY+vy*8*probeUnit,-halfStage+10/S,sliderY-14/S))
      }
      const [px,py]=project(probeField)
      vector(px*current,py*current,48*Math.tanh(hypot(px,py)*power*1e6),'#00ffff','B')
      vector(-ax*dI,-ay*dI,36*clamp(abs(dI)/25),'#ff50ed','E')
      c.restore()
      const unit=1/S
      c.font=(12*unit)+'px CMUNRM,serif'
      c.fillStyle='#92dbdc';c.textBaseline='middle'
      c.textAlign='right';c.fillText('−10 A',-sliderHalf-16*unit,sliderY)
      c.textAlign='left';c.fillText('+10 A',sliderHalf+16*unit,sliderY)
      line(-sliderHalf,sliderY,sliderHalf,sliderY,'#007c80',unit)
      line(0,sliderY,target*sliderHalf,sliderY,color,1.6*unit)
      for(let i=-5;i<=5;i++){
        const x=i*sliderHalf/5
        line(x,sliderY+7*unit,x,sliderY+(i?11:16)*unit,i?'#007b80':color,unit)
      }
    }}
  }

  function gasScene(){
    const count=$('#gas-count'),volume=$('#gas-volume'),temperature=$('#gas-temp')
    const controls=[count,volume,temperature]
    const graph=$('#velocity-plot'),g=graph.getContext('2d')
    const labels=Array.from(document.querySelectorAll('#speeds output'))
    const marker=['#00ffff','#ff48ff','#fff']
    const gas=new HeliumGas(1)
    const bandLabel=$('#speed-band')
    // Use 100 m/s intervals in both views, including the high-speed tail.
    const dv=100
    let selected=-1,bins=50
    const speedBin=a=>Math.floor(hypot(a.vx,a.vy,a.vz)/dv)
    function inspect(bin){
      selected=bin
      needsFrame=true
      plot()
    }
    function pointAt(e){
      const rect=graph.getBoundingClientRect()
      inspect(clamp(Math.floor((e.clientX-rect.left-3)*bins/(rect.width-12)),0,bins-1))
    }
    graph.onpointermove=e=>{if(e.pointerType!=='touch'||e.buttons)pointAt(e)}
    graph.onpointerdown=e=>{
      if(e.pointerType==='touch'&&selected>=0){inspect(-1);return}
      pointAt(e)
    }
    graph.onpointerleave=e=>{if(e.pointerType!=='touch')inspect(-1)}
    graph.onblur=()=>inspect(-1)
    graph.onkeydown=e=>{
      if(e.key==='Escape'&&selected>=0)inspect(-1)
      else if(['ArrowLeft','ArrowRight'].includes(e.key)){
        const nearPeak=Math.floor(gas.speeds[0]/dv)
        inspect(selected<0?nearPeak:clamp(selected+(e.key==='ArrowLeft'?-1:1),0,bins-1))
      }else return
      e.preventDefault();e.stopPropagation()
    }
    const sprites=[]
    let rx,ry,depth,sx,sy,scale,age=0,refresh=1,dragged=false,press
    // The chamber is projected obliquely so front and back wall hits stay distinct.
    function fit(){
      const fraction=Math.cbrt(Number(volume.value)/Number(volume.max))
      depth=Math.min(W*.064,halfStage*.13)*fraction
      rx=W*.947*fraction-depth;ry=halfStage*.95*fraction-depth
      gas.reshape(rx/ry,Number(volume.value))
      sx=2*rx/gas.x;sy=2*ry/gas.y
      scale=Math.min((rx-depth)/258,(ry-depth)/82)
      refresh=1
    }
    fit()
    // The pen samples each stroke at equal arc-length intervals, including
    // the dot above the i. Skip pen lifts and the underline. Compensate for the
    // oblique view in world space so these exact atoms can drift away on release.
    function spellName(){
      const n=gas.atoms.length
      for(let i=0;i<n;i++){
        const a=gas.atoms[i]
        const p=centerline[Math.floor((i+.5)*centerline.length/n)]
        const dz=(a.z/gas.z*2-1)*depth
        const jitter=Math.min(2,n/650)
        a.x=clamp((rx+(p.x+jitter*(random()-.5))*scale-dz)/sx,0,gas.x)
        a.y=clamp((ry+(p.y+15+jitter*(random()-.5))*scale+dz)/sy,0,gas.y)
        a.since=0
      }
    }
    function sync(event){
      needsFrame=true
      const temp=Number(temperature.value)
      if(event?.target===volume)fit()
      else gas.set(Number(count.value),temp)
      if(age<1.55&&event?.target!==temperature)spellName()
      $('#gas-n').value=gas.atoms.length
      $('#gas-v').value=gas.volume.toLocaleString('en-US')+' nm³'
      $('#gas-t').value=temp+' K'
      $('#gas-p').value=gas.pressure.toFixed(1)+' kPa'
      for(const input of controls){
        input.style.setProperty('--fill',(input.value-input.min)*100/(input.max-input.min)+'%')
        input.setAttribute('aria-valuetext',input.parentElement.querySelector('output').value)
      }
      gas.speeds.forEach((v,i)=>labels[i].value=Math.round(v))
      graph.setAttribute('aria-label','Helium speeds in metres per second. Most probable, average and RMS '+gas.speeds.map(Math.round).join(', '))
      plot()
    }
    function plot(){
      const w=graph.clientWidth,h=graph.clientHeight,d=Math.min(devicePixelRatio,2)
      if(!w||!h||!gas.atoms.length)return
      if(graph.width!==Math.round(w*d)||graph.height!==Math.round(h*d)){
        graph.width=Math.round(w*d);graph.height=Math.round(h*d)
      }
      g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h)
      // Keep the peak and all three characteristic speeds separated even at 100 K.
      bins=Math.max(20,10*Math.ceil(gas.sigma*4.6/1000))
      const range=bins*dv
      if(selected>=bins)selected=-1
      const hist=new Uint16Array(bins),cells=new Uint16Array(512)
      const cell=q=>clamp(Math.floor(q*8),0,7)
      for(const a of gas.atoms){
        const j=speedBin(a)
        if(j<bins)hist[j]++
        cells[cell(a.x/gas.x)+8*cell(a.y/gas.y)+64*cell(a.z/gas.z)]++
      }
      const N=gas.atoms.length
      bandLabel.toggleAttribute('data-active',selected>=0)
      bandLabel.textContent=selected<0?'Speed (m/s)':(selected*dv)+'–'+((selected+1)*dv)+' m/s · '+hist[selected]
      let entropy=0
      for(const count of cells)if(count)entropy-=count*Math.log(count/N)
      $('#gas-entropy').value=Math.round(entropy)
      // Sackur–Tetrode equilibrium estimate for a dilute monatomic ideal gas.
      // The model stores volume in nm³, so convert it to cubic metres.
      const planck=6.62607015e-34
      const thermalWavelength=planck/sqrt(2*PI*HeliumGas.mass*HeliumGas.k*gas.temperature)
      const thermalEntropy=N*(Math.log(gas.volume*1e-27/(N*thermalWavelength**3))+2.5)
      $('#gas-thermal-entropy').value=Math.round(thermalEntropy).toLocaleString('en-US')
      const sigma=gas.sigma
      const densityAt=v=>sqrt(2/PI)*v*v/sigma**3*exp(-v*v/(2*sigma*sigma))
      const speeds=gas.speeds,peak=densityAt(speeds[0])
      const bottom=h-17,span=w-12
      const ceiling=Math.max(peak*1.2,1.06*Math.max(...hist)/(N*dv))
      const x=v=>3+span*v/range,y=f=>bottom-(bottom-4)*f/ceiling
      const fill=g.createLinearGradient(0,0,0,bottom)
      fill.addColorStop(0,'#00ffffb0');fill.addColorStop(1,'#00ffff14')
      if(selected>=0){
        g.fillStyle='#ff59df29'
        g.fillRect(x(selected*dv),0,span/bins,bottom)
      }
      hist.forEach((n,j)=>{
        g.fillStyle=j===selected?'#ff51ea':fill
        const bar=Math.max(1,y(n/(N*dv)))
        g.fillRect(x(j*dv),bar,Math.max(1,span/bins-1.2),bottom-bar)
      })
      g.beginPath();g.strokeStyle='#307374';g.lineWidth=1
      g.moveTo(3,bottom);g.lineTo(w-9,bottom);g.stroke()
      g.font=(w<300?'10':'11')+'px monospace';g.fillStyle='#b4cacc'
      const ticks=w<240?2:bins/10
      for(let i=0;i<=ticks;i++){
        g.textAlign=i===0?'left':i===ticks?'right':'center'
        g.fillText((range*i/ticks).toFixed(),x(range*i/ticks),h-3)
      }
      g.beginPath();g.strokeStyle='#a6ffff';g.lineWidth=1.7
      for(let i=0;i<=180;i++){
        const v=range*i/180
        g.lineTo(x(v),y(densityAt(v)))
      }
      g.stroke()
      speeds.forEach((v,i)=>{
        const X=x(v),Y=y(densityAt(v))
        g.strokeStyle=g.fillStyle=marker[i];g.lineWidth=1.25;g.setLineDash([3,2])
        g.beginPath();g.moveTo(X,Y);g.lineTo(X,bottom);g.stroke();g.setLineDash([])
        g.beginPath();g.arc(X,Y,w<340?2.1:2.9,0,tau);g.fill()
      })
    }
    // Tiny shaded sprites are cached. Their hue follows absolute 3-D speed.
    for(let i=0;i<32;i++){
      const tile=document.createElement('canvas')
      tile.width=tile.height=48
      const g=tile.getContext('2d'),q=smooth((i-8)/16)
      const color='rgb('+Math.round(49+206*q)+','+Math.round(255-203*q)+',255)'
      const glow=g.createRadialGradient(24,24,3,24,24,24)
      glow.addColorStop(0,color);glow.addColorStop(.38,color);glow.addColorStop(1,'transparent')
      g.globalAlpha=.27;g.fillStyle=glow;g.fillRect(0,0,48,48)
      g.globalAlpha=1
      const body=g.createRadialGradient(21,20,1,24,24,10)
      body.addColorStop(0,'#fff');body.addColorStop(.48,color);body.addColorStop(1,'#142142')
      g.fillStyle=body;g.beginPath();g.arc(24,24,10,0,tau);g.fill()
      sprites.push({tile,color})
    }
    function chamber(){
      const hair=1/S
      for(const z of [-1,1]){
        const offset=z*depth
        c.lineWidth=hair;c.strokeStyle=z===1?'#279fa6':'#12535b'
        c.strokeRect(-rx+offset,-ry-offset,rx*2,ry*2)
      }
      for(const i of [-1,1])for(const j of [-1,1]){
        const x=i*rx,y=j*ry
        line(x-depth,y+depth,x+depth,y-depth,'#1d6b75',hair)
        line(x+depth,y-depth,x+depth-i*10*hair,y-depth,'cyan',hair)
        line(x+depth,y-depth,x+depth,y-depth-j*10*hair,'cyan',hair)
      }
    }
    function reform(){
      age=0
      spellName()
      refresh=1
    }
    function scatter(){
      if(!dragged&&hypot(mouse.x-press.x,mouse.y-press.y)*S<4)return
      dragged=true;age=Math.max(2.2,age)
      for(const a of gas.atoms){
        const off=(2*a.z/gas.z-1)*depth
        const x=a.x*sx-rx+off-mouse.x,y=a.y*sy-ry-off-mouse.y
        const d=hypot(x,y),projection=(a.vx*x+a.vy*y)/(d*d||1)
        // Reflect only incoming atoms, preserving their kinetic energy.
        if(d<Math.min(100,54/S)&&projection<0){
          a.vx-=2*projection*x;a.vy-=2*projection*y
          a.since=0
        }
      }
    }
    for(const input of controls)input.oninput=sync
    sync()
    return {
      resize(){fit();if(age<1.55)reform();plot()},
      down(){dragged=false;press={x:mouse.x,y:mouse.y}},
      move:scatter,
      up(e){if(!dragged&&e.type==='pointerup')reform()},
      draw(dt){
        age+=dt;refresh+=dt
        const released=smooth((age-1.55)/.7)
        gas.step(dt*released)
        if(refresh>.14||selected>=0){plot();refresh=0}
        c.save()
        chamber()
        const freeSize=clamp(sqrt(rx*ry/gas.atoms.length)*.18,2/S,4.6/S)
        const spacing=scale*centerline.length/(1.9*gas.atoms.length)
        const size=mix(clamp(.42*spacing,1.12/S,2.45/S),freeSize,released)
        const trailScale=.0005*released
        c.lineCap='round'
        for(const a of gas.atoms){
          const z=a.z/gas.z,off=(2*z-1)*depth
          const x=a.x*sx-rx+off,y=a.y*sy-ry-off
          const r=size*mix(1,.69+.55*z,released)
          const highlighted=selected>=0&&speedBin(a)===selected
          const opacity=selected<0||highlighted?1:.12
          const idx=Math.min(31,Math.floor(hypot(a.vx,a.vy,a.vz)/96))
          const sprite=sprites[idx]
          if(released){
            const d=Math.min(a.since,trailScale)
            c.globalAlpha=opacity*(.16+.24*z)
            line(x,y,x-d*(a.vx*sx+a.vz*2*depth/gas.z),y-d*(a.vy*sy-a.vz*2*depth/gas.z),sprite.color,r*.69)
          }
          c.globalAlpha=opacity*mix(1,.52+z*.48,released)
          if(highlighted){
            c.globalAlpha=1
            glow(x,y,4*r,'#ff4cef',.48)
          }
          c.drawImage(sprite.tile,x-2.4*r,y-2.4*r,4.8*r,4.8*r)
        }
        c.restore()
      }
    }
  }
  function cat(){
    // End points are shared by adjoining strokes. The T curls up into the tail.
    // Coordinates follow the seated cat in the supplied 333 x 266 reference.
    const paths=[
      'M158 57 C119 64 101 87 100 129 C99 157 95 171 90 183 C80 210 101 218 124 222 C146 226 153 249 135 258 C129 261 134 266 142 264 C175 254 161 217 129 210 Q108 207 105 195',
      'M105 195 C99 170 115 150 139 153 C159 156 169 182 150 193 C165 190 175 202 161 207 Q152 211 129 210',
      'M155 121 C154 150 173 166 179 196 Q182 220 198 219 C214 220 217 210 204 204 Q195 199 190 154',
      'M158 58 C160 77 179 80 171 100 Q169 110 181 115 C190 120 176 132 185 151 Q200 140 201 119 Q217 113 212 98 Q210 81 221 62',
      'M210 162 Q210 187 217 192 C238 201 221 214 204 204 Q196 198 195 178',
      'M158 57 C163 65 173 66 177 72 Q190 83 204 73 Q223 66 225 51 Q222 63 224 76 C228 104 216 135 210 162',
      'M158 57 Q156 45 159 37 Q155 21 158 8 Q160 4 166 9 L182 21 Q194 18 205 21 L223 6 Q228 2 227 13 L225 35 Q228 44 225 51'
    ]
    const guides=[
      'M163 55 C95 28 50 108 74 180 S179 202 143 262 Q164 232 106 203',
      'M106 203 Q192 167 164 207 Q162 220 129 211',
      'M163 168 Q196 242 211 212 Q195 202 191 175',
      'M165 60 Q164 120 186 158 Q211 133 221 61',
      'M210 161 Q249 224 202 205',
      'M161 52 Q193 108 225 53 Q237 175 191 175',
      'M161 52 L152 6 L193 23 L235 5 L225 53'
    ]
    const size=1.62
    function sampler(d){
      const path=document.createElementNS('http://www.w3.org/2000/svg','path')
      path.setAttribute('d',d)
      const length=path.getTotalLength()
      return u=>path.getPointAtLength(length*u)
    }
    const outlines=paths.map(d=>new Path2D(d))
    const curves=paths.map((d,i)=>{
      const src=wire.filter(point=>point[2]===i)
      const guide=sampler(guides[i]),end=sampler(d)
      return src.map(([x,y,,r],j)=>{
        const u=j/(src.length-1)
        const map=p=>({x:(p.x-157)*size,y:(p.y-133)*size})
        return {x:x*1.46,y:y*1.46,r:r*1.46,guide:map(guide(u)),end:map(end(u))}
      })
    })
    const inside=new Path2D('M163 28 L162 14 L175 22 M212 21 L222 13 L221 27 M178 60 Q185 60 192 52 Q198 59 207 58 M187 61 Q192 59 197 61 Q192 68 187 61 M192 65 Q186 71 180 67 M192 65 Q198 70 204 66 M151 208 Q149 205 153 202 M159 207 Q158 204 160 202 M199 218 Q196 213 199 211 M206 217 Q203 212 206 210 M220 207 L218 204')
    let blink=-1,gazeX=0,gazeY=0,targetX=0,targetY=0,zoom=1
    // Flex the tip while keeping the base and both sides of the tail joined.
    function tail(){
      const kick=Math.max(0,1-(t-blink)/1.5)
      const bend=4*sin(t*1.7)+kick*17*sin((t-blink)*8)
      const lift=abs(bend)*.32
      return new Path2D(`M158 57 C119 64 101 87 100 129 C99 157 95 171 90 183
        C80 210 101 218 124 222
        C146 226 ${153+bend*.4} ${249-lift} ${135+bend} ${258-lift}
        C${129+bend} ${261-lift} ${134+bend} ${266-lift} ${142+bend} ${264-lift}
        C${175+bend*.7} ${254-lift} 161 217 129 210 Q108 207 105 195`)
    }
    const eye=new Path2D('M6 48 Q10 40 21 43 Q19 54 6 48 Z')
    function look(){
      const x=mouse.x/zoom-58,y=mouse.y/zoom+140,d=Math.max(95,hypot(x,y))
      targetX=3*x/d;targetY=1.3*y/d
    }
    // Monoline mathematical lettering shares the cat's thin stroke style.
    // Each glyph has an advance width and one or more connected strokes.
    const symbols={
      'i':[16,'M8 19V49','M8 7V9'],
      'ℏ':[31,'M6 49V3 M6 30Q17 13 25 24V49','M1 12L18 7'],
      '∂':[32,'M7 4C23 1 30 14 27 31C25 51 7 56 4 38C1 24 12 17 25 28'],
      'ψ':[38,'M19 1V58','M3 15V29Q3 43 19 43Q35 43 35 29V15'],
      '/':[27,'M2 54L25 0'],
      't':[22,'M11 5V39Q11 50 20 48','M2 20H20'],
      '=':[33,'M2 21H30','M2 34H30'],
      'Ĥ':[36,'M5 9V49 M31 9V49 M5 28H31','M11 5L18 -2 25 5'],
      'Δ':[37,'M2 49L18 3 35 49Z'],
      'x':[28,'M3 20L25 49','M25 20L3 49'],
      'p':[30,'M5 20V61','M5 27Q17 13 25 25T25 43Q15 54 5 43'],
      '≥':[34,'M3 5L30 24 3 41','M3 49H30'],
      '2':[30,'M3 13Q4 2 16 3T27 15Q27 24 3 48H28'],
      'ρ':[31,'M6 61V35Q6 17 18 17T27 35Q27 49 16 49Q7 49 6 36'],
      '(':[18,'M15 2Q-4 28 15 56'],
      ')':[18,'M3 2Q22 28 3 56'],
      '|':[12,'M6 0V56'],
      ' ':[15],
      '²':[21,'M2 7Q3 0 10 0Q17 0 17 7Q17 13 2 26H18']
    }
    const quantum=[
      {title:'Time-dependent Schrödinger equation',formula:'iℏ ∂ψ/∂t = Ĥψ'},
      {title:'Heisenberg uncertainty principle',formula:'Δx Δp ≥ ℏ/2'},
      {title:'Born probability density',formula:'ρ(x) = |ψ(x)|²'}
    ]
    function pathInfo(d){
      const path=document.createElementNS('http://www.w3.org/2000/svg','path')
      path.setAttribute('d',d)
      return {path,length:path.getTotalLength()}
    }
    const count=36
    const catPaths=paths.map(pathInfo)
    function centre(points){
      return points.reduce((sum,p)=>sum+p.x,0)/points.length
    }
    function sampleStroke(info,start,end,transform){
      return list(count,i=>{
        const u=mix(start,end,i/(count-1))
        return transform(info.path.getPointAtLength(info.length*u))
      })
    }
    const quantumShapes=quantum.map(({formula})=>{
      const width=Array.from(formula).reduce((sum,ch)=>sum+symbols[ch][0]+3,0)-3
      let pen=-width/2
      const target=[]
      for(const ch of formula){
        const [advance,...strokes]=symbols[ch]
        for(const d of strokes){
          // Each subpath is separated before sampling to preserve pen lifts.
          for(const part of d.split(/(?=M)/).filter(Boolean)){
            target.push(sampleStroke(pathInfo(part),0,1,p=>({x:p.x+pen,y:p.y-25})))
          }
        }
        pen+=advance+3
      }
      // Cut the original cat curves at continuous arc-length intervals.
      // Allocate the most segments to the longest curves and match them
      // to the equation in left-to-right order.
      const pieces=catPaths.map(info=>({info,n:1}))
      while(pieces.reduce((total,p)=>total+p.n,0)<target.length){
        const longest=pieces.reduce((a,b)=>a.info.length/a.n>b.info.length/b.n?a:b)
        longest.n++
      }
      const source=pieces.flatMap(({info,n})=>list(n,i=>
        sampleStroke(info,i/n,(i+1)/n,p=>({x:(p.x-157)*size,y:(p.y-133)*size}))))
      source.sort((a,b)=>centre(a)-centre(b))
      target.sort((a,b)=>centre(a)-centre(b))
      return {width,source,target}
    })
    function quantumMorph(amount,which,opacity=1){
      const {title}=quantum[which]
      const {source,target,width}=quantumShapes[which]
      const scale=Math.min(W*1.75/width,halfStage/90,2.24)
      const spread=width*scale*.92
      const compress=smooth(amount/.42)
      const expand=smooth((amount-.56)/.44)
      c.save()
      c.globalAlpha=opacity
      c.lineCap=c.lineJoin='round'
      const gradient=c.createLinearGradient(-spread/2,0,spread/2,0)
      gradient.addColorStop(0,'#00ffff')
      gradient.addColorStop(.5,'#e9ceff')
      gradient.addColorStop(1,'#ff32ef')
      c.strokeStyle=gradient
      c.lineWidth=mix(2.35*zoom,2.35/S,smooth(amount))
      c.beginPath()
      for(let i=0;i<target.length;i++){
        const from=source[i],to=target[i]
        for(let j=0;j<count;j++){
          const u=(i+j/(count-1))/target.length
          const bridgeX=(u-.5)*spread
          // A localized travelling wave connects the outline and the equation.
          const bridgeY=exp(-18*(u-.5)**2)*sin(tau*(4*u-amount*1.2))*Math.min(42,halfStage*.16)
          const x=mix(mix(from[j].x*zoom,bridgeX,compress),to[j].x*scale,expand)
          const y=mix(mix(from[j].y*zoom,bridgeY,compress),to[j].y*scale,expand)
          if(j===0)c.moveTo(x,y)
          else c.lineTo(x,y)
        }
      }
      c.stroke()
      const caption=smooth((amount-.88)/.12)
      if(caption){
        c.globalAlpha=caption*opacity
        c.fillStyle='#00ffff'
        c.font=Math.min(17/S,W*1.65/title.length*1.7)+'px CMUNRM,serif'
        c.textAlign='center';c.textBaseline='middle'
        c.fillText(title,0,48*scale+15/S)
      }
      c.restore()
    }
    return {hover:look,move:look,down(){blink=t;look()},draw(dt){
      const time=reducedMotion.matches?5+t:t
      const k=smooth((time-.52)/1.93)
      const gather=1-(1-k)**2,settle=k*k
      const details=smooth((time-1.96)/.55)
      zoom=mix(1,Math.min(W/154,halfStage/247,2.35),settle)
      const quantumTime=Math.max(0,time-5)
      const period=11.2
      const local=quantumTime%period
      const which=Math.floor(quantumTime/period)%quantum.length
      const amount=smooth((local-1.8)/2.0)*(1-smooth((local-7.2)/2.0))
      const morphOpacity=smooth(amount/.06)
      if(amount>=.06){
        quantumMorph(amount,which)
        return
      }
      gazeX=mix(gazeX,targetX,1-exp(-dt*14));gazeY=mix(gazeY,targetY,1-exp(-dt*14))
      const since=Math.min(t-blink,reducedMotion.matches?1:(time+1.05)%4.8)
      const lid=1-.96*sin(PI*clamp(since/.24))**2
      c.save();c.scale(zoom,zoom)
      c.lineCap=c.lineJoin='round'
      c.globalAlpha=1-morphOpacity
      const color=c.createLinearGradient(-100,-195,95,205)
      color.addColorStop(0,'rgb(255,'+Math.round(56*k)+',255)')
      color.addColorStop(.56,'rgb('+Math.round(255-80*k)+','+Math.round(146*k)+',255)')
      color.addColorStop(1,'rgb('+Math.round(255-255*k)+','+Math.round(255*k)+',255)')
      c.fillStyle=c.strokeStyle=color
      curves.forEach((curve,i)=>{
        if(!k){c.save();c.scale(1.46,1.46);c.fill(letters[i]);c.restore();return}
        const width=i===0||i===1||i===6?2.7:2.2
        if(k===1){c.save();c.scale(size,size);c.translate(-157,-133);c.lineWidth=width/size;c.stroke(i===0&&!reducedMotion.matches?tail():outlines[i]);c.restore();return}
        c.beginPath()
        for(const p of curve){
          const x=mix(mix(p.x,p.guide.x,gather),p.end.x,settle)
          const y=mix(mix(p.y,p.guide.y,gather),p.end.y,settle)
          c.lineTo(x,y)
        }
        c.lineWidth=width;c.stroke()
        if(k<.86){
          c.beginPath()
          for(const p of curve){
            const x=mix(mix(p.x,p.guide.x,gather),p.end.x,settle)
            const y=mix(mix(p.y,p.guide.y,gather),p.end.y,settle)
            const r=mix(p.r,width/2,smooth(k/.86))
            c.moveTo(x+r,y);c.ellipse(x,y,r,mix(.52,1,k)*r,0,0,tau)
          }
          c.fill()
        }
      })
      if(k>0 && details<1){
        c.save();c.globalAlpha=(1-details)*(1-morphOpacity)
        c.translate(mix(243,50,gather),mix(-24,-112,gather)-26*sin(k*PI))
        c.beginPath();c.ellipse(0,0,mix(20,5,k),mix(11,3,k),-.46,0,tau);c.fill();c.restore()
      }
      if(details){
        c.globalAlpha=details*(1-morphOpacity)
        c.scale(size,size);c.translate(-157,-133)
        stroke(inside,'#c58aff',1.05)
        for(const side of [-1,1]){
          c.save();c.translate(193,0);c.scale(side,1)
          for(let j=0;j<3;j++){
            const flick=reducedMotion.matches?0:sin(3*t+j*.65+side)*1.2+gazeY
            c.beginPath();c.moveTo(13,58+j*2);c.quadraticCurveTo(26,53+j*4+flick,38,51+7*j+flick)
            c.strokeStyle='#c58aff';c.lineWidth=.9;c.stroke()
          }
          c.translate(0,side===1?45:47);c.scale(1,lid);c.translate(0,-46)
          stroke(eye,'#55eaff',1.55)
          c.clip(eye)
          c.fillStyle='#00ffff';c.beginPath();c.ellipse(14+side*gazeX,46.4+gazeY,1.7,3.9,.08,0,tau);c.fill()
          dot(14.6+side*gazeX,45+gazeY,.68,'#fff')
          c.restore()
        }
      }
      c.restore()
      if(amount>0)quantumMorph(amount,which,morphOpacity)
    }}
  }

  let lens
  function gravity(){
    lens ||= new SchwarzschildLens()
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
      return {u,r:6+16*u**1.15,light:(.46+.54*random())*(1-u)**1.5,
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
    function disk(radius){
      optics()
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
      // Differential Keplerian rotation is measured in the emitter's azimuth,
      // so features move through both lensed images of the same orbit.
      c.lineCap='round'
      for(let i=0;i<arcs.length;i+=preview?2:1){
        const {orbit,phase,length,energy,fine}=arcs[i]
        const j0=phase+steps*(age*.38*(6/orbit.r)**1.5+roll)
        const start=Math.floor(j0),frac=j0-start
        const exposure=orbit.light*(.12+.76*energy)
        c.strokeStyle=fine?'#fff':grad
        for(let image=0;image<2;image++){
          if(image&&i%3!==0)continue
          const path=image?orbit.rear:orbit.front
          c.lineWidth=(fine?.0035:.009)*(image?.56:1)
          c.globalAlpha=exposure*(image?.35:1)*(fine?.96:.76)
          c.beginPath()
          for(let k=0;k<=length;k++){
            const j=((start+k)%steps+steps)%steps
            const next=(j+1)%steps
            c.lineTo(mix(path[2*j],path[2*next],frac),mix(path[2*j+1],path[2*next+1],frac))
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
      function project(x,y,z,w,first){
        const v=x*cw-w*sw,u=x*sw+w*cw
        const h=y*cp-z*sp,d=z*cp+y*sp
        const scale=base/Math.max(.46,1+.078*d+.058*u)
        const px=((v+.33*z)*ca-(h+.35*w)*sa)*scale
        const py=((h+.35*w)*ca+(v+.33*z)*sa)*scale
        const k=1+bend/(px*px+py*py+.4*bend+1)
        if(first)c.moveTo(px*k,py*k)
        else c.lineTo(px*k,py*k)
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
      if(age<duration-.6||frozen)return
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
    function size(){return Math.min(W*.245,halfStage*.385,180)}
    return {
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
        if(!mouse.down&&!reducedMotion.matches){
          yaw+=coastX*dt;pitch=clamp(pitch+coastY*dt,.067,.51)
        }
        coastX*=exp(-dt*5);coastY*=exp(-dt*5)
        age+=dt
        const mass=massAt(age),radius=size()*mass
        c.save()
        c.beginPath();c.rect(-W,-halfStage,W*2,2*halfStage);c.clip()
        c.fillStyle='#b5fcff'
        for(const [x,y,r,o] of stars){
          const px=x*W+18*sin(yaw+o),py=y*halfStage+11*sin(pitch+o)
          const d2=px*px+py*py
          const k=1+1.65*radius*radius/(d2+radius*radius+1)
          c.globalAlpha=(.23+.17*sin(o+age*.77))*smooth((halfStage-abs(py))*S/40)
          c.fillRect(px*k,py*k,r/S,r/S)
        }
        c.globalAlpha=1
        spacetime(radius,mass)
        // The core brightens only as the innermost strokes reach the centre.
        const spark=smooth((age-2.34)/1.12)*(1-smooth((age-3.58)/1.09))
        if(spark>0){
          c.save();c.globalCompositeOperation='lighter'
          glow(0,0,130*spark,'#d344ff',.6*spark)
          glow(0,0,58*spark,'#64ffff',spark)
          glow(0,0,29*spark,'#ffffff',spark)
          c.restore()
        }
        if(age<duration)infallFrame(age,radius)
        if(radius>1)disk(radius)
        if(infall.length)matter(dt,radius)
        c.restore()
      }
    }
  }
  const flight=$('#flight'),launch=$('#launch'),timeline=$('#timeline'),lanes=$('#fleet')
  const fleet=Array.from('Tahesin',(name,i)=>{
    const row=document.createElement('div')
    row.className='lane'
    row.innerHTML=`<div class="dial" title="Drag up or right to increase speed"></div>
      <label><input type="number" required min="0" max="99.99" step="0.01" inputmode="decimal"
        aria-label="${name} speed as percent of light speed"><span>% c</span></label>
      <div class="track"><i class="light-front"></i><i class="emission"></i><b><span>${name}</span></b></div>
      <div class="reading"><i class="clock" aria-hidden="true" title="One turn per displayed year"></i><output aria-label="${name} clock"></output><small></small><span class="distance"></span></div>`
    lanes.append(row)
    const input=row.querySelector('input'),dial=row.querySelector('.dial')
    input.value=[25,45,60,75,85,95,99][i]
    let grab
    dial.onpointerdown=e=>{
      if(input.disabled||e.button!==0)return
      dial.setPointerCapture(e.pointerId)
      grab={x:e.clientX,y:e.clientY,value:Number(input.value)}
    }
    dial.onpointermove=e=>{
      if(input.disabled||!grab||!dial.hasPointerCapture(e.pointerId))return
      const delta=(e.clientX-grab.x+grab.y-e.clientY)*(e.shiftKey?.01:.5)
      input.value=Number(clamp(grab.value+delta,0,99.99).toFixed(2))
      input.dispatchEvent(new Event('input'))
    }
    dial.onlostpointercapture=()=>{grab=null}
    return {row,input,clock:row.querySelector('output')}
  })
  function clocks(){
    let years=0,running=false
    const thrust=$('#thrust'),readout=$('#readout'),ruler=$('#ruler')
    const ticks=list(9,()=>document.createElement('span'))
    ruler.replaceChildren(...ticks)
    let trackWidth=0
    function measure(){
      const track=lanes.querySelector('.track').getBoundingClientRect()
      const parent=lanes.getBoundingClientRect()
      trackWidth=track.width
      ruler.style.left=(track.left-parent.left)+'px'
      ruler.style.width=track.width+'px'
    }
    function scale(){
      const axis=earthAxis(years,trackWidth)
      const percent=axis.percent(axis.step)
      lanes.style.setProperty('--tick',percent+'%')
      lanes.style.setProperty('--light',axis.percent(years)+'%')
      ticks.forEach((tick,i)=>{
        tick.hidden=i*percent>100.0001
        if(tick.hidden)return
        tick.style.left=i*percent+'%'
        const label=i?String(Number((i*axis.step).toPrecision(6))):'0 ly'
        if(tick.textContent!==label)tick.textContent=label
      })
      return axis
    }
    timeline.max=10
    const elapsed=value=>value.toFixed(value<100?3:value<1000?2:1)+' yr'
    const plans=fleet.map(({input})=>[{t:0,beta:clamp(Number(input.value)/100,0,.9999)}])
    const routes=plans.map(p=>outboundFlight(p,Number(thrust.value)))
    function sync(){
      const bad=fleet.some(f=>!f.input.validity.valid)
      launch.disabled=timeline.disabled=bad
      thrust.disabled=years>0
      launch.textContent=running?'Pause':years>0?'Resume':'Launch'
      const signal=readout.value==='signal'
      const message=bad?'Enter a target from 0 to 99.99% of light speed.':
        signal?'White dots mark where the signals arriving now were sent.':
        readout.value==='lag'?'Clock lag = Earth time − onboard time.':
        'Earth frame · Dashed line marks a light pulse from launch.'
      if(hint.textContent!==message){hint.textContent=message;resize();measure()}
      lanes.classList.toggle('signal',signal)
      const mode=$('#clock-mode')
      const label=signal?'Received':readout.selectedOptions[0].textContent
      if(mode.textContent!==label)mode.textContent=label
      const axis=scale()
      // Give the scrubber a moving horizon without shifting it under a drag.
      if(running)timeline.max=Math.max(Number(timeline.max),years+10)
      timeline.value=years
      timeline.style.setProperty('--progress',years*100/Number(timeline.max)+'%')
      $('#earth').textContent='Earth '+years.toFixed(2)+' yr'
      fleet.forEach(({row,clock,input},i)=>{
        const plan=plans[i],route=routes[i],state=route.at(years)
        const command=plan.findLast(p=>p.t<=years)
        if(document.activeElement!==input && input.validity.valid && Math.abs(Number(input.value)-command.beta*100)>1e-9)
          input.value=Number((command.beta*100).toFixed(2))
        // Only the received clock is retarded. Every ship marker, speed
        // and distance describes the same Earth-frame instant.
        const observed=signal?route.received(years):state
        const lag=Math.max(0,years-state.tau)
        const displayTime=readout.value==='lag'?lag:observed.tau
        clock.value=elapsed(displayTime)
        clock.setAttribute('aria-label',row.querySelector('b').textContent+' '+readout.selectedOptions[0].textContent)
        row.querySelector('small').textContent=(state.beta*100).toFixed(2)+'% c'
        row.querySelector('.distance').textContent=state.x.toFixed(state.x<100?2:1)+' ly'
        row.style.setProperty('--lag',years>0?100*lag/years+'%':'0%')
        row.style.setProperty('--hand',displayTime*360+'deg')
        row.title='Earth frame · '+state.x.toFixed(4)+' ly · γ = '+state.gamma.toFixed(4)+
          ' · Onboard '+elapsed(state.tau)+(signal?' · Sent at Earth year '+observed.t.toFixed(3):'')
        const css=row.style
        if(signal)css.setProperty('--sent',axis.percent(observed.x)+'%')
        css.setProperty('--angle',(-135+270*command.beta)+'deg')
        css.setProperty('--position',axis.percent(state.x)+'%')
        row.classList.toggle('contracted',state.gamma>1.9)
        css.setProperty('--length',1/state.gamma)
      })
    }
    launch.onclick=()=>{
      running=!running
      sync()
    }
    timeline.oninput=()=>{years=Number(timeline.value);running=false;sync()}
    readout.onchange=sync
    thrust.onchange=()=>{plans.forEach((plan,i)=>routes[i]=outboundFlight(plan,Number(thrust.value)));sync()}
    fleet.forEach(({input},i)=>{
      input.oninput=()=>{
        running=false
        if(input.validity.valid){
          plans[i]=plans[i].filter(p=>p.t<years)
          plans[i].push({t:years,beta:Number(input.value)/100})
          routes[i]=outboundFlight(plans[i],Number(thrust.value))
        }
        sync()
      }
      input.onfocus=()=>input.select()
    })
    measure()
    sync()
    return {resume(){measure();sync()},resize(){measure();scale()},draw(dt){
      if(!running)return
      years+=dt*.72
      sync()
    }}
  }
  const catalog=[
    ['Cradle','Newton’s cradle','#ffcf8c','',cradle],
    ['Current','Magnetic field','#72eaff','',field],
    ['Gas','Kinetic theory of gases','#00ffff','',gasScene],
    ['Cat','Tuxedo cat','#ffc58a','',cat],
    ['Gravity','Black hole','#fdb687','',gravity],
    ['Time','Time dilation','#b2c6ff','Set each speed as a percentage of light speed, then launch.',clocks]
  ]
  function resize(){
    needsFrame=true
    const cols=Number(getComputedStyle(choices).getPropertyValue('--cols'))||6
    choices.style.setProperty('--column',index%cols)
    choices.style.setProperty('--row',Math.floor(index/cols))
    D=canvas.width/innerWidth
    const top=lab.querySelector('header').getBoundingClientRect().bottom
    const bottom=lab.querySelector('footer').getBoundingClientRect().top
    if(index===5){
      lanes.style.top=top+'px'
      lanes.style.height=Math.max(0,bottom-top)+'px'
    }
    Y=(top+bottom)/2
    S=Math.min(innerWidth/956,Math.max(110,bottom-top)/(index===5 && innerHeight>innerWidth*1.25?885:500),1.62)

    halfStage=Math.max(1,(bottom-top)/(2*S))
    W=innerWidth/(2*S);H=Math.max(Y,innerHeight-Y)/S
  }
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  let fromName=false
  // Leaving a scene freezes its local clock. Only Reset rebuilds it.
  const hold=$('#hold')
  const paused=new Map()
  let frozen=false,needsFrame=true
  function setFrozen(on){
    frozen=on;needsFrame=true
    last=performance.now()
    hold.textContent=on?'Play':'Pause'
    hold.setAttribute('aria-label',(on?'Play ':'Pause ')+catalog[index][1])
  }
  hold.onclick=()=>setFrozen(!frozen)
  function select(i,entering=false,reset=false){
    if(!entering&&!reset){
      if(i===index)return
      if(mouse.down)scene.up?.({type:'pointercancel'})
      paused.set(index,{scene,t,frozen,width:innerWidth,height:innerHeight})
    }
    const saved=reset?null:paused.get(i)
    paused.delete(i)
    fromName=entering && !location.hash.startsWith('#experiment-')
    canvas.parentElement.querySelector('.scene-fade')?.remove()
    if(!reducedMotion.matches && !fromName&&active){
      const still=canvas.cloneNode(false)
      still.getContext('2d').drawImage(canvas,0,0)
      still.className='scene-fade'
      still.style.pointerEvents='none'
      still.setAttribute('aria-hidden','true')
      canvas.after(still)
      still.animate([{opacity:1},{opacity:0}],{duration:320,easing:'ease-in-out'}).onfinish=()=>still.remove()
      for(const el of [hint]){
        el.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'})
      }
    }
    if(location.hash.startsWith('#experiment-')&&!entering){
      try{history.replaceState(history.state,'','#experiment-'+(i+1))}catch{}
    }
    index=i;lab.dataset.scene=i;lanes.hidden=flight.hidden=i!==5
    pendulums.hidden=i!==0
    probeControl.hidden=fieldControl.hidden=i!==1
    $('#cradle-math').hidden=i!==0
    $('#maxwell-math').hidden=i!==1
    $('#gas').hidden=i!==2
    hint.hidden=i!==5
    hold.hidden=i===5
    setFrozen(!hold.hidden&&(saved?.frozen??(reducedMotion.matches&&i>=2)))
    const [,title,color,instructions,make]=catalog[i]
    $('#scene-title').textContent=title
    accent=color;lab.style.setProperty('--accent',color)
    lab.setAttribute('aria-label',title);hint.textContent=instructions
    Array.from(choices.children).forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)))
    mouse.down=false
    resize()
    if(saved){
      scene=saved.scene;t=saved.t
      if(saved.width!==innerWidth||saved.height!==innerHeight)scene.resize?.()
      scene.resume?.()
    }else{
      t=0;scene=make()
    }
    resize()
    last=performance.now()
  }
  catalog.forEach(([label],i)=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=label
    button.setAttribute('aria-keyshortcuts',String(i+1))
    button.onclick=()=>{if(i!==index)select(i)}
    choices.append(button)
  })
  function animate(now){
    if(!active)return
    if((frozen||index===5)&&!needsFrame){
      if(index===5){
        const dt=clamp((now-last)/1000,0,.25)
        last=now;scene.draw(dt)
      }
      frame=requestAnimationFrame(animate)
      return
    }
    needsFrame=false
    const dt=frozen?0:clamp((now-last)/1000,0,.05)
    last=now;t+=dt
    c.save()
    c.setTransform(D*S,0,0,D*S,D*innerWidth*.5,D*Y)
    c.globalCompositeOperation='source-over'
    c.fillStyle='#000';c.fillRect(-W,-H,W*3,H*2)
    scene.draw(dt);c.restore()
    mouse.dx*=.72;mouse.dy*=.72
    frame=requestAnimationFrame(animate)
  }
  function pointer(e){
    const x=(e.clientX-innerWidth/2)/S,y=(e.clientY-Y)/S
    mouse.dx=clamp(x-mouse.x,-30,30);mouse.dy=clamp(y-mouse.y,-30,30)
    mouse.x=x;mouse.y=y;needsFrame=true
  }
  canvas.onpointerdown=e=>{
    if(!active||!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    pointer(e);mouse.down=true;mouse.dx=mouse.dy=0
    scene.down?.()
  }
  canvas.onpointermove=e=>{
    if(!active||!e.isPrimary)return
    if(mouse.down){pointer(e);scene.move?.()}
    else if(scene.hover){pointer(e);scene.hover()}
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(active&&mouse.down&&e.isPrimary){mouse.down=false;needsFrame=true;scene.up?.(e)}
  }
  $('#leave').onclick=exit
  $('#restart').onclick=()=>{
    if(index===1){
      $('#map-toggle').setAttribute('aria-pressed','true')
      $('#map-key').hidden=false
    }
    if(index===2){
      $('#gas-count').value=480
      $('#gas-volume').value=20000
      $('#gas-temp').value=300
    }
    if(index===5){
      fleet.forEach(({input},i)=>{input.value=[25,45,60,75,85,95,99][i]})
      $('#thrust').selectedIndex=$('#readout').selectedIndex=0
    }
    select(index,false,true)
  }
  addEventListener('keydown',e=>{
    if(!active||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.target.matches("input,select") && e.key!=='Escape')return
    if(e.defaultPrevented)return
    if(e.key==='Escape')exit()
    else if(e.code==='Space'&&!e.target.closest('button,a')){
      e.preventDefault()
      if(!e.repeat)(index===5?launch:hold).click()
    }
    else if(/^[1-6]$/.test(e.key))select(Number(e.key)-1)
    else if(e.target.parentElement===choices&&['Home','End','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      const cols=Number(getComputedStyle(choices).getPropertyValue('--cols'))
      const step=cols===3?3:1
      select(e.key==='Home'?0:e.key==='End'?5:(index+(e.key==='ArrowDown'?step:-step)+6)%6)
      choices.children[index].focus()
    }else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      select((index+(e.key==='ArrowRight'?1:5))%6)
      choices.children[index].focus()
    }
  })
  return {
    start(number=0){active=true;lab.hidden=false;select(number,true);frame=requestAnimationFrame(animate)},
    stop(){
      paused.clear();active=false;cancelAnimationFrame(frame);lab.hidden=true;mouse.down=false
      canvas.parentElement.querySelector('.scene-fade')?.remove()
    },
    resize(){resize();scene.resize?.()}
  }
}
