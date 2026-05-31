import { useEffect, useRef, useState } from 'react';
import Taro from '@tarojs/taro';
import { Button, Input, Text, View, ScrollView } from '@tarojs/components';
import { request } from '@/lib/api';
import { setCurrentUser, setToken } from '@/lib/storage';
import { emitTabSelected } from '@/lib/tabbar';
import type { ApiResult, User } from '@/lib/types';
import './index.scss';

type LoginResponse = ApiResult<{
  token?: string;
  user?: User;
}>;

type SendCodeResponse = ApiResult<unknown>;

type RegisterResponse = ApiResult<{
  token?: string;
  user?: User;
}>;

type ReferralResponse = ApiResult<unknown>;

export default function LoginPage() {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isLogging, setIsLogging] = useState(false);
  const [error, setError] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 注册补充昵称
  const [registerToken, setRegisterToken] = useState('');
  const [registerNeed, setRegisterNeed] = useState(false);
  const [nickname, setNickname] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  // 邀请码
  const [showInvite, setShowInvite] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [bindSuccess, setBindSuccess] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (countdown > 0) {
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [countdown]);

  const handleSendCode = async () => {
    if (!phone.trim() || phone.length < 11) {
      setError('请输入正确的手机号');
      return;
    }
    setError('');
    setIsSending(true);
    try {
      const data = await request<SendCodeResponse>('/api/auth/send-code', {
        method: 'POST',
        auth: false,
        data: { phone }
      });
      if (data.success === false) {
        setError(data.message || '发送验证码失败');
        return;
      }
      setCountdown(60);
    } catch {
      setError('网络错误，请重试');
    } finally {
      setIsSending(false);
    }
  };

  const bindReferral = async (userId: string, shareCode: string) => {
    if (!shareCode.trim()) return;
    try {
      const data = await request<ReferralResponse>('/api/referral/bind', {
        method: 'POST',
        auth: false,
        data: { userId, shareCode: shareCode.trim() }
      });
      if (data.success !== false) setBindSuccess(true);
    } catch {
      // ignore
    }
  };

  const handleLogin = async () => {
    if (!phone.trim() || phone.length < 11) {
      setError('请输入正确的手机号');
      return;
    }
    if (!code.trim() || code.length < 4) {
      setError('请输入验证码');
      return;
    }

    setError('');
    setIsLogging(true);
    try {
      let data: LoginResponse | RegisterResponse;
      try {
        data = await request<LoginResponse>('/api/auth/login', {
          method: 'POST',
          auth: false,
          data: { phone, code, loginType: 'sms' }
        });
      } catch (err) {
        const msg = (err as Error).message || '';
        // 自动注册兜底
        if (msg.includes('账号不存在') || msg.includes('未注册')) {
          data = await request<RegisterResponse>('/api/auth/register', {
            method: 'POST',
            auth: false,
            data: { phone, name: `用户${phone.slice(-4)}` }
          });
        } else {
          throw err;
        }
      }

      if (data.success === false) {
        setError(data.message || '登录失败');
        return;
      }

      const token = data.token;
      const user = data.user;
      if (!token || !user) {
        // 视为需要补充昵称
        if (token) {
          setRegisterToken(token);
          setRegisterNeed(true);
        } else {
          setError('登录失败：缺少凭证');
        }
        return;
      }

      setToken(token);
      setCurrentUser(user);

      if (showInvite && inviteCode.trim()) {
        await bindReferral(user.id, inviteCode.trim());
      }

      Taro.showToast({ title: '登录成功', icon: 'success' });
      setTimeout(() => {
        emitTabSelected('/pages/profile/index');
        void Taro.switchTab({ url: '/pages/profile/index' });
      }, 400);
    } catch {
      setError('网络错误，请重试');
    } finally {
      setIsLogging(false);
    }
  };

  const finishRegister = async () => {
    if (!registerToken) return;
    if (!nickname.trim()) {
      setError('请输入昵称');
      return;
    }
    setError('');
    setIsRegistering(true);
    try {
      const data = await request<RegisterResponse>('/api/auth/register', {
        method: 'POST',
        auth: false,
        data: { token: registerToken, name: nickname.trim() }
      });
      if (data.success === false) {
        setError(data.message || '注册失败');
        return;
      }
      const user = data.user;
      if (!user) {
        setError('注册失败：缺少用户信息');
        return;
      }
      setToken(registerToken);
      setCurrentUser(user);

      if (showInvite && inviteCode.trim()) {
        await bindReferral(user.id, inviteCode.trim());
      }

      Taro.showToast({ title: '注册成功', icon: 'success' });
      setTimeout(() => {
        emitTabSelected('/pages/profile/index');
        void Taro.switchTab({ url: '/pages/profile/index' });
      }, 400);
    } catch {
      setError('网络错误，请重试');
    } finally {
      setIsRegistering(false);
    }
  };

  // ── 注册补充昵称视图 ──
  if (registerNeed) {
    return (
      <View className="login-page login-page--register">
        <View className="login-page__center">
          <View className="login-card">
            <View className="login-card__head">
              <View className="login-card__avatar login-card__avatar--violet">
                <Text className="login-card__avatar-emoji">👤</Text>
              </View>
              <Text className="login-card__title">完善注册信息</Text>
              <Text className="login-card__subtitle">手机号 {phone} 尚未注册，请设置昵称后继续</Text>
            </View>

            <View className="login-field">
              <Text className="login-field__label">昵称</Text>
              <View className="login-field__input-wrap">
                <Input
                  className="login-field__input"
                  type="text"
                  maxlength={16}
                  value={nickname}
                  placeholder="请输入昵称"
                  onInput={(e) => {
                    setNickname(e.detail.value);
                    setError('');
                  }}
                />
              </View>
            </View>

            {error && (
              <View className="login-error">
                <Text>{error}</Text>
              </View>
            )}

            <Button
              className="login-submit login-submit--violet"
              loading={isRegistering}
              disabled={isRegistering}
              onClick={finishRegister}
            >
              完成注册并登录
            </Button>

            <View
              className="login-back"
              onClick={() => {
                setRegisterNeed(false);
                setRegisterToken('');
                setCode('');
                setError('');
              }}
            >
              <Text>返回重新输入手机号</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  // ── 主登录视图 ──
  return (
    <View className="login-page">
      <ScrollView scrollY className="login-page__scroll">
        <View className="login-page__hero">
          <View className="login-page__logo">
            <Text className="login-page__logo-emoji">✨</Text>
          </View>
          <Text className="login-page__brand">鸣团网</Text>
          <Text className="login-page__slogan">团购好物 · 互助分享 · 省心省钱</Text>
        </View>

        <View className="login-page__card-wrap">
          <View className="login-card">
            {/* 手机号 */}
            <View className="login-field">
              <Text className="login-field__label">
                <Text className="login-field__label-icon">📱</Text>
                手机号
              </Text>
              <View className="login-field__input-wrap">
                <Text className="login-field__prefix">+86</Text>
                <View className="login-field__divider" />
                <Input
                  className="login-field__input login-field__input--num"
                  type="number"
                  maxlength={11}
                  value={phone}
                  placeholder="请输入手机号码"
                  onInput={(e) => {
                    setPhone(e.detail.value.replace(/[^0-9]/g, ''));
                    setError('');
                  }}
                />
              </View>
            </View>

            {/* 验证码 */}
            <View className="login-field">
              <Text className="login-field__label">
                <Text className="login-field__label-icon">🔒</Text>
                验证码
              </Text>
              <View className="login-field__row">
                <View className="login-field__input-wrap login-field__input-wrap--code">
                  <Input
                    className="login-field__input login-field__input--code"
                    type="number"
                    password={!showCode}
                    maxlength={6}
                    value={code}
                    placeholder="请输入验证码"
                    onInput={(e) => {
                      setCode(e.detail.value.replace(/[^0-9]/g, ''));
                      setError('');
                    }}
                  />
                  <View
                    className="login-field__eye"
                    onClick={() => setShowCode((v) => !v)}
                  >
                    <Text>{showCode ? '🙈' : '👁'}</Text>
                  </View>
                </View>
                <Button
                  className={`login-code-btn ${countdown > 0 ? 'is-counting' : ''}`}
                  loading={isSending}
                  disabled={countdown > 0 || isSending}
                  onClick={handleSendCode}
                >
                  {countdown > 0 ? `${countdown}s` : '获取验证码'}
                </Button>
              </View>
              <Text className="login-field__hint">演示模式：验证码为 888888</Text>
            </View>

            {/* 邀请码 */}
            {showInvite && (
              <View className="login-field">
                <Text className="login-field__label">
                  <Text className="login-field__label-icon">🎁</Text>
                  邀请码
                  <Text className="login-field__label-tail">（选填）</Text>
                </Text>
                <View className="login-field__input-wrap">
                  <Input
                    className="login-field__input"
                    type="text"
                    maxlength={10}
                    value={inviteCode}
                    placeholder="输入团长的邀请码"
                    onInput={(e) => {
                      setInviteCode(e.detail.value.trim().toUpperCase());
                      setBindSuccess(false);
                    }}
                  />
                  {bindSuccess && (
                    <Text className="login-field__check">✅</Text>
                  )}
                </View>
              </View>
            )}

            {error && (
              <View className="login-error">
                <Text className="login-error__icon">⚠</Text>
                <Text>{error}</Text>
              </View>
            )}

            <Button
              className="login-submit login-submit--violet"
              loading={isLogging}
              disabled={isLogging || code.length < 4}
              onClick={handleLogin}
            >
              {isLogging ? '登录中...' : '登录'}
            </Button>
          </View>
        </View>

        <View className="login-page__footer">
          <View
            className="login-invite-btn"
            onClick={() => setShowInvite((v) => !v)}
          >
            <Text>{showInvite ? '收起邀请码' : '填写邀请码'}</Text>
          </View>
          <View className="login-secure">
            <Text className="login-secure__icon">🛡</Text>
            <Text>信息已加密传输，请放心使用</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
