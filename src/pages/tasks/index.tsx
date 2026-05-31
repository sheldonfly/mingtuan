import { useEffect, useState } from 'react';
import Taro, { usePullDownRefresh, useDidShow } from '@tarojs/taro';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { normalizeTaskStatus, normalizeTasks, statusLabel } from '@/lib/task-utils';
import type { NormalizedTask, ShareRule } from '@/lib/types';
import './index.scss';

const tabs = ['全部', '房产', '地推', '文旅', '其他'];

// 与 Next.js task-card 同色序：sky/violet/amber/emerald/rose/teal/orange/pink/cyan/lime
const BAR_COLORS = [
  '#38bdf8', '#a78bfa', '#fbbf24', '#34d399', '#fb7185',
  '#2dd4bf', '#fb923c', '#f472b6', '#22d3ee', '#a3e635'
];

function TaskCardCmp({ task, onTap }: { task: NormalizedTask; onTap: () => void }) {
  const totalPct = task.shareRules.reduce((s: number, r: ShareRule) => s + (r.percentage || 0), 0);
  const initial = (task.contactName || task.publisherName || '?').charAt(0);

  return (
    <View className="tc-card" onClick={onTap}>
      {/* 顶部 banner */}
      <View className="tc-card__head">
        <View className="tc-card__head-l">
          <View className="tc-card__avatar">
            <Text className="tc-card__avatar-icon">📋</Text>
          </View>
          <View className="tc-card__tag-row">
            <Text className="tc-card__tag tc-card__tag--violet">任务</Text>
            <Text className={`tc-card__tag ${normalizeTaskStatus(task.status) === 'finished' ? 'tc-card__tag--gray' : 'tc-card__tag--emerald'}`}>
              {statusLabel(task.status)}
            </Text>
          </View>
        </View>
        <Text className="tc-card__date">{task.createdAt}</Text>
      </View>

      {/* 标题/内容 */}
      <View className="tc-card__body">
        <Text className="tc-card__title">{task.title}</Text>
        <Text className="tc-card__desc">{task.content}</Text>
      </View>

      {/* 图片 */}
      {task.images.length > 0 && (
        <ScrollView scrollX className="tc-card__images" showScrollbar={false}>
          <View className="tc-card__images-inner">
            {task.images.map((img, idx) => (
              <View key={idx} className="tc-card__image">
                <Image src={img} mode="aspectFill" className="tc-card__image-img" />
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* 赏金 + 分账规则 */}
      <View className="tc-card__amount-block">
        <View className="tc-card__amount-row">
          <Text className="tc-card__amount-label">赏金</Text>
          <Text className="tc-card__amount-value">¥{Number(task.amount || 0).toLocaleString()}</Text>
        </View>

        {task.shareRules.length > 0 && (
          <View className="tc-card__share">
            <View className="tc-card__share-head">
              <Text className="tc-card__share-icon">👥</Text>
              <Text className="tc-card__share-text">分账规则</Text>
              <Text className="tc-card__share-pct">{totalPct}%</Text>
            </View>
            <View className="tc-card__share-bar">
              {task.shareRules.map((rule, idx) => (
                <View
                  key={idx}
                  className="tc-card__share-bar-seg"
                  style={`width:${rule.percentage}%;background:${BAR_COLORS[idx % BAR_COLORS.length]};`}
                />
              ))}
              {totalPct < 100 && (
                <View
                  className="tc-card__share-bar-rest"
                  style={`width:${100 - totalPct}%;`}
                />
              )}
            </View>
            <View className="tc-card__share-list">
              {task.shareRules.map((rule, idx) => (
                <View key={idx} className="tc-card__share-item">
                  <Text className="tc-card__share-item-icon">{rule.icon}</Text>
                  <Text className="tc-card__share-item-role">{rule.role}</Text>
                  <Text className="tc-card__share-item-pct">{rule.percentage}%</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* 底栏 */}
      <View className="tc-card__foot">
        <View className="tc-card__foot-l">
          <View className="tc-card__contact-avatar">
            <Text>{initial}</Text>
          </View>
          <Text className="tc-card__foot-text">
            <Text className="tc-card__foot-name">{task.contactName || task.publisherName}</Text>
            <Text className="tc-card__foot-divider"> | </Text>
            <Text>{task.shareRules.length} 个分账角色</Text>
          </Text>
        </View>
        <View className="tc-card__cta">
          <Text>{normalizeTaskStatus(task.status) === 'finished' ? '查看' : '接单'}</Text>
          <Text className="tc-card__cta-arrow">›</Text>
        </View>
      </View>
    </View>
  );
}

export default function TasksPage() {
  const [active, setActive] = useState('全部');
  const [tasks, setTasks] = useState<NormalizedTask[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadTasks(category = active) {
    setLoading(true);
    try {
      const query = category && category !== '全部' ? `?category=${encodeURIComponent(category)}` : '';
      const data = await request<unknown>(`/api/tasks${query}`, { auth: false });
      setTasks(normalizeTasks(data));
    } catch {
      setTasks([]);
      Taro.showToast({ title: '任务加载失败', icon: 'none' });
    } finally {
      setLoading(false);
      Taro.stopPullDownRefresh();
    }
  }

  useEffect(() => {
    void loadTasks('全部');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDidShow(() => {
    void loadTasks(active);
  });

  usePullDownRefresh(() => {
    void loadTasks(active);
  });

  const changeTab = (tab: string) => {
    setActive(tab);
    void loadTasks(tab);
  };

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/index/index' }));
  };

  return (
    <View className="tasks-page">
      {/* Header */}
      <View className="tasks-header">
        <Text className="tasks-header__title">任务大厅</Text>
        <View
          className="tasks-header__publish"
          onClick={() => Taro.navigateTo({ url: '/pages/task-publish/index' })}
        >
          <Text>+ 发布</Text>
        </View>
      </View>

      {/* 分类 tabs */}
      <ScrollView scrollX className="tasks-tabs" showScrollbar={false}>
        <View className="tasks-tabs__inner">
          {tabs.map((tab) => (
            <View
              key={tab}
              className={`tasks-tab ${active === tab ? 'is-active' : ''}`}
              onClick={() => changeTab(tab)}
            >
              <Text>{tab}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 列表 */}
      <ScrollView scrollY className="tasks-scroll">
        <View className="tasks-list">
          {loading ? (
            <View className="tasks-loading">
              <Text>加载中…</Text>
            </View>
          ) : tasks.length === 0 ? (
            <View className="tasks-empty">
              <View className="tasks-empty__icon">
                <Text>📋</Text>
              </View>
              <Text className="tasks-empty__text">暂无任务</Text>
              <Text className="tasks-empty__sub">可以先发布一个任务进行演示</Text>
              <View
                className="tasks-empty__btn"
                onClick={() => Taro.navigateTo({ url: '/pages/task-publish/index' })}
              >
                <Text>+ 发布任务</Text>
              </View>
            </View>
          ) : (
            tasks.map((task) => (
              <TaskCardCmp
                key={task.id}
                task={task}
                onTap={() => Taro.navigateTo({ url: `/pages/task-detail/index?id=${task.id}` })}
              />
            ))
          )}
          <View className="tasks-bottom" />
        </View>
      </ScrollView>
    </View>
  );
}
