// Run with node scripts/check-physics.cjs. The browser scripts have no dependencies.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const sources = ['relativity.js','filament.js','models.js'].map(f =>
  fs.readFileSync(path.join(__dirname,'..','js',f),'utf8'))
const {Filament,outboundFlight,earthAxis,CradleModel,HeliumGas,SchwarzschildLens,SchwarzschildSlice} = vm.runInNewContext(
  sources.join('\n')+'\n;({Filament,outboundFlight,earthAxis,CradleModel,HeliumGas,SchwarzschildLens,SchwarzschildSlice})')
function close(actual,expected,epsilon=1e-10) {
  assert.ok(Math.abs(actual-expected)<=epsilon,actual+' vs '+expected)
}

// A square loop of half-side a gives Bz = sqrt(2) mu0 I / (pi a).
const vertices = [[-100,-100],[100,-100],[100,100],[-100,100]]
const loop = new Filament(vertices)
const centre = loop.at(0,0,0).b
close(centre[0],0)
close(centre[1],0)
close(centre[2],Math.SQRT2*Filament.mu0/(Math.PI*.1),1e-16)
const reversed = new Filament([...vertices].reverse())
const p = [52,-34,44]
const {a,b} = loop.at(...p,true)
const reverse = reversed.at(...p,true)
for(let i=0;i<3;i++){
  close(b[i],-reverse.b[i],1e-16)
  close(a[i],-reverse.a[i],1e-16)
}
// Check the potential independently by differentiating in metres.
function derivative(axis,component,key){
  const h=.001
  const shifted=step=>loop.at(...p.map((v,i)=>i===axis?v+step:v),true)[key][component]
  return (shifted(h)-shifted(-h))/(2*h*1e-3)
}
let divergence=0
for(let i=0;i<3;i++){
  const j=(i+1)%3,k=(i+2)%3
  close(derivative(j,k,'a')-derivative(k,j,'a'),b[i],1e-13)
  divergence+=derivative(i,i,'b')
}
close(divergence,0,1e-12)
const bottom=loop.at(0,-100,10).b
assert.ok(bottom[1]<0) // rightward wire, probe above it
const {near,far}=loop.trace([0,-100,10])
assert.ok(far.length>0)
close(near[0][2],0)
close(near.at(-1)[2],0)
console.log('Field: square loop, reversal, curl A, divergence, right-hand rule and tracing passed')

// Hyperbolic motion starting from rest, then uniform flight.
const g=9.80665*31557600/299792458
for(const thrust of [1,3,10,30]){
  for(const beta of [0,.25,.6,.9,.99,.9999]){
    const route=outboundFlight([{t:0,beta}],thrust)
    const gamma=1/Math.sqrt(1-beta**2),a=thrust*g
    const cutoff=gamma*beta/a
    for(const t of [0,.1,1,5,10,26.27,125,1000]){
      const now=route.at(t),start=Math.min(t,cutoff),coast=t-start
      close(now.x,(Math.hypot(1,a*start)-1)/a+coast*beta)
      close(now.tau,Math.asinh(a*start)/a+coast/gamma)
      close(now.beta,a*start/Math.hypot(1,a*start))
      const signal=route.received(t)
      close(signal.t+signal.x,t)
      assert.ok(signal.tau<=now.tau && now.tau<=t+1e-12)
      const axis=earthAxis(t,650)
      assert.ok(axis.percent(now.x)<=axis.percent(t) && axis.percent(t)<100)
    }
  }
}
const changed=outboundFlight([{t:0,beta:.8},{t:12,beta:0},{t:21,beta:.4}],1)
close(changed.at(12).beta,.8)
close(changed.at(17).beta,0)
close(changed.at(17).x,changed.at(21).x)
close(changed.at(27).beta,.4)
console.log('Time: acceleration, coasting, received signals, ruler and mid-flight commands passed')

