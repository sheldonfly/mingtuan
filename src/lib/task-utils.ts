import type { NormalizedTask, ShareRule, TaskItem, TaskLifecycleStatus } from './types';
import { resolveImage } from './image-resolver';

export const presetShareRoles: ShareRule[] = [
  { id: 'lead', role: '线索提供者', percentage: 5, recruitCount: 1, icon: '🔍', color: 'blue' },
  { id: 'promoter', role: '推广者', percentage: 10, recruitCount: 1, icon: '📢', color: 'violet' },
  { id: 'executor', role: '执行者', percentage: 10, recruitCount: 1, icon: '⚡', color: 'amber' },
  { id: 'deal', role: '促成成交', percentage: 20, recruitCount: 1, icon: '🤝', color: 'green' },
  { id: 'service', role: '售后服务', percentage: 5, recruitCount: 1, icon: '🛠️', color: 'rose' }
];

export const defaultShareRules: ShareRule[] = [
  { id: '1', role: '线索提供者', percentage: 50, recruitCount: 1, icon: '🔍', color: 'blue' },
  { id: '2', role: '促成成交', percentage: 50, recruitCount: 1, icon: '🤝', color: 'green' }
];

export function parseJsonList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeImageList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  const text = value.trim();
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
  } catch {
    // 兼容后端直接返回单个 KS3 URL 的场景
  }
  return [text];
}

export function normalizeShareRules(value: unknown): ShareRule[] {
  const list = parseJsonList<ShareRule>(value);
  const rules = list
    .map((rule, index) => ({
      id: rule.id || String(index + 1),
      role: rule.role || `分账角色${index + 1}`,
      percentage: Number(rule.percentage || 0),
      recruitCount: Math.max(1, Number(rule.recruitCount ?? rule.recruit_count ?? 1) || 1),
      icon: rule.icon || String(rule.role || '角').slice(0, 1),
      color: rule.color
    }))
    .filter((rule) => rule.role && rule.percentage > 0);
  return rules.length ? rules : defaultShareRules;
}

export function normalizeTask(raw: TaskItem | Record<string, unknown>): NormalizedTask {
  const item = raw as TaskItem;
  const images = normalizeImageList(item.images)
    .map((x) => resolveImage(x))
    .filter((x): x is string => Boolean(x));
  const shareRules = normalizeShareRules(item.shareRules || item.commissionRoles);
  const amount = Number(item.amount ?? item.reward ?? 0);
  return {
    id: String(item.id || ''),
    userId: String(item.userId || item.user_id || item.publisherUserId || ''),
    title: String(item.name || item.title || '未命名任务'),
    content: String(item.content || item.description || '暂无任务说明'),
    images,
    contactName: String(item.contactName || item.publisherName || ''),
    contactPhone: String(item.contactPhone || item.publisherPhone || ''),
    amount,
    depositAmount: Number(item.depositAmount || amount || 0),
    publisherName: String(item.publisherName || item.publisher?.name || item.contactName || '发布者'),
    publisherAvatar: String(item.publisherAvatar || item.publisher_avatar || item.userAvatar || item.user_avatar || item.publisher?.avatar || item.avatar || ''),
    category: String(item.category || '其他'),
    status: normalizeTaskStatus(item.status),
    createdAt: String(item.createdAt || item.created_at || ''),
    shareRules
  };
}

export function normalizeTasks(data: unknown): NormalizedTask[] {
  if (Array.isArray(data)) return data.map((item) => normalizeTask(item as TaskItem));
  const records = data as { records?: TaskItem[]; list?: TaskItem[]; tasks?: TaskItem[]; data?: TaskItem[] } | null;
  const list = records?.records || records?.list || records?.tasks || records?.data || [];
  return list.map((item) => normalizeTask(item));
}

export function normalizeTaskResponse(data: unknown): NormalizedTask | null {
  if (!data) return null;
  const wrapped = data as { task?: TaskItem; data?: TaskItem };
  return normalizeTask((wrapped.task || wrapped.data || data) as TaskItem);
}

export function statusLabel(status?: string) {
  const normalized = normalizeTaskStatus(status);
  return normalized === 'finished' ? '已结束' : '招募中';
}

export function normalizeTaskStatus(status?: unknown): TaskLifecycleStatus {
  const value = String(status || '').trim();
  if (!value) return 'recruiting';
  if (['completed', '已完成', '已结束', 'closed', 'ended', 'finished', 'settled', '已结算'].includes(value)) return 'finished';
  return 'recruiting';
}
