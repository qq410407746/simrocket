import { localizeEnglish } from './translations';
/**
 * English text for status notices and storage errors produced outside React
 * (flight archive). Stores keep the canonical
 * Chinese message; translation happens only at the UI boundary.
 */
import type { Language } from './locale';

const EXACT: Readonly<Record<string, string>> = {
  // Flight archive (archiveStore / flightArchiveDb)
  '正在保存飞行曲线…': 'Saving flight curves…',
  '飞行曲线已保存到当前浏览器。': 'Flight curves saved in this browser.',
  '飞行曲线已清空。': 'Flight curves cleared.',
  '飞行曲线未能清空，请重试清除。': 'Flight curves could not be cleared; please retry.',
  '此浏览器不支持IndexedDB': 'This browser does not support IndexedDB',
  '存储打开超时，请关闭占用旧版本存档的其它标签页': 'Opening storage timed out; close other tabs that hold an older version of the archive',
  '无法打开飞行曲线存储': 'Unable to open flight curve storage',
  '飞行曲线数据无效': 'Invalid flight curve data',
  '曲线保存失败，可能是存储空间不足': 'Failed to save curves; storage may be full',
  '曲线保存失败': 'Failed to save curves',
  '此条曲线存档已损坏，无法回看': 'This curve archive is corrupted and cannot be played back',
  '读取飞行曲线失败': 'Failed to read flight curves',
  '清除飞行曲线失败': 'Failed to clear flight curves',
  '曲线读取失败': 'Failed to read curves',
  '正在读取飞行曲线…': 'Loading flight curves…',
  '此条日志没有保存的曲线（旧版本日志或保存时存储不可用）。': 'No curves were saved for this log entry (an older log, or storage was unavailable when it was saved).',
};

const PATTERNS: readonly (readonly [RegExp, (...groups: string[]) => string])[] = [
  [/^(.+)；日志摘要仍独立保存。$/, (reason) => `${uiMessageText(reason, 'en')}; the log summary is still saved separately.`],
];

export function uiMessageText(message: string, language: Language): string {
  if (language === 'zh' || message === '') return message;
  const exact = EXACT[message];
  if (exact !== undefined) return language === 'en' ? exact : localizeEnglish(exact, language);
  for (const [pattern, render] of PATTERNS) {
    const match = pattern.exec(message);
    if (match) {
      const english = render(...match.slice(1));
      return language === 'en' ? english : localizeEnglish(english, language);
    }
  }
  return message;
}
