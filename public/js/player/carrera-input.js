// Un únic enviament per contacte físic; teclat manté Enter i Espai accessibles.
export function bindCarreraBuzzInput(root, onBuzz) {
  let pending = false;
  const handle = async event => {
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    if (event.type === 'pointerdown' && (event.isPrimary === false || event.button !== 0)) return;
    const button = event.target.closest?.('[data-carrera-buzz]');
    if (!button || button.disabled || pending) return;
    event.preventDefault();
    pending = true;
    button.disabled = true;
    try {
      await onBuzz(button);
    } finally {
      pending = false;
    }
  };
  root.addEventListener('pointerdown', handle);
  root.addEventListener('keydown', handle);
  return () => {
    root.removeEventListener('pointerdown', handle);
    root.removeEventListener('keydown', handle);
  };
}
