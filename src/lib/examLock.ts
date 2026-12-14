export const EXAM_LOCK_EVENT = 'asan-exam-lock-changed';

export function setGlobalExamLock(active: boolean, labLabel = ''): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (active) {
    document.documentElement.dataset.examLock = 'true';
    document.documentElement.dataset.examLab = labLabel;
  } else {
    delete document.documentElement.dataset.examLock;
    delete document.documentElement.dataset.examLab;
  }
  (window as unknown as { __asanExamLockActive?: boolean }).__asanExamLockActive = active;
  window.dispatchEvent(
    new CustomEvent<{ active: boolean; labLabel: string }>(EXAM_LOCK_EVENT, {
      detail: { active, labLabel },
    })
  );
}

export function isGlobalExamLockActive(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.examLock === 'true';
}
