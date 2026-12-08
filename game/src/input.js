// Pocket Pitch: keyboard and mouse input. The game reads plain state from
// here every frame; edges (just pressed) are consumed once per frame.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, inside: false },
    clicked: false, // left button, consumed by the game loop
    pressed: new Set(), // keys pressed since the last frame, consumed too
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pressed.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) input.clicked = true;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export function keyDown(input, ...codes) {
  return codes.some((code) => input.keys.has(code));
}

/** True once for the frame the key went down; the game loop clears it. */
export function keyPressed(input, ...codes) {
  return codes.some((code) => input.pressed.has(code));
}

export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
