// Run with node scripts/check-physics.cjs. The browser scripts have no dependencies.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const sources = ['relativity.js','filament.js'].map(f =>
  fs.readFileSync(path.join(__dirname,'..','js',f),'utf8'))
const {Filament,outboundFlight,earthAxis} = vm.runInNewContext(
  sources.join('\n')+'\n;({Filament,outboundFlight,earthAxis})')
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
