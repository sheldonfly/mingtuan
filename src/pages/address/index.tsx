import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface Address {
  id: string;
  name: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  detail: string;
  isDefault: boolean;
  // 兼容后端 snake_case
  is_default?: boolean;
}

function normalize(a: Address): Address {
  return {
    ...a,
    isDefault: !!(a.isDefault ?? a.is_default),
  };
}

export default function AddressPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const user = getCurrentUser();
  const userId = user?.id || 'u1';

  const loadAddresses = async () => {
    setLoading(true);
    try {
      const data = await request<Address[]>(
        `/api/addresses?userId=${encodeURIComponent(userId)}`,
        { auth: false },
      );
      setAddresses((data || []).map(normalize));
    } catch (err) {
      Taro.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, [userId]);

  // 编辑页返回后刷新
  useDidShow(() => {
    loadAddresses();
  });

  const setDefault = async (id: string) => {
    setSavingId(id);
    try {
      await request('/api/addresses/set-default', {
        method: 'POST',
        data: { addressId: id, userId },
        auth: false,
      });
      setAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === id })),
      );
      Taro.showToast({ title: '已设为默认', icon: 'success' });
    } catch (err) {
      Taro.showToast({ title: '设置失败', icon: 'none' });
    } finally {
      setSavingId(null);
    }
  };

  const deleteAddress = async (id: string) => {
    setSavingId(id);
    try {
      await request(`/api/addresses/${id}`, {
        method: 'DELETE',
        auth: false,
      });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      setDeleteId(null);
      Taro.showToast({ title: '已删除', icon: 'success' });
    } catch (err) {
      Taro.showToast({ title: '删除失败', icon: 'none' });
    } finally {
      setSavingId(null);
    }
  };

  const handleConfirmDelete = (id: string) => {
    Taro.showModal({
      title: '确认删除',
      content: '删除后无法恢复，确定要删除这个地址吗？',
      confirmText: '删除',
      confirmColor: '#f43f5e',
      success: (res) => {
        if (res.confirm) deleteAddress(id);
      },
    });
  };

  const openEdit = (id: string | null) => {
    const url = id
      ? `/pages/address-edit/index?id=${encodeURIComponent(id)}`
      : '/pages/address-edit/index';
    Taro.navigateTo({ url });
  };

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/profile/index' }).catch(() => {});
    });
  };

  return (
    <View className="addr-page">
      {/* Content */}
      <View className="addr-content">
        {loading && (
          <View className="addr-loading">
            <Text className="addr-loading__icon">⟳</Text>
          </View>
        )}

        {!loading && addresses.length === 0 && (
          <View className="addr-empty">
            <View className="addr-empty__icon">
              <Text className="addr-empty__icon-text">📍</Text>
            </View>
            <Text className="addr-empty__title">暂无收货地址</Text>
            <Text className="addr-empty__sub">添加一个收货地址吧</Text>
          </View>
        )}

        {!loading &&
          addresses.map((addr) => (
            <View key={addr.id} className="addr-card">
              <View className="addr-card__row">
                <View className="addr-card__icon-wrap">
                  <Text className="addr-card__icon">📍</Text>
                </View>
                <View className="addr-card__body">
                  <View className="addr-card__title-row">
                    <Text className="addr-card__name">{addr.name}</Text>
                    <Text className="addr-card__phone">{addr.phone}</Text>
                    {addr.isDefault && (
                      <View className="addr-card__default">
                        <Text className="addr-card__default-text">默认</Text>
                      </View>
                    )}
                  </View>
                  <Text className="addr-card__detail">
                    {addr.province}
                    {addr.city}
                    {addr.district}
                    {addr.detail}
                  </Text>

                  <View className="addr-card__actions">
                    <View
                      className="addr-card__action"
                      onClick={() => !addr.isDefault && setDefault(addr.id)}
                    >
                      <View
                        className={`addr-card__radio ${addr.isDefault ? 'addr-card__radio--on' : ''}`}
                      >
                        {addr.isDefault && (
                          <Text className="addr-card__radio-check">✓</Text>
                        )}
                      </View>
                      <Text className="addr-card__action-text">默认地址</Text>
                    </View>
                    <View
                      className="addr-card__action"
                      onClick={() => openEdit(addr.id)}
                    >
                      <Text className="addr-card__action-icon">✎</Text>
                      <Text className="addr-card__action-text">编辑</Text>
                    </View>
                    <View
                      className="addr-card__action addr-card__action--danger"
                      onClick={() => handleConfirmDelete(addr.id)}
                    >
                      <Text className="addr-card__action-icon">🗑</Text>
                      <Text className="addr-card__action-text">删除</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          ))}

        <View className="addr-content__pad" />
      </View>

      {/* Bottom Add Button */}
      <View className="addr-fab">
        <View className="addr-fab__btn" onClick={() => openEdit(null)}>
          <Text className="addr-fab__plus">+</Text>
          <Text className="addr-fab__text">新增收货地址</Text>
        </View>
      </View>
    </View>
  );
}
