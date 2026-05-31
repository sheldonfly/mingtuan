import { useEffect, useMemo, useState } from 'react';
import { View, Text, Input } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

export interface PaymentMethod {
  id: string;
  type: 'wallet' | 'wechat' | 'alipay' | 'card';
  title: string;
  detail: string;
  isDefault: boolean;
}

const STORAGE_KEY = 'mt_payment_methods';

const DEFAULT_METHODS: PaymentMethod[] = [
  { id: 'wallet', type: 'wallet', title: '余额支付', detail: '使用账户余额快速支付', isDefault: true },
  { id: 'wechat', type: 'wechat', title: '微信支付', detail: '推荐日常快捷支付', isDefault: false },
  { id: 'alipay', type: 'alipay', title: '支付宝', detail: '支持花呗与余额宝', isDefault: false },
];

function readMethods(): PaymentMethod[] {
  try {
    const raw = Taro.getStorageSync<string>(STORAGE_KEY);
    if (!raw) return DEFAULT_METHODS;
    const parsed = (typeof raw === 'string' ? JSON.parse(raw) : raw) as PaymentMethod[];
    return parsed.length ? parsed : DEFAULT_METHODS;
  } catch {
    return DEFAULT_METHODS;
  }
}

function writeMethods(list: PaymentMethod[]) {
  try {
    Taro.setStorageSync(STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

const ICONS: Record<PaymentMethod['type'], string> = {
  wallet: '💰',
  wechat: '💬',
  alipay: '🅰',
  card: '💳',
};

export default function PaymentMethodsPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>(DEFAULT_METHODS);
  const [showCardForm, setShowCardForm] = useState(false);
  const [cardNo, setCardNo] = useState('');

  useEffect(() => {
    setMethods(readMethods());
  }, []);

  const maskedCard = useMemo(() => {
    const digits = cardNo.replace(/\D/g, '');
    return digits.length >= 4 ? `储蓄卡 尾号 ${digits.slice(-4)}` : '';
  }, [cardNo]);

  const persist = (next: PaymentMethod[]) => {
    setMethods(next);
    writeMethods(next);
  };

  const setDefault = (id: string) => {
    persist(methods.map((m) => ({ ...m, isDefault: m.id === id })));
  };

  const addCard = () => {
    const digits = cardNo.replace(/\D/g, '');
    if (digits.length < 12) return;
    const next: PaymentMethod = {
      id: `card-${Date.now()}`,
      type: 'card',
      title: '银行卡',
      detail: `储蓄卡 尾号 ${digits.slice(-4)}`,
      isDefault: methods.length === 0,
    };
    persist([next, ...methods]);
    setCardNo('');
    setShowCardForm(false);
    Taro.showToast({ title: '已添加', icon: 'success' });
  };

  const deleteMethod = (id: string) => {
    Taro.showModal({
      title: '删除支付方式',
      content: '删除后可重新添加，确定要删除这张银行卡吗？',
      confirmText: '删除',
      confirmColor: '#f43f5e',
      success: (res) => {
        if (!res.confirm) return;
        const removed = methods.find((m) => m.id === id);
        let next = methods.filter((m) => m.id !== id);
        if (removed?.isDefault && next.length > 0) {
          next = next.map((m, i) => (i === 0 ? { ...m, isDefault: true } : m));
        }
        persist(next.length ? next : DEFAULT_METHODS);
      },
    });
  };

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/profile/index' }).catch(() => {});
    });
  };

  const canAdd = cardNo.replace(/\D/g, '').length >= 12;

  return (
    <View className="pm-page">
      {/* List */}
      <View className="pm-list">
        {methods.map((method) => (
          <View key={method.id} className="pm-card">
            <View className="pm-card__row">
              <View className="pm-card__icon-wrap">
                <Text className="pm-card__icon">{ICONS[method.type]}</Text>
              </View>
              <View className="pm-card__body" onClick={() => setDefault(method.id)}>
                <View className="pm-card__title-row">
                  <Text className="pm-card__title">{method.title}</Text>
                  {method.isDefault && (
                    <View className="pm-card__default">
                      <Text className="pm-card__default-text">默认</Text>
                    </View>
                  )}
                </View>
                <Text className="pm-card__detail">{method.detail}</Text>
              </View>
              <View
                className={`pm-card__radio ${method.isDefault ? 'pm-card__radio--on' : ''}`}
                onClick={() => setDefault(method.id)}
              >
                {method.isDefault && <Text className="pm-card__radio-check">✓</Text>}
              </View>
              {method.type === 'card' && (
                <View
                  className="pm-card__delete"
                  onClick={() => deleteMethod(method.id)}
                >
                  <Text className="pm-card__delete-icon">🗑</Text>
                </View>
              )}
            </View>
          </View>
        ))}

        {showCardForm && (
          <View className="pm-form">
            <Input
              className="pm-form__input"
              value={cardNo}
              placeholder="输入银行卡号"
              type="number"
              onInput={(e) => {
                const v = String(e.detail.value || '').replace(/\D/g, '').slice(0, 19);
                setCardNo(v);
              }}
              maxlength={19}
            />
            {!!maskedCard && <Text className="pm-form__hint">{maskedCard}</Text>}
            <View className="pm-form__actions">
              <View
                className="pm-form__btn pm-form__btn--cancel"
                onClick={() => {
                  setShowCardForm(false);
                  setCardNo('');
                }}
              >
                <Text className="pm-form__btn-text pm-form__btn-text--cancel">取消</Text>
              </View>
              <View
                className={`pm-form__btn pm-form__btn--add ${canAdd ? '' : 'pm-form__btn--disabled'}`}
                onClick={() => canAdd && addCard()}
              >
                <Text className="pm-form__btn-text pm-form__btn-text--add">添加</Text>
              </View>
            </View>
          </View>
        )}
        <View className="pm-list__pad" />
      </View>

      {/* Bottom FAB */}
      <View className="pm-fab">
        <View className="pm-fab__btn" onClick={() => setShowCardForm(true)}>
          <Text className="pm-fab__plus">+</Text>
          <Text className="pm-fab__text">添加银行卡</Text>
        </View>
      </View>
    </View>
  );
}
