import { useEffect, useState } from 'react';
import { View, Text, Input, Textarea, Picker } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface AddressForm {
  name: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  detail: string;
  isDefault: boolean;
}

export default function AddressEditPage() {
  const router = useRouter();
  const editingId = router.params.id || '';
  const isEditing = !!editingId;
  const user = getCurrentUser();
  const userId = user?.id || 'u1';

  const [form, setForm] = useState<AddressForm>({
    name: '',
    phone: '',
    province: '',
    city: '',
    district: '',
    detail: '',
    isDefault: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editingId) return;
    let cancelled = false;
    setSaving(true);
    request<any>(`/api/addresses/${editingId}`, { auth: false })
      .then((data) => {
        if (cancelled || !data) return;
        setForm({
          name: data.name || '',
          phone: data.phone || '',
          province: data.province || '',
          city: data.city || '',
          district: data.district || '',
          detail: data.detail || '',
          isDefault: !!(data.isDefault ?? data.is_default),
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSaving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingId]);

  const updateForm = <K extends keyof AddressForm>(key: K, value: AddressForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const updateRegion = (value: string[]) => {
    const [province = '', city = '', district = ''] = value;
    setForm((prev) => ({ ...prev, province, city, district }));
    setError('');
  };

  const canSave =
    !!form.name &&
    form.phone.length === 11 &&
    !!form.province &&
    !!form.city &&
    !!form.district &&
    !!form.detail;

  const handleSave = async () => {
    if (!canSave) {
      setError('请填写完整的地址信息');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await request(
        editingId ? `/api/addresses/${editingId}` : '/api/addresses',
        {
          method: editingId ? 'PATCH' : 'POST',
          data: { ...form, userId },
          auth: false,
        },
      );
      setSaving(false);
      Taro.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        const pages = Taro.getCurrentPages();
        const previousRoute = pages.length > 1 ? pages[pages.length - 2]?.route || '' : '';
        if (previousRoute === 'pages/address/index') {
          Taro.navigateBack().catch(() => {});
          return;
        }
        Taro.redirectTo({ url: '/pages/address/index' }).catch(() => {});
      }, 500);
    } catch (err) {
      setError((err as Error)?.message || '保存失败，请稍后重试');
      setSaving(false);
    }
  };

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.redirectTo({ url: '/pages/address/index' }).catch(() => {});
    });
  };

  return (
    <View className="ae-page">
      {/* Content */}
      <View className="ae-content">
        <View className="ae-form">
            {/* Name & Phone */}
            <View className="ae-card">
              <View className="ae-field">
                <View className="ae-field__label">
                  <Text className="ae-field__icon">👤</Text>
                  <Text className="ae-field__label-text">收货人</Text>
                  <Text className="ae-field__required">*</Text>
                </View>
                <Input
                  className="ae-field__input"
                  placeholder="请输入收货人姓名"
                  value={form.name}
                  onInput={(e) => updateForm('name', e.detail.value)}
                  maxlength={20}
                />
              </View>

              <View className="ae-field">
                <View className="ae-field__label">
                  <Text className="ae-field__icon">📱</Text>
                  <Text className="ae-field__label-text">手机号码</Text>
                  <Text className="ae-field__required">*</Text>
                </View>
                <Input
                  className="ae-field__input"
                  placeholder="请输入手机号码"
                  type="number"
                  value={form.phone}
                  onInput={(e) => {
                    const v = String(e.detail.value || '').replace(/\D/g, '').slice(0, 11);
                    updateForm('phone', v);
                  }}
                  maxlength={11}
                />
              </View>
            </View>

            {/* Region */}
            <View className="ae-card">
              <View className="ae-field">
                <View className="ae-field__label">
                  <Text className="ae-field__icon">📍</Text>
                  <Text className="ae-field__label-text">所在地区</Text>
                  <Text className="ae-field__required">*</Text>
                </View>
                <Picker
                  mode="region"
                  value={[form.province, form.city, form.district].filter(Boolean)}
                  onChange={(e) => updateRegion((e.detail.value || []) as string[])}
                >
                  <View className="ae-region-picker">
                    <Text className={`ae-region-picker__text ${form.province ? '' : 'ae-region-picker__text--placeholder'}`}>
                      {form.province && form.city && form.district
                        ? `${form.province} ${form.city} ${form.district}`
                        : '请选择省 / 市 / 区县'}
                    </Text>
                    <Text className="ae-region-picker__arrow">›</Text>
                  </View>
                </Picker>
              </View>
            </View>

            {/* Detail */}
            <View className="ae-card">
              <View className="ae-field">
                <View className="ae-field__label">
                  <Text className="ae-field__icon">📍</Text>
                  <Text className="ae-field__label-text">详细地址</Text>
                  <Text className="ae-field__required">*</Text>
                </View>
                <Textarea
                  className="ae-field__textarea"
                  placeholder="请输入详细地址（街道、门牌号、小区、楼栋/单元/房间号等）"
                  value={form.detail}
                  onInput={(e) => updateForm('detail', e.detail.value)}
                  maxlength={120}
                />
              </View>
            </View>

            {/* Default toggle */}
            <View className="ae-card">
              <View
                className="ae-toggle"
                onClick={() => updateForm('isDefault', !form.isDefault)}
              >
                <Text className="ae-toggle__label">设为默认地址</Text>
                <View className={`ae-toggle__track ${form.isDefault ? 'ae-toggle__track--on' : ''}`}>
                  <View className={`ae-toggle__thumb ${form.isDefault ? 'ae-toggle__thumb--on' : ''}`} />
                </View>
              </View>
            </View>

            {/* Error */}
            {!!error && (
              <View className="ae-error">
                <Text className="ae-error__icon">⚠</Text>
                <Text className="ae-error__text">{error}</Text>
              </View>
            )}

            {/* Save */}
            <View className="ae-save-wrap">
              <View
                className={`ae-save ${canSave && !saving ? 'ae-save--active' : 'ae-save--disabled'}`}
                onClick={() => canSave && !saving && handleSave()}
              >
                <Text className={`ae-save__text ${canSave && !saving ? 'ae-save__text--active' : ''}`}>
                  {saving ? '保存中...' : '保存地址'}
                </Text>
              </View>
            </View>
        </View>
      </View>
    </View>
  );
}
