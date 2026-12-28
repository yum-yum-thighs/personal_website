// One-dimensional special relativity. Units: Julian years and light-years, c = 1.
// For signed proper acceleration a, p = gamma * beta has dp/dt = a.
function outboundFlight(commands,gravity){
  const limit=gravity*9.80665*31557600/299792458
  const legs=[]
  let state={t:0,x:0,tau:0,p:0}
  function advance(s,a,t){
    const dt=t-s.t,p=s.p+a*dt
    const sum=Math.hypot(1,p)+Math.hypot(1,s.p)
    return {t,p,x:s.x+dt*(s.p+p)/sum,
      tau:s.tau+(a?(Math.asinh(p)-Math.asinh(s.p))/a:dt/Math.hypot(1,p))}
  }
  function leg(a,end){
    if(end<=state.t)return
    legs.push({start:state,a,end})
    if(Number.isFinite(end))state=advance(state,a,end)
  }
  commands.forEach(({beta},i)=>{
    const end=commands[i+1]?.t??Infinity
    const target=beta/Math.sqrt((1-beta)*(1+beta))
    // Accelerate towards each new command, then coast indefinitely.
    const delta=target-state.p
    leg(Math.sign(delta)*limit,Math.min(end,state.t+Math.abs(delta)/limit))
    leg(0,end)
  })
  function at(t){
    const segment=legs.find(l=>t<=l.end)
    const s=advance(segment.start,segment.a,t)
    const gamma=Math.hypot(1,s.p)
    return {t,x:s.x,tau:s.tau,beta:s.p/gamma,gamma}
  }
  function received(t){
    // The signal emitted at e reaches the origin at e + x(e).
    if(!t)return at(0)
    let lo=0,hi=t
    for(let j=0;j<45;j++){
      const e=(lo+hi)/2
      if(e+at(e).x<t)lo=e
      else hi=e
    }
    return at((lo+hi)/2)
  }
  return {at,received}
}

// All craft use the same ruler. Even a photon from the origin remains
// on-screen at x = t. The smooth scale leaves room for the distance labels.
function earthAxis(years,width){
  const span=Math.hypot(5,years*1.06)
  const raw=span/Math.max(2,Math.min(8,Math.floor(width/65)))
  const base=10**Math.floor(Math.log10(raw))
  const step=[1,2,2.5,5,10].find(n=>n*base>=raw)*base
  return {span,step,percent:x=>100*x/span}
}
