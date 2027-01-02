import type { NotificationTestChannel, SystemConfigUpdateItem } from '../../types/systemConfig';



export function getChannelOptions(language: 'zh' | 'en'): Array<{ value: NotificationTestChannel; label: string }> {
  return [
    { value: 'wechat', label: language === 'en' ? 'WeCom' : '企业微信' },
    { value: 'feishu', label: language === 'en' ? 'Feishu Webhook' : '飞书 Webhook' },
    { value: 'dingtalk', label: language === 'en' ? 'DingTalk' : '钉钉' },
    { value: 'telegram', label: 'Telegram' },
    { value: 'email', label: language === 'en' ? 'Email' : '邮件' },
    { value: 'pushover', label: 'Pushover' },
    { value: 'ntfy', label: 'ntfy' },
    { value: 'gotify', label: 'Gotify' },
    { value: 'pushplus', label: 'PushPlus' },
    { value: 'serverchan3', label: 'ServerChan3' },
    { value: 'custom', label: language === 'en' ? 'Custom Webhook' : '自定义 Webhook' },
    { value: 'discord', label: 'Discord' },
    { value: 'slack', label: 'Slack' },
    { value: 'astrbot', label: 'AstrBot' },
  ];
}



export interface NotificationTestPanelProps {
  items: SystemConfigUpdateItem[];
  maskToken: string;
  disabled?: boolean;
}



export function clampTimeout(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 20;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return 20;
  return Math.min(120, Math.max(1, parsed));
}
