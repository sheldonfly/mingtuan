import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Input, Textarea, View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface AgentStats {
  preSettled: number;
  settleable: number;
  withdrawApplying: number;
  withdrawn: number;
  teamSize: number;
}

interface AgentProfile {
  id?: string;
  agentRole?: string;
  status?: string;
  cityName?: string;
  companyName?: string;
  contactName?: string;
  contactPhone?: string;
  applyReason?: string;
  rejectReason?: string;
}

interface AgentMember {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  depth: number;
}

interface AgentCommission {
  id: string;
  relationLevel: number;
  status: string;
  commissionAmount: number | string;
}

interface AgentCenterData {
  profile: AgentProfile;
  relation: Record<string, unknown>;
  stats: AgentStats;
  directMembers: AgentMember[];
  commissions: AgentCommission[];
  withdrawals: unknown[];
  rule: Record<string, unknown>;
}

const ROLE_LABEL: Record<string, string> = {
  promoter: '推广员',
  agent: '代理商'
};

const STATUS_LABEL: Record<string, string> = {
  active: '已生效',
  pending: '审核中',
  rejected: '已拒绝',
  frozen: '已冻结',
  disabled: '已停用'
};

const TONE_CLASS: Record<'amber' | 'emerald' | 'sky' | 'violet', string> = {
  amber: 'dist-stat__icon--amber',
  emerald: 'dist-stat__icon--emerald',
  sky: 'dist-stat__icon--sky',
  violet: 'dist-stat__icon--violet'
};

const TONE_ICON: Record<'amber' | 'emerald' | 'sky' | 'violet', string> = {
  amber: '⏱',
  emerald: '💰',
  sky: '🪙',
  violet: '✅'
};

