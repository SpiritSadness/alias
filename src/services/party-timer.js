export const PARTY_TIMER_SECONDS = 5 * 60;

export function partyTimerLabel(seconds = PARTY_TIMER_SECONDS, running = false) {
  const left = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (!left) return 'Время! ↻';
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return `${running ? '⏸' : '▶'} ${!running && left === PARTY_TIMER_SECONDS ? 'Таймер ' : ''}${time}`;
}
