function vibrate(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration blocks
    }
  }
}

export function hapticTap() {
  vibrate(10);
}

export function hapticReveal() {
  vibrate([14, 24, 22]);
}

export function hapticCopy() {
  vibrate([12, 28, 12]);
}

export function hapticAlert() {
  vibrate([32, 40, 32]);
}
