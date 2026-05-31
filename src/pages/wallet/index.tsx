import { useEffect, useState } from 'react';
import { Button, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidHide, useDidShow, useUnload } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { markProfileWalletRefresh } from '@/lib/profile-refresh';
import type { ApiResult } from '@/lib/types';
import './index.scss';

interface Transaction {
  id: string;
  type: 'income' | 'expense' | 'freeze' | 'unfreeze' | 'deposit_withdraw';
  amount: number;
  description: string;
  createdAt: string;
  balance: number;
}

interface WalletDataResp {
  id?: string;
  balance?: number;
  frozenAmount?: number;
}

interface TxResp {
  transactions?: Transaction[];
  pagination?: { page: number; totalPages: number; total: number };
}

const PAGE_SIZE = 10;

const ICON_MAP: Record<Transaction['type'], string> = {
  income: '🛒',
  expense: '➕',
  freeze: '📋',
  unfreeze: '🪙',
  deposit_withdraw: '↗'
};

const TONE_MAP: Record<Transaction['type'], string> = {
  income: 'emerald',
  expense: 'rose',
  freeze: 'amber',
  unfreeze: 'emerald',
  deposit_withdraw: 'orange'
};

function isRechargeTx(tx: Transaction) {
  return tx.type === 'income' || (tx.description || '').includes('充值');
}

function isWithdrawTx(tx: Transaction) {
  return tx.type === 'deposit_withdraw' || (tx.description || '').includes('提现');
}

function getAmountSign(tx: Transaction) {
  if (isRechargeTx(tx)) return '+';
  if (isWithdrawTx(tx) || tx.type === 'expense' || tx.type === 'freeze') return '-';
  if (tx.type === 'unfreeze') return '+';
  return '';
}

