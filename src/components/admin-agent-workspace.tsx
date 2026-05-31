import { useCallback, useEffect, useState } from 'react';
import { Input, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './admin-agent-workspace.scss';

export type WorkspaceMode = 'withdrawals' | 'rules' | 'tree' | 'commissions' | 'rewards' | 'reports' | 'logs';

const TITLES: Record<WorkspaceMode, string> = {
  withdrawals: '提现审核',
  rules: '分润规则',
  tree: '关系树',
  commissions: '佣金流水',
  rewards: '奖励台账',
  reports: '收益报表',
  logs: '操作日志'
};

const STATUS_CHIPS: Record<string, string[]> = {
  withdrawals: ['', 'pending', 'approved', 'rejected'],
  commissions: ['', 'pending', 'pre_settled', 'settleable', 'frozen', 'invalid']
};

const STATUS_LABEL: Record<string, string> = {
  '': '全部',
  pending: '待处理',
  approved: '已通过',
  rejected: '已拒绝',
  pre_settled: '预到账',
  settleable: '可提现',
  withdraw_apply: '提现中',
  withdrawn: '已提现',
  frozen: '已冻结',
  invalid: '已作废'
};

function money(v: unknown) {
  return `¥${Number(v || 0).toFixed(2)}`;
}

export default function AdminAgentWorkspace({ mode }: { mode: WorkspaceMode }) {
  const [currentUser] = useState(getCurrentUser());
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [campaigns, setCampaigns] = useState<Record<string, unknown>[]>([]);
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [keyword, setKeyword] = useState('');
  const [form, setForm] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const operatorId = currentUser?.id || 'admin1';

  const load = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      if (mode === 'rewards') {
        const [records, cams] = await Promise.all([
          request<unknown[]>('/api/admin/invite-reward-records', { auth: false }),
          request<unknown[]>('/api/admin/invite-reward-campaigns', { auth: false })
        ]);
        setItems((records || []) as Record<string, unknown>[]);
        setCampaigns((cams || []) as Record<string, unknown>[]);
        setReport(null);
        setLoading(false);
        return;
      }
      let url = '';
      if (mode === 'withdrawals') url = `/api/admin/agent-withdrawals${status ? `?status=${status}` : ''}`;
      if (mode === 'rules') url = '/api/admin/agent-commission-rules';
      if (mode === 'commissions') url = `/api/admin/agent-commissions${status ? `?status=${status}` : ''}`;
      if (mode === 'logs') url = '/api/admin/agent-audit-logs';
      if (mode === 'reports') url = '/api/admin/agent-reports';
      if (mode === 'tree') url = keyword ? `/api/admin/agent-tree?keyword=${encodeURIComponent(keyword)}` : '';
      if (!url) {
        setItems([]); setReport(null); setLoading(false); return;
      }
      const data = await request<unknown>(url, { auth: false });
      if (mode === 'reports' || mode === 'tree') {
        setReport(data as Record<string, unknown> || null);
      } else {
        setItems(Array.isArray(data) ? (data as Record<string, unknown>[]) : []);
      }
      setCampaigns([]);
    } catch {
      setMessage('加载失败，请稍后重试');
    }
    setLoading(false);
  }, [keyword, mode, status]);

  useEffect(() => { load(); }, [load]);

  const pullRefresh = async () => {
    if (mode !== 'tree') return;
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const reviewWithdrawal = async (id: string, approved: boolean) => {
    try {
      await request(`/api/admin/agent-withdrawals/${encodeURIComponent(id)}/review`, {
        method: 'PUT',
        data: { approved, auditorId: operatorId, remark: approved ? '后台审核通过' : '后台审核拒绝' },
        auth: false
      });
      Taro.showToast({ title: approved ? '已通过提现' : '已拒绝提现', icon: 'success' });
      load();
    } catch { Taro.showToast({ title: '操作失败', icon: 'none' }); }
  };

  const createRule = async () => {
    try {
      await request('/api/admin/agent-commission-rules', {
        method: 'POST',
        data: {
          operatorId,
          name: form.name || '后台配置分润规则',
          platformFeeRate: Number(form.platformFeeRate || 5) / 100,
          channelPoolRate: Number(form.channelPoolRate || 20) / 100,
          directRate: Number(form.directRate || 70) / 100,
          upstreamRate: Number(form.upstreamRate || 30) / 100,
          minCommissionAmount: Number(form.minCommissionAmount || 0.01),
          maxDepth: Number(form.maxDepth || 20),
          settleDelayDays: Number(form.settleDelayDays || 3)
        },
        auth: false
      });
      setForm({});
      Taro.showToast({ title: '规则已保存', icon: 'success' });
      load();
    } catch { Taro.showToast({ title: '保存失败', icon: 'none' }); }
  };

  const updateCommission = async (id: string, nextStatus: string) => {
    const reason = form[`reason_${id}`] || (nextStatus === 'invalid' ? '后台作废佣金' : nextStatus === 'frozen' ? '后台冻结佣金' : '后台解冻佣金');
    try {
      await request(`/api/admin/agent-commissions/${encodeURIComponent(id)}/status`, {
        method: 'PUT',
        data: { status: nextStatus, operatorId, reason },
        auth: false
      });
      Taro.showToast({ title: '操作成功', icon: 'success' });
      load();
    } catch { Taro.showToast({ title: '操作失败', icon: 'none' }); }
  };

  const adjustRelation = async () => {
    if (!(report as Record<string, unknown>)?.['user']) return;
    const user = (report as Record<string, { id?: string }>)['user'];
    if (!user?.id) return;
    try {
      const res = await request<{ success?: boolean; message?: string }>(`/api/admin/agent-relations/${encodeURIComponent(user.id)}`, {
        method: 'PUT',
        data: { parentUserId: form.parentUserId || '', reason: form.reason || '后台调整归属', operatorId },
        auth: false
      });
      if (res?.success === false) {
        Taro.showToast({ title: res.message || '调整失败', icon: 'none' });
        return;
      }
      setForm({});
      Taro.showToast({ title: '调整成功', icon: 'success' });
      load();
    } catch { Taro.showToast({ title: '调整失败', icon: 'none' }); }
  };

  const createRewardCampaign = async () => {
    try {
      await request('/api/admin/invite-reward-campaigns', {
        method: 'POST',
        data: {
          operatorId,
          name: form.name || '邀请注册奖励台账',
          rewardType: form.rewardType || 'ledger',
          rewardAmount: Number(form.rewardAmount || 0),
          rewardDescription: form.rewardDescription || '记录邀请奖励',
          totalBudget: Number(form.totalBudget || 0),
          status: 'active'
        },
        auth: false
      });
      setForm({});
      Taro.showToast({ title: '活动已创建', icon: 'success' });
      load();
    } catch { Taro.showToast({ title: '创建失败', icon: 'none' }); }
  };

  const chips = STATUS_CHIPS[mode] || [];
  const treeUser = (report as Record<string, Record<string, unknown>>)?.['user'];
  const treeUpstream = (report as Record<string, unknown[]>)?.['upstream'] || [];
  const treeDirectMembers = (report as Record<string, unknown[]>)?.['directMembers'] || [];
  const treeNodes = (report as Record<string, unknown[]>)?.['tree'] || [];
  const reportData = report as Record<string, number> | null;

  return (
    <View className='wsp-page'>
      {/* Header */}
      <View className={`wsp-header ${mode === 'tree' ? 'wsp-header--plain' : ''}`}>
        {mode !== 'tree' && (
          <View className='wsp-header__back' onClick={() => Taro.navigateBack().catch(() => Taro.navigateTo({ url: '/pages/admin/index' }))}>
            <Text>‹</Text>
          </View>
        )}
        <Text className='wsp-header__title'>{TITLES[mode]}</Text>
        {mode !== 'tree' && (
          <View className='wsp-header__refresh' onClick={load}>
            <Text>↻</Text>
          </View>
        )}
      </View>

      {/* Status chips */}
      {chips.length > 0 && (
        <ScrollView scrollX className='wsp-chips'>
          {chips.map(s => (
            <View
              key={s || 'all'}
              className={`wsp-chip ${status === s ? 'wsp-chip--active' : ''}`}
              onClick={() => setStatus(s)}
            >
              <Text>{STATUS_LABEL[s] || s || '全部'}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      <ScrollView
        scrollY
        className='wsp-scroll'
        refresherEnabled={mode === 'tree'}
        refresherTriggered={mode === 'tree' ? refreshing : false}
        onRefresherRefresh={pullRefresh}
      >
        {message && (
          <View className='wsp-error'><Text>{message}</Text></View>
        )}

        {/* Rules Form */}
        {mode === 'rules' && (
          <View className='wsp-form-card'>
            <Text className='wsp-form-card__title'>新增分润规则</Text>
            <Input className='wsp-input' placeholder='规则名称' value={form.name || ''} onInput={e => setForm({ ...form, name: e.detail.value })} />
            <View className='wsp-input-grid'>
              <Input className='wsp-input' placeholder='服务费% 默认5' value={form.platformFeeRate || ''} onInput={e => setForm({ ...form, platformFeeRate: e.detail.value })} type='number' />
              <Input className='wsp-input' placeholder='渠道池% 默认20' value={form.channelPoolRate || ''} onInput={e => setForm({ ...form, channelPoolRate: e.detail.value })} type='number' />
              <Input className='wsp-input' placeholder='直接层% 默认70' value={form.directRate || ''} onInput={e => setForm({ ...form, directRate: e.detail.value })} type='number' />
              <Input className='wsp-input' placeholder='上级递归% 默认30' value={form.upstreamRate || ''} onInput={e => setForm({ ...form, upstreamRate: e.detail.value })} type='number' />
              <Input className='wsp-input' placeholder='最大层级 默认20' value={form.maxDepth || ''} onInput={e => setForm({ ...form, maxDepth: e.detail.value })} type='number' />
              <Input className='wsp-input' placeholder='T+天数 默认3' value={form.settleDelayDays || ''} onInput={e => setForm({ ...form, settleDelayDays: e.detail.value })} type='number' />
            </View>
            <View className='wsp-btn wsp-btn--primary' onClick={createRule}><Text>保存并启用</Text></View>
          </View>
        )}

        {/* Tree Search */}
        {mode === 'tree' && (
          <View className='wsp-form-card'>
            <View className='wsp-search-row'>
              <Input className='wsp-input wsp-input--flex wsp-input--search' placeholder='搜索手机号/昵称/用户ID/邀请码' value={keyword} onInput={e => setKeyword(e.detail.value)} onConfirm={load} />
              <View className='wsp-search-btn' onClick={load}><Text>🔍</Text></View>
            </View>
            {treeUser && (
              <>
                <Input className='wsp-input' placeholder='新的上级用户ID；留空则解除归属' value={form.parentUserId || ''} onInput={e => setForm({ ...form, parentUserId: e.detail.value })} />
                <Input className='wsp-input' placeholder='调整原因' value={form.reason || ''} onInput={e => setForm({ ...form, reason: e.detail.value })} />
                <View className='wsp-btn wsp-btn--amber' onClick={adjustRelation}><Text>调整归属</Text></View>
              </>
            )}
          </View>
        )}

        {/* Rewards Form */}
        {mode === 'rewards' && (
          <View className='wsp-form-card'>
            <Text className='wsp-form-card__title'>新增奖励活动</Text>
            <Input className='wsp-input' placeholder='奖励活动名称' value={form.name || ''} onInput={e => setForm({ ...form, name: e.detail.value })} />
            <Input className='wsp-input' placeholder='奖励金额，仅台账展示' value={form.rewardAmount || ''} onInput={e => setForm({ ...form, rewardAmount: e.detail.value })} type='number' />
            <Input className='wsp-input' placeholder='奖励说明' value={form.rewardDescription || ''} onInput={e => setForm({ ...form, rewardDescription: e.detail.value })} />
            <View className='wsp-btn wsp-btn--primary' onClick={createRewardCampaign}><Text>新增奖励活动</Text></View>
          </View>
        )}

        {/* Reports */}
        {mode === 'reports' && reportData && (
          <View className='wsp-report-grid'>
            {[
              ['平台服务费', reportData['platformFee']],
              ['渠道分润池', reportData['channelPool']],
              ['预到账', reportData['preSettled']],
              ['可提现', reportData['settleable']],
              ['提现中', reportData['withdrawApplying']],
              ['已提现', reportData['withdrawn']],
              ['已作废', reportData['invalid']],
              ['已冻结', reportData['frozen']]
            ].map(([label, value]) => (
              <View key={label as string} className='wsp-report-card'>
                <Text className='wsp-report-card__label'>{label as string}</Text>
                <Text className='wsp-report-card__value'>{money(value)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Tree Result */}
        {mode === 'tree' && treeUser && (
          <View className='wsp-card'>
            <View className='wsp-card__row'>
              <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>🌐</Text></View>
              <View className='wsp-card__info'>
                <Text className='wsp-card__title'>{String((treeUser as Record<string, unknown>)['name'] || (treeUser as Record<string, unknown>)['id'])}</Text>
                <Text className='wsp-card__meta'>上级 {treeUpstream.length} 人 · 直属 {treeDirectMembers.length} 人</Text>
                <Text className='wsp-card__detail'>邀请码：{String((treeUser as Record<string, unknown>)['shareCode'] || '-')}</Text>
                <Text className='wsp-card__detail'>上级链：{treeUpstream.length > 0 ? (treeUpstream as Record<string, unknown>[]).map(u => String(u['name'] || u['id'])).join(' → ') : '无'}</Text>
                <Text className='wsp-card__detail'>直属：{treeDirectMembers.length > 0 ? (treeDirectMembers as Record<string, unknown>[]).map(u => String(u['name'] || u['id'])).join('、') : '无'}</Text>
                {(treeNodes as Record<string, unknown>[]).length > 0 && (
                  <View className='wsp-tree-box'>
                    <Text className='wsp-tree-box__title'>全部下级树</Text>
                    <TreeNodeList nodes={treeNodes as Record<string, unknown>[]} />
                  </View>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Loading skeletons */}
        {loading ? (
          <View className='wsp-skeletons'>
            {[1, 2, 3].map(i => <View key={i} className='wsp-skeleton' />)}
          </View>
        ) : (
          <View className='wsp-list'>
            {/* Withdrawals */}
            {mode === 'withdrawals' && items.map(item => (
              <View key={String(item['id'])} className='wsp-card'>
                <View className='wsp-card__row'>
                  <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>⏳</Text></View>
                  <View className='wsp-card__info'>
                    <Text className='wsp-card__title'>{String(item['userName'] || item['userId'])} · {money(item['amount'])}</Text>
                    <Text className='wsp-card__meta'>{String(item['status'])} · {String(item['commissionCount'] || 0)} 笔佣金</Text>
                    <Text className='wsp-card__detail'>收款：{String(item['payMethod'] || 'wallet')} {String(item['payAccount'] || '')}</Text>
                    {item['status'] === 'pending' && (
                      <View className='wsp-action-row wsp-action-row--2'>
                        <View className='wsp-act wsp-act--green' onClick={() => reviewWithdrawal(String(item['id']), true)}><Text>✓ 通过</Text></View>
                        <View className='wsp-act wsp-act--red' onClick={() => reviewWithdrawal(String(item['id']), false)}><Text>✕ 拒绝</Text></View>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            ))}

            {/* Rules */}
            {mode === 'rules' && items.map(item => (
              <View key={String(item['id'])} className='wsp-card'>
                <View className='wsp-card__row'>
                  <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>📄</Text></View>
                  <View className='wsp-card__info'>
                    <Text className='wsp-card__title'>{String(item['name'])}</Text>
                    <Text className='wsp-card__meta'>{item['isActive'] ? '生效中' : '已停用'} · T+{String(item['settleDelayDays'] || 3)}</Text>
                    <Text className='wsp-card__detail'>服务费 {Number(item['platformFeeRate'] || 0) * 100}% · 渠道池 {Number(item['channelPoolRate'] || 0) * 100}% · 逐层 {Number(item['directRate'] || 0) * 100}% / {Number(item['upstreamRate'] || 0) * 100}%</Text>
                  </View>
                </View>
              </View>
            ))}

            {/* Commissions */}
            {mode === 'commissions' && items.map(item => (
              <View key={String(item['id'])} className='wsp-card'>
                <View className='wsp-card__row'>
                  <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>🚨</Text></View>
                  <View className='wsp-card__info'>
                    <Text className='wsp-card__title'>{String(item['beneficiaryName'] || item['beneficiaryUserId'])} · {money(item['commissionAmount'])}</Text>
                    <Text className='wsp-card__meta'>{String(item['status'])} · 第 {String(item['relationLevel'])} 层</Text>
                    <Input
                      className='wsp-input wsp-input--sm'
                      placeholder='冻结/作废原因'
                      value={form[`reason_${item['id']}`] || ''}
                      onInput={e => setForm({ ...form, [`reason_${item['id']}`]: e.detail.value })}
                    />
                    <View className='wsp-action-row wsp-action-row--3'>
                      <View className='wsp-act wsp-act--amber' onClick={() => updateCommission(String(item['id']), 'frozen')}><Text>冻结</Text></View>
                      <View className='wsp-act wsp-act--green' onClick={() => updateCommission(String(item['id']), 'settleable')}><Text>解冻</Text></View>
                      <View className='wsp-act wsp-act--red' onClick={() => updateCommission(String(item['id']), 'invalid')}><Text>作废</Text></View>
                    </View>
                  </View>
                </View>
              </View>
            ))}

            {/* Rewards - Campaigns */}
            {mode === 'rewards' && campaigns.map(item => (
              <View key={String(item['id'])} className='wsp-card'>
                <View className='wsp-card__row'>
                  <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>🎁</Text></View>
                  <View className='wsp-card__info'>
                    <Text className='wsp-card__title'>{String(item['name'])}</Text>
                    <Text className='wsp-card__meta'>{String(item['status'])} · {String(item['rewardType'] || 'ledger')}</Text>
                    <Text className='wsp-card__detail'>预算 {money(item['totalBudget'])} · 奖励 {money(item['rewardAmount'])}</Text>
                  </View>
                </View>
              </View>
            ))}

            {/* Rewards - Records */}
            {mode === 'rewards' && items.map(item => (
              <View key={String(item['id'])} className='wsp-card'>
                <View className='wsp-card__row'>
                  <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>🎯</Text></View>
                  <View className='wsp-card__info'>
                    <Text className='wsp-card__title'>{String(item['inviterName'] || item['inviterUserId'])} 邀请 {String(item['inviteeName'] || item['inviteeUserId'])}</Text>
                    <Text className='wsp-card__meta'>{String(item['status'])} · {String(item['campaignName'] || item['campaignId'])}</Text>
                    <Text className='wsp-card__detail'>{money(item['rewardAmount'])}</Text>
                  </View>
                </View>
              </View>
            ))}

            {/* Logs */}
            {mode === 'logs' && items.map(item => (
              <View key={String(item['id'])} className='wsp-card'>
                <View className='wsp-card__row'>
                  <View className='wsp-card__icon-wrap'><Text className='wsp-card__icon'>📝</Text></View>
                  <View className='wsp-card__info'>
                    <Text className='wsp-card__title'>{String(item['action'])}</Text>
                    <Text className='wsp-card__meta'>{String(item['beforeStatus'] || '-')} → {String(item['afterStatus'] || '-')}</Text>
                    <Text className='wsp-card__detail'>{String(item['detail'] || '无备注')}</Text>
                  </View>
                </View>
              </View>
            ))}

            {/* Empty */}
            {!['reports', 'tree'].includes(mode) && items.length === 0 && campaigns.length === 0 && !loading && (
              <View className='wsp-empty'>
                <Text className='wsp-empty__icon'>⏳</Text>
                <Text className='wsp-empty__text'>暂无数据</Text>
              </View>
            )}
          </View>
        )}
        <View className='wsp-spacer' />
      </ScrollView>
    </View>
  );
}

function TreeNodeList({ nodes, depth = 0 }: { nodes: Record<string, unknown>[]; depth?: number }) {
  if (!nodes?.length) return <Text className='wsp-tree-empty'>暂无下级</Text>;
  return (
    <View>
      {nodes.map(node => (
        <View key={String(node['id'])} className='wsp-tree-node' style={{ paddingLeft: `${Math.min(depth, 6) * 20}rpx` }}>
          <View className='wsp-tree-node__row'>
            <Text className='wsp-tree-node__name'>{String(node['name'] || node['id'])}</Text>
            <Text className='wsp-tree-node__depth'>第 {String(node['depth'] || depth + 1)} 层</Text>
          </View>
          {Array.isArray(node['children']) && node['children'].length > 0 && (
            <TreeNodeList nodes={node['children'] as Record<string, unknown>[]} depth={depth + 1} />
          )}
        </View>
      ))}
    </View>
  );
}
