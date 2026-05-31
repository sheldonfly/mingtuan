import { Button, Image, ScrollView, Text, View } from '@tarojs/components';
import { go, MiniAvatar, Badge } from './page-shell';
import type { MiniTask } from '@/lib/mock';
import { normalizeTaskStatus, statusLabel } from '@/lib/task-utils';
import { resolveImage } from '@/lib/image-resolver';
import { getCurrentUser } from '@/lib/storage';
import type { NormalizedTask, ShareRule } from '@/lib/types';

type TaskCardData = {
  id: string;
  title: string;
  desc: string;
  amount: number;
  status: string;
  publisher: string;
  publisherAvatar: string;
  createdAt: string;
  images: string[];
  shareRules?: ShareRule[];
};

function formatTaskDate(value?: string) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (['今天', '昨天'].includes(text) || /月\d+日$/.test(text)) return text;

  const normalized = text.includes('T') ? text : text.replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return text.length >= 10 ? text.slice(0, 10) : text;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - day) / 86400000);
  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (date.getFullYear() === now.getFullYear()) return `${date.getMonth() + 1}月${date.getDate()}日`;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function toTaskCardData(task: MiniTask | NormalizedTask): TaskCardData {
  const localUser = getCurrentUser();
  if ('content' in task) {
    const publisherAvatar = task.publisherAvatar || (localUser?.id && localUser.id === task.userId ? localUser.avatar || '' : '');
    return {
      id: task.id,
      title: task.title,
      desc: task.content,
      amount: task.amount,
      status: statusLabel(task.status),
      publisher: task.publisherName,
      publisherAvatar,
      createdAt: task.createdAt,
      images: task.images.map(resolveImage),
      shareRules: task.shareRules
    };
  }
  return {
    id: task.id,
    title: task.title,
    desc: task.desc,
    amount: task.amount,
    status: statusLabel(task.status),
    publisher: task.publisher,
    publisherAvatar: task.publisherAvatar || (localUser?.id && localUser.id === task.userId ? localUser.avatar || '' : ''),
    createdAt: task.createdAt || '',
    images: (task.images || []).map(resolveImage),
    shareRules: task.shareRules
  };
}

export function TaskCard({
  task,
  index = 0
}: {
  task: MiniTask | NormalizedTask;
  index?: number;
}) {
  const display = toTaskCardData(task);
  const isFinished = normalizeTaskStatus(task.status) === 'finished';
  const statusTone = isFinished ? 'gray' : 'green';
  const rules = (display.shareRules || [])
    .map((rule) => ({
      role: rule.role,
      pct: Number(rule.percentage || 0),
      icon: rule.icon || rule.role.slice(0, 1)
    }))
    .filter((rule) => rule.pct > 0);
  const normalizedRules = rules.length
    ? rules
    : [
        { role: '线索', pct: 40, icon: '线' },
        { role: '执行', pct: 40, icon: '执' },
        { role: '平台', pct: 20, icon: '平' }
      ];
  const totalPct = normalizedRules.reduce((s, r) => s + r.pct, 0);
  const openDetail = () => go(`/pages/task-detail/index?id=${display.id}`);
  return (
    <View
      className="mt-card task-card"
      style={{ animationDelay: `${index * 60}ms` }}
      onClick={openDetail}
    >
      <View className="task-topline">
        <View className="task-type">
          {display.publisherAvatar ? (
            <Image className="task-publisher-avatar" src={display.publisherAvatar} mode="aspectFill" />
          ) : (
            <MiniAvatar label={display.publisher} tone="violet" />
          )}
          <View className="task-publisher-copy">
            <View className="task-publisher-name-row">
              <Text className="task-publisher-name">{display.publisher}</Text>
            </View>
            <View className="task-badges">
              <Badge tone="violet">任务</Badge>
              <Badge tone={statusTone}>{display.status}</Badge>
            </View>
          </View>
        </View>
        <Text className="order-date">{formatTaskDate(display.createdAt)}</Text>
      </View>
      <View className="hairline task-head-line" />
      <Text className="task-title-main">{display.title}</Text>
      <Text className="task-desc-main">{display.desc}</Text>
      {display.images.length > 0 && (
        <ScrollView scrollX className="task-image-strip" showScrollbar={false}>
          <View className="task-image-strip__inner">
            {display.images.map((img, i) => (
              <Image
                key={`${img}-${i}`}
                className="task-image-strip__img"
                src={img}
                mode="aspectFill"
              />
            ))}
          </View>
        </ScrollView>
      )}
      <View className="price-row task-price">
        <Text className="task-prize">赏金</Text>
        <Text className="task-amount">¥{display.amount.toLocaleString()}</Text>
      </View>
      <View className="share-rule">
        <View className="share-rule-title">
          <Text>分账规则</Text>
          <Text>{totalPct}%</Text>
        </View>
        <View className="share-bar">
          {normalizedRules.map((rule, i) => (
            <View
              key={`${rule.role}-${i}`}
              className={`share-bar-seg seg-${i % 3}`}
              style={{ width: `${rule.pct}%` }}
            />
          ))}
        </View>
        <View className="share-rule-list">
          {normalizedRules.map((rule, i) => (
            <View className="share-rule-item" key={`${rule.role}-${i}`}>
              <Text className="share-icon">{rule.icon}</Text>
              <Text>
                {rule.role} {rule.pct}%
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View className="task-footer">
        <View className="merchant-mini-row">
          <MiniAvatar label={display.publisher} tone="violet" />
          <Text>
            {display.publisher} · {normalizedRules.length} 个分账角色
          </Text>
        </View>
        <Button
          className="violet-pill"
          onClick={(event) => {
            event.stopPropagation();
            openDetail();
          }}
        >
          {isFinished ? '查看 ›' : '接单 ›'}
        </Button>
      </View>
    </View>
  );
}
