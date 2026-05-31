import { useEffect, useState } from 'react';
import { Button, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidHide, useDidShow, useUnload } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { markProfileWalletRefresh } from '@/lib/profile-refresh';
import type { ApiResult } from '@/lib/types';
import './index.scss';

interface DepositRecord {
  id: string;
  userId: string;
  taskId: string | null;
  taskName: string;
  amount: number;
  status: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

type FilterKey = 'all' | 'frozen' | 'released' | 'deducted';

const STATUS_CONFIG: Record<string, { label: string; tone: string; icon: string }> = {
  frozen: { label: '已冻结', tone: 'amber', icon: '❄' },
  released: { label: '已退还', tone: 'emerald', icon: '🔓' },
  deducted: { label: '已扣除', tone: 'gray', icon: '⊖' },
  refunded: { label: '已退还', tone: 'emerald', icon: '✓' }
};

function fmtDate(s: string) {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function DepositPage() {
  const [user] = useState(getCurrentUser());
  const [records, setRecords] = useState<DepositRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  // freeze modal
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [taskNameInput, setTaskNameInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchDeposits = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await request<DepositRecord[]>(
        `/api/deposits?userId=${encodeURIComponent(user.id)}`,
        { auth: false }
      );
      if (Array.isArray(data)) setRecords(data);
    } catch {
      // silent fail
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeposits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDidShow(() => {
    fetchDeposits();
  });

  useDidHide(() => {
    markProfileWalletRefresh();
  });

  useUnload(() => {
    markProfileWalletRefresh();
  });

  const handleFreeze = async () => {
    if (!user?.id) return;
    const amount = parseFloat(amountInput);
    if (!taskNameInput.trim()) {
      setModalError('请输入任务名称');
      return;
    }
    if (!amount || amount <= 0) {
      setModalError('请输入有效的保证金金额');
      return;
    }
    setModalError('');
    setSubmitting(true);
    try {
      const data = await request<ApiResult<unknown>>('/api/deposits/freeze', {
        method: 'POST',
        data: { userId: user.id, taskName: taskNameInput.trim(), amount }
      });
      if (data.success === false) {
        setModalError(data.message || '缴纳保证金失败');
      } else {
        setFreezeOpen(false);
        setTaskNameInput('');
        setAmountInput('');
        Taro.showToast({ title: '已缴纳', icon: 'success' });
        markProfileWalletRefresh();
        fetchDeposits();
      }
    } catch {
      setModalError('网络错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const totalFrozen = records
    .filter((r) => r.status === 'frozen')
    .reduce((sum, r) => sum + r.amount, 0);
  const totalReleased = records
    .filter((r) => r.status === 'released' || r.status === 'refunded')
    .reduce((sum, r) => sum + r.amount, 0);

  const filteredRecords =
    activeFilter === 'all'
      ? records
      : records.filter((r) =>
          activeFilter === 'released'
            ? r.status === 'released' || r.status === 'refunded'
            : r.status === activeFilter
        );

  const filterTabs: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: '全部', count: records.length },
    { key: 'frozen', label: '已冻结', count: records.filter((r) => r.status === 'frozen').length },
    {
      key: 'released',
      label: '已退还',
      count: records.filter((r) => r.status === 'released' || r.status === 'refunded').length
    },
    { key: 'deducted', label: '已扣除', count: records.filter((r) => r.status === 'deducted').length }
  ];

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  if (!user) {
    return (
      <View className="deposit-page">
        <View className="deposit-empty-login">
          <Text className="deposit-empty-login__icon">🔐</Text>
          <Text className="deposit-empty-login__text">请先登录后查看保证金</Text>
          <Button
            className="deposit-empty-login__btn"
            onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}
          >
            去登录
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View className="deposit-page">
      <ScrollView scrollY className="deposit-scroll">
        <View className="deposit-content">
          {/* 概览卡 */}
          <View className="deposit-overview">
            <View className="deposit-overview__head">
              <View className="deposit-overview__title-block">
                <View className="deposit-overview__icon">
                  <Text>🛡</Text>
                </View>
                <Text className="deposit-overview__title">保证金概览</Text>
              </View>
              <View
                className="deposit-overview__cta"
                onClick={() => {
                  setTaskNameInput('');
                  setAmountInput('');
                  setModalError('');
                  setFreezeOpen(true);
                }}
              >
                <Text className="deposit-overview__cta-icon">+</Text>
                <Text>缴纳保证金</Text>
              </View>
            </View>
            <View className="deposit-overview__stats">
              <View className="deposit-overview__stat deposit-overview__stat--amber">
                <View className="deposit-overview__stat-row">
                  <Text className="deposit-overview__stat-icon">❄</Text>
                  <Text className="deposit-overview__stat-label">冻结中</Text>
                </View>
                <Text className="deposit-overview__stat-value">¥{totalFrozen}</Text>
              </View>
              <View className="deposit-overview__stat deposit-overview__stat--emerald">
                <View className="deposit-overview__stat-row">
                  <Text className="deposit-overview__stat-icon">✓</Text>
                  <Text className="deposit-overview__stat-label">已退还</Text>
                </View>
                <Text className="deposit-overview__stat-value">¥{totalReleased}</Text>
              </View>
            </View>
          </View>

          {/* 筛选 */}
          <ScrollView scrollX className="deposit-filters" showScrollbar={false}>
            <View className="deposit-filters__inner">
              {filterTabs.map((tab) => (
                <View
                  key={tab.key}
                  className={`deposit-filter ${activeFilter === tab.key ? 'is-active' : ''}`}
                  onClick={() => setActiveFilter(tab.key)}
                >
                  <Text>{tab.label}</Text>
                  <Text className="deposit-filter__count">{tab.count}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          {/* 记录列表 */}
          {loading ? (
            <View className="deposit-empty">
              <Text className="deposit-empty__text">加载中…</Text>
            </View>
          ) : filteredRecords.length === 0 ? (
            <View className="deposit-empty">
              <Text className="deposit-empty__icon">📄</Text>
              <Text className="deposit-empty__text">暂无相关记录</Text>
            </View>
          ) : (
            <View className="deposit-list">
              {filteredRecords.map((record) => {
                const cfg = STATUS_CONFIG[record.status] || STATUS_CONFIG.frozen;
                return (
                  <View key={record.id} className="deposit-record">
                    <View className="deposit-record__top">
                      <View className="deposit-record__title-block">
                        <Text className="deposit-record__title">
                          {record.taskName || '未命名任务'}
                        </Text>
                        <Text className="deposit-record__desc">{record.description}</Text>
                      </View>
                      <View className={`deposit-record__badge deposit-record__badge--${cfg.tone}`}>
                        <View className={`deposit-record__badge-dot deposit-record__badge-dot--${cfg.tone}`} />
                        <Text>{cfg.label}</Text>
                      </View>
                    </View>
                    <View className="deposit-record__bottom">
                      <View className="deposit-record__times">
                        <Text className="deposit-record__time">冻结时间：{fmtDate(record.createdAt)}</Text>
                        {(record.status === 'released' ||
                          record.status === 'deducted' ||
                          record.status === 'refunded') && (
                          <Text className="deposit-record__time">
                            {record.status === 'released' || record.status === 'refunded'
                              ? '退还'
                              : '扣除'}
                            时间：{fmtDate(record.updatedAt)}
                          </Text>
                        )}
                      </View>
                      <Text className="deposit-record__amount">¥{record.amount}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View className="deposit-bottom" />
        </View>
      </ScrollView>

      {/* 缴纳保证金弹窗 */}
      {freezeOpen && (
        <View
          className="deposit-modal"
          onClick={() => {
            setFreezeOpen(false);
            setModalError('');
          }}
        >
          <View
            className="deposit-modal__sheet"
            catchMove
            onClick={(e) => e.stopPropagation()}
          >
            <Text className="deposit-modal__title">缴纳保证金</Text>
            <Text className="deposit-modal__desc">发布任务需缴纳保证金，完成任务后可退还</Text>

            <View className="deposit-modal__field">
              <Text className="deposit-modal__label">任务名称</Text>
              <Input
                className="deposit-modal__input"
                type="text"
                value={taskNameInput}
                placeholder="请输入任务名称"
                onInput={(e) => {
                  setTaskNameInput(e.detail.value);
                  setModalError('');
                }}
              />
            </View>

            <View className="deposit-modal__field">
              <Text className="deposit-modal__label">保证金金额</Text>
              <View className="deposit-modal__amount">
                <Text className="deposit-modal__amount-prefix">¥</Text>
                <Input
                  className="deposit-modal__amount-input"
                  type="digit"
                  value={amountInput}
                  placeholder="请输入保证金金额"
                  onInput={(e) => {
                    setAmountInput(e.detail.value);
                    setModalError('');
                  }}
                />
              </View>
            </View>

            {modalError && (
              <View className="deposit-modal__error">
                <Text className="deposit-modal__error-icon">⚠</Text>
                <Text>{modalError}</Text>
              </View>
            )}

            <Button
              className="deposit-modal__confirm"
              loading={submitting}
              disabled={submitting}
              onClick={handleFreeze}
            >
              {submitting ? '处理中...' : '确认缴纳'}
            </Button>
            <View
              className="deposit-modal__cancel"
              onClick={() => {
                setFreezeOpen(false);
                setModalError('');
              }}
            >
              <Text>取消</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
