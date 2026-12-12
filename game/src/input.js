// Keyboard and mouse input. Movement keys are held-state (WASD and arrows),
// tools and screens are discrete presses, the wheel zooms the camera, and a

const MOVE_KEYS = {
  KeyW: 'north', ArrowUp: 'north',
  KeyS: 'south', ArrowDown: 'south',
  KeyA: 'west', ArrowLeft: 'west',
  KeyD: 'east', ArrowRight: 'east',
};

export function createInput(canvas, handlers) {
  const held = new Set();
  const pressOrder = [];
  let sprintHeld = false;

  function currentDirection() {
    for (let i = pressOrder.length - 1; i >= 0; i -= 1) {
      if (held.has(pressOrder[i])) return MOVE_KEYS[pressOrder[i]];
    }
    return null;
  }

  function onKeyDown(event) {
    if (event.repeat) {
      if (MOVE_KEYS[event.code]) event.preventDefault();
      return;
    }
    if (MOVE_KEYS[event.code]) {
      held.add(event.code);
      pressOrder.push(event.code);
      handlers.onMoveKey(MOVE_KEYS[event.code]);
      event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'ShiftLeft':
      case 'ShiftRight':
        sprintHeld = true;
        break;
      case 'KeyF': handlers.onTool('flare'); break;
      case 'KeyC': handlers.onTool('chalk'); break;
      case 'KeyQ': handlers.onTool('rewind'); break;
      case 'KeyE': handlers.onTool('bridge'); break;
      case 'Space':
        handlers.onTool('dash');
        event.preventDefault();
        break;
      case 'Tab':
        handlers.onToggleMap();
        event.preventDefault();
        break;
      case 'KeyP': handlers.onPause(); break;
      case 'Escape': handlers.onEscape(); break;
      case 'KeyR': handlers.onRestart(); break;
      case 'KeyM': handlers.onMute(); break;
      case 'KeyH': handlers.onHelp(); break;
      case 'Enter': handlers.onConfirm(); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4':
      case 'Digit5': case 'Digit6': case 'Digit7': case 'Digit8':
      case 'Digit9': case 'Digit0':
        handlers.onDigit(event.code === 'Digit0' ? 0 : Number(event.code.slice(5)));
        break;
      default:
        break;
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = false;
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(event) {
    const point = canvasPoint(event);
    handlers.onPointer(point.x, point.y, event.button);
  }

  function onWheel(event) {
    event.preventDefault();
    handlers.onZoom(event.deltaY < 0 ? 1.14 : 0.88);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return {
    direction: currentDirection,
    sprinting() { return sprintHeld; },
    clearHeld() {
      held.clear();
      pressOrder.length = 0;
      sprintHeld = false;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}

export const HELP_BINDINGS = [
  ['W A S D / Arrows', 'Move (buffered turns)'],
  ['Mouse click', 'Walk to a visible cell'],
  ['Mouse wheel', 'Zoom camera'],
  ['Shift', 'Sprint (stamina)'],
  ['F', 'Flare — burn 8 oil, reveal map'],
  ['C', 'Chalk mark'],
  ['Q', 'Rewind 4 seconds'],
  ['E', 'Bridge plank over hazard'],
  ['Space', 'Phase dash through a grate'],
  ['Tab', 'Big map'],
  ['P / Esc', 'Pause'],
  ['R', 'Restart vault'],
  ['M', 'Mute'],
  ['H', 'This help'],
];
