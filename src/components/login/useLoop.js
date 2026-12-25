import { useEffect } from 'react';
import { Easing, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

// A value that swings 0 → 1 → 0 forever (stays at 0 when the phone asks for reduced motion)
export function useLoop(duration, delay = 0) {
  const value = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    value.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [value, reduced, duration, delay]);
  return value;
}
