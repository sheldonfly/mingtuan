import { useEffect, useMemo, useState } from 'react';
import Taro, { useRouter } from '@tarojs/taro';
import { Button, Image, Input, ScrollView, Text, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { tasks as mockTasks, type MiniTask } from '@/lib/mock';
import { getCurrentUser } from '@/lib/storage';
import { normalizeTask, normalizeTaskResponse, normalizeTaskStatus } from '@/lib/task-utils';
import { resolveImage } from '@/lib/image-resolver';
import type { NormalizedTask, ShareRule, TaskApplication } from '@/lib/types';
import './index.scss';

// 与 Next.js task-detail 同色序
const BAR_COLORS = [
  '#38bdf8', '#a78bfa', '#fbbf24', '#34d399', '#fb7185',
  '#2dd4bf', '#fb923c', '#f472b6', '#22d3ee', '#a3e635'
];

const ROLE_CARD_TONES = [
  'sky', 'violet', 'amber', 'emerald', 'rose', 'teal', 'orange', 'pink'
];

const STATUS_CONFIG: Record<string, { label: string; tone: string }> = {
  recruiting: { label: '招募中', tone: 'emerald' },
  finished: { label: '已结束', tone: 'gray' }
};

function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length < 7) return phone;
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
}

function normalizeApplications(data: unknown): TaskApplication[] {
  if (Array.isArray(data)) return data as TaskApplication[];
  const wrapped = data as
    | { applications?: TaskApplication[]; records?: TaskApplication[]; list?: TaskApplication[]; data?: TaskApplication[] }
    | null;
  return wrapped?.applications || wrapped?.records || wrapped?.list || wrapped?.data || [];
}

function mockTaskById(id: string): NormalizedTask | null {
  const found = mockTasks.find((t: MiniTask) => t.id === id);
  if (!found) return null;
  return normalizeTask({
    id: found.id,
    userId: found.userId,
    name: found.title,
    content: found.desc,
    amount: found.amount,
    status: found.status,
    category: found.category,
    publisherName: found.publisher,
    contactName: found.contactName,
    contactPhone: found.contactPhone,
    publisherAvatar: found.publisherAvatar,
    images: found.images || [],
    shareRules: found.shareRules || []
  });
}

function previewTaskImages(images: string[], index: number) {
  const urls = images.map(resolveImage).filter(Boolean);
  if (urls.length === 0) return;
  Taro.previewImage({
    current: urls[Math.max(0, Math.min(index, urls.length - 1))],
    urls
  }).catch(() => undefined);
}

function ruleRecruitCount(rule: ShareRule) {
  return Math.max(1, Number(rule.recruitCount ?? rule.recruit_count ?? 1) || 1);
}

function approvedCountByRole(applications: TaskApplication[], role: string) {
  return applications.filter((app) =>
    app.role === role && (app.status === 'approved' || app.status === '已通过')
  ).length;
}

function roleUnitAmount(taskAmount: number, rule: ShareRule) {
  return ((taskAmount * Number(rule.percentage || 0)) / 100 / ruleRecruitCount(rule)).toFixed(2);
}

