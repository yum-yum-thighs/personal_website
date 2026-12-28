(() => {
  if (location.protocol === 'file:') {
    const pdf = document.querySelector('.download')
    pdf.removeAttribute('download')
    pdf.querySelector('span').textContent = 'Open PDF'
    pdf.querySelector('path').setAttribute('d','M4 16 16 4M5 4h11v11')
  }

  // Project the front half of a tube around a trefoil curve. Sort the strips
  // in depth so the strands pass alternately over and under one another.
  const knot = document.querySelector('.knot')
  const { sin, cos, PI, hypot } = Math
  const count = 192, divisions = 14
  const curve = Array.from({length: count}, (_, i) => {
    const t = 2 * PI * i / count
    return [sin(t) + 2 * sin(2*t), cos(t) - 2 * cos(2*t), -sin(3*t)]
  })

  const angles=Array.from({length:divisions+1},(_,j)=>{
    const theta=PI*j/divisions
    return [cos(theta),sin(theta)]
  })
  function drawKnot(yaw, pitch) {
    const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch)
    const points = curve.map(([x,y,z]) => {
      const a = x*cy + z*sy, b = z*cy - x*sy
      const v = y*cp + b*sp
      return [(a*.98 - v*.2)*56, (a*.2 + v*.98)*49 + 10, b*cp - y*sp]
    })
    const rings = points.map(([x,y,z],i) => {
      const a = points[(i+count-1)%count], b = points[(i+1)%count]
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=52*(b[2]-a[2])
      const length=hypot(dx,dy), slope=dz/hypot(dx,dy,dz)
      const radius=23+z*1.2
      return angles.map(([cs,sn])=>{
        const u=radius*cs/length, v=radius*sn*slope/length
        return (x+dy*u-dx*v).toFixed(2)+' '+(y-dx*u-dy*v).toFixed(2)
      })
    })
    const order=points.map((p,i)=>i).sort((i,j)=>points[i][2]-points[j][2])
    if(!knot.childElementCount)knot.innerHTML = `<defs><linearGradient id="thread" gradientUnits="userSpaceOnUse" x1="-150" x2="150" y1="-65" y2="70">
        <stop stop-color="var(--left)"/><stop offset=".47" stop-color="var(--middle)"/><stop offset="1" stop-color="var(--right)"/>
      </linearGradient></defs>` +
      ('<path fill="var(--paper)" stroke="var(--paper)" stroke-width=".45"/>'+
       '<path stroke="url(#thread)" fill="none" stroke-width="1.04" stroke-linecap="round"/>').repeat(count)
    // Keep the SVG nodes mounted and update their depth-sorted geometry.
    order.forEach((i,slot)=>{
      const a=rings[i], b=rings[(i+1)%count]
      const face='M'+a.join('L')+'L'+b.slice().reverse().join('L')+'Z'
      let wire=i%2===0 ? 'M'+a.join('L') : ''
      for(let j=0;j<=divisions;j++)wire+='M'+a[j]+'L'+b[j]
      knot.children[1+slot*2].setAttribute('d',face)
      knot.children[2+slot*2].setAttribute('d',wire)
    })
  }
  const rest = () => drawKnot(-.31, .48)
  rest()
  let frame
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  knot.addEventListener('pointermove', e => {
    if (reduce.matches || e.pointerType !== 'mouse') return
    const box=knot.getBoundingClientRect()
    const x=(e.clientX-box.left)/box.width-.5, y=(e.clientY-box.top)/box.height-.5
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>drawKnot(-.31+x*.6, .48+y*.52))
  })
  function reset(){cancelAnimationFrame(frame);rest()}
  knot.addEventListener('pointerleave', reset)
  // A printed copy should only link to resources available to the recipient.
  const previews = document.querySelectorAll('.preview')
  window.addEventListener('beforeprint', () => {
    reset()
    previews.forEach(link => link.removeAttribute('href'))
  })
  window.addEventListener('afterprint', () => {
    previews.forEach(link => link.setAttribute('href', link.querySelector('img').getAttribute('src')))
  })

  const dialog=document.querySelector('dialog')
  if (!dialog.showModal) return
  const image=dialog.querySelector('img')
  previews.forEach(link => {
    link.addEventListener('click',event => {
      if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      image.src=link.href
      image.alt=link.querySelector('img').alt
      document.getElementById('preview-name').textContent=link.nextElementSibling.textContent
      dialog.showModal()
    })
  })
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.addEventListener('click',event=>{
    if(event.target===dialog)dialog.close()
  })
})()
