const cat = document.querySelector('.cat')
let taps = 0, timer, frame, last
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function follow() {
  frame = 0
  const box = cat.getBoundingClientRect()
  const x = last.clientX - box.left - box.width * .5
  const y = last.clientY - box.top - box.height * .42
  const scale = Math.max(60,Math.hypot(x,y))
  cat.querySelector('.pupils').setAttribute('transform', 'translate(' + (x/scale*6) + ' ' + (y/scale*5) + ')')
}
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || reduced.matches || cat.classList.contains('happy')) return
  last = e
  if (!frame) frame = requestAnimationFrame(follow)
}, {passive:true})
cat.addEventListener('click', () => {
  taps++
  if (taps < 3) {
    if (!reduced.matches) cat.querySelector('.ears').animate([{transform:'translateY(0)'},{transform:'translateY(6px)'},{transform:'translateY(0)'}], {duration:260})
    return
  }
  taps = 0
  cat.classList.add('happy')
  clearTimeout(timer)
  timer = setTimeout(() => cat.classList.remove('happy'), 2600)
})