export default function DistributionPage() {
  const [currentUser] = useState(getCurrentUser());
  const [data, setData] = useState<AgentCenterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [cityName, setCityName] = useState('');
  const [applyReason, setApplyReason] = useState('');
  const [applyExpanded, setApplyExpanded] = useState(false);

  const fetchData = useCallback(async () => {
    if (!currentUser?.id) return;
    setLoading(true);
    try {
      const res = await request<AgentCenterData>(
        `/api/agents/center?userId=${encodeURIComponent(currentUser.id)}`,
        { auth: false }
      );
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useDidShow(() => {
    fetchData();
  });

  const profile = data?.profile || {};
  const stats = data?.stats || {
    preSettled: 0,
    settleable: 0,
    withdrawApplying: 0,
    withdrawn: 0,
    teamSize: 0
  };
  const applyStatus = profile.status || 'none';
  const isApplyLocked = applyStatus === 'pending' || applyStatus === 'active';
  const canApply = applyStatus === 'none' || applyStatus === 'rejected' || !profile.id;
  const canWithdraw = Number(stats.settleable || 0) > 0;

  useEffect(() => {
    setCompanyName(profile.companyName || '');
    setContactName(profile.contactName || currentUser?.name || '');
    setContactPhone(profile.contactPhone || currentUser?.phone || '');
    setCityName(profile.cityName || '');
    setApplyReason(profile.applyReason || '');
    setApplyExpanded(profile.status === 'pending' || profile.status === 'rejected');
  }, [
    profile.id,
    profile.companyName,
    profile.contactName,
    profile.contactPhone,
    profile.cityName,
    profile.applyReason,
    profile.status,
    currentUser?.name,
    currentUser?.phone
  ]);

  const shareCode = currentUser?.shareCode || '';
  const ruleSummary = useMemo(() => {
    const rule = (data?.rule || {}) as Record<string, unknown>;
    const platformFee = Number(rule.platformFeeRate ?? 0.05) * 100;
    const pool = Number(rule.channelPoolRate ?? 0.2) * 100;
    const direct = Number(rule.directRate ?? 0.7) * 100;
    const upstream = Number(rule.upstreamRate ?? 0.3) * 100;
    return `服务费 ${platformFee.toFixed(0)}%，渠道池 ${pool.toFixed(0)}%，逐层 ${direct.toFixed(0)}% / ${upstream.toFixed(0)}%`;
  }, [data?.rule]);

  const applyAgent = async () => {
    if (!currentUser?.id) return;
    if (!contactName.trim() || !contactPhone.trim() || !cityName.trim() || !applyReason.trim()) {
      setMessage('请填写联系人、手机号、所在城市和资源说明');
      return;
    }
    setSubmitting(true);
    setMessage('');
    try {
      const result = await request<{ success?: boolean; message?: string }>(
        '/api/agents/apply',
        {
          method: 'POST',
          auth: false,
          data: {
            userId: currentUser.id,
            agentRole: 'agent',
            companyName: companyName.trim(),
            contactName: contactName.trim(),
            contactPhone: contactPhone.trim(),
            cityName: cityName.trim(),
            applyReason: applyReason.trim()
          }
        }
      );
      setMessage(result?.success ? '申请已提交，请等待后台审核' : result?.message || '申请失败');
      await fetchData();
    } catch (err) {
      setMessage((err as Error).message || '申请失败');
    } finally {
      setSubmitting(false);
    }
  };

  const withdraw = async () => {
    if (!currentUser?.id || !canWithdraw) return;
    setSubmitting(true);
    setMessage('');
    try {
      const result = await request<{ success?: boolean; message?: string }>(
        '/api/agents/withdraw',
        {
          method: 'POST',
          auth: false,
          data: {
            userId: currentUser.id,
            amount: stats.settleable,
            payMethod: 'wallet',
            remark: '代理佣金提现'
          }
        }
      );
      setMessage(result?.success ? '提现申请已提交，等待后台审核' : result?.message || '提现失败');
      await fetchData();
    } catch (err) {
      setMessage((err as Error).message || '提现失败');
    } finally {
      setSubmitting(false);
    }
  };

  const goLogin = () => {
    Taro.navigateTo({ url: '/pages/login/index' });
  };
  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  if (!currentUser) {
    return (
      <View className='dist-page'>
        <View className='dist-empty-login'>
          <View className='dist-empty-login__icon'>🌐</View>
          <Text className='dist-empty-login__hint'>请先登录后查看代理中心</Text>
          <Button className='dist-empty-login__btn' onClick={goLogin}>
            去登录
          </Button>
        </View>
      </View>
    );
  }

  const applyHint =
    applyStatus === 'active'
      ? '申请已通过，资料已锁定'
      : applyStatus === 'pending'
        ? '申请审核中，资料已锁定'
        : applyStatus === 'rejected'
          ? '申请被驳回，可修改后重新提交'
          : '填写资料后提交后台审核';

  const applyBadgeClass =
    applyStatus === 'active'
      ? 'dist-apply__badge--active'
      : applyStatus === 'pending'
        ? 'dist-apply__badge--pending'
        : applyStatus === 'rejected'
          ? 'dist-apply__badge--rejected'
          : 'dist-apply__badge--default';

  const applyBtnText =
    applyStatus === 'rejected'
      ? '重新提交申请'
      : applyStatus === 'pending'
        ? '审核中，无法修改'
        : applyStatus === 'active'
          ? '已通过，无法修改'
          : '提交申请';

  return (
    <View className='dist-page'>
      <ScrollView scrollY className='dist-scroll'>
        {loading ? (
          <View className='dist-skeleton'>
            {[1, 2, 3, 4].map(i => (
              <View key={i} className='dist-skeleton__item' />
            ))}
          </View>
        ) : (
          <View className='dist-body'>
            {/* 身份卡片 */}
            <View className='dist-id'>
              <View className='dist-id__circle' />
              <View className='dist-id__row'>
                <View>
                  <Text className='dist-id__label'>当前身份</Text>
                  <Text className='dist-id__role'>
                    {ROLE_LABEL[profile.agentRole || ''] || '普通用户'}
                  </Text>
                </View>
                <View className='dist-id__status'>
                  <Text>{STATUS_LABEL[profile.status || ''] || '未开通'}</Text>
                </View>
              </View>
              <View className='dist-id__meta'>
                <View className='dist-id__cell'>
                  <Text className='dist-id__cell-label'>邀请码：</Text>
                  <Text className='dist-id__cell-value'>{shareCode || '-'}</Text>
                </View>
                <View className='dist-id__cell'>
                  <Text className='dist-id__cell-label'>团队：</Text>
                  <Text className='dist-id__cell-value'>{stats.teamSize || 0} 人</Text>
                </View>
              </View>
            </View>

            {/* 数据统计 */}
            <View className='dist-stats'>
              <StatCard tone='amber' label='预到账' value={stats.preSettled} />
              <StatCard tone='emerald' label='可提现' value={stats.settleable} />
              <StatCard tone='sky' label='申请中' value={stats.withdrawApplying} />
              <StatCard tone='violet' label='已提现' value={stats.withdrawn} />
            </View>

            {/* 分润规则 */}
            <View className='dist-rule'>
              <View className='dist-rule__icon'>🛡</View>
              <View className='dist-rule__content'>
                <Text className='dist-rule__title'>分润规则</Text>
                <Text className='dist-rule__desc'>{ruleSummary}</Text>
                <Text className='dist-rule__desc'>
                  佣金按发布者永久裂变链计算，任务完成后预到账，T+3 后可提现。
                </Text>
              </View>
            </View>

            {/* 申请表单 */}
            <View className='dist-apply'>
              <View
                className='dist-apply__head'
                onClick={() => setApplyExpanded(o => !o)}
              >
                <View className='dist-apply__head-left'>
                  <Text className='dist-apply__title'>代理商申请</Text>
                  <Text className='dist-apply__hint'>{applyHint}</Text>
                </View>
                <View className='dist-apply__head-right'>
                  <View className={`dist-apply__badge ${applyBadgeClass}`}>
                    <Text>{STATUS_LABEL[applyStatus] || '未申请'}</Text>
                  </View>
                  <View
                    className={`dist-apply__chevron ${applyExpanded ? 'dist-apply__chevron--open' : ''}`}
                  >
                    ▾
                  </View>
                </View>
              </View>

              {applyExpanded && (
                <View className='dist-apply__body'>
                  <Input
                    className={`dist-apply__input ${isApplyLocked ? 'is-disabled' : ''}`}
                    value={companyName}
                    onInput={e => setCompanyName(e.detail.value)}
                    disabled={isApplyLocked}
                    placeholder='公司/团队名称（可选）'
                  />
                  <View className='dist-apply__row'>
                    <Input
                      className={`dist-apply__input ${isApplyLocked ? 'is-disabled' : ''}`}
                      value={contactName}
                      onInput={e => setContactName(e.detail.value)}
                      disabled={isApplyLocked}
                      placeholder='联系人'
                    />
                    <Input
                      className={`dist-apply__input ${isApplyLocked ? 'is-disabled' : ''}`}
                      value={contactPhone}
                      onInput={e => setContactPhone(e.detail.value)}
                      disabled={isApplyLocked}
                      placeholder='手机号'
                      type='number'
                    />
                  </View>
                  <Input
                    className={`dist-apply__input ${isApplyLocked ? 'is-disabled' : ''}`}
                    value={cityName}
                    onInput={e => setCityName(e.detail.value)}
                    disabled={isApplyLocked}
                    placeholder='主要推广城市'
                  />
                  <Textarea
                    className={`dist-apply__textarea ${isApplyLocked ? 'is-disabled' : ''}`}
                    value={applyReason}
                    onInput={e => setApplyReason(e.detail.value)}
                    disabled={isApplyLocked}
                    placeholder='请说明你的客户资源、推广渠道、团队情况或计划'
                    autoHeight={false}
                  />
                  {applyStatus === 'rejected' && profile.rejectReason && (
                    <Text className='dist-apply__reject'>
                      驳回理由：{profile.rejectReason}
                    </Text>
                  )}

                  <Button
                    className={`dist-apply__submit ${(submitting || !canApply) ? 'is-disabled' : ''}`}
                    disabled={submitting || !canApply}
                    onClick={applyAgent}
                  >
                    {submitting ? '提交中…' : applyBtnText}
                  </Button>
                </View>
              )}
            </View>

            {/* 提现按钮 */}
            <Button
              className={`dist-withdraw ${(!canWithdraw || submitting) ? 'is-disabled' : ''}`}
              disabled={!canWithdraw || submitting}
              onClick={withdraw}
            >
              {submitting ? '处理中…' : '全额提现可提现佣金'}
            </Button>

            {!!message && (
              <View className='dist-msg'>
                <Text>{message}</Text>
              </View>
            )}

            {/* 直属团队 */}
            <View>
              <View className='dist-section-head'>
                <Text className='dist-section-head__title'>直属团队</Text>
                <Text className='dist-section-head__count'>
                  {data?.directMembers?.length || 0} 人
                </Text>
              </View>
              <View className='dist-list'>
                {(data?.directMembers || []).length === 0 ? (
                  <View className='dist-list__empty'>
                    <View className='dist-list__empty-icon'>👥</View>
                    <Text>暂无直属成员</Text>
                  </View>
                ) : (
                  (data?.directMembers || []).map(member => (
                    <View key={member.id} className='dist-list__item'>
                      <View className='dist-list__avatar'>
                        <Text>{(member.name || '用').slice(0, 1)}</Text>
                      </View>
                      <View className='dist-list__main'>
                        <Text className='dist-list__name'>{member.name || '用户'}</Text>
                        <Text className='dist-list__sub'>绑定层级：{member.depth}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>

            {/* 最近佣金 */}
            <View>
              <View className='dist-section-head'>
                <Text className='dist-section-head__title'>最近佣金</Text>
              </View>
              <View className='dist-list'>
                {(data?.commissions || []).slice(0, 6).length === 0 ? (
                  <View className='dist-list__empty dist-list__empty--small'>
                    <Text>暂无佣金流水</Text>
                  </View>
                ) : (
                  (data?.commissions || []).slice(0, 6).map(item => (
                    <View key={item.id} className='dist-list__item dist-list__item--row'>
                      <View>
                        <Text className='dist-list__name'>第 {item.relationLevel} 层裂变佣金</Text>
                        <Text className='dist-list__sub'>
                          {STATUS_LABEL[item.status] || item.status}
                        </Text>
                      </View>
                      <Text className='dist-list__amount'>
                        ¥{Number(item.commissionAmount || 0).toFixed(2)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>

            <View className='dist-bottom-spacer' />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function StatCard({
  tone,
  label,
  value
}: {
  tone: 'amber' | 'emerald' | 'sky' | 'violet';
  label: string;
  value: number;
}) {
  return (
    <View className='dist-stat'>
      <View className={`dist-stat__icon ${TONE_CLASS[tone]}`}>
        <Text>{TONE_ICON[tone]}</Text>
      </View>
      <Text className='dist-stat__value'>¥{Number(value || 0).toFixed(2)}</Text>
      <Text className='dist-stat__label'>{label}</Text>
    </View>
  );
}
