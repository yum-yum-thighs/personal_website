document.title='Fluidity · Experiments in fluid mechanics'
function paperTexture(){
  const tile=document.createElement('canvas')
  tile.width=tile.height=512
  const pen=tile.getContext('2d')
  const pixels=pen.createImageData(512,512)
  for(let i=0;i<pixels.data.length;i+=4){
    const tone=255-Math.random()**3*57
    pixels.data[i]=tone
    pixels.data[i+1]=tone-2
    pixels.data[i+2]=tone-4
    pixels.data[i+3]=255
  }
  pen.putImageData(pixels,0,0)
  for(let i=0;i<2300;i++){
    const x=Math.random()*512,y=Math.random()*512
    pen.strokeStyle=i%9?'#57340a11':'#522c092b'
    pen.lineWidth=Math.random()*1.2
    pen.beginPath()
    pen.moveTo(x,y)
    pen.lineTo(x+Math.random()*7-3,y+Math.random()*5-2)
    pen.stroke()
  }
  document.documentElement.style.setProperty('--paper','url('+tile.toDataURL()+')')
}
paperTexture()
const $ = selector => document.querySelector(selector)
const canvas = $('canvas')
const ctx = canvas.getContext('2d')
const icons = {
  target:'M2 12H22M12 2V22M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12',
  probe:'M16 9A7 7 0 1 1 2 9A7 7 0 1 1 16 9M14 14L21 21',
  Bernoulli:'M2 5C13 5 9 10 22 8M2 19C13 19 9 14 22 16M2 12H17M14 9L17 12 14 15',
  Buoyancy:'M6 13V5H18V13M2 14Q5 11 9 14T16 14T22 14M2 19Q5 16 9 19T16 19T22 19',
  'Navier–Stokes':'M2 8H14A3 3 0 1 0 11 5M2 12H19A3 3 0 1 1 16 15M2 16H9A3 3 0 1 1 6 19',
  sliders:'M3 7H8M12 7H21M3 17H13M17 17H21M8 4V10H12V4ZM13 14V20H17V14Z',
  reset:'M3 5V11H9M3 11A9 9 0 1 1 5 18',
  pause:'M8 5V19M16 5V19',play:'M6 4L19 12 6 20Z',
  edit:'M4 16L16 4Q20 1 22 6L9 19 3 21ZM14 6L19 11'
}
function icon(name) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='pause'?3:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`
}
const names = ['Bernoulli','Buoyancy','Navier–Stokes']
const titles = ['Bernoulli’s principle','Archimedes’ principle','Navier–Stokes equations']
const intros = [
  'Choose New pipe, click for corners or drag for curves, then choose Make pipe.',
  'Push a block underwater and see how its density determines whether it floats or sinks.',
  'Drive fluid between two fixed plates and watch viscosity shape the velocity profile.'
]
const guides = [
  'Choose New pipe and click to place the inlet A, then add each bend and the outlet. Click and drag to pull out Bézier handles. Drag either handle to shape the curve, or hold Alt while dragging to move one handle independently. Make smooth adds handles to a corner. Choose Make pipe to start the flow. Click any letter to change its diameter, or drag it to move it. Only A sets the inlet velocity. At other points the speed follows from the diameter. This is a top view of a level pipe. Crossings pass over each other without mixing. For steady, incompressible flow with negligible friction, pressure P plus kinetic energy per volume ½ρv² stays constant along a streamline. Height h is zero here. Pressure at A is fixed at 200 kPa absolute. The speed control limits flow to keep absolute pressure above 5 kPa in the narrowest section.',
  'Drag the block down and release it. The upward force equals the weight of displaced liquid. Weight pulls down. The model uses a 10 cm cube, adjustable gravity and simplified damping. The floor supports a sunken cube.',
  'For parallel flow between stationary plates, velocity u varies only across the gap. Advection vanishes. A pressure drop drives the flow, and viscosity transfers momentum between layers. The simulation solves ∂u/∂t = ΔP/(ρL) + (μ/ρ) ∂²u/∂y² in 40 intervals with zero wall speed. Density is 1000 kg/m³ and length is 1 m. The graph shows horizontal speed at each depth.'
]
const specs = [
  [['Inlet velocity at A',0.5,3,0.1,2,'m/s'],['Diameter at B',5,16,.1,8,'cm'],['Fluid density',700,1300,10,1000,'kg/m³']],
  [['Block density',200,1600,10,650,'kg/m³'],['Liquid density',700,1400,10,1000,'kg/m³'],['Gravity',1,20,.1,9.8,'m/s²']],
  [['Pressure drop',0,200,5,100,'Pa'],['Viscosity',.1,2,.05,.5,'Pa·s'],['Plate gap',2,10,.5,6,'cm']]
]

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const fmt=(x,n=2)=>x.toFixed(n)
const segments=240
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
function anchor(x,y,d,dx=0,dy=0){
  return {x,y,d,incoming:[-dx,-dy],outgoing:[dx,dy],linked:true}
}
function defaultPoints(){
  return [anchor(.08,.25,12,.15,0),anchor(.5,.72,8,.2,0),anchor(.92,.25,12,.15,0)]
}
function bezier(a,b,t){
  const u=1-t
  return ['x','y'].map((key,k)=>u**3*a[key]+3*u*u*t*(a[key]+a.outgoing[k])+
    3*u*t*t*(b[key]+b.incoming[k])+t**3*b[key])
}
function rebuildRoute(){
  const points=s.points
  s.route=[]
  if(points.length<2)return
  points.forEach((point,i)=>point.index=Math.round(i*segments/(points.length-1)))
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j]
    for(let i=a.index;i<b.index;i++){
      s.route.push(bezier(a,b,(i-a.index)/(b.index-a.index)))
    }
  }
  s.route.push([points.at(-1).x,points.at(-1).y])
}
function diameters(){
  const sorted=s.points.slice().sort((a,b)=>a.index-b.index)
  let next=0
  return s.route.map((_,i)=>{
    while(next<sorted.length && sorted[next].index<i)next++
    if(!next)return sorted[0].d
    if(next===sorted.length)return sorted.at(-1).d
    const a=sorted[next-1],b=sorted[next]
    const t=(i-a.index)/(b.index-a.index)
    return a.d+(b.d-a.d)*t*t*(3-2*t)
  })
}
function initial(i) {
  return {history:[],time:0,layer:20,values:specs[i].map(s=>s[4]),route:[],draft:false,points:defaultPoints(),active:0,shape:0,depth:.65,velocity:0,u:new Float64Array(41),phase:new Float64Array(41)}
}
const states=names.map((_,i)=>initial(i))
let mode=0, s=states[0], running=true, drag=null, w,h
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let scheduled=0, last=performance.now(), ratio=0
function requestDraw(){
  if(!scheduled&&!document.hidden&&!$('dialog').open)scheduled=requestAnimationFrame(frame)
}
$('nav').innerHTML=names.map((name,i)=>`<button><i>${['I','II','III'][i]}.</i> ${name}</button>`).join('')
$('nav').querySelectorAll('button').forEach((button,i)=>button.onclick=()=>select(i))
$('#controlTitle').innerHTML='Experiment controls'
const tasks=[
  ['Lower pressure at B by 15 kPa or more','Try decreasing the diameter at B or increasing the inlet speed. A 15 kPa drop means the pressure at B must reach 185 kPa or less.'],
  ['Float with half the block underwater','Make the block half as dense as the liquid. Release it and let it settle.'],
  ['Reach 0.18 m/s at the center','At a 6 cm gap and viscosity of 0.5 Pa·s, double the starting pressure drop. Wait for the profile to settle.']
]
const terms=[
  ['[P] + [½ρv²] + [ρgh] = constant','Static pressure pushes on the pipe wall.','Kinetic energy per volume grows with speed squared.','Height is measured from the level of this pipe, so h = 0.'],
  ['Fᵦ = [ρ] × [g] × [V displaced]','ρ is the density of the liquid, in kg/m³.','Gravity acts on both the cube and the displaced liquid.','Only the submerged portion of the cube displaces liquid.'],
  ['[ρ(∂u/∂t + u·∇u)] = [−∇p] + [μ∇²u] + ρg','The left side measures acceleration times density.','The pressure gradient pushes fluid toward lower pressure.','Viscosity smooths differences in speed between layers.']
]
let tool=0
function setup(){
  tool=0
  document.body.classList.toggle('pipe-mode',mode===0)
  const choices=[[],[],['Push flow','Measure']][mode]
  $('#modes').innerHTML=choices.map((name,i)=>`<button aria-pressed="${!i}">${mode===0?'':icon(i?'probe':'edit')}${name}</button>`).join('')
  const buttons=document.querySelectorAll('#modes button')
  buttons.forEach((button,i)=>button.onclick=()=>{
    tool=i
    buttons.forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
    hint()
  })
  $('#undo').style.display=mode===0?'flex':'none'
  $('#undo').disabled=!s.history.length
  $('#goal').innerHTML='<span><small></small>'+tasks[mode][0]+'</span>'
  $('#goal').onclick=()=>showGuide('Challenge hint',tasks[mode].join('. '))
  $('#help').onclick=()=>showGuide('Lab guide',guides[mode])
  $('#math').innerHTML=terms[mode][0].replace(/\[(.*?)\]/g,'<button>$1</button>')
  $('#definition').textContent='Select a term to see what it means.'
  document.querySelectorAll('#math button').forEach((button,i)=>button.onclick=()=>$('#definition').textContent=terms[mode][i+1])
  hint()
}
function showGuide(title,content){
  $('dialog h2').textContent=title
  $('#guide').textContent=content
  $('dialog').showModal()
}
function hint(){
  const instruction=mode===0?(s.draft?
    (s.points.length?'Click for a corner · Drag for a curve':'Click or drag to place inlet A'):
    'Drag a point or handle · Click a letter to edit'):mode===1?'Drag the cube underwater and release it':tool?'Drag across the layers to measure velocity':'Drag left or right to push a layer of fluid'
  $('.hint').innerHTML=icon(tool?'probe':'edit')+instruction
}
function outcome(key,value,hit){
  const html=key+'<b>'+value+'</b>'
  if($('#result').innerHTML!==html)$('#result').innerHTML=html
  const goal=$('#goal')
  goal.classList.toggle('hit',hit)
  const caption=hit?'✓ Challenge complete':'Challenge · Get a hint'
  if($('#goal small').textContent!==caption)$('#goal small').textContent=caption
}
function snapshot(){
  return {draft:s.draft,points:structuredClone(s.points),active:s.active,shape:s.shape,values:s.values.slice()}
}
function remember(){
  s.history.push({...snapshot(),backup:s.backup})
  if(s.history.length>80)s.history.shift()
  $('#undo').disabled=false
}
let hover=null
function startDraft(clear){
  const backup=snapshot()
  remember()
  s.backup=backup
  s.draft=true
  hover=null
  if(clear){
    s.points=[]
    s.active=0
    s.shape=-1
  }
  sync()
}
$('#undo').onclick=()=>{
  Object.assign(s,s.history.pop())
  $('#undo').disabled=!s.history.length
  sync()
}

$('#reset').innerHTML=icon('reset')
$('#reset').onclick=()=>{
  states[mode]=initial(mode)
  select(mode)
}
function playback(on){
  running=on
  last=performance.now()
  requestDraw()
  $('#play').innerHTML=icon(on?'pause':'play')
  $('#play').title=on?'Pause':'Play'
  $('#play').setAttribute('aria-label',$('#play').title)
  $('#status').textContent=on?'Live':'Paused'
}
$('#play').onclick=()=>playback(!running)
function select(i){
  hover=null
  mode=i
  $('#controlTitle').textContent='Experiment controls'
  $('#play').disabled=false
  s=states[i]
  drag=null
  playback(!reduced.matches)
  document.querySelectorAll('nav button').forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
  $('h1').textContent=titles[i]
  $('#intro').textContent=intros[i]
  setup()
  const options=[['Venturi','Straight','Bulge'],['Wood','Ice','Brick'],['Start flow','Stop drive','Reverse']][i]
  $('#controls').innerHTML=specs[i].map(([name,min,max,step],j)=>
    `<label for="v${j}">${name}<output></output></label><input id="v${j}" type="range" min="${min}" max="${max}" step="${step}">`).join('')+
    `<div class="caption">${['Width profile','Block material','Flow controls'][i]}</div><div class="options">`+
    options.map((name,k)=>`<button>${i===0?miniPipe(k):''}${name}</button>`).join('')+'</div>'
  if(i===0){
    $('#controls').insertAdjacentHTML('afterbegin','<div id="points"></div><button id="curve"></button>')
    $('label[for=v1]').innerHTML='<span id="diameter"></span><output></output>'
  }
  document.querySelectorAll('input').forEach((input,j)=>{
    input.onpointerdown=()=>{if(i===0)remember()}
    input.oninput=()=>{
      s.values[j]=+input.value
      if(i===0&&j===1){
        s.points[s.active].d=+input.value
        s.shape=-1
      }
      if(i===1&&j===0)s.shape=-1
      sync()
    }
  })
  document.querySelectorAll('.options button').forEach((button,k)=>button.onclick=()=>{
    if(i===0){
      remember()
      for(const point of s.points){
        const t=Math.min(1,Math.abs(point.index/segments-.5)/.35)
        point.d=+[8+4*t,12,15-5*t][k].toFixed(1)
      }
    }else if(i===1){
      s.values[0]=[650,920,1600][k]
    }else{
      if(k===0){s.u.fill(0);s.values[0]=100;s.reverse=false}
      if(k===1)s.values[0]=0
      if(k===2){s.reverse=!s.reverse;s.values[0] ||= 100}
      playback(true)
    }
    s.shape=k
    sync()
  })
  sync()
}
function miniPipe(k){
  return `<svg width="46" height="20" viewBox="0 0 46 20" stroke="currentColor" fill="none" stroke-width="1.6"><path d="${['M1 3C15 3 15 7 23 7S31 3 45 3M1 17C15 17 15 13 23 13S31 17 45 17','M1 4H45M1 16H45','M1 7C15 7 15 2 23 2S31 7 45 7M1 13C15 13 15 18 23 18S31 13 45 13'][k]}"/></svg>`
}
function pointSelector(){
  const bar=$('#points')
  const count=s.points.length
  $('#modes').innerHTML=s.draft?
    '<button id="make" aria-pressed="true">Make pipe</button><button id="cancel">Cancel</button>':
    '<button id="newPipe">New pipe</button><button id="extend">+ Point</button>'
  if(s.draft){
    $('#make').disabled=count<2
    $('#make').onclick=()=>{
      remember()
      s.draft=false
      s.backup=null
      s.active=0
      playback(true)
      sync()
    }
    $('#cancel').onclick=()=>{
      remember()
      Object.assign(s,s.backup)
      s.backup=null
      $('#undo').disabled=!s.history.length
      sync()
    }
  }else{
    $('#newPipe').onclick=()=>startDraft(true)
    $('#extend').onclick=()=>startDraft(false)
  }
  const point=s.points[s.active]
  const curve=$('#curve')
  curve.hidden=!point
  if(point){
    const curved=hasHandles(point)
    curve.textContent=curved?'Make corner':'Make smooth'
    curve.onclick=()=>{
      remember()
      const before=s.points[s.active-1]||point,after=s.points[s.active+1]||point
      const dx=curved?0:count===1?.13:(after.x-before.x)*.28
      const dy=curved?0:(after.y-before.y)*.28
      Object.assign(point,anchor(point.x,point.y,point.d,dx,dy))
      sync()
    }
  }
  $('#play').disabled=s.draft
  $('#status').textContent=s.draft?'Draft':running?'Live':'Paused'
  $('#controlTitle').textContent=count?'Point '+letters[s.active]+(s.active===0?' · Inlet':s.active===count-1?' · Outlet':''):'Place the inlet'
  for(const id of ['v0','v1']){
    const el=$('#'+id)
    el.disabled=!count || (id==='v0' && s.active!==0)
    el.hidden=el.disabled
    el.previousElementSibling.hidden=el.disabled
  }
  bar.hidden=!count
  $('.options').hidden=count<2
  $('.caption').hidden=count<2
  hint()
  if(bar.childElementCount!==s.points.length+1){
    bar.innerHTML=s.points.map((_,i)=>'<button>'+letters[i]+'</button>').join('')+'<button title="Remove selected point" aria-label="Remove selected point">−</button>'
    bar.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
      if(i===s.points.length){
        remember()
        s.points.splice(s.active,1)
        s.active=Math.max(0,Math.min(s.active,s.points.length-1))
        s.shape=-1
      }else s.active=i
      sync()
    })
  }
  bar.lastElementChild.disabled=s.draft?count<1:count<=2
  bar.querySelectorAll('button').forEach((el,j)=>el.setAttribute('aria-pressed',s.active===j))
  $('#diameter').textContent=count?'Diameter at '+letters[s.active]:''
}
function sync(){
  requestDraw()
  if(mode===0){
    rebuildRoute()
    pointSelector()
    s.values[1]=s.points[s.active]?.d??12
    const ratio=s.points.length?(s.points[0].d/Math.min(...s.points.map(p=>p.d)))**2:1
    const limit=Math.sqrt(390000/(s.values[2]*(ratio**2-1)))
    const maximum=Math.min(3,Math.floor(limit*10)/10)
    $('#v0').max=maximum
    s.values[0]=Math.min(s.values[0],maximum)
  }
  document.querySelectorAll('input').forEach((el,j)=>{
    el.value=s.values[j]
    el.style.setProperty('--pos',100*(el.value-el.min)/(el.max-el.min)+'%')
    el.previousElementSibling.querySelector('output').textContent=Number(el.value)+' '+specs[mode][j][5]
  })
  document.querySelectorAll('.options button').forEach((el,k)=>el.setAttribute('aria-pressed',mode<2&&k===s.shape))
}

function line(points,color,width=1){
  ctx.beginPath()
  points.forEach(([x,y])=>ctx.lineTo(x,y))
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.stroke()
}
function circle(x,y,r,color){
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fillStyle=color
  ctx.fill()
}
function label(text,x,y,color='#2c2116',size=14){
  ctx.fillStyle=color
  ctx.font='italic 600 '+size+'px Georgia, serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(text,x,y)
}
function readings(rows,lesson){
  const html=rows.map(([key,value])=>`<div><b>${key}</b> ${value}</div>`).join('')
  if($('#numbers').innerHTML!==html)$('#numbers').innerHTML=html
  if($('#lesson').textContent!==lesson)$('#lesson').textContent=lesson
}
const particles=Array.from({length:215},()=>({x:Math.random(),y:Math.random()*1.92-.96,alpha:.25+Math.random()*.7}))
const area=d=>Math.PI*(d/200)**2
const plotHeight=()=>h-225
const toScreen=([x,y])=>[x*w,101+y*plotHeight()]
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const pointColor=i=>['#104e56','#883817','#4c436b','#724a10'][i%4]
function geometry(){
  const path=s.route.map(toScreen)
  const diam=diameters()
  const scale=Math.min(2.7,w/220)
  const lengths=[0]
  const nodes=path.map(([x,y],i)=>{
    if(i)lengths.push(lengths[i-1]+distance(path[i-1],path[i]))
    const a=path[Math.max(0,i-2)],b=path[Math.min(segments,i+2)]
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
    const radius=diam[i]*scale
    function offset(f,extra=0){
      const r=radius*f+extra
      return [x-r*Math.sin(angle),y+r*Math.cos(angle)]
    }
    return {x,y,angle,offset}
  })
  return {path,diam,nodes,lengths}
}
function pipe(dt){
  if(s.draft){
    draftView()
    return
  }
  const {path,diam,nodes,lengths}=geometry()
  const [speedA,,rho]=s.values
  const flow=speedA*area(s.points[0].d)
  const speed=d=>flow/area(d)
  const total=200+rho*speedA**2/2000
  const kinetic=d=>rho*speed(d)**2/2000
  const pressure=d=>total-kinetic(d)
  const length=lengths.at(-1)
  ctx.save()
  ctx.lineJoin='round'
  // Overlapping circular sections keep tight bends filled.
  const unit=Math.min(2.7,w/220)
  for(const [pad,color] of [[6,'#49301d'],[4.5,'#dbc59c'],[1,'#4c3823'],[0,'#b1b99c']]){
    ctx.beginPath()
    nodes.forEach(({x,y},i)=>{
      const r=diam[i]*unit+pad
      ctx.moveTo(x+r,y)
      ctx.arc(x,y,r,0,Math.PI*2)
    })
    ctx.fillStyle=color
    ctx.fill()
  }
  for(const side of [-1,1]){
    for(let i=1;i<segments;i+=2){
      line([nodes[i-1].offset(side,side),nodes[i+1].offset(side,side*5)],'#5e432c99',.8)
    }
  }
  for(let k=-4;k<=4;k++)line(nodes.map(n=>n.offset(k/5)),'#104b5050',.8)
  function locate(t){
    let lo=0,hi=segments
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(lengths[mid]<t)lo=mid
      else hi=mid
    }
    return lo
  }
  for(const p of particles){
    const i=locate(p.x*length)
    const v=speed(diam[i])
    p.x=(p.x+dt*v*38/Math.max(1,length))%1
    const end=locate(p.x*length)
    const start=locate(Math.max(0,p.x*length-3-3*v))
    ctx.globalAlpha=p.alpha
    line(nodes.slice(start,end+1).map(n=>n.offset(p.y*.88)),'#184a50',1.25)
    circle(...nodes[end].offset(p.y*.88),1,'#173e41')
  }
  ctx.restore()
  for(const i of [0,72,168,segments]){
    const {x,y,angle}=nodes[i]
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    arrow(-9,0,18,'#322314')
    ctx.restore()
  }
  const top=h-89,bottom=h-52
  const pressures=diam.map(pressure)
  const min=Math.min(...pressures),max=Math.max(...pressures)
  const graph=pressures.map((v,i)=>[27+(w-54)*lengths[i]/Math.max(.01,length),bottom-(bottom-top)*(max===min?.5:(v-min)/(max-min))])
  line(graph,'#804426',2)
  line([[27,bottom+4],[w-27,bottom+4]],'#6a472984')
  label(w<360?'Pressure':'Pressure along path',w<360?56:92,top-15,'#51311b',13)
  label(fmt(min,1)+' – '+fmt(max,1)+' kPa',w-92,top-15,'#51311b',13)
  const active=s.points[s.active]
  const info=letters[s.active]+'   ·   '+fmt(active.d,1)+' cm   ·   '+fmt(speed(active.d))+' m/s   ·   '+fmt(pressure(active.d))+' kPa'
  label(info,w/2,66,pointColor(s.active),w<340?12:w<490?13:17)
  drawAnchors()
  s.points.forEach(({index},i)=>{
    const tint=pointColor(i)
    const [gx,gy]=graph[index]
    circle(gx,gy,9,tint)
    label(letters[i],gx,gy,'#ffedc7',11)
  })
  const loss=200-pressure(s.points[1].d)
  outcome(loss>=0?'Drop A → B':'Rise A → B',fmt(Math.abs(loss))+' kPa',loss>=15)
  readings(s.points.map(({d},i)=>['Point '+letters[i],fmt(pressure(d),2)+' + '+fmt(kinetic(d),2)+' + 0 ≈ '+fmt(total)+' kPa']),
    'The drawing shows a level pipe from above. Water speeds up in narrower sections, where static pressure falls. Bends alone have no pressure cost in this ideal model.'+(+$('#v0').max<3?' Inlet speed is limited to keep absolute pressure positive.':''))
}
function arrow(x,y,length,color,vertical=false){
  if(Math.abs(length)<.1)return
  ctx.save()
  ctx.translate(x,y)
  if(vertical)ctx.rotate(Math.PI/2)
  if(length<0)ctx.rotate(Math.PI)
  const l=Math.abs(length),tip=Math.min(7,l*.4)
  line([[0,0],[l,0]],color,2)
  line([[l-tip,-tip*.65],[l,0],[l-tip,tip*.65]],color,2)
  ctx.restore()
}
function buoy(dt){
  const [block,liquid,g]=s.values
  const size=h*.21, surface=h*.42, floor=surface+size*2
  if(!drag){
    for(let i=0;i<8;i++){
      const acceleration=10*g*(1-liquid*clamp(s.depth,0,1)/block)-6*s.velocity
      s.velocity+=acceleration*dt/8
      s.depth+=s.velocity*dt/8
      if(s.depth>=2){s.depth=2;s.velocity=Math.min(0,s.velocity)}
    }
  }
  const fraction=clamp(s.depth,0,1),force=liquid*g*fraction/1000,weight=block*g/1000
  const top=surface+(s.depth-1)*size,x=w/2
  outcome('Displaced liquid',fmt(fraction*1000,0)+' mL',!drag&&Math.abs(block/liquid-.5)<.005&&Math.abs(fraction-.5)<.005&&Math.abs(s.velocity)<.015)
  const left=x-size/2
  const palette=[['#ffcc83','#ba692c'],['#ddffff','#71bded'],['#ed936d','#a33c30'],['#ddc6ff','#8c6acb']][s.shape===-1?3:s.shape]
  const face=ctx.createLinearGradient(left,top,left+size,top+size)
  face.addColorStop(0,palette[0])
  face.addColorStop(1,palette[1])
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(left,top,size,size,6)
  ctx.fillStyle=face
  ctx.fill()
  ctx.clip()
  if(s.shape===0){
    for(let j=0;j<32;j++){
      const grain=Array.from({length:31},(_,k)=>[left+k*size/30,top+size*j/31+3*Math.sin(k*.23+j*.34)+Math.sin(k*.6+j)])
      line(grain,'#7e391739',1.2)
    }
  }else if(s.shape===1){
    for(let j=0;j<5;j++)line([[left+j*28,top],[left+j*28-size*.6,top+size]],'#ffffff55',j+2)
  }else if(s.shape===2){
    for(let j=0;j<5;j++){
      const row=top+size*j/5
      line([[left,row],[left+size,row]],'#ffe9da99',2)
      for(let k=j%2;k<4;k+=2)line([[left+k*size/4,row],[left+k*size/4,row+size/5]],'#ffe9da99',2)
    }
  }
  ctx.restore()
  const water=ctx.createLinearGradient(0,surface,0,floor)
  water.addColorStop(0,'#357e8685')
  water.addColorStop(1,'#18515b77')
  const wave=Array.from({length:151},(_,j)=>{
    const dx=Math.abs(w*j/150-x)
    return [w*j/150,surface+Math.min(8,Math.abs(s.velocity)*2)*Math.sin(dx*.08-s.time*9)*Math.exp(-dx/220)]
  })
  line([...wave,[w,floor],[0,floor]],'transparent')
  ctx.fillStyle=water
  ctx.fill()
  for(let j=0;j<65;j++){
    const px=(j*131.3)%w,py=floor-((j*.17+s.time*.09)%1)*(floor-surface)
    circle(px,py,1+j%3*.5,'#ede3bf99')
  }
  line(wave,'#12494e',2)
  line([[0,floor],[w,floor]],'#402c19',3)
  ctx.fillStyle='#49331cd9'
  ctx.beginPath()
  ctx.roundRect(x-33,top+size/2-16,66,32,9)
  ctx.fill()
  label(fmt(fraction*100,0)+'%',x,top+size/2,'#ffffff',17)
  const factor=h*.26/Math.max(10,force,weight)
  arrow(w*.19,h*.62,-force*factor,'#104e56',true)
  arrow(w*.81,h*.35,weight*factor,'#873a22',true)
  label('Buoyancy',w*.19,h*.68,'#104e56')
  label(fmt(force)+' N',w*.19,h*.735)
  label('Weight',w*.81,h*.24,'#873a22')
  label(fmt(weight)+' N',w*.81,h*.295)
  readings([['Lift',liquid+' × '+g+' × '+fmt(fraction*.001,6)+' m³ ≈ '+fmt(force)+' N'],['Weight',fmt(block/1000,2)+' kg × '+g+' m/s² = '+fmt(weight)+' N']],
    block<liquid?'At rest, '+fmt(100*block/liquid,1)+'% of the cube sits underwater. The displaced liquid weighs as much as the cube.':block===liquid?'A fully submerged cube can balance at any depth.':'Even fully submerged, the cube weighs more than the liquid it displaces. It sinks to the floor.')
}
function channel(dt){
  const [drop,mu,cm]=s.values,gap=cm/100,dy=gap/40
  const drive=(s.reverse?-drop:drop)/1000
  const diffusion=mu/1000/dy**2
  const steps=Math.max(1,Math.ceil(dt*diffusion/.45))
  const u=s.u
  for(let n=0;n<steps;n++){
    let prev=0
    for(let i=1;i<40;i++){
      const old=u[i]
      u[i]+=dt/steps*(drive+diffusion*(prev-2*old+u[i+1]))
      prev=old
    }
  }
  const center=h*.53,half=h*(.1+.017*cm),x=w*.5
  const length=w*.39/Math.max(.15,...Array.from(u,Math.abs))
  const points=[]
  const selected=s.layer
  const steady=drive*1000*gap**2/(8*mu)
  const reference=[]
  outcome('Center velocity',fmt(u[20],3)+' m/s',Math.abs(u[20]-.18)<.002&&Math.abs(steady-.18)<.002)
  for(let i=0;i<=40;i++){
    const y=center+half*(i/20-1)
    points.push([x+length*u[i],y])
    reference.push([x+length*steady*(1-(i/20-1)**2),y])
    const tint=u[i]<0?'#9c4822':'#126065'
    ctx.globalAlpha=.06+.33*Math.abs(u[i])*length/w*2
    ctx.fillStyle=tint
    ctx.fillRect(0,y-half/40,w,half/20+1)
    ctx.globalAlpha=1
    s.phase[i]=(s.phase[i]+dt*u[i]*.85+1)%1
    for(let j=0;j<15;j++){
      const px=w*((j/15+s.phase[i]+i*.328)%1)
      line([[px-u[i]*length*.1,y],[px,y]],tint+'88',1.4)
      circle(px,y,1.2,'#14445395')
    }
    if(i%4===0)arrow(x,y,u[i]*length,'#113c3e')
  }
  for(const y of [center-half,center+half])line([[0,y],[w,y]],'#54331f',5)
  line([[x,center-half],[x,center+half]],'#62432899')
  ctx.setLineDash([5,5])
  line(reference,'#7e522c',2)
  ctx.setLineDash([])
  line(points,'#883817',3)
  circle(...points[selected],6,'#883817')
  const depth=fmt(cm*selected/40,2)
  label(depth+' cm from top   ·   '+fmt(u[selected],3)+' m/s',x,center-half-26,'#883817')
  label('Dashed curve = steady flow',x,center+half+27,'#7e522c')
  const viscous=selected===0||selected===40?null:diffusion*(u[selected-1]-2*u[selected]+u[selected+1])
  readings([['Drive',fmt(drive,3)+' m/s²'],['Net',viscous===null?'Fixed wall · zero velocity':fmt(drive,3)+' + ('+fmt(viscous,3)+') ≈ '+fmt(drive+viscous,3)+' m/s²']],
    'Pressure drives the flow. Viscosity spreads a push to neighboring layers. At steady flow, these effects balance and the center velocity reaches '+fmt(steady,3)+' m/s.')
}
function edit(event){
  const rect=canvas.getBoundingClientRect()
  const y=event.clientY-rect.top
  if(mode===2){
    const half=h*(.1+.017*s.values[2])
    s.layer=clamp(Math.round(20+(y-h*.53)*20/half),0,40)
    if(!tool && drag.x!==undefined){
      const push=(event.clientX-drag.x)/w
      for(let j=1;j<40;j++){
        s.u[j]=clamp(s.u[j]+push*Math.exp(-((j-s.layer)**2)/15),-3,3)
      }
    }
    drag.x=event.clientX
    return
  }
  if(mode===1){
    s.depth=clamp((y-h*.42)/(h*.21)+.5,-.08,2)
    s.velocity=0
    return
  }
}

function pointer(event){
  const rect=canvas.getBoundingClientRect()
  return [clamp(event.clientX-rect.left,24,w-24),clamp(event.clientY-rect.top,101,h-124)]
}
const screenPoint=p=>toScreen([p.x,p.y])
function visibleHandles(){
  const sides=[]
  if(s.active>0)sides.push('incoming')
  if(s.draft||s.active<s.points.length-1)sides.push('outgoing')
  return sides
}
const hasHandles=p=>visibleHandles().some(side=>Math.hypot(...p[side])>.001)
function handlePosition(p,side){
  return toScreen([p.x+p[side][0],p.y+p[side][1]])
}
function drawAnchors(){
  const point=s.points[s.active]
  if(!point)return
  const center=screenPoint(point)
  for(const side of visibleHandles()){
    const tip=handlePosition(point,side)
    if(distance(center,tip)<2)continue
    line([center,tip],'#f1deb7',3)
    line([center,tip],'#7c341b',1.6)
    circle(...tip,7,'#70321a')
    circle(...tip,5,'#f9e0ad')
  }
  s.points.forEach((p,i)=>{
    const [x,y]=screenPoint(p)
    if(i===s.active)circle(x,y,17,'#493421')
    circle(x,y,14,'#efd9af')
    circle(x,y,12,pointColor(i))
    label(letters[i],x,y,'#fff0cc',15)
  })
}
function draftView(){
  const count=s.points.length
  const point=s.points[s.active]
  if(count>1){
    const path=s.route.map(toScreen)
    const widths=diameters()
    ctx.save()
    ctx.lineJoin=ctx.lineCap='round'
    for(let j=1;j<path.length;j++){
      line([path[j-1],path[j]],'#b1b99c',widths[j]*Math.min(5.4,w/110))
    }
    line(path,'#144c51',2)
    ctx.restore()
  }
  if(hover&&count&&!drag){
    const next=anchor(hover[0]/w,(hover[1]-101)/plotHeight(),12)
    ctx.setLineDash([5,5])
    line(Array.from({length:45},(_,i)=>toScreen(bezier(s.points.at(-1),next,i/44))),'#784326',1.5)
    ctx.setLineDash([])
  }
  if(!count){
    label('Place the inlet',w/2,h*.44,'#54331f',24)
    label('Click for a corner or drag for a curve',w/2,h*.44+35,'#70411e',15)
  }else{
    label(letters[s.active]+'  ·  '+fmt(point.d,1)+' cm',w/2,65,pointColor(s.active),16)
    drawAnchors()
  }
  label(count<2?'Place at least two points':'Choose Make pipe to start the flow',w/2,h-75,'#59381e',15)
  outcome('Points placed',String(count),false)
  readings([], 'The first point sets the inlet velocity. Each diameter determines how fast the water moves at that point.')
}
function beginPipe(event){
  const pos=pointer(event)
  const selected=s.points[s.active]
  if(selected){
    for(const side of visibleHandles()){
      const tip=handlePosition(selected,side)
      if(distance(tip,screenPoint(selected))>15&&distance(pos,tip)<12){
        drag={side,pos}
        return
      }
    }
  }
  const marker=s.points.findIndex(p=>distance(screenPoint(p),pos)<17)
  if(marker>=0){
    s.active=marker
    drag={pos}
    sync()
    return
  }
  if(!s.draft)return
  if(s.points.length>=letters.length){
    $('.hint').textContent='All 26 points placed. Choose Make pipe.'
    return
  }
  if(s.points.some(p=>distance(screenPoint(p),pos)<31))return
  remember()
  s.active=s.points.length
  s.points.push(anchor(pos[0]/w,(pos[1]-101)/plotHeight(),s.points.at(-1)?.d??12))
  drag={side:'outgoing',pos,created:true}
  s.shape=-1
  sync()
}
function movePipe(event){
  const pos=pointer(event)
  if(!drag.moved){
    if(distance(pos,drag.pos)<4)return
    if(!drag.created)remember()
    drag.moved=true
  }
  const point=s.points[s.active]
  if(drag.side){
    const dx=pos[0]/w-point.x,dy=(pos[1]-101)/plotHeight()-point.y
    if(event.altKey)point.linked=false
    point[drag.side]=[dx,dy]
    if(point.linked){
      const opposite=drag.side==='incoming'?'outgoing':'incoming'
      point[opposite]=[-dx,-dy]
    }
    $('#curve').textContent=hasHandles(point)?'Make corner':'Make smooth'
  }else{
    point.x=pos[0]/w
    point.y=(pos[1]-101)/plotHeight()
  }
  rebuildRoute()
}
canvas.onpointerdown=e=>{
  if(!e.isPrimary)return
  canvas.setPointerCapture(e.pointerId)
  if(mode===0)beginPipe(e)
  else{
    drag={}
    edit(e)
  }
}
canvas.onpointermove=e=>{
  if(!e.isPrimary)return
  if(mode===0&&s.draft)hover=pointer(e)
  if(!drag)return
  if(mode===0)movePipe(e)
  else edit(e)
}
canvas.onpointerleave=()=>hover=null
canvas.onpointerup=e=>{
  if(!e.isPrimary)return
  drag=null
  hover=null
}
canvas.onlostpointercapture=e=>{if(e.isPrimary)drag=null}
select(0)
new ResizeObserver(requestDraw).observe(canvas)
reduced.addEventListener('change',()=>{if(reduced.matches)playback(false)})
document.addEventListener('visibilitychange',requestDraw)
$('dialog').addEventListener('close',requestDraw)
document.addEventListener('click',requestDraw)
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','pointerleave']){
  canvas.addEventListener(type,requestDraw)
}
function frame(now){
  scheduled=0
  if(document.hidden||$('dialog').open)return
  const dt=running?Math.min(.04,(now-last)/1000):0
  last=now
  s.time+=dt
  const density=Math.min(2,devicePixelRatio)
  if(ratio!==density||w!==canvas.clientWidth||h!==canvas.clientHeight){
    ratio=density
    w=canvas.clientWidth
    h=canvas.clientHeight
    canvas.width=w*ratio
    canvas.height=h*ratio
    ctx.scale(ratio,ratio)
  }
  ctx.clearRect(0,0,w,h)
  ctx.strokeStyle='#57381418'
  ctx.lineWidth=.65
  ctx.beginPath()
  for(let x=24;x<w-10;x+=24){ctx.moveTo(x,60);ctx.lineTo(x,h-50)}
  for(let y=60;y<h-48;y+=24){ctx.moveTo(12,y);ctx.lineTo(w-12,y)}
  ctx.stroke()
  if(mode===0)pipe(dt)
  else if(mode===1)buoy(dt)
  else channel(dt)
  if(running)requestDraw()
}
requestDraw()