function fmtDate(s: string) {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function WalletPage() {
  const [user] = useState(getCurrentUser());
  const [balance, setBalance] = useState(0);
  const [frozenAmount, setFrozenAmount] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalTx, setTotalTx] = useState(0);

  // modal state: 'recharge' | 'withdraw' | 'confirmWithdraw' | null
  const [modal, setModal] = useState<'recharge' | 'withdraw' | 'confirmWithdraw' | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchWalletData = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [walletRes, txRes] = await Promise.all([
        request<WalletDataResp>(`/api/wallet?userId=${encodeURIComponent(user.id)}`, { auth: false }).catch(() => ({} as WalletDataResp)),
        request<TxResp>(`/api/wallet/transactions?userId=${encodeURIComponent(user.id)}&page=1&limit=${PAGE_SIZE}`, { auth: false }).catch(() => ({} as TxResp))
      ]);
      if (walletRes.id) {
        setBalance(walletRes.balance ?? 0);
        setFrozenAmount(walletRes.frozenAmount ?? 0);
      }
      if (txRes.transactions) {
        setTransactions(txRes.transactions);
        setTotalTx(txRes.pagination?.total ?? txRes.transactions.length);
        setHasMore(txRes.pagination ? txRes.pagination.page < txRes.pagination.totalPages : false);
        setPage(1);
      } else {
        setTransactions([]);
        setHasMore(false);
        setTotalTx(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore || !user?.id) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await request<TxResp>(`/api/wallet/transactions?userId=${encodeURIComponent(user.id)}&page=${next}&limit=${PAGE_SIZE}`, { auth: false });
      if (res.transactions && res.transactions.length > 0) {
        setTransactions((prev) => [...prev, ...res.transactions!]);
        setPage(next);
        setHasMore(res.pagination ? res.pagination.page < res.pagination.totalPages : false);
      } else {
        setHasMore(false);
      }
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchWalletData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDidShow(() => {
    fetchWalletData();
  });

  useDidHide(() => {
    markProfileWalletRefresh();
  });

  useUnload(() => {
    markProfileWalletRefresh();
  });

  const openRecharge = () => {
    setAmountInput('');
    setModalError('');
    setModal('recharge');
  };

  const openWithdraw = () => {
    setAmountInput('');
    setModalError('');
    setModal('withdraw');
  };

  const closeModal = () => {
    setModal(null);
    setModalError('');
  };

  const handleRecharge = async () => {
    if (!user?.id) return;
    const amount = parseFloat(amountInput);
    if (!amount || amount <= 0) {
      setModalError('请输入有效的充值金额');
      return;
    }
    setModalError('');
    setSubmitting(true);
    try {
      const data = await request<ApiResult<unknown>>('/api/wallet/recharge', {
        method: 'POST',
        data: { userId: user.id, amount }
      });
      if (data.success === false) {
        setModalError(data.message || '充值失败');
      } else {
        closeModal();
        Taro.showToast({ title: '充值成功', icon: 'success' });
        markProfileWalletRefresh();
        fetchWalletData();
      }
    } catch {
      setModalError('网络错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawClick = () => {
    const amount = parseFloat(amountInput);
    if (!amount || amount <= 0) {
      setModalError('请输入有效的提现金额');
      return;
    }
    if (amount > balance) {
      setModalError('余额不足');
      return;
    }
    setModalError('');
    setModal('confirmWithdraw');
  };

  const handleWithdrawConfirm = async () => {
    if (!user?.id) return;
    const amount = parseFloat(amountInput);
    setSubmitting(true);
    try {
      const data = await request<ApiResult<unknown>>('/api/wallet/withdraw', {
        method: 'POST',
        data: { userId: user.id, amount }
      });
      if (data.success === false) {
        setModalError(data.message || '提现失败');
        setModal('withdraw');
      } else {
        closeModal();
        Taro.showToast({ title: '提现成功', icon: 'success' });
        markProfileWalletRefresh();
        fetchWalletData();
      }
    } catch {
      setModalError('网络错误，请重试');
      setModal('withdraw');
    } finally {
      setSubmitting(false);
    }
  };

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  // 未登录
  if (!user) {
    return (
      <View className="wallet-page">
        <View className="wallet-empty-login">
          <Text className="wallet-empty-login__icon">🔐</Text>
          <Text className="wallet-empty-login__text">请先登录后查看钱包</Text>
          <Button
            className="wallet-empty-login__btn"
            onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}
          >
            去登录
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View className="wallet-page">
      <ScrollView
        scrollY
        className="wallet-scroll"
        onScrollToLower={loadMore}
      >
        {loading ? (
          <View className="wallet-content">
            <View className="wallet-balance is-skeleton" />
            <View className="wallet-actions is-skeleton">
              <View className="wallet-action is-skeleton" />
              <View className="wallet-action is-skeleton" />
            </View>
            <View className="wallet-tx is-skeleton" />
          </View>
        ) : (
          <View className="wallet-content">
            {/* 余额卡 */}
            <View className="wallet-balance">
              <View className="wallet-balance__circle wallet-balance__circle--tr" />
              <View className="wallet-balance__circle wallet-balance__circle--bl" />
              <View className="wallet-balance__inner">
                <View className="wallet-balance__row">
                  <Text className="wallet-balance__icon">💰</Text>
                  <Text className="wallet-balance__label">账户余额 (元)</Text>
                  <View className="wallet-balance__detail">
                    <Text>明细</Text>
                  </View>
                </View>
                <Text className="wallet-balance__amount">
                  ¥ {balance.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                </Text>
                <View className="wallet-balance__frozen">
                  <Text className="wallet-balance__frozen-icon">❄</Text>
                  <Text className="wallet-balance__frozen-label">冻结金额：</Text>
                  <Text className="wallet-balance__frozen-value">¥ {frozenAmount.toFixed(2)}</Text>
                </View>
              </View>
            </View>

            {/* 操作 */}
            <View className="wallet-actions">
              <View className="wallet-action" onClick={openRecharge}>
                <View className="wallet-action__icon wallet-action__icon--emerald">
                  <Text>↙</Text>
                </View>
                <Text className="wallet-action__text">充值</Text>
              </View>
              <View className="wallet-action" onClick={openWithdraw}>
                <View className="wallet-action__icon wallet-action__icon--orange">
                  <Text>↗</Text>
                </View>
                <Text className="wallet-action__text">提现</Text>
              </View>
            </View>

            {/* 交易记录 */}
            <View className="wallet-tx">
              <View className="wallet-tx__head">
                <Text className="wallet-tx__title">交易记录</Text>
                <Text className="wallet-tx__count">共 {totalTx || transactions.length} 条</Text>
              </View>

              <View className="wallet-tx__list">
                {transactions.length === 0 ? (
                  <View className="wallet-tx__empty">
                    <Text className="wallet-tx__empty-icon">🎁</Text>
                    <Text className="wallet-tx__empty-text">暂无交易记录</Text>
                  </View>
                ) : (
                  transactions.map((tx) => {
                    const visualType = isRechargeTx(tx) ? 'income' : tx.type;
                    const sign = getAmountSign(tx);
                    const isPositive = sign === '+';
                    const tone = TONE_MAP[visualType] || 'emerald';
                    return (
                      <View key={tx.id} className="wallet-tx__row">
                        <View className={`wallet-tx__icon wallet-tx__icon--${tone}`}>
                          <Text>{ICON_MAP[visualType] || '🪙'}</Text>
                        </View>
                        <View className="wallet-tx__body">
                          <Text className="wallet-tx__desc">{tx.description}</Text>
                          <Text className="wallet-tx__date">{fmtDate(tx.createdAt)}</Text>
                        </View>
                        <Text
                          className={`wallet-tx__amount ${
                            isPositive ? 'is-positive' : tx.type === 'freeze' ? 'is-freeze' : ''
                          }`}
                        >
                          {sign}
                          {Math.abs(tx.amount).toFixed(2)}
                        </Text>
                      </View>
                    );
                  })
                )}

                {hasMore && transactions.length > 0 && (
                  <View className="wallet-tx__more" onClick={loadMore}>
                    <Text>{loadingMore ? '加载中...' : '查看更多 ›'}</Text>
                  </View>
                )}
                {!hasMore && transactions.length > 0 && (
                  <View className="wallet-tx__end">
                    <Text>— 没有更多记录了 —</Text>
                  </View>
                )}
              </View>
            </View>

            <View className="wallet-bottom" />
          </View>
        )}
      </ScrollView>

      {/* 充值 / 提现 弹窗 */}
      {modal && modal !== 'confirmWithdraw' && (
        <View className="wallet-modal" onClick={closeModal}>
          <View className="wallet-modal__sheet" catchMove onClick={(e) => e.stopPropagation()}>
            <Text className="wallet-modal__title">{modal === 'recharge' ? '充值' : '提现'}</Text>
            <Text className="wallet-modal__desc">
              {modal === 'recharge' ? '输入充值金额，资金将即时到账' : `当前可用余额 ¥${balance.toFixed(2)}`}
            </Text>

            <View className="wallet-modal__amount">
              <Text className="wallet-modal__amount-prefix">¥</Text>
              <Input
                className="wallet-modal__amount-input"
                type="digit"
                value={amountInput}
                placeholder={modal === 'recharge' ? '请输入充值金额' : '请输入提现金额'}
                onInput={(e) => {
                  setAmountInput(e.detail.value);
                  setModalError('');
                }}
              />
            </View>

            {modal === 'recharge' && (
              <View className="wallet-modal__quick">
                {[50, 100, 200, 500].map((v) => (
                  <View
                    key={v}
                    className="wallet-modal__quick-btn"
                    onClick={() => {
                      setAmountInput(String(v));
                      setModalError('');
                    }}
                  >
                    <Text>{v}</Text>
                  </View>
                ))}
              </View>
            )}

            {modal === 'withdraw' && balance >= 100 && (
              <View className="wallet-modal__quick">
                <View
                  className="wallet-modal__quick-btn"
                  onClick={() => {
                    setAmountInput(String(Math.floor(balance * 100) / 100));
                    setModalError('');
                  }}
                >
                  <Text>全部提现</Text>
                </View>
              </View>
            )}

            {modalError && (
              <View className="wallet-modal__error">
                <Text className="wallet-modal__error-icon">⚠</Text>
                <Text>{modalError}</Text>
              </View>
            )}

            <Button
              className="wallet-modal__confirm"
              loading={submitting}
              disabled={submitting}
              onClick={modal === 'recharge' ? handleRecharge : handleWithdrawClick}
            >
              {submitting ? '处理中...' : modal === 'recharge' ? '确认充值' : '确认提现'}
            </Button>
            <View className="wallet-modal__cancel" onClick={closeModal}>
              <Text>取消</Text>
            </View>
          </View>
        </View>
      )}

      {/* 提现确认 */}
      {modal === 'confirmWithdraw' && (
        <View className="wallet-modal" onClick={closeModal}>
          <View className="wallet-modal__sheet wallet-modal__sheet--confirm" catchMove onClick={(e) => e.stopPropagation()}>
            <Text className="wallet-modal__title">确认提现</Text>
            <Text className="wallet-modal__desc">
              您即将提现 <Text className="wallet-modal__strong">¥{(parseFloat(amountInput) || 0).toFixed(2)}</Text> 到银行卡，请确认操作。
            </Text>
            <View className="wallet-modal__row">
              <View className="wallet-modal__cancel-btn" onClick={() => setModal('withdraw')}>
                <Text>取消</Text>
              </View>
              <Button
                className="wallet-modal__confirm wallet-modal__confirm--inline"
                loading={submitting}
                disabled={submitting}
                onClick={handleWithdrawConfirm}
              >
                {submitting ? '处理中...' : '确认'}
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