// For identical bobs the moving trajectories must match free pendulums.
for(const count of [1,2,3]){
  const train=Array.from({length:7},(_,i)=>({a:i<count?-.8:0,v:0}))
  const free=[{a:-.8,v:0}]
  for(let i=0;i<42;i++){
    CradleModel.step(train,1/60)
    CradleModel.step(free,1/60)
  }
  assert.ok(free[0].a>0)
  train.forEach((b,i)=>{
    close(b.a,i<7-count?0:free[0].a)
    close(b.v,i<7-count?0:free[0].v)
  })
}
const small=[{a:.0001,v:0}]
const omega=Math.sqrt(CradleModel.gravity/CradleModel.length-(CradleModel.damping/2)**2)
const period=2*Math.PI/omega
CradleModel.step(small,period)
close(small[0].a,.0001*Math.exp(-CradleModel.damping*period/2),1e-10)
console.log('Cradle: small-angle period, damping and one-, two- and three-bob transfers passed')

const gas=new HeliumGas(2)
gas.set(480,300)
close(gas.pressure,99.406728)
close(gas.x*gas.y*gas.z,20000)
close(HeliumGas.occupancyEntropy([4,0,0]),0)
close(HeliumGas.occupancyEntropy([2,2]),Math.log(6))
const pair=[{x:1,y:1,z:1,vx:3,vy:1,vz:2},{x:1.1,y:1.2,z:1.1,vx:-1,vy:0,vz:-1}]
const sumSquares=atoms=>atoms.reduce((s,a)=>s+a.vx*a.vx+a.vy*a.vy+a.vz*a.vz,0)
assert.ok(HeliumGas.collide(...pair))
close(sumSquares(pair),16)
for(const [key,total] of [['vx',2],['vy',1],['vz',1]])close(pair[0][key]+pair[1][key],total)
for(let i=0;i<120;i++)gas.step(1/60)
close(sumSquares(gas.atoms)/(3*480*gas.sigma**2),1)
console.log('Gas: pressure, occupancy, momentum and kinetic energy passed')

// Recover the emission radius from the interpolated impact parameter using
// a separate, much finer leapfrog integration of the Schwarzschild orbit.
const lens=new SchwarzschildLens()
close(SchwarzschildLens.critical,3*Math.sqrt(3))
let worst=0
for(const radius of [6,7.35,10,15.69,22]){
  for(const angle of [.067,.16,.6,1.2,1.57,2.2,2.95,3.5,4.3,5.2,6.1,6.21]){
    const n=Math.ceil(angle/.00025),h=angle/n
    let u=0,v=1/lens.impact(radius,angle)
    for(let j=0;j<n;j++){
      v+=.5*h*(3*u*u-u)
      u+=h*v
      v+=.5*h*(3*u*u-u)
    }
    worst=Math.max(worst,Math.abs(1/(u*radius)-1))
  }
}
assert.ok(worst<.0002,'Lens relative error '+worst)
console.log('Gravity: maximum sampled emission-radius error '+(100*worst).toFixed(4)+'%')

// Flamm's paraboloid must preserve the Schwarzschild spatial metric.
// Check against the closed form of the proper distance integral and a
// numerical derivative of the embedding, including the horizon limit.
const rs=SchwarzschildSlice.horizon(3*Math.sqrt(3))
close(rs,2)
close(SchwarzschildSlice.at(0,rs).r,rs)
close(SchwarzschildSlice.at(0,rs).z,0)
close(SchwarzschildSlice.at(17,0).r,17)
close(SchwarzschildSlice.at(17,0).z,0)
for(const ratio of [1.000001,1.1,1.5,2,3,4,10,100,10000]){
  const r=rs*ratio
  const s=Math.sqrt(r*(r-rs))+rs*Math.acosh(Math.sqrt(ratio))
  const point=SchwarzschildSlice.at(s,rs)
  close(point.r/r,1)
  close(point.z,2*Math.sqrt(rs*(r-rs)),1e-9)
  const h=s*1e-5
  const lo=SchwarzschildSlice.at(s-h,rs),hi=SchwarzschildSlice.at(s+h,rs)
  close(Math.hypot(hi.r-lo.r,hi.z-lo.z)/(2*h),1,1e-8)
  close((hi.r-lo.r)/(2*h),Math.sqrt(1-rs/r),1e-8)
}
console.log('Gravity: spatial metric, horizon scale and flat limit passed')
