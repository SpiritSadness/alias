export const PARTY_TIMER_SECONDS = 5 * 60;

export function partyTimerLabel(seconds = PARTY_TIMER_SECONDS, running = false) {
  const left = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (!left) return '↻ 0:00';
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return `${running ? '⏸' : '▶'} ${time}`;
}

// A concise face for sighted players; time and available action remain explicit to AT.
export function partyTimerAccessibleLabel(seconds = PARTY_TIMER_SECONDS, running = false) {
  const left = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (!left) return 'Время вышло. Запустить таймер заново';
  const time = String(Math.floor(left / 60)) + ':' + String(left % 60).padStart(2, '0');
  return (running ? 'Приостановить таймер' : 'Запустить таймер') + ', осталось ' + time;
}
