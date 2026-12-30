// Identical simple pendulums with a one-dimensional, elastic contact rule.
// Exchanging complete trajectories keeps both the impulse and the remaining
// fraction of the step after contact, even for a row of touching bobs.
class CradleModel {
  static mass=1
  static gravity=9.81
  static length=.981
  static damping=.03
  static step(balls,dt,held=-1,onImpact){
    const n=Math.ceil(dt*320)
    if(!n)return
    const h=dt/n,drag=Math.exp(-.5*this.damping*h),kick=.5*h*this.gravity/this.length
    for(let j=0;j<n;j++){
      for(let i=0;i<balls.length;i++){
        if(i===held)continue
        const b=balls[i]
        b.v=b.v*drag-kick*Math.sin(b.a)
        b.a+=b.v*h
        b.v=(b.v-kick*Math.sin(b.a))*drag
      }
      for(let pass=0;pass<balls.length;pass++){
        let changed=false
        for(let i=0;i<balls.length-1;i++){
          const a=balls[i],b=balls[i+1]
          if(a.a<=b.a)continue
          changed=true
          if(held===i){b.a=a.a;b.v=Math.abs(b.v)*.84}
          else if(held===i+1){a.a=b.a;a.v=-Math.abs(a.v)*.84}
          else {
            if(onImpact&&a.v-b.v>.48)onImpact(i,a.v+b.v>0?1:-1)
            const angle=a.a,velocity=a.v
            a.a=b.a;a.v=b.v;b.a=angle;b.v=velocity
          }
        }
        if(!changed)break
      }
    }
  }
}

// Helium in a variable-volume chamber. Positions in nm, velocities in m/s.
class HeliumGas {
  static k = 1.380649e-23
  static mass = 4.002602 * 1.6605390666e-27
  static diameter = .28  // effective hard-sphere diameter, in nm
  static occupancyEntropy(counts) {
    // ln(N! / product(n_i!)), in units of k_B, without a large-N approximation.
    let n=0,entropy=0
    for(const count of counts){
      for(let j=1;j<=count;j++)entropy+=Math.log((n+j)/j)
      n+=count
    }
    return entropy
  }
  constructor(aspect) {
    this.atoms = []
    this.temperature = 300
    this.reshape(aspect)
  }
  reshape(aspect, volume=20000) {
    this.volume = volume // nm³
    const z = 20 * Math.cbrt(volume / 20000)
    const y = Math.sqrt(volume / (z * aspect))
    const x = aspect * y
    for (const a of this.atoms) {
      a.x *= x / this.x
      a.y *= y / this.y
      a.z *= z / this.z
    }
    this.x = x
    this.y = y
    this.z = z
    // One empty cell around every face so a neighbour search needs no branches.
    this.stride = Math.ceil(x) + 3
    this.layer = (Math.ceil(y) + 3) * this.stride
    this.head = new Int32Array((Math.ceil(z) + 3) * this.layer)
    this.offsets = []
    for (let k = -1; k <= 1; k++)
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) this.offsets.push(i + this.stride*j + this.layer*k)
  }
  get sigma() { return Math.sqrt(HeliumGas.k * this.temperature / HeliumGas.mass) }
  get pressure() {
    // PV = NkT, with V in nm³ and the result in kPa.
    return this.atoms.length * HeliumGas.k * this.temperature * 1e24 / this.volume
  }
  get speeds() { return [Math.sqrt(2), Math.sqrt(8/Math.PI), Math.sqrt(3)].map(v => v*this.sigma) }
  set(count, temperature, place) {
    const normal = () => Math.sqrt(-2*Math.log(1-Math.random())) * Math.cos(Math.random()*2*Math.PI)
    this.temperature = temperature
    const s = this.sigma
    while (this.atoms.length < count) {
      const a = {x:Math.random()*this.x, y:Math.random()*this.y, z:Math.random()*this.z,
        vx:s*normal(), vy:s*normal(), vz:s*normal(), since:0}
      if (place) place(a)
      this.atoms.push(a)
    }
    this.atoms.length = count
    // Couple to the heat bath only while setting N or T. Free flight is isolated.
    let sum = 0
    for (const a of this.atoms) sum += a.vx*a.vx + a.vy*a.vy + a.vz*a.vz
    const scale = this.sigma * Math.sqrt(3*count/sum)
    for (const a of this.atoms) {
      a.since = 0
      a.vx *= scale
      a.vy *= scale
      a.vz *= scale
    }
  }
  static collide(a,b) {
    const x = a.x-b.x, y = a.y-b.y, z = a.z-b.z
    const d2 = x*x + y*y + z*z
    const diameter = HeliumGas.diameter
    if (d2 >= diameter*diameter || d2 === 0) return false
    // Equal masses exchange their normal velocity components, preserving E and p.
    const shift = .5*(diameter/Math.sqrt(d2)-1)
    a.x += x*shift; a.y += y*shift; a.z += z*shift
    b.x -= x*shift; b.y -= y*shift; b.z -= z*shift
    const projection = ((a.vx-b.vx)*x + (a.vy-b.vy)*y + (a.vz-b.vz)*z) / d2
    if (projection >= 0) return false
    a.vx -= x*projection; a.vy -= y*projection; a.vz -= z*projection
    b.vx += x*projection; b.vy += y*projection; b.vz += z*projection
    a.since = b.since = 0
    return true
  }
  step(dt) {
    // Animation is slowed to 10 ps per displayed second. Substep fast atoms.
    if (!dt) return
    const atoms = this.atoms
    let maxSpeed2 = 0
    for (const a of atoms) maxSpeed2 = Math.max(maxSpeed2, a.vx*a.vx+a.vy*a.vy+a.vz*a.vz)
    const ticks = Math.max(1,Math.ceil(dt*.01*Math.sqrt(maxSpeed2)/(.4*HeliumGas.diameter)))
    const h = dt*.01/ticks
    for (let tick=0; tick<ticks; tick++) {
      this.head.fill(-1)
      for (let i=0; i<atoms.length; i++) {
        const a = atoms[i]
        a.x += a.vx*h; a.y += a.vy*h; a.z += a.vz*h
        a.since += h
        if (a.x < 0 || a.x > this.x) {
          a.x = a.x < 0 ? -a.x : 2*this.x-a.x
          a.vx = -a.vx
          a.since = 0
        }
        if (a.y < 0 || a.y > this.y) {
          a.y = a.y < 0 ? -a.y : 2*this.y-a.y
          a.vy = -a.vy
          a.since = 0
        }
        if (a.z < 0 || a.z > this.z) {
          a.z = a.z < 0 ? -a.z : 2*this.z-a.z
          a.vz = -a.vz
          a.since = 0
        }
        const cell = 1+Math.floor(a.x) + this.stride*(1+Math.floor(a.y)) + this.layer*(1+Math.floor(a.z))
        for (const offset of this.offsets) {
          for (let j=this.head[cell+offset]; j>=0; j=atoms[j].next) HeliumGas.collide(a,atoms[j])
        }
        a.next = this.head[cell]
        this.head[cell] = i
      }
    }
    // Separating a close pair can otherwise leave a centre just outside a face.
    for (const a of atoms) {
      a.x = Math.max(0,Math.min(this.x,a.x))
      a.y = Math.max(0,Math.min(this.y,a.y))
      a.z = Math.max(0,Math.min(this.z,a.z))
    }
  }
}

