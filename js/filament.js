// Closed, thin, planar wire in vacuum. Distances in mm. Right-handed
// coordinates: x right, y up, z towards the observer. Fields are per ampere.
class Filament {
  static mu0 = 4 * Math.PI * 1e-7
  constructor(points) {
    this.edges = []
    for (let i=0;i<points.length;i++) {
      const [x,y]=points[i], [u,v]=points[(i+1)%points.length]
      const dx=u-x, dy=v-y, length=Math.hypot(dx,dy)
      if (length>1e-9) this.edges.push({x,y,dx,dy,length})
    }
  }

  // Exact line integrals for a straight segment. With endpoint vectors
  // r0,r1, the Biot–Savart integral is proportional to r0 × r1.
  // The vector potential uses ∫ ds/r = 2 atanh(L/(|r0|+|r1|)).
  at(x,y,z,withPotential=false) {
    let bx=0,by=0,bz=0,ax=0,ay=0
    for (const e of this.edges) {
      const u=x-e.x,v=y-e.y,U=u-e.dx,V=v-e.dy
      const a=Math.sqrt(u*u+v*v+z*z), b=Math.sqrt(U*U+V*V+z*z)
      const ab=a*b,denom=ab*(ab+u*U+v*V+z*z)
      if (denom<=0) return null // singular on the filament
      const f=(a+b)/denom
      bx+=e.dy*z*f
      by-=e.dx*z*f
      bz+=(e.dx*v-e.dy*u)*f
      if (withPotential) {
        const g=2*Math.atanh(e.length/(a+b))/e.length
        ax+=e.dx*g
        ay+=e.dy*g
      }
    }
    const k=Filament.mu0/(4*Math.PI)
    return {b:[bx*1000*k,by*1000*k,bz*1000*k],a:[ax*k,ay*k,0]}
  }

  // In a planar circuit Bx,By are odd and Bz even under z -> -z.
  // Follow the near half in both directions and use that symmetry for
  // the far half. Never join endpoints if a trace runs out of range.
  trace(seed,reach=320) {
    const direction=p=>{
      const field=this.at(...p)
      if (!field) return null
      const magnitude=Math.hypot(...field.b)
      return magnitude>1e-12?field.b.map(v=>v/magnitude):null
    }
    const follow=sign=>{
      const points=[]
      let p=seed
      for (let distance=0;distance<reach;) {
        const tangent=direction(p)
        if (!tangent) break
        const h=sign*Math.min(6,Math.max(1.5,p[2]*.15))
        const mid=direction(p.map((v,i)=>v+h*.5*tangent[i]))
        if (!mid) break
        const q=p.map((v,i)=>v+h*mid[i])
        if (q[2]<=0) {
          const t=p[2]/(p[2]-q[2])
          points.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),0])
          break
        }
        points.push(q)
        p=q
        distance+=Math.abs(h)
      }
      return points
    }
    const near=[...follow(-1).reverse(),seed,...follow(1)]
    const closed=near[0][2]===0 && near.at(-1)[2]===0
    const far=closed?near.map(([x,y,z])=>[x,y,-z]).reverse():[]
    return {near,far}
  }
}

// Sample the z component in a plane parallel to the circuit once per
// viewport. B scales linearly with current in the quasi-static model.
function normalFieldGrid(circuit,z,shear,halfWidth,top,bottom){
  const step=Math.max(7,halfWidth/100,(bottom-top)/96)
  const cols=Math.ceil(halfWidth*2/step)+1, rows=Math.ceil((bottom-top)/step)+1
  const data=new Float32Array(cols*rows)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=i*step-halfWidth+shear*z,y=-top-j*step
    data[i+j*cols]=circuit.at(x,y,z).b[2]*1e6
  }
  // March through cell edges. For saddle cells, use the sign at the
  // bilinear centre to decide which pair of edges to connect.
  return function contour(level){
    const path=new Path2D()
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
      const k=i+j*cols
      const a=data[k]-level,b=data[k+1]-level,d=data[k+cols]-level,c=data[k+cols+1]-level
      if(Math.min(a,b,c,d)>=0||Math.max(a,b,c,d)<0)continue
      const x=i*step-halfWidth,y=top+j*step,edges=[]
      if((a<0)!==(b<0))edges.push([x+step*a/(a-b),y])
      if((b<0)!==(c<0))edges.push([x+step,y+step*b/(b-c)])
      if((d<0)!==(c<0))edges.push([x+step*d/(d-c),y+step])
      if((a<0)!==(d<0))edges.push([x,y+step*a/(a-d)])
      if(edges.length===4&&((a+b+c+d<0)!==(a<0)))edges.push(edges.shift())
      for(let n=0;n<edges.length;n+=2){
        path.moveTo(...edges[n]);path.lineTo(...edges[n+1])
      }
    }
    return path
  }
}
