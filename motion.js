const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const shapes = new WeakMap();

export function motionEnabled() {
  return !reducedMotion.matches;
}

function animateShape(node, name, frames, options) {
  shapes.get(node)?.cancel();
  const animation = node.animate(frames, options);
  animation.id = name;
  shapes.set(node, animation);
}

export function pressModule(node) {
  if (!node || !motionEnabled()) return;
  animateShape(node, 'module-press', [
    { scale: '0.985' },
    { scale: '0.965', offset: 0.3 },
    { scale: '1' }
  ], { duration: 170, easing: 'ease-out' });
}

export function bendModule(node, dx, dy) {
  if (!node || !motionEnabled()) return;
  const distance = Math.hypot(dx, dy);
  if (!distance) return;
  const strength = Math.min(distance / 28, 1);
  const axis = (Math.abs(dx) - Math.abs(dy)) / distance;
  const stretch = axis * strength * 0.027;
  const twist = (dx / distance) * strength * 1.05;
  const current = getComputedStyle(node);
  animateShape(node, 'module-drag', [
    { scale: current.scale, rotate: current.rotate },
    { scale: (1 + stretch) + ' ' + (1 - stretch * 0.8), rotate: twist + 'deg', offset: 0.24 },
    { scale: (1 - stretch * 0.2) + ' ' + (1 + stretch * 0.16), rotate: -twist * 0.15 + 'deg', offset: 0.72 },
    { scale: '1', rotate: '0deg' }
  ], { duration: 215, easing: 'ease-out' });
}

export function emergeModule(node, dx, dy, delay) {
  const animation = node.animate([
    { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(0.28)', opacity: 0 },
    { transform: 'translate(0, 0) scale(1)', opacity: 1 }
  ], { duration: 280, delay, easing: 'cubic-bezier(.24,.76,.29,1)', fill: 'backwards' });
  animation.id = 'module-emerge';
}

export function revealConnection(element, delay) {
  element.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 145, delay: delay + 135, easing: 'ease-out', fill: 'backwards'
  });
}

export function retractModule(node, dx, dy, delay) {
  const animation = node.animate([
    { transform: node.style.transform, opacity: node.style.opacity },
    { opacity: node.style.opacity, offset: 0.28 },
    { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(0.28)', opacity: 0 }
  ], { duration: 230, delay, easing: 'cubic-bezier(.5,.05,.75,.42)', fill: 'both' });
  animation.id = 'module-retract';
  return animation;
}

export function hideConnection(element) {
  const animation = element.animate([{ opacity: element.style.opacity }, { opacity: 0 }], {
    duration: 145, easing: 'ease-out', fill: 'forwards'
  });
  animation.id = 'connection-hide';
  return animation;
}
