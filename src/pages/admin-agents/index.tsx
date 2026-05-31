import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

type AgentApply = {
  id: string;
  userId: string;
  agentRole: string;
  status: string;
  cityName: string;
  companyName: string;
  contactName: string;
  contactPhone: string;
  applyReason: string;
  rejectReason: string;
  createdAt: string;
};

const STATUS_TABS = [
  { key: 'pending', label: '待审核' },
  { key: 'active', label: '已通过' },
  { key: 'rejected', label: '已拒绝' },
  { key: 'all', label: '全部' }
];

const STATUS_LABEL: Record<string, string> = {
  pending: '待审核',
  active: '已通过',
  rejected: '已拒绝',
  frozen: '已冻结',
  disabled: '已停用'
};

const MOCK_AGENTS: AgentApply[] = [
  { id: '1', userId: 'u1', agentRole: 'agent', status: 'pending', cityName: '北京', companyName: '北京优选商贸', contactName: '李经理', contactPhone: '13812345678', applyReason: '本地有大量社区团购资源，熟悉社区运营。', rejectReason: '', createdAt: '2025-01-08' },
  { id: '2', userId: 'u2', agentRole: 'agent', status: 'active', cityName: '上海', companyName: '上海时尚生活', contactName: '王总', contactPhone: '13912345678', applyReason: '拥有多个社群，流量优质。', rejectReason: '', createdAt: '2025-01-05' },
  { id: '3', userId: 'u3', agentRole: 'agent', status: 'rejected', cityName: '广州', companyName: '', contactName: '张先生', contactPhone: '13612345678', applyReason: '想尝试一下代理业务。', rejectReason: '暂不符合代理商开通条件', createdAt: '2025-01-03' }
];

export default function AdminAgentsPage() {
  const [currentUser] = useState(getCurrentUser());
  const [items, setItems] = useState<AgentApply[]>([]);
  const [status, setStatus] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const query = status === 'all' ? '' : `?status=${encodeURIComponent(status)}`;
      const data = await request<AgentApply[]>(`/api/admin/agents${query}`, { auth: false });
      if (Array.isArray(data)) {
        setItems(data);
      } else {
        const filtered = status === 'all' ? MOCK_AGENTS : MOCK_AGENTS.filter(a => a.status === status);
        setItems(filtered);
      }
    } catch {
      const filtered = status === 'all' ? MOCK_AGENTS : MOCK_AGENTS.filter(a => a.status === status);
      setItems(filtered);
    }
    setLoading(false);
  }, [status]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const review = async (item: AgentApply, approved: boolean) => {
    setReviewingId(item.id);
    try {
      await request(`/api/admin/agents/${encodeURIComponent(item.id)}/review`, {
        method: 'PUT',
        data: {
          approved,
          auditorId: currentUser?.id || 'admin1',
          rejectReason: approved ? '' : '暂不符合代理商开通条件',
          remark: approved ? '后台审核通过代理申请' : '后台拒绝代理申请'
        },
        auth: false
      });
      Taro.showToast({ title: approved ? '已通过申请' : '已拒绝申请', icon: 'success' });
      fetchItems();
    } catch {
      Taro.showToast({ title: '操作失败', icon: 'none' });
    }
    setReviewingId(null);
  };

  const changeStatus = async (item: AgentApply, nextStatus: string) => {
    setReviewingId(item.id);
    try {
      await request(`/api/admin/agents/${encodeURIComponent(item.id)}/status`, {
        method: 'PUT',
        data: {
          status: nextStatus,
          operatorId: currentUser?.id || 'admin1',
          reason: nextStatus === 'active' ? '后台恢复代理商' : `后台调整代理状态为${STATUS_LABEL[nextStatus] || nextStatus}`
        },
        auth: false
      });
      Taro.showToast({ title: '操作成功', icon: 'success' });
      fetchItems();
    } catch {
      Taro.showToast({ title: '操作失败', icon: 'none' });
    }
    setReviewingId(null);
  };

  return (
    <View className='aa-page'>

      {/* Tab chips */}
      <View className='aa-chips'>
        {STATUS_TABS.map(tab => (
          <View
            key={tab.key}
            className={`aa-chip ${status === tab.key ? 'aa-chip--active' : ''}`}
            onClick={() => setStatus(tab.key)}
          >
            <Text>{tab.label}</Text>
          </View>
        ))}
      </View>

      <ScrollView scrollY className='aa-scroll'>
        {loading ? (
          <View className='aa-skeletons'>
            {[1, 2, 3].map(i => <View key={i} className='aa-skeleton' />)}
          </View>
        ) : items.length === 0 ? (
          <View className='aa-empty'>
            <Text className='aa-empty__icon'>⏳</Text>
            <Text className='aa-empty__text'>暂无代理申请</Text>
          </View>
        ) : (
          <View className='aa-list'>
            {items.map(item => (
              <View key={item.id} className='aa-card'>
                <View className='aa-card__main'>
                  <View className='aa-card__icon-wrap'>
                    <Text className='aa-card__icon'>🛡</Text>
                  </View>
                  <View className='aa-card__info'>
                    <View className='aa-card__row1'>
                      <Text className='aa-card__name'>{item.contactName || item.companyName || '代理申请'}</Text>
                      <View className='aa-card__status-badge'>
                        <Text>{STATUS_LABEL[item.status] || item.status}</Text>
                      </View>
                    </View>
                    <Text className='aa-card__meta'>{item.companyName || '个人代理'} · {item.cityName || '未填写城市'}</Text>
                    <Text className='aa-card__phone'>{item.contactPhone}</Text>
                    <Text className='aa-card__reason'>{item.applyReason || '未填写资源说明'}</Text>
                  </View>
                </View>

                {item.status === 'pending' && (
                  <View className='aa-actions aa-actions--2'>
                    <View
                      className={`aa-btn aa-btn--approve ${reviewingId === item.id ? 'aa-btn--loading' : ''}`}
                      onClick={() => reviewingId !== item.id && review(item, true)}
                    >
                      <Text>✓ 通过</Text>
                    </View>
                    <View
                      className={`aa-btn aa-btn--reject ${reviewingId === item.id ? 'aa-btn--loading' : ''}`}
                      onClick={() => reviewingId !== item.id && review(item, false)}
                    >
                      <Text>✕ 拒绝</Text>
                    </View>
                  </View>
                )}
                {item.status !== 'pending' && (
                  <View className='aa-actions aa-actions--3'>
                    <View className={`aa-btn aa-btn--restore ${reviewingId === item.id ? 'aa-btn--loading' : ''}`} onClick={() => reviewingId !== item.id && changeStatus(item, 'active')}>
                      <Text>恢复</Text>
                    </View>
                    <View className={`aa-btn aa-btn--freeze ${reviewingId === item.id ? 'aa-btn--loading' : ''}`} onClick={() => reviewingId !== item.id && changeStatus(item, 'frozen')}>
                      <Text>冻结</Text>
                    </View>
                    <View className={`aa-btn aa-btn--disable ${reviewingId === item.id ? 'aa-btn--loading' : ''}`} onClick={() => reviewingId !== item.id && changeStatus(item, 'disabled')}>
                      <Text>停用</Text>
                    </View>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
        <View className='aa-spacer' />
      </ScrollView>
    </View>
  );
}
