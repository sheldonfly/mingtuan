import { Text, View, Input, Switch } from '@tarojs/components';
import './help-sell-settings.scss';

export type HelpSellForm = {
  enabled: boolean;
  commissionType: 'fixed' | 'percent' | 'free_price';
  commissionAmount: string;
  commissionRate: string;
  minPrice: string;
  maxSellers: string;
  allowFreePrice: boolean;
};

export const DEFAULT_HELP_SELL: HelpSellForm = {
  enabled: false,
  commissionType: 'fixed',
  commissionAmount: '',
  commissionRate: '',
  minPrice: '',
  maxSellers: '0',
  allowFreePrice: false
};

const TYPES: { key: HelpSellForm['commissionType']; label: string; desc: string }[] = [
  { key: 'fixed', label: '固定佣金', desc: '每笔订单按固定金额返佣' },
  { key: 'percent', label: '按比例', desc: '按订单金额百分比返佣' },
  { key: 'free_price', label: '自由定价', desc: '帮卖人定售价，差价为佣金' }
];

export default function HelpSellSettings({
  value,
  onChange
}: {
  value: HelpSellForm;
  onChange: (v: HelpSellForm) => void;
}) {
  const set = <K extends keyof HelpSellForm>(key: K, v: HelpSellForm[K]) => {
    onChange({ ...value, [key]: v });
  };

  return (
    <View className='help-sell-settings'>
      <View className='help-sell-settings__row'>
        <View className='help-sell-settings__label-wrap'>
          <Text className='help-sell-settings__label'>开启帮卖</Text>
          <Text className='help-sell-settings__hint'>邀请其他团长帮你分销，扩大销量</Text>
        </View>
        <Switch
          checked={value.enabled}
          color='#c43b3b'
          onChange={(e: any) => set('enabled', e.detail.value)}
        />
      </View>

      {value.enabled && (
        <>
          <View className='help-sell-settings__type'>
            {TYPES.map(t => (
              <View
                key={t.key}
                className={`help-sell-settings__type-card ${
                  value.commissionType === t.key ? 'help-sell-settings__type-card--active' : ''
                }`}
                onClick={() => set('commissionType', t.key)}
              >
                <Text className='help-sell-settings__type-title'>{t.label}</Text>
                <Text className='help-sell-settings__type-desc'>{t.desc}</Text>
              </View>
            ))}
          </View>

          {value.commissionType === 'fixed' && (
            <View className='help-sell-settings__row'>
              <Text className='help-sell-settings__label'>每单佣金（元）</Text>
              <Input
                className='help-sell-settings__input'
                type='digit'
                placeholder='如 5.00'
                value={value.commissionAmount}
                onInput={(e: any) => set('commissionAmount', e.detail.value)}
              />
            </View>
          )}

          {value.commissionType === 'percent' && (
            <View className='help-sell-settings__row'>
              <Text className='help-sell-settings__label'>佣金比例（0-1，例如 0.1 = 10%）</Text>
              <Input
                className='help-sell-settings__input'
                type='digit'
                placeholder='如 0.1'
                value={value.commissionRate}
                onInput={(e: any) => set('commissionRate', e.detail.value)}
              />
            </View>
          )}

          {value.commissionType === 'free_price' && (
            <View className='help-sell-settings__row'>
              <Text className='help-sell-settings__label'>底价（元）</Text>
              <Input
                className='help-sell-settings__input'
                type='digit'
                placeholder='帮卖人不能低于此价'
                value={value.minPrice}
                onInput={(e: any) => set('minPrice', e.detail.value)}
              />
            </View>
          )}

          <View className='help-sell-settings__row'>
            <Text className='help-sell-settings__label'>帮卖人数上限（0=不限）</Text>
            <Input
              className='help-sell-settings__input'
              type='number'
              placeholder='0'
              value={value.maxSellers}
              onInput={(e: any) => set('maxSellers', e.detail.value)}
            />
          </View>
        </>
      )}
    </View>
  );
}