// Equator at constant Schwarzschild time, r >= rs. The ring in the sky
// is a critical impact parameter, not the radius of the horizon.
class SchwarzschildSlice {
  static horizon(shadowRadius) {
    return shadowRadius * 2 / SchwarzschildLens.critical
  }
  // Invert proper radial distance s from the throat using u = sqrt(r/rs - 1).
  // s/rs = u sqrt(1+u²) + asinh(u). This stays regular at the horizon.
  static at(s,rs) {
    if (rs===0) return {r:s,z:0}
    const distance=s/rs
    let u=Math.min(distance/2,Math.sqrt(distance))
    for (let i=0;i<5;i++) {
      const root=Math.sqrt(1+u*u)
      const step=(u*root+Math.asinh(u)-distance)/(2*root)
      u-=step
      if (Math.abs(step)<1e-13*(1+u)) break
    }
    return {r:rs*(1+u*u),z:2*rs*u}
  }
}

// Map disk points to the observer's sky for a Schwarzschild black hole.
// u = GM/(rc²), b in GM/c². For a ray from infinity, u'' = 3u² - u,
// u(0) = 0, u'(0) = 1/b. The secondary image winds the other way.
class SchwarzschildLens {
  static critical = Math.sqrt(27)
  constructor() {
    this.steps = 720
    this.count = 160
    this.table = new Float32Array((this.steps+1)*(this.count+1))
    const step = 2*Math.PI/this.steps
    const accel = u => 3*u*u - u
    // Sweep from grazing capture to the outer edge. At each angle invert
    // the orbit samples for emitting radii 6..22, starting at the ISCO.
    const before = new Float64Array(this.steps+1).fill(.5)
    const filled = new Uint16Array(this.steps+1)
    let previous = 0
    // Resolve both small impact parameters and the steep critical curve.
    for (let b=.04; b<24; b+=Math.max(.00003,Math.min(.026,.012*b,Math.abs(b-SchwarzschildLens.critical)*.009))) {
      let u=0, v=1/b
      for (let j=1;j<=this.steps;j++) {
        if (u<.5 && u>=0) {
          // Fourth-order steps avoid accumulating a phase shift on long rays.
          const a1=accel(u),v2=v+step*a1/2
          const a2=accel(u+step*v/2),v3=v+step*a2/2
          const a3=accel(u+step*v2/2),v4=v+step*a3
          const a4=accel(u+step*v3)
          u+=step*(v+2*v2+2*v3+v4)/6
          v+=step*(a1+2*a2+2*a3+a4)/6
        }
        let i = filled[j]
        while (i<=this.count && u<=1/(6+i/10)) {
          const f = (before[j]-1/(6+i/10))/(before[j]-u)
          this.table[j*(this.count+1)+i] = previous + (b-previous)*f
          i++
        }
        filled[j] = i
        before[j] = u
      }
      previous = b
    }
  }
  impact(radius, angle) {
    const x = Math.max(0,Math.min(this.count-.00001,10*(radius-6)))
    const y = Math.max(1,Math.min(this.steps-.00001,angle*this.steps/(2*Math.PI)))
    const i = Math.floor(x), j = Math.floor(y), w = this.count+1, p = i+j*w
    const a = x-i, b = y-j, t = this.table
    return (1-b)*(t[p]*(1-a)+t[p+1]*a) + b*(t[p+w]*(1-a)+t[p+w+1]*a)
  }
}
