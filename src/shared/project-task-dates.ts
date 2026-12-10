export function isProjectTaskOverdue(dueDate: unknown, statusType: unknown, isClosed: unknown, now = new Date()): boolean {
  if (typeof dueDate !== 'string' || !dueDate || isClosed === true || statusType === 'done' || statusType === 'cancelled') return false;
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  return dueDate < today;
}
