import { useState } from 'react';
import { Button, Image, Input, ScrollView, Text, Textarea, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser, setCurrentUser } from '@/lib/storage';
import { readImageAsDataUrl } from '@/lib/image-upload';
import './index.scss';

type UserSnap = ReturnType<typeof getCurrentUser>;

export default function ProfileEditPage() {
  const [user, setUser] = useState<UserSnap>(getCurrentUser());
  const [name, setName] = useState(user?.name || user?.nickname || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [intro, setIntro] = useState(user?.intro || '');
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const canSave = Boolean(name.trim()) && !saving;

  useDidShow(() => {
    const current = getCurrentUser();
    setUser(current);
    setName(current?.name || current?.nickname || '');
    setAvatar(current?.avatar || '');
    setIntro(current?.intro || '');
    setAvatarChanged(false);
    if (!current?.id) {
      Taro.redirectTo({ url: '/pages/login/index' }).catch(() => {});
    }
  });

  const chooseAvatar = async () => {
    if (!user?.id || saving) return;
    try {
      const result = await Taro.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      });
      const filePath = result.tempFilePaths?.[0];
      if (!filePath) return;
      const dataUrl = await readImageAsDataUrl(filePath);
      setAvatar(dataUrl);
      setAvatarChanged(true);
    } catch {
      Taro.showToast({ title: '未选择头像', icon: 'none' });
    }
  };

  const saveProfile = async () => {
    if (!user?.id || saving) return;
    const nextName = name.trim();
    if (!nextName) {
      Taro.showToast({ title: '请输入昵称', icon: 'none' });
      return;
    }
    setSaving(true);
    try {
      const updated = await request<NonNullable<UserSnap>>('/api/user/profile', {
        method: 'PUT',
        data: {
          userId: user.id,
          name: nextName,
          avatar: avatarChanged ? avatar : '',
          intro: intro.trim()
        }
      });
      const nextUser = { ...user, ...updated };
      setCurrentUser(nextUser);
      setUser(nextUser);
      setName(nextUser.name || nextUser.nickname || '');
      setAvatar(nextUser.avatar || '');
      setIntro(nextUser.intro || '');
      setAvatarChanged(false);
      Taro.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => {
        Taro.switchTab({ url: '/pages/profile/index' }).catch(() => {});
      }, 500);
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '保存失败', icon: 'none' });
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  return (
    <View className="pe-page">
      <ScrollView scrollY className="pe-scroll">
        <View className="pe-content">
          <View className="pe-avatar-panel">
            <View className="pe-avatar" onClick={chooseAvatar}>
              {avatar ? (
                <Image className="pe-avatar__img" src={avatar} mode="aspectFill" />
              ) : (
                <Text className="pe-avatar__text">{(name || '鸣').slice(0, 1)}</Text>
              )}
              <View className="pe-avatar__mask">
                <Text className="pe-avatar__mask-text">更换头像</Text>
              </View>
            </View>
            <Text className="pe-avatar-panel__name">{name || '未登录用户'}</Text>
            <Text className="pe-avatar-panel__phone">{user?.phone || '验证码登录后自动注册'}</Text>
          </View>

          <View className="pe-form-card">
            <View className="pe-field">
              <Text className="pe-field__label">昵称</Text>
              <Input
                className="pe-field__input"
                value={name}
                maxlength={20}
                placeholder="请输入昵称"
                onInput={(event) => setName(String(event.detail.value || ''))}
              />
            </View>
            <View className="pe-field">
              <Text className="pe-field__label">手机号</Text>
              <View className="pe-field__readonly">
                <Text className="pe-field__readonly-text">{user?.phone || '-'}</Text>
              </View>
            </View>
            <View className="pe-field">
              <Text className="pe-field__label">个人介绍</Text>
              <Textarea
                className="pe-field__textarea"
                value={intro}
                maxlength={200}
                placeholder="介绍一下你的团长特色、擅长品类或服务承诺"
                onInput={(event) => setIntro(String(event.detail.value || '').slice(0, 200))}
                autoHeight={false}
              />
              <Text className="pe-field__count">{intro.length}/200</Text>
            </View>
          </View>

          <View className="pe-actions">
            <Button className="pe-save" disabled={!canSave} onClick={saveProfile}>
              {saving ? '保存中' : '保存资料'}
            </Button>
            <Button className="pe-cancel" onClick={goBack}>
              返回
            </Button>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
