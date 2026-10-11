// 日付を指定した予定（今日より先の日）。その日になると、日付またぎ処理で「今日」へ入る。
import { state, save } from './store.js';
import { getToday, addDays } from './date.js';
import { newId } from './rollover.js';
import { showToast } from './ui/toast.js';

export const MAX_SCHEDULED = 100;
export const MAX_DAYS_AHEAD = 365;
export const MAX_TITLE = 100;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const countScheduled = () => Object.values(state.scheduled).reduce((n, a) => n + a.length, 0);

const byTime = (a, b) => (a.time || '99:99').localeCompare(b.time || '99:99');

/** 日付の昇順。各日の中は時刻の昇順（時刻なしは末尾、同じ時刻は登録順） */
export function listScheduled() {
  return Object.keys(state.scheduled)
    .sort()
    .map((date) => ({ date, items: state.scheduled[date].map((x, i) => ({ x, i })).sort((a, b) => byTime(a.x, b.x) || a.i - b.i).map(({ x }) => x) }));
}

/** 登録できる日付か。問題があれば理由を返す */
export function checkDate(date) {
  const today = getToday();
  if (!DATE_RE.test(date || '')) return '日付を選んでください';
  if (date <= today) return '明日以降の日付を選んでください';
  if (date > addDays(today, MAX_DAYS_AHEAD)) return '予定は1年先までです';
  return null;
}

/** 追加。成功なら true（失敗時は理由をトースト表示） */
export function addScheduled(date, { title, time = '', memo = '' }) {
  const t = title.trim().slice(0, MAX_TITLE);
  if (!t) return false;
  const err = checkDate(date);
  if (err) return showToast(err), false;
  if (countScheduled() >= MAX_SCHEDULED) return showToast(`日付を指定した予定は${MAX_SCHEDULED}件までです`), false;
  (state.scheduled[date] = state.scheduled[date] || []).push({ id: newId(), title: t, time, memo });
  save('scheduled');
  return true;
}

/** 編集（日付の変更を含む）。問題があれば理由の文字列、成功なら null */
export function updateScheduled(date, id, { title, time, memo, newDate }) {
  const list = state.scheduled[date] || [];
  const idx = list.findIndex((x) => x.id === id);
  if (idx < 0) return '予定が見つかりません';
  const t = title.trim().slice(0, MAX_TITLE);
  if (!t) return 'タイトルを入力してください';
  const err = checkDate(newDate);
  if (err) return err;
  const [item] = list.splice(idx, 1);
  if (list.length === 0) delete state.scheduled[date];
  Object.assign(item, { title: t, time: time || '', memo: (memo || '').slice(0, 500) });
  (state.scheduled[newDate] = state.scheduled[newDate] || []).push(item);
  save('scheduled');
  return null;
}

export function deleteScheduled(date, id) {
  const list = state.scheduled[date] || [];
  const idx = list.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const [item] = list.splice(idx, 1);
  if (list.length === 0) delete state.scheduled[date];
  save('scheduled');
  showToast('削除しました', {
    actionLabel: '元に戻す',
    onAction: () => {
      (state.scheduled[date] = state.scheduled[date] || []).push(item);
      save('scheduled');
    },
  });
}
