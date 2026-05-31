import { useEffect, useState } from 'react';
import { Button, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser, setCurrentUser } from '@/lib/storage';
import type { ApiResult, User } from '@/lib/types';
import './index.scss';

type Step = 'identity' | 'face' | 'success';
type Status = 'idle' | 'loading' | 'success' | 'error';

interface VerifyUser extends User {
  verified?: boolean;
  faceVerified?: boolean;
}

export default function VerifyPage() {
  const [step, setStep] = useState<Step>('identity');
  const [user, setUser] = useState<VerifyUser | null>(getCurrentUser() as VerifyUser | null);

  // identity
  const [realName, setRealName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [identityStatus, setIdentityStatus] = useState<Status>('idle');
  const [identityError, setIdentityError] = useState('');

  // face
  const [faceStatus, setFaceStatus] = useState<Status>('idle');
  const [faceError, setFaceError] = useState('');

  const phone = user?.phone || '';

  useEffect(() => {
    if (!user) return;
    if (user.verified && user.faceVerified) {
      setStep('success');
    } else if (user.verified) {
      setStep('face');
    } else {
      setStep('identity');
    }
  }, [user?.verified, user?.faceVerified]);

  const handleBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  const handleIdentitySubmit = async () => {
    if (!user?.id) {
      setIdentityError('请先登录后再实名认证');
      return;
    }
    if (!realName.trim()) {
      setIdentityError('请输入真实姓名');
      return;
    }
    if (!idNumber.trim() || idNumber.length < 15) {
      setIdentityError('请输入有效身份证号');
      return;
    }
    setIdentityError('');
    setIdentityStatus('loading');
    try {
      const data = await request<ApiResult<{ user?: VerifyUser }>>('/api/auth/verify-identity', {
        method: 'POST',
        data: {
          userId: user.id,
          name: realName.trim(),
          idNumber: idNumber.trim(),
          phone: user.phone
        }
      });
      if (data.success === false) {
        setIdentityStatus('error');
        setIdentityError(data.message || '实名认证失败，请重试');
        return;
      }
      setIdentityStatus('success');
      if (data.user) {
        setUser(data.user);
        setCurrentUser(data.user);
      }
      setTimeout(() => setStep('face'), 800);
    } catch {
      setIdentityStatus('error');
      setIdentityError('实名认证失败，请重试');
    }
  };

  const handleFaceVerify = async () => {
    if (!user?.id) {
      setFaceStatus('error');
      setFaceError('请先登录后再进行人脸识别');
      return;
    }
    setFaceStatus('loading');
    setFaceError('');
    try {
      const data = await request<ApiResult<{ user?: VerifyUser }>>('/api/auth/verify-face', {
        method: 'POST',
        data: { userId: user.id }
      });
      if (data.success === false) {
        setFaceStatus('error');
        setFaceError(data.message || '人脸识别失败，请重试');
        return;
      }
      setFaceStatus('success');
      const next: VerifyUser = data.user || {
        ...user,
        name: realName.trim() || user.name,
        verified: true,
        faceVerified: true
      };
      setUser(next);
      setCurrentUser(next);
      setTimeout(() => setStep('success'), 800);
    } catch {
      setFaceStatus('error');
      setFaceError('人脸识别失败，请重试');
    }
  };

  const handleGoToPublish = () => {
    Taro.navigateTo({ url: '/pages/task-publish/index' });
  };

  return (
    <View className="verify-page">
      <ScrollView scrollY className="verify-scroll">
        {/* ─── Step 1: 实名认证 ─── */}
        {step === 'identity' && (
          <View className="verify-step">
            {/* 步骤指示器 */}
            <View className="verify-stepper">
              <View className="verify-stepper__item">
                <View className="verify-stepper__dot verify-stepper__dot--active">
                  <Text>1</Text>
                </View>
                <Text className="verify-stepper__label is-active">实名认证</Text>
              </View>
              <View className="verify-stepper__line" />
              <View className="verify-stepper__item">
                <View className="verify-stepper__dot">
                  <Text>2</Text>
                </View>
                <Text className="verify-stepper__label">人脸识别</Text>
              </View>
            </View>

            {/* 安全提示 */}
            <View className="verify-notice">
              <Text className="verify-notice__icon">🛡</Text>
              <View className="verify-notice__body">
                <Text className="verify-notice__title">信息安全保障</Text>
                <Text className="verify-notice__desc">
                  您的个人信息将严格加密存储，仅用于身份核验，不会泄露给第三方。
                </Text>
              </View>
            </View>

            {/* 真实姓名 */}
            <View className="verify-card">
              <Text className="verify-card__label">
                <Text className="verify-card__label-icon">👤</Text>
                真实姓名
                <Text className="verify-card__star">*</Text>
              </Text>
              <Input
                className="verify-card__input"
                type="text"
                value={realName}
                placeholder="请输入身份证上的姓名"
                onInput={(e) => {
                  setRealName(e.detail.value);
                  setIdentityError('');
                }}
              />
            </View>

            {/* 身份证号 */}
            <View className="verify-card">
              <Text className="verify-card__label">
                <Text className="verify-card__label-icon">💳</Text>
                身份证号
                <Text className="verify-card__star">*</Text>
              </Text>
              <Input
                className="verify-card__input verify-card__input--id"
                type="idcard"
                maxlength={18}
                value={idNumber}
                placeholder="请输入18位身份证号码"
                onInput={(e) => {
                  setIdNumber(e.detail.value.replace(/[^0-9Xx]/g, ''));
                  setIdentityError('');
                }}
              />
            </View>

            {/* 手机号 */}
            <View className="verify-card">
              <Text className="verify-card__label">
                <Text className="verify-card__label-icon">📱</Text>
                手机号
                <Text className="verify-card__star">*</Text>
              </Text>
              <Input
                className="verify-card__input verify-card__input--readonly"
                type="number"
                disabled
                value={phone}
                placeholder="登录手机号"
              />
              <Text className="verify-card__hint">手机号来自当前登录账号，实名认证时不可修改。</Text>
            </View>

            {identityError && (
              <View className="verify-error">
                <Text className="verify-error__icon">⚠</Text>
                <Text>{identityError}</Text>
              </View>
            )}

            <Button
              className="verify-submit verify-submit--orange"
              loading={identityStatus === 'loading'}
              disabled={identityStatus === 'loading'}
              onClick={handleIdentitySubmit}
            >
              {identityStatus === 'loading'
                ? '正在验证...'
                : identityStatus === 'success'
                  ? '✓ 验证通过'
                  : '下一步：人脸识别'}
            </Button>
            <View className="verify-step__bottom" />
          </View>
        )}

        {/* ─── Step 2: 人脸识别 ─── */}
        {step === 'face' && (
          <View className="verify-step">
            <View className="verify-stepper">
              <View className="verify-stepper__item">
                <View className="verify-stepper__dot verify-stepper__dot--done">
                  <Text>✓</Text>
                </View>
                <Text className="verify-stepper__label is-done">实名认证</Text>
              </View>
              <View className="verify-stepper__line verify-stepper__line--done" />
              <View className="verify-stepper__item">
                <View className="verify-stepper__dot verify-stepper__dot--active">
                  <Text>2</Text>
                </View>
                <Text className="verify-stepper__label is-active">人脸识别</Text>
              </View>
            </View>

            <View className="verify-face">
              <View
                className={`verify-face__ring verify-face__ring--${faceStatus}`}
              >
                {faceStatus === 'loading' && <View className="verify-face__scan" />}
                {faceStatus === 'idle' && (
                  <View className="verify-face__inner">
                    <Text className="verify-face__icon">👤</Text>
                    <Text className="verify-face__hint">请将面部对准框内</Text>
                  </View>
                )}
                {faceStatus === 'loading' && (
                  <View className="verify-face__inner">
                    <Text className="verify-face__icon">📷</Text>
                    <Text className="verify-face__hint is-loading">正在识别中...</Text>
                  </View>
                )}
                {faceStatus === 'success' && (
                  <View className="verify-face__inner">
                    <Text className="verify-face__icon is-success">✓</Text>
                    <Text className="verify-face__hint is-success">识别成功</Text>
                  </View>
                )}
                {faceStatus === 'error' && (
                  <View className="verify-face__inner">
                    <Text className="verify-face__icon is-error">⚠</Text>
                    <Text className="verify-face__hint is-error">识别失败</Text>
                  </View>
                )}
              </View>

              <Text className="verify-face__caption">
                {faceStatus === 'idle' && '请正对手机，保持光线充足'}
                {faceStatus === 'loading' && '请保持不动，正在识别...'}
                {faceStatus === 'success' && '认证成功！'}
                {faceStatus === 'error' && '请调整光线后重试'}
              </Text>
              {faceStatus === 'idle' && (
                <Text className="verify-face__sub">
                  确保面部完整出现在框内，不要佩戴帽子或口罩
                </Text>
              )}
            </View>

            {faceError && (
              <View className="verify-error">
                <Text className="verify-error__icon">⚠</Text>
                <Text>{faceError}</Text>
              </View>
            )}

            {faceStatus !== 'success' && (
              <Button
                className="verify-submit verify-submit--orange"
                loading={faceStatus === 'loading'}
                disabled={faceStatus === 'loading'}
                onClick={handleFaceVerify}
              >
                {faceStatus === 'loading'
                  ? '识别中...'
                  : faceStatus === 'error'
                    ? '重新识别'
                    : '📷 开始人脸识别'}
              </Button>
            )}
            {faceStatus === 'success' && (
              <Button
                className="verify-submit verify-submit--green"
                onClick={() => setStep('success')}
              >
                ✓ 完成认证
              </Button>
            )}
            <View className="verify-step__bottom" />
          </View>
        )}

        {/* ─── Step 3: 认证成功 ─── */}
        {step === 'success' && (
          <View className="verify-step verify-step--success">
            <View className="verify-success__check">
              <Text>✓</Text>
            </View>
            <Text className="verify-success__title">认证成功</Text>
            <Text className="verify-success__desc">
              您已完成实名认证和人脸识别，现在可以发布任务了
            </Text>

            <View className="verify-info">
              <View className="verify-info__row">
                <View className="verify-info__icon">
                  <Text>👤</Text>
                </View>
                <View className="verify-info__body">
                  <Text className="verify-info__label">实名认证</Text>
                  <Text className="verify-info__value">已认证</Text>
                </View>
                <Text className="verify-info__check">✓</Text>
              </View>
              <View className="verify-info__divider" />
              <View className="verify-info__row">
                <View className="verify-info__icon">
                  <Text>👤</Text>
                </View>
                <View className="verify-info__body">
                  <Text className="verify-info__label">人脸识别</Text>
                  <Text className="verify-info__value">已通过</Text>
                </View>
                <Text className="verify-info__check">✓</Text>
              </View>
            </View>

            <Button className="verify-submit verify-submit--orange" onClick={handleGoToPublish}>
              立即发布任务 ›
            </Button>
            <View className="verify-step__bottom" />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
