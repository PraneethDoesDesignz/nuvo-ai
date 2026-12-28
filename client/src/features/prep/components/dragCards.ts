const START_AFTER_PX = 6;
const SCROLL_EDGE_PX = 80;
const SCROLL_STEP_PX = 16;

/**
 * Drags one card of a grid while the others make room. A card says who it is with `data-id`, and
 * trades places only with cards of the same `data-group`. Returns the new order of ids, or null
 * when nothing moved. Call `clear` once the page itself shows the new order.
 */
export function dragCard(
  start: PointerEvent,
  card: HTMLElement,
): Promise<{ ids: string[] | null; dragged: boolean; clear: () => void }> {
  const grid = card.parentElement!;
  const scroller = card.closest('main');
  const cards = [...grid.children] as HTMLElement[];
  const first = card.getBoundingClientRect();
  const grab = { x: start.clientX - first.left, y: start.clientY - first.top };
  let order = [...cards];
  let dragged = false;

  const reorder = (over: HTMLElement) => {
    const others = cards.filter((other) => other !== card);
    const before = others.map((other) => other.getBoundingClientRect());
    const to = order.indexOf(over);
    order = order.filter((other) => other !== card);
    order.splice(to, 0, card);
    order.forEach((other, i) => (other.style.order = `${i}`));
    const duration = parseFloat(getComputedStyle(grid).getPropertyValue('--base')) || 0;
    others.forEach((other, i) => {
      const now = other.getBoundingClientRect();
      const [x, y] = [before[i].left - now.left, before[i].top - now.top];
      if (x || y)
        other.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
          duration,
          easing: 'ease-out',
        });
    });
  };
  const follow = ({ clientX, clientY }: PointerEvent) => {
    card.style.transform = 'none';
    const home = card.getBoundingClientRect();
    card.style.transform = `translate(${clientX - grab.x - home.left}px, ${clientY - grab.y - home.top}px)`;
  };

  return new Promise((resolve) => {
    const move = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      const { clientX: x, clientY: y } = event;
      if (!dragged) {
        if (Math.hypot(x - start.clientX, y - start.clientY) < START_AFTER_PX) return;
        dragged = true;
        card.classList.add('dragging');
      }
      if (y < SCROLL_EDGE_PX) scroller?.scrollBy(0, -SCROLL_STEP_PX);
      else if (y > innerHeight - SCROLL_EDGE_PX) scroller?.scrollBy(0, SCROLL_STEP_PX);
      const over = cards.find((other) => {
        const box = other.getBoundingClientRect();
        return (
          other !== card &&
          other.dataset['group'] === card.dataset['group'] &&
          // A card on its way to a new place would swap straight back.
          !other.getAnimations().length &&
          x > box.left &&
          x < box.right &&
          y > box.top &&
          y < box.bottom
        );
      });
      if (over) reorder(over);
      follow(event);
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      const moved = event.type === 'pointerup' && order.some((other, i) => other !== cards[i]);
      const clear = () => {
        card.classList.remove('dragging');
        card.style.transform = '';
        cards.forEach((other) => (other.style.order = ''));
      };
      if (!moved) clear();
      resolve({ ids: moved ? order.map((other) => other.dataset['id']!) : null, dragged, clear });
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  });
}
