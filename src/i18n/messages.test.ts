import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ArchiveViewer } from '@/components/menu/ArchiveViewer';
import { useGameStore } from '@/stores/gameStore';
import { uiMessageText } from './messages';

vi.hoisted(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
});

const HAN = /\p{Script=Han}/u;

const render = (element: Parameters<typeof renderToStaticMarkup>[0], language: 'zh' | 'en'): string => {
  useGameStore.setState({ language });
  Object.assign(useGameStore.getInitialState(), useGameStore.getState());
  return renderToStaticMarkup(element);
};

describe('阶段六、七新增界面的英文文本', () => {
  it('状态与存储提示都有英文，中文保持原样', () => {
    const messages = [
      '正在保存飞行曲线…', '飞行曲线已保存到当前浏览器。', '曲线保存失败，可能是存储空间不足；日志摘要仍独立保存。',
      '此条曲线存档已损坏，无法回看', '正在读取飞行曲线…',
    ];
    for (const message of messages) {
      expect(uiMessageText(message, 'en'), message).not.toMatch(HAN);
      expect(uiMessageText(message, 'zh')).toBe(message);
    }
    // 未知的运行时信息原样保留，便于诊断。
    expect(uiMessageText('QuotaExceededError', 'en')).toBe('QuotaExceededError');
  });

  it('遥测回看的读取状态有英文', () => {
    const english = render(createElement(ArchiveViewer, { id: 'missing' }), 'en');
    expect(english).toContain('Loading flight curves');
    expect(english).not.toMatch(HAN);
  });
});
