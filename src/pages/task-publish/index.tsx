import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Taro, { useDidShow } from '@tarojs/taro';
import { Button, Image, Input, ScrollView, Text, Textarea, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { requestHomeRefresh } from '@/lib/home-refresh';
import { readImageAsDataUrl } from '@/lib/image-upload';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface ShareRule {
  id: string;
  role: string;
  percentage: number;
  recruitCount: number;
  tone: string; // sky / violet / amber / emerald / rose / teal / orange / pink / cyan / lime / fuchsia / yellow / indigo
  icon: string;
}

interface WalletInfo {
  balance?: number | string;
  frozenAmount?: number | string;
  frozen_amount?: number | string;
}

const PRESET_ROLES: Array<{ role: string; percentage: number; recruitCount: number; tone: string; icon: string }> = [
  { role: '线索提供者', percentage: 5, recruitCount: 1, tone: 'sky', icon: '🔍' },
  { role: '推广者', percentage: 10, recruitCount: 1, tone: 'violet', icon: '📢' },
  { role: '执行者', percentage: 10, recruitCount: 1, tone: 'amber', icon: '⚡' },
  { role: '促成成交', percentage: 20, recruitCount: 1, tone: 'emerald', icon: '🤝' },
  { role: '售后服务', percentage: 5, recruitCount: 1, tone: 'rose', icon: '🛠️' }
];

const CUSTOM_ICONS = ['🎯', '💡', '🔧', '📊', '💼', '🏆', '📋', '⭐', '🎪'];
const CUSTOM_TONES = ['teal', 'orange', 'pink', 'cyan', 'lime', 'fuchsia', 'yellow', 'indigo'];

const BAR_TONES = ['sky', 'violet', 'amber', 'emerald', 'rose', 'teal', 'orange', 'pink', 'cyan', 'lime'];
const MAX_TASK_CONTENT_LENGTH = 300;

function pickRandomCustomStyle() {
  return {
    icon: CUSTOM_ICONS[Math.floor(Math.random() * CUSTOM_ICONS.length)],
    tone: CUSTOM_TONES[Math.floor(Math.random() * CUSTOM_TONES.length)]
  };
}

const PLACEHOLDER_IMAGES = [
  'https://images.unsplash.com/photo-1553877522-43269d4ea984?w=400&q=70',
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&q=70',
  'https://images.unsplash.com/photo-1507925921958-8a62f3d1a50d?w=400&q=70'
];

export default function TaskPublishPage() {
  const user = getCurrentUser();

  // form state (与 Next.js 版本完全一致)
  const [taskName, setTaskName] = useState('');
  const [taskContent, setTaskContent] = useState('');
  const [contactName, setContactName] = useState(user?.name || user?.nickname || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [taskAmount, setTaskAmount] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [shareRules, setShareRules] = useState<ShareRule[]>([
    { id: '1', role: '线索提供者', percentage: 20, recruitCount: 1, tone: 'sky', icon: '🔍' },
    { id: '2', role: '促成成交', percentage: 20, recruitCount: 1, tone: 'emerald', icon: '🤝' }
  ]);

  const [showRolePicker, setShowRolePicker] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customRoleName, setCustomRoleName] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingRoleName, setEditingRoleName] = useState('');

  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');
  const [depositResult, setDepositResult] = useState<{ amount: number } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  const nextRuleId = useRef(10);
  const parsedTaskAmount = useMemo(() => parseFloat(taskAmount) || 0, [taskAmount]);
  const minDepositAmount = useMemo(
    () => (parsedTaskAmount > 0 ? Math.round(parsedTaskAmount * 50) / 100 : 0),
    [parsedTaskAmount]
  );

  const totalPercentage = useMemo(
    () => shareRules.reduce((sum, r) => sum + Number(r.percentage || 0), 0),
    [shareRules]
  );
  const isValid = totalPercentage === 100;
  const isOverPercentage = totalPercentage > 100;
  const remainingPercentage = Math.max(0, 100 - totalPercentage);

  const fetchWalletBalance = useCallback(async () => {
    if (!user?.id) {
      setWalletBalance(null);
      return null;
    }
    try {
      const wallet = await request<WalletInfo>(`/api/wallet?userId=${encodeURIComponent(user.id)}`, { auth: false });
      const balance = Number(wallet.balance || 0);
      setWalletBalance(Number.isFinite(balance) ? balance : 0);
      return Number.isFinite(balance) ? balance : 0;
    } catch {
      setWalletBalance(null);
      return null;
    }
  }, [user?.id]);

  useEffect(() => {
    void fetchWalletBalance();
  }, [fetchWalletBalance]);

  useDidShow(() => {
    void fetchWalletBalance();
  });

  // 错误提示
  const showError = (message: string) => {
    setSubmitError(message);
    setSubmitStatus('error');
    setTimeout(() => {
      setSubmitStatus((status) => (status === 'error' ? 'idle' : status));
      setSubmitError('');
    }, 2600);
  };

  const showShareLimitToast = () => {
    Taro.showToast({
      title: '分账比例总和不能超过100%',
      icon: 'none',
      duration: 1800
    });
  };

  // 图片上传：微信临时路径先转 base64，发布任务时由后端统一上传到 KS3 media。
  const handleImageUpload = async () => {
    if (images.length >= 9) return;
    setUploadingImages(true);
    try {
      const result = await Taro.chooseImage({
        count: 9 - images.length,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      });
      const base64List = await Promise.all(result.tempFilePaths.map(readImageAsDataUrl));
      setImages((prev) => [...prev, ...base64List].slice(0, 9));
    } catch {
      const next = PLACEHOLDER_IMAGES[images.length % PLACEHOLDER_IMAGES.length];
      setImages((prev) => [...prev, next].slice(0, 9));
    } finally {
      setUploadingImages(false);
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  // 角色管理
  const addPresetRule = (preset: typeof PRESET_ROLES[number]) => {
    if (totalPercentage + preset.percentage > 100) {
      showShareLimitToast();
      return;
    }
    const newRule: ShareRule = {
      id: String(nextRuleId.current++),
      role: preset.role,
      percentage: preset.percentage,
      recruitCount: preset.recruitCount,
      tone: preset.tone,
      icon: preset.icon
    };
    setShareRules((prev) => [...prev, newRule]);
    setShowRolePicker(false);
  };

  const addCustomRule = () => {
    const name = customRoleName.trim();
    if (!name) return;
    if (totalPercentage + 5 > 100) {
      showShareLimitToast();
      return;
    }
    if (shareRules.some((r) => r.role === name)) {
      setCustomRoleName('');
      setShowCustomInput(false);
      return;
    }
    const { icon, tone } = pickRandomCustomStyle();
    const newRule: ShareRule = {
      id: String(nextRuleId.current++),
      role: name,
      percentage: 5,
      recruitCount: 1,
      tone,
      icon
    };
    setShareRules((prev) => [...prev, newRule]);
    setCustomRoleName('');
    setShowCustomInput(false);
    setShowRolePicker(false);
  };

  const startEditing = (rule: ShareRule) => {
    setEditingRuleId(rule.id);
    setEditingRoleName(rule.role);
  };

  const confirmEditing = () => {
    if (!editingRuleId) return;
    const name = editingRoleName.trim();
    if (!name) {
      setEditingRuleId(null);
      return;
    }
    setShareRules((prev) =>
      prev.map((r) => (r.id === editingRuleId ? { ...r, role: name } : r))
    );
    setEditingRuleId(null);
    setEditingRoleName('');
  };

  const cancelEditing = () => {
    setEditingRuleId(null);
    setEditingRoleName('');
  };

  const updateRulePercentage = (id: string, delta: number) => {
    const targetRule = shareRules.find((r) => r.id === id);
    if (!targetRule) return;
    const otherTotal = totalPercentage - Number(targetRule.percentage || 0);
    const maxAllowed = Math.max(0, 100 - otherTotal);
    const nextPct = Math.max(0, targetRule.percentage + delta);
    if (nextPct > maxAllowed) {
      showShareLimitToast();
      return;
    }
    setShareRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, percentage: Math.min(100, nextPct) } : r))
    );
  };

  const updateRuleRecruitCount = (id: string, delta: number) => {
    setShareRules((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        return { ...r, recruitCount: Math.max(1, Math.min(99, r.recruitCount + delta)) };
      })
    );
  };

  const removeRule = (id: string) => {
    setShareRules((prev) => prev.filter((r) => r.id !== id));
  };

  // 提交
  const handleSubmit = async () => {
    if (!taskName.trim() || !taskContent.trim() || !contactName.trim() || !contactPhone.trim() || !taskAmount) {
      showError('请完善任务名称、内容、联系方式和任务金额');
      return;
    }
    if (taskContent.trim().length > MAX_TASK_CONTENT_LENGTH) {
      showError(`任务内容最多输入 ${MAX_TASK_CONTENT_LENGTH} 个字`);
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(contactPhone.trim())) {
      showError('请输入正确的 11 位手机号码');
      return;
    }
    if (!Number.isFinite(parsedTaskAmount) || parsedTaskAmount <= 0) {
      showError('任务金额必须大于 0');
      return;
    }
    if (!depositAmount.trim()) {
      showError('请填写保证金金额');
      return;
    }
    const parsedDepositAmount = parseFloat(depositAmount);
    if (!Number.isFinite(parsedDepositAmount) || parsedDepositAmount <= 0) {
      showError('保证金金额必须大于 0');
      return;
    }
    if (parsedDepositAmount + 0.000001 < minDepositAmount) {
      showError(`保证金至少为任务金额的50%，最低需 ¥${minDepositAmount.toFixed(2)}`);
      return;
    }
    if (!user?.id) {
      showError('请先登录后再发布任务');
      setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 600);
      return;
    }
    const latestBalance = await fetchWalletBalance();
    if (latestBalance == null) {
      showError('无法读取钱包余额，请稍后再试');
      return;
    }
    if (latestBalance + 0.000001 < parsedDepositAmount) {
      showError(`钱包余额不足，当前余额 ¥${latestBalance.toFixed(2)}`);
      return;
    }
    if (totalPercentage > 100) {
      showError('分账比例不能超过 100%');
      return;
    }
    if (totalPercentage < 100) {
      showError(`分账比例合计需要为100%，当前为 ${totalPercentage}%`);
      return;
    }
    if (shareRules.some((r) => !r.recruitCount || r.recruitCount < 1)) {
      showError('每个分账角色都需要设置招募人数');
      return;
    }

    setIsSubmitting(true);
    setDepositResult(null);

    try {
      const amount = parsedTaskAmount;
      const saved = await request<{ id?: string; success?: boolean; message?: string; createdAt?: string }>(
        '/api/tasks',
        {
          method: 'POST',
          data: {
            name: taskName.trim(),
            title: taskName.trim(),
            content: taskContent.trim(),
            description: taskContent.trim(),
            images: [...images],
            contactName: contactName.trim(),
            contactPhone: contactPhone.trim(),
            amount,
            reward: amount,
            depositAmount: parsedDepositAmount,
            category: '其他',
            shareRules: shareRules.map((r) => ({ role: r.role, percentage: r.percentage, recruitCount: r.recruitCount, icon: r.icon })),
            commissionRoles: shareRules.map((r) => ({ role: r.role, percentage: r.percentage, recruitCount: r.recruitCount, icon: r.icon })),
            userId: user?.id,
            publisherUserId: user?.id,
            publisherName: user?.name || user?.nickname || user?.phone || '小程序用户',
            publisherPhone: user?.phone || ''
          }
        }
      );
      if (saved.success === false) throw new Error(saved.message || '任务保存失败');

      if (parsedDepositAmount > 0) {
        setDepositResult({ amount: parsedDepositAmount });
      }
      setSubmitStatus('success');
      setTimeout(() => {
        setSubmitStatus('idle');
        setDepositResult(null);
        requestHomeRefresh();
        void Taro.switchTab({ url: '/pages/index/index' });
      }, 2200);
    } catch (error) {
      showError(error instanceof Error ? error.message : '任务发布失败，请稍后再试');
    } finally {
      setIsSubmitting(false);
    }
  };

  const availablePresets = PRESET_ROLES.filter((pr) => !shareRules.some((sr) => sr.role === pr.role));

  return (
    <View className="tp-page">
      <ScrollView className="tp-scroll" scrollY enhanced showScrollbar={false}>
        <View className="tp-content">
          {/* 任务名称 */}
          <View className="tp-card">
            <View className="tp-label">
              <Text className="tp-label__icon tp-label__icon--amber">✨</Text>
              <Text className="tp-label__text">任务名称</Text>
              <Text className="tp-label__star">*</Text>
            </View>
            <Input
              className="tp-input"
              value={taskName}
              onInput={(e) => setTaskName(e.detail.value)}
              placeholder="请输入任务名称，如：推广新品上市"
              placeholderClass="tp-placeholder"
            />
          </View>

          {/* 任务内容 + 图片 */}
          <View className="tp-card">
            <View className="tp-label">
              <Text className="tp-label__icon">📝</Text>
              <Text className="tp-label__text">任务内容</Text>
              <Text className="tp-label__star">*</Text>
            </View>
            <Textarea
              className="tp-textarea"
              value={taskContent}
              maxlength={MAX_TASK_CONTENT_LENGTH}
              onInput={(e) => setTaskContent(e.detail.value.slice(0, MAX_TASK_CONTENT_LENGTH))}
              placeholder="详细描述任务要求、目标、交付标准等..."
              placeholderClass="tp-placeholder"
              autoHeight={false}
            />
            <Text className="tp-textarea-count">{taskContent.length}/{MAX_TASK_CONTENT_LENGTH}</Text>

            <View className="tp-imgs__head">
              <Text className="tp-imgs__title">上传图片</Text>
              <Text className="tp-imgs__count">{images.length}/9</Text>
            </View>
            <View className="tp-imgs__grid">
              {images.map((img, idx) => (
                <View className="tp-img__cell" key={`${img}-${idx}`}>
                  <Image className="tp-img__photo" src={img} mode="aspectFill" />
                  <View className="tp-img__remove" onClick={() => removeImage(idx)}>
                    <Text className="tp-img__remove-x">×</Text>
                  </View>
                </View>
              ))}
              {images.length < 9 && (
                <View className="tp-img__add" onClick={handleImageUpload}>
                  <Text className="tp-img__add-plus">+</Text>
                  <Text className="tp-img__add-text">上传图片</Text>
                </View>
              )}
            </View>
          </View>

          {/* 联系方式 */}
          <View className="tp-card">
            <View className="tp-label">
              <Text className="tp-label__icon tp-label__icon--teal">📞</Text>
              <Text className="tp-label__text">联系方式</Text>
              <Text className="tp-label__star">*</Text>
            </View>
            <View className="tp-contact-row">
              <Text className="tp-contact-row__icon">👤</Text>
              <Input
                className="tp-contact-row__input"
                value={contactName}
                onInput={(e) => setContactName(e.detail.value)}
                placeholder="联系人姓名"
                placeholderClass="tp-placeholder"
              />
            </View>
            <View className="tp-contact-row">
              <Text className="tp-contact-row__icon">📱</Text>
              <Input
                className="tp-contact-row__input"
                type="number"
                maxlength={11}
                value={contactPhone}
                onInput={(e) => setContactPhone(e.detail.value)}
                placeholder="手机号码"
                placeholderClass="tp-placeholder"
              />
            </View>
          </View>

          {/* 任务金额 */}
          <View className="tp-card">
            <View className="tp-label">
              <Text className="tp-label__icon tp-label__icon--emerald">💰</Text>
              <Text className="tp-label__text">任务金额</Text>
              <Text className="tp-label__star">*</Text>
            </View>
            <View className="tp-amount-row">
              <Text className="tp-amount-row__yuan">¥</Text>
              <Input
                className="tp-amount-row__input"
                type="digit"
                value={taskAmount}
                onInput={(e) => setTaskAmount(e.detail.value)}
                placeholder="0.00"
                placeholderClass="tp-placeholder--lg"
              />
              <Text className="tp-amount-row__unit">元</Text>
            </View>
          </View>

          {/* 保证金 */}
          <View className="tp-card">
            <View className="tp-label">
              <Text className="tp-label__icon tp-label__icon--amber">🛡️</Text>
              <Text className="tp-label__text">保证金金额</Text>
              <Text className="tp-label__star">*</Text>
            </View>
            <View className="tp-amount-row tp-amount-row--amber">
              <Text className="tp-amount-row__yuan">¥</Text>
              <Input
                className="tp-amount-row__input"
                type="digit"
                value={depositAmount}
                onInput={(e) => setDepositAmount(e.detail.value)}
                placeholder="0.00"
                placeholderClass="tp-placeholder--lg"
              />
              <Text className="tp-amount-row__unit">元</Text>
            </View>
            <View className="tp-deposit-tip">
              <Text className="tp-deposit-tip__icon">🛡️</Text>
              <Text className="tp-deposit-tip__text">
                保证金必填，至少为任务金额的50%
                {minDepositAmount > 0 ? `（最低 ¥${minDepositAmount.toFixed(2)}）` : ''}
                。发布时将从钱包余额冻结到保证金管理中。
                {walletBalance != null ? ` 当前钱包余额 ¥${walletBalance.toFixed(2)}。` : ''}
              </Text>
            </View>
          </View>

          {/* 分账规则 */}
          <View className="tp-card">
            <View className="tp-share__head">
              <View className="tp-label tp-label--inline">
                <Text className="tp-label__icon tp-label__icon--violet">％</Text>
                <Text className="tp-label__text">分账规则</Text>
              </View>
              <View className="tp-share__head-meta">
                <View className={`tp-share__pct ${isValid ? 'tp-share__pct--ok' : 'tp-share__pct--err'}`}>
                  {totalPercentage}%
                </View>
                {remainingPercentage > 0 && (
                  <Text className="tp-share__remain">剩余 {remainingPercentage}%</Text>
                )}
              </View>
            </View>

            <Text className="tp-share__hint">选择预设角色或自定义创建，点击角色名称可编辑；每个角色需设置分账比例和招募人数，比例合计必须为100%</Text>

            {/* 现有角色列表 */}
            <View className="tp-rules">
              {shareRules.map((rule) => (
                <View className="tp-rule" key={rule.id}>
                  <Text className="tp-rule__icon">{rule.icon}</Text>
                  <View className="tp-rule__main">
                    {editingRuleId === rule.id ? (
                      <View className="tp-rule__edit">
                        <Input
                          className="tp-rule__edit-input"
                          value={editingRoleName}
                          onInput={(e) => setEditingRoleName(e.detail.value)}
                          focus
                        />
                        <View className="tp-rule__edit-ok" onClick={confirmEditing}>
                          <Text className="tp-rule__edit-ok-text">✓</Text>
                        </View>
                        <View className="tp-rule__edit-cancel" onClick={cancelEditing}>
                          <Text className="tp-rule__edit-cancel-text">×</Text>
                        </View>
                      </View>
                    ) : (
                      <View className="tp-rule__title-row">
                        <Text className="tp-rule__name">{rule.role}</Text>
                        <View className="tp-rule__edit-btn" onClick={() => startEditing(rule)}>
                          <Text className="tp-rule__edit-btn-icon">✎</Text>
                        </View>
                        <View className="tp-rule__remove" onClick={() => removeRule(rule.id)}>
                          <Text className="tp-rule__remove-x">×</Text>
                        </View>
                      </View>
                    )}

                    {editingRuleId !== rule.id && (
                      <View className="tp-rule__actions">
                        <View className="tp-rule__control">
                          <Text className="tp-rule__control-label">比例</Text>
                          <View className="tp-rule__step" onClick={() => updateRulePercentage(rule.id, -1)}>
                            <Text className="tp-rule__step-text">−</Text>
                          </View>
                          <Text className="tp-rule__pct">{rule.percentage}%</Text>
                          <View className="tp-rule__step" onClick={() => updateRulePercentage(rule.id, 1)}>
                            <Text className="tp-rule__step-text">+</Text>
                          </View>
                        </View>
                        <View className="tp-rule__control">
                          <Text className="tp-rule__control-label">招募</Text>
                          <View className="tp-rule__step" onClick={() => updateRuleRecruitCount(rule.id, -1)}>
                            <Text className="tp-rule__step-text">−</Text>
                          </View>
                          <Text className="tp-rule__count">{rule.recruitCount}人</Text>
                          <View className="tp-rule__step" onClick={() => updateRuleRecruitCount(rule.id, 1)}>
                            <Text className="tp-rule__step-text">+</Text>
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>

            {/* 进度条 + 图例 */}
            {shareRules.length > 0 && (
              <View className="tp-share__bar-wrap">
                <View className="tp-share__bar">
                  {shareRules.map((rule, idx) => (
                    <View
                      key={rule.id}
                      className={`tp-share__bar-piece tp-share__bar-piece--${BAR_TONES[idx % BAR_TONES.length]} ${idx > 0 ? 'tp-share__bar-piece--divider' : ''}`}
                      style={{ width: `${rule.percentage}%`, minWidth: rule.percentage > 0 ? '8rpx' : '0' }}
                    />
                  ))}
                  {remainingPercentage > 0 && (
                    <View className="tp-share__bar-rest" style={{ width: `${remainingPercentage}%` }} />
                  )}
                </View>
                <View className="tp-share__legend">
                  {shareRules.map((rule, idx) => (
                    <View key={rule.id} className="tp-share__legend-item">
                      <View className={`tp-share__legend-dot tp-share__legend-dot--${BAR_TONES[idx % BAR_TONES.length]}`} />
                      <Text className="tp-share__legend-text">{rule.role} {rule.percentage}%</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* 校验提示 */}
            {!isValid && (
              <View className="tp-share__warn">
                <Text className="tp-share__warn-icon">⚠</Text>
                <Text className="tp-share__warn-text">
                  {isOverPercentage ? `分账总比例不能超过100%，当前已分配 ${totalPercentage}%` : `分账比例合计需要为100%，当前已分配 ${totalPercentage}%`}
                </Text>
              </View>
            )}

            {/* 添加角色按钮 */}
            <View className="tp-share__add-wrap">
              <View
                className={`tp-share__add ${totalPercentage >= 100 ? 'tp-share__add--disabled' : ''}`}
                onClick={() => {
                  if (totalPercentage >= 100) return;
                  setShowRolePicker(!showRolePicker);
                }}
              >
                <Text className="tp-share__add-plus">+</Text>
                <Text className="tp-share__add-text">添加分账角色</Text>
              </View>

              {showRolePicker && (
                <View className="tp-picker">
                  {availablePresets.map((role) => (
                    <View
                      key={role.role}
                      className="tp-picker__item"
                      onClick={() => addPresetRule(role)}
                    >
                      <Text className="tp-picker__icon">{role.icon}</Text>
                      <Text className="tp-picker__name">{role.role}</Text>
                      <Text className="tp-picker__pct">{role.percentage}% · {role.recruitCount}人</Text>
                    </View>
                  ))}

                  {availablePresets.length > 0 && <View className="tp-picker__divider" />}

                  {!showCustomInput ? (
                    <View
                      className={`tp-picker__custom ${totalPercentage >= 100 ? 'tp-picker__custom--disabled' : ''}`}
                      onClick={() => {
                        if (totalPercentage >= 100) return;
                        setShowCustomInput(true);
                      }}
                    >
                      <View className="tp-picker__custom-icon"><Text>✎</Text></View>
                      <Text className="tp-picker__custom-name">自定义角色</Text>
                      <Text className="tp-picker__custom-hint">自由输入</Text>
                    </View>
                  ) : (
                    <View className="tp-picker__custom-input-row">
                      <Input
                        className="tp-picker__custom-input"
                        value={customRoleName}
                        onInput={(e) => setCustomRoleName(e.detail.value)}
                        placeholder="输入角色名称，如：设计支持"
                        placeholderClass="tp-placeholder"
                        maxlength={10}
                        focus
                      />
                      <View
                        className={`tp-picker__custom-ok ${!customRoleName.trim() ? 'tp-picker__custom-ok--disabled' : ''}`}
                        onClick={addCustomRule}
                      >
                        <Text className="tp-picker__custom-ok-text">✓</Text>
                      </View>
                      <View
                        className="tp-picker__custom-cancel"
                        onClick={() => {
                          setShowCustomInput(false);
                          setCustomRoleName('');
                        }}
                      >
                        <Text className="tp-picker__custom-cancel-text">×</Text>
                      </View>
                    </View>
                  )}

                  {availablePresets.length === 0 && !showCustomInput && (
                    <View className="tp-picker__empty">
                      <Text className="tp-picker__empty-text">预设角色已全部添加</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>

          {/* 提交按钮 */}
          <View className="tp-submit-wrap">
            <Button
              className={`tp-submit ${isValid ? 'tp-submit--ok' : 'tp-submit--mute'}`}
              loading={isSubmitting || uploadingImages}
              disabled={isSubmitting || uploadingImages}
              onClick={handleSubmit}
            >
              {isSubmitting ? '发布中...' : uploadingImages ? '图片处理中...' : '发布任务'}
            </Button>
          </View>
        </View>
      </ScrollView>

      {/* 成功遮罩 */}
      {submitStatus === 'success' && (
        <View className="tp-success-mask" catchMove>
          <View className="tp-success-card">
            <View className="tp-success-icon">
              <Text className="tp-success-icon-text">✓</Text>
            </View>
            <Text className="tp-success-title">发布成功！</Text>
            <Text className="tp-success-desc">任务已发布，即将返回首页</Text>
            {depositResult && depositResult.amount > 0 && (
              <View className="tp-success-deposit">
                <Text className="tp-success-deposit-icon">🛡️</Text>
                <Text className="tp-success-deposit-text">
                  已冻结保证金 <Text className="tp-success-deposit-amount">¥{depositResult.amount.toFixed(2)}</Text>
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* 错误 toast */}
      {submitStatus === 'error' && (
        <View className="tp-error-toast">
          <Text className="tp-error-toast-icon">⚠</Text>
          <Text className="tp-error-toast-text">{submitError || '请完善必填信息'}</Text>
          <View
            className="tp-error-toast-close"
            onClick={() => {
              setSubmitStatus('idle');
              setSubmitError('');
            }}
          >
            <Text className="tp-error-toast-close-x">×</Text>
          </View>
        </View>
      )}
    </View>
  );
}