export default function TaskDetailPage() {
  const router = useRouter();
  const id = router.params.id || '';
  const [user] = useState(getCurrentUser());

  const [task, setTask] = useState<NormalizedTask | null>(null);
  const [applications, setApplications] = useState<TaskApplication[]>([]);
  const [loading, setLoading] = useState(true);

  // 申请 modal
  const [showApply, setShowApply] = useState(false);
  const [applyStep, setApplyStep] = useState<'select' | 'form' | 'success'>('select');
  const [selectedRole, setSelectedRole] = useState<ShareRule | null>(null);
  const [applyName, setApplyName] = useState(user?.name || user?.nickname || '');
  const [applyPhone, setApplyPhone] = useState(user?.phone || '');
  const [applyError, setApplyError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 分享 modal
  const [showShare, setShowShare] = useState(false);
  const [shareCode, setShareCode] = useState(user?.shareCode || '');
  const [copied, setCopied] = useState(false);

  async function loadTask() {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const viewer = user?.id ? `?viewerId=${encodeURIComponent(user.id)}` : '';
      const data = await request<unknown>(`/api/tasks/${encodeURIComponent(id)}${viewer}`, { auth: false });
      setTask(normalizeTaskResponse(data) || mockTaskById(id));
    } catch {
      setTask(mockTaskById(id));
    } finally {
      setLoading(false);
    }
  }

  async function loadApplications() {
    if (!id) return;
    try {
      const data = await request<unknown>(`/api/tasks/${encodeURIComponent(id)}/applications`, { auth: false });
      setApplications(normalizeApplications(data));
    } catch {
      setApplications([]);
    }
  }

  useEffect(() => {
    void loadTask();
    void loadApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const myApplications = useMemo(() => {
    if (!user?.id) return [];
    return applications.filter((app) => String(app.userId) === String(user.id));
  }, [applications, user?.id]);

  const appliedRoles = useMemo(() => new Set(myApplications.map((a) => a.role)), [myApplications]);
  const hasApproved = myApplications.some((a) => a.status === 'approved' || a.status === '已通过');
  const isOwnTask = !!task && !!user?.id && String(task.userId) === String(user.id);
  const canViewContact = isOwnTask || hasApproved;
  const totalPct = task?.shareRules.reduce((s, r) => s + Number(r.percentage || 0), 0) || 0;
  const allRolesFull = useMemo(() => {
    if (!task?.shareRules.length) return false;
    return task.shareRules.every((rule) => approvedCountByRole(applications, rule.role) >= ruleRecruitCount(rule));
  }, [applications, task?.shareRules]);

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/index/index' }));
  };

  const openApply = () => {
    if (!user?.id) {
      Taro.showToast({ title: '请先登录后再申请接单', icon: 'none' });
      setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 500);
      return;
    }
    if (isOwnTask) return;
    if (allRolesFull) {
      Taro.showToast({ title: '该任务招募人数已满', icon: 'none' });
      return;
    }
    setApplyStep('select');
    setSelectedRole(null);
    setApplyName(user.name || user.nickname || '');
    setApplyPhone(user.phone || '');
    setApplyError('');
    setShowApply(true);
  };

  const handleSelectRole = (rule: ShareRule) => {
    if (approvedCountByRole(applications, rule.role) >= ruleRecruitCount(rule)) {
      Taro.showToast({ title: '该角色招募人数已满', icon: 'none' });
      return;
    }
    setSelectedRole(rule);
    setApplyStep('form');
    setApplyError('');
  };

  const submitApplication = async () => {
    if (!task || !selectedRole) return;
    if (!applyName.trim()) {
      setApplyError('请输入您的姓名');
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(applyPhone.trim())) {
      setApplyError('请输入正确的手机号码');
      return;
    }
    setSubmitting(true);
    try {
      if (approvedCountByRole(applications, selectedRole.role) >= ruleRecruitCount(selectedRole)) {
        throw new Error('该角色招募人数已满，无法继续申请');
      }
      await request(`/api/tasks/${encodeURIComponent(task.id)}/applications`, {
        method: 'POST',
        data: {
          userId: user?.id,
          role: selectedRole.role,
          roleIcon: selectedRole.icon || selectedRole.role.slice(0, 1),
          rolePercentage: Number(selectedRole.percentage || 0),
          roleRecruitCount: ruleRecruitCount(selectedRole),
          applicantName: applyName.trim(),
          applicantPhone: applyPhone.trim()
        }
      });
      setApplyStep('success');
      await loadApplications();
      setTimeout(() => setShowApply(false), 1800);
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : '申请提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const goManageCompletion = () => {
    Taro.navigateTo({ url: '/pages/task-manage/index?mode=executing' });
  };

  const openShare = async () => {
    if (!shareCode && user?.id) {
      try {
        const r = await request<{ shareCode?: string }>(
          `/api/referral/code?userId=${encodeURIComponent(user.id)}`,
          { auth: false }
        );
        if (r?.shareCode) setShareCode(r.shareCode);
      } catch {
        // ignore
      }
    }
    setShowShare(true);
    setCopied(false);
  };

  const shareLink = task
    ? shareCode
      ? `https://mingtuan.com/task/${task.id}?ref=${shareCode}`
      : `https://mingtuan.com/task/${task.id}`
    : '';

  const handleCopyLink = () => {
    if (!shareLink) return;
    Taro.setClipboardData({ data: shareLink })
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  if (loading || !task) {
    return (
      <View className="td-page">
        <View className="td-loading">
          <Text>📋</Text>
          <Text className="td-loading__text">{loading ? '加载中…' : '未找到任务信息'}</Text>
        </View>
      </View>
    );
  }

  const taskStatus = normalizeTaskStatus(task.status);
  const statusCfg = STATUS_CONFIG[taskStatus] || STATUS_CONFIG.recruiting;
  const phaseText = taskStatus === 'finished' ? '已结束' : '招募中';
  const canApplyTask = taskStatus === 'recruiting' && !isOwnTask && !hasApproved && !allRolesFull;
  const publisherAvatar = task.publisherAvatar || (isOwnTask ? user?.avatar || '' : '');
  const publisherInitial = (task.publisherName || task.contactName || '鸣').slice(0, 1);

  return (
    <View className="td-page">
      <ScrollView scrollY className="td-scroll">
        {/* Hero 卡 */}
        <View className="td-hero">
          <View className="td-hero__top">
            <View className="td-hero__top-l">
              {publisherAvatar ? (
                <Image className="td-hero__avatar-img" src={publisherAvatar} mode="aspectFill" />
              ) : (
                <View className="td-hero__avatar">
                  <Text>{publisherInitial}</Text>
                </View>
              )}
              <View className="td-hero__tags">
                <Text className="td-tag td-tag--violet">悬赏任务</Text>
                <View className={`td-tag td-tag--${statusCfg.tone}`}>
                  <View className={`td-tag__dot td-tag__dot--${statusCfg.tone}`} />
                  <Text>{statusCfg.label}</Text>
                </View>
              </View>
            </View>
            <View className="td-hero__share-btn" onClick={openShare}>
              <Text className="td-hero__share-icon">↗</Text>
              <Text className="td-hero__share-text">分享</Text>
            </View>
          </View>

          <Text className="td-hero__title">{task.title}</Text>

          <View className="td-hero__meta">
            <Text className="td-hero__meta-item">⏱ {task.createdAt} 发布</Text>
            <Text className="td-hero__meta-item">
              {phaseText}
            </Text>
          </View>

          {myApplications.length > 0 && (
            <View className="td-hero__apps">
              <Text className="td-hero__apps-label">我的申请：</Text>
              <View className="td-hero__apps-list">
                {myApplications.map((app) => {
                  const tone =
                    app.status === 'approved' || app.status === '已通过'
                      ? 'emerald'
                      : app.status === 'rejected' || app.status === '已拒绝'
                      ? 'red'
                      : 'amber';
                  const suffix =
                    tone === 'emerald' ? ' · 已通过' : tone === 'red' ? ' · 已拒绝' : ' · 审核中';
                  return (
                    <View key={app.id || app.role} className={`td-app-pill td-app-pill--${tone}`}>
                      <Text>{app.roleIcon || ''}</Text>
                      <Text>
                        {app.role}
                        {suffix}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* 紫色赏金条幅 */}
        <View className="td-reward">
          <View className="td-reward__deco" />
          <View className="td-reward__head">
            <Text className="td-reward__icon">¥</Text>
            <Text className="td-reward__label">任务赏金</Text>
          </View>
          <View className="td-reward__amount-row">
            <Text className="td-reward__yuan-l">¥</Text>
            <Text className="td-reward__amount">{Number(task.amount).toLocaleString()}</Text>
            <Text className="td-reward__yuan-r">元</Text>
          </View>
          {totalPct < 100 && (
            <Text className="td-reward__hint">发布者保留 {100 - totalPct}% 收益</Text>
          )}
        </View>

        {/* 任务内容 */}
        <View className="td-card">
          <Text className="td-section-title">📝 任务内容</Text>
          <Text className="td-content">{task.content}</Text>
        </View>

        {/* 任务图片 */}
        {task.images.length > 0 && (
          <View className="td-card">
            <View className="td-section-row">
              <Text className="td-section-title">🖼️ 任务图片</Text>
              <Text className="td-section-meta">({task.images.length})</Text>
            </View>
            <View className="td-image-grid">
              {task.images.map((img, idx) => (
                <View
                  className="td-image-item"
                  key={`${img}-${idx}`}
                  onClick={() => previewTaskImages(task.images, idx)}
                >
                  <Image className="td-image-img" src={resolveImage(img)} mode="aspectFill" />
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 分账规则 */}
        <View className="td-card">
          <View className="td-section-row">
            <Text className="td-section-title">% 分账规则</Text>
            <Text className="td-section-meta">
              已分配 {totalPct}%{totalPct < 100 ? ` · 剩余 ${100 - totalPct}%` : ''}
            </Text>
          </View>

          <View className="td-rules">
            {task.shareRules.map((rule, idx) => {
              const recruitCount = ruleRecruitCount(rule);
              const approvedCount = approvedCountByRole(applications, rule.role);
              const amount = roleUnitAmount(task.amount, rule);
              const isApplied = appliedRoles.has(rule.role);
              return (
                <View
                  className={`td-rule ${isApplied ? 'td-rule--applied' : ''}`}
                  key={`${rule.role}-${idx}`}
                >
                  <Text className="td-rule__icon">{rule.icon || rule.role.slice(0, 1)}</Text>
                  <View className="td-rule__main">
                    <View className="td-rule__name-row">
                      <Text className="td-rule__name">{rule.role}</Text>
                      {isApplied && <Text className="td-rule__applied">已申请</Text>}
                    </View>
                    <View className="td-rule__sub">
                      <Text
                        className="td-rule__pct"
                        style={`background:${BAR_COLORS[idx % BAR_COLORS.length]};`}
                      >
                        {rule.percentage}%
                      </Text>
                      <Text className="td-rule__amount">单价 ¥{amount}</Text>
                      <Text className="td-rule__count">招募 {approvedCount}/{recruitCount}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Bar */}
          {task.shareRules.length > 0 && (
            <View className="td-bar-block">
              <View className="td-bar">
                {task.shareRules.map((rule, idx) => (
                  <View
                    key={`${rule.role}-bar-${idx}`}
                    className="td-bar__seg"
                    style={`width:${rule.percentage}%;background:${BAR_COLORS[idx % BAR_COLORS.length]};`}
                  />
                ))}
                {totalPct < 100 && (
                  <View
                    className="td-bar__rest"
                    style={`width:${100 - totalPct}%;`}
                  />
                )}
              </View>
              <View className="td-bar-legend">
                {task.shareRules.map((rule, idx) => (
                  <View className="td-bar-legend__item" key={`${rule.role}-legend-${idx}`}>
                    <View
                      className="td-bar-legend__dot"
                      style={`background:${BAR_COLORS[idx % BAR_COLORS.length]};`}
                    />
                    <Text>
                      {rule.role} {rule.percentage}%
                    </Text>
                  </View>
                ))}
                {totalPct < 100 && (
                  <View className="td-bar-legend__item td-bar-legend__item--muted">
                    <View className="td-bar-legend__dot td-bar-legend__dot--gray" />
                    <Text>发布者 {100 - totalPct}%</Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>

        {/* 联系人 */}
        <View className="td-card">
          <Text className="td-section-title">👤 发布者信息</Text>
          <View className="td-contact-list">
            <View className="td-contact-row">
              <Text className="td-contact-icon">👤</Text>
              <Text className="td-contact-label">联系人</Text>
              <Text className="td-contact-value">{task.contactName || task.publisherName}</Text>
            </View>
            {task.contactPhone && (
              <View className="td-contact-row">
                <Text className={`td-contact-icon ${canViewContact ? 'is-emerald' : 'is-mute'}`}>📞</Text>
                <Text className="td-contact-label">电话</Text>
                {canViewContact ? (
                  <>
                    <Text className="td-contact-value">{task.contactPhone}</Text>
                    <Text className="td-contact-tag">
                      {isOwnTask ? '发布者可见' : '审核通过可见'}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text className="td-contact-value td-contact-value--mute">
                      {maskPhone(task.contactPhone)}
                    </Text>
                    <Text className="td-contact-lock">🔒</Text>
                  </>
                )}
              </View>
            )}
            {!canViewContact && (
              <View className="td-contact-tip">
                <Text className="td-contact-tip__icon">👁</Text>
                <Text>审核通过后才能查看发布者完整联系方式</Text>
              </View>
            )}
          </View>
        </View>

        {/* 安全提示 */}
        <View className="td-safety">
          <Text className="td-safety__icon">🛡</Text>
          <View className="td-safety__main">
            <Text className="td-safety__title">安全提示</Text>
            <Text className="td-safety__text">
              请通过平台内沟通完成交易，不要脱离平台私下转账。如遇可疑行为，请及时举报。
            </Text>
          </View>
        </View>

        <View className="td-bottom-spacer" />
      </ScrollView>

      {/* 底部 CTA */}
      <View className="td-footer">
        {taskStatus === 'recruiting' && isOwnTask ? (
          <View className="td-footer__btn td-footer__btn--mute">
            <Text>📋 自己发布的任务</Text>
          </View>
        ) : canApplyTask ? (
          <View className="td-footer__btn td-footer__btn--cta" onClick={openApply}>
            <Text>👥 申请接单 ›</Text>
          </View>
        ) : taskStatus === 'finished' ? (
          <View className="td-footer__btn td-footer__btn--mute">
            <Text>✓ 任务已结束</Text>
          </View>
        ) : hasApproved ? (
          <View
            className="td-footer__btn td-footer__btn--ok"
            onClick={goManageCompletion}
          >
            <Text>已通过审核 · 上传完成凭证</Text>
          </View>
        ) : taskStatus === 'recruiting' && allRolesFull ? (
          <View className="td-footer__btn td-footer__btn--mute">
            <Text>✓ 招募人数已满</Text>
          </View>
        ) : (
          <View className="td-footer__btn td-footer__btn--mute">
            <Text>✓ 任务已结束</Text>
          </View>
        )}
      </View>

      {/* ===== 申请 Modal ===== */}
      {showApply && (
        <View
          className="td-modal"
          onClick={() => {
            setShowApply(false);
            setApplyStep('select');
          }}
        >
          <View
            className="td-modal__sheet"
            catchMove
            onClick={(e) => e.stopPropagation()}
          >
            {applyStep === 'select' && (
              <View className="td-modal__inner">
                <View className="td-modal__head">
                  <Text className="td-modal__title">选择分账角色</Text>
                  <View
                    className="td-modal__close"
                    onClick={() => setShowApply(false)}
                  >
                    <Text>×</Text>
                  </View>
                </View>
                <Text className="td-modal__desc">请选择您要申请的分账角色，审核通过后即可参与</Text>
                <ScrollView scrollY className="td-modal__role-scroll">
                  <View className="td-modal__roles">
                    {task.shareRules.map((rule, idx) => {
                      const recruitCount = ruleRecruitCount(rule);
                      const approvedCount = approvedCountByRole(applications, rule.role);
                      const amount = roleUnitAmount(task.amount, rule);
                      const isApplied = appliedRoles.has(rule.role);
                      const isFull = approvedCount >= recruitCount;
                      const tone = ROLE_CARD_TONES[idx % ROLE_CARD_TONES.length];
                      return (
                        <View
                          key={`${rule.role}-r-${idx}`}
                          className={`td-role-card td-role-card--${tone} ${
                            isApplied ? 'td-role-card--applied' : ''
                          } ${isFull ? 'td-role-card--full' : ''
                          }`}
                          onClick={() => !isApplied && !isFull && handleSelectRole(rule)}
                        >
                          <Text className="td-role-card__icon">{rule.icon}</Text>
                          <View className="td-role-card__main">
                            <View className="td-role-card__name-row">
                              <Text className="td-role-card__name">{rule.role}</Text>
                              {isApplied && (
                                <Text className="td-role-card__badge">已申请</Text>
                              )}
                              {!isApplied && isFull && (
                                <Text className="td-role-card__badge td-role-card__badge--full">已满</Text>
                              )}
                            </View>
                            <View className="td-role-card__sub">
                              <Text className="td-role-card__sub-label">单价</Text>
                              <Text className="td-role-card__sub-pct">{rule.percentage}%</Text>
                              <Text className="td-role-card__sub-dot">·</Text>
                              <Text className="td-role-card__sub-amount">¥{amount}</Text>
                              <Text className="td-role-card__sub-dot">·</Text>
                              <Text className="td-role-card__sub-label">{approvedCount}/{recruitCount}人</Text>
                            </View>
                          </View>
                          {!isApplied && !isFull && <Text className="td-role-card__arrow">›</Text>}
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}

            {applyStep === 'form' && selectedRole && (
              <View className="td-modal__inner">
                <View className="td-modal__form-head">
                  <View
                    className="td-modal__close"
                    onClick={() => setApplyStep('select')}
                  >
                    <Text>‹</Text>
                  </View>
                  <View className="td-modal__form-title">
                    <Text className="td-modal__title">申请接单</Text>
                    <Text className="td-modal__desc">填写信息申请「{selectedRole.role}」角色</Text>
                  </View>
                  <Text className="td-modal__form-icon">{selectedRole.icon}</Text>
                </View>

                <View className="td-modal__role-summary">
                  <Text className="td-modal__role-summary-icon">{selectedRole.icon}</Text>
                  <View>
                    <Text className="td-modal__role-summary-name">{selectedRole.role}</Text>
                    <View className="td-modal__role-summary-sub">
                      <Text className="td-modal__role-summary-label">分账</Text>
                      <Text className="td-modal__role-summary-pct">{selectedRole.percentage}%</Text>
                      <Text className="td-modal__role-summary-dot">·</Text>
                      <Text className="td-modal__role-summary-amount">
                        单价 ¥{roleUnitAmount(task.amount, selectedRole)}
                      </Text>
                      <Text className="td-modal__role-summary-dot">·</Text>
                      <Text className="td-modal__role-summary-label">招募 {ruleRecruitCount(selectedRole)} 人</Text>
                    </View>
                  </View>
                </View>

                <View className="td-modal__field">
                  <Text className="td-modal__label">
                    您的姓名 <Text className="td-modal__required">*</Text>
                  </Text>
                  <Input
                    className="td-modal__input"
                    value={applyName}
                    placeholder="请输入真实姓名"
                    onInput={(e) => {
                      setApplyName(e.detail.value);
                      setApplyError('');
                    }}
                  />
                </View>

                <View className="td-modal__field">
                  <Text className="td-modal__label">
                    手机号码 <Text className="td-modal__required">*</Text>
                  </Text>
                  <Input
                    className="td-modal__input"
                    value={applyPhone}
                    type="number"
                    maxlength={11}
                    placeholder="请输入手机号码"
                    onInput={(e) => {
                      setApplyPhone(e.detail.value);
                      setApplyError('');
                    }}
                  />
                </View>

                {applyError && (
                  <View className="td-modal__error">
                    <Text className="td-modal__error-icon">⚠</Text>
                    <Text>{applyError}</Text>
                  </View>
                )}

                <Button
                  className="td-modal__submit"
                  loading={submitting}
                  disabled={submitting}
                  onClick={submitApplication}
                >
                  {submitting ? '提交中...' : '提交申请'}
                </Button>
              </View>
            )}

            {applyStep === 'success' && (
              <View className="td-modal__success">
                <View className="td-modal__success-circle">
                  <Text>✓</Text>
                </View>
                <Text className="td-modal__success-title">申请已提交</Text>
                <Text className="td-modal__success-text">
                  {selectedRole?.icon} {selectedRole?.role}角色申请已提交，
                  {'\n'}请等待发布者审核
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* ===== 分享 Modal ===== */}
      {showShare && (
        <View
          className="td-modal"
          onClick={() => setShowShare(false)}
        >
          <View
            className="td-modal__sheet"
            catchMove
            onClick={(e) => e.stopPropagation()}
          >
            <View className="td-modal__inner">
              <View className="td-modal__head">
                <Text className="td-modal__title">分享任务</Text>
                <View className="td-modal__close" onClick={() => setShowShare(false)}>
                  <Text>×</Text>
                </View>
              </View>

              <View className="td-share-preview">
                <View className="td-share-preview__avatar">
                  <Text>📋</Text>
                </View>
                <View className="td-share-preview__main">
                  <Text className="td-share-preview__title">{task.title}</Text>
                  <View className="td-share-preview__row">
                    <Text className="td-share-preview__amount">¥{task.amount.toLocaleString()}</Text>
                    <Text className="td-share-preview__label">赏金</Text>
                    <View className={`td-tag td-tag--${statusCfg.tone}`}>
                      <Text>{statusCfg.label}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <View className="td-share-link">
                <View className="td-share-link__head">
                  <Text className="td-share-link__title">🔗 我的专属分享链接</Text>
                  {shareCode && (
                    <Text className="td-share-link__code">邀请码 {shareCode}</Text>
                  )}
                </View>
                <View className="td-share-link__row">
                  <View className="td-share-link__url">
                    <Text>{shareLink}</Text>
                  </View>
                  <View
                    className={`td-share-link__copy ${copied ? 'is-copied' : ''}`}
                    onClick={handleCopyLink}
                  >
                    <Text>{copied ? '✓ 已复制' : '⧉ 复制'}</Text>
                  </View>
                </View>
              </View>

              <Button className="td-share-wechat" openType="share">
                <Text>💬 分享给好友</Text>
              </Button>

              <View className="td-share-tip">
                <Text className="td-share-tip__icon">💰</Text>
                <Text className="td-share-tip__text">
                  好友通过您的链接参与任务，您将获得邀请奖励。分享越多，收益越多！
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
