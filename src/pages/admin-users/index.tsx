import { useCallback, useEffect, useState } from 'react';
import { Input, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import './index.scss';

interface UserItem {
  id: string;
  name: string;
  phone: string;
  role: 'admin' | 'merchant' | 'user';
  status: 'active' | 'banned';
  createdAt: string;
}

function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone;
  return phone.slice(0, 3) + '****' + phone.slice(7);
}

const ROLE_STYLE: Record<string, { text: string; bg: string; label: string }> = {
  admin:    { text: '#7c3aed', bg: '#f5f3ff', label: '管理员' },
  merchant: { text: '#2563eb', bg: '#eff6ff', label: '商家' },
  user:     { text: '#6b7280', bg: '#f9fafb', label: '用户' }
};

const STATUS_STYLE: Record<string, { text: string; bg: string; label: string }> = {
  active: { text: '#059669', bg: '#ecfdf5', label: '正常' },
  banned: { text: '#ef4444', bg: '#fef2f2', label: '已封禁' }
};

const AVATAR_COLORS = [
  'linear-gradient(135deg, #8b5cf6, #7c3aed)',
  'linear-gradient(135deg, #34d399, #059669)',
  'linear-gradient(135deg, #fb923c, #ea580c)',
  'linear-gradient(135deg, #f472b6, #db2777)'
];

const MOCK_USERS: UserItem[] = [
  { id: '1', name: '李小明', phone: '13812345678', role: 'admin', status: 'active', createdAt: '2024-06-01' },
  { id: '2', name: '王小红', phone: '13912345678', role: 'merchant', status: 'active', createdAt: '2024-07-12' },
  { id: '3', name: '张小华', phone: '13612345678', role: 'user', status: 'active', createdAt: '2024-08-20' },
  { id: '4', name: '陈小强', phone: '15012345678', role: 'user', status: 'banned', createdAt: '2024-09-01' },
  { id: '5', name: '刘小丽', phone: '13712345678', role: 'user', status: 'active', createdAt: '2024-10-15' }
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchUsers = useCallback(async (search = '', currentPage = 1) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(currentPage), limit: '20' });
      if (search) qs.set('search', search);
      const data = await request<{ users?: UserItem[]; list?: UserItem[]; pagination?: { totalPages: number; page: number }; totalPages?: number }>(`/api/admin/users?${qs.toString()}`, { auth: false });
      if (data) {
        setUsers(data.users || data.list || []);
        setTotalPages(data.pagination?.totalPages || data.totalPages || 1);
        setPage(data.pagination?.page || currentPage);
      } else {
        const filtered = search ? MOCK_USERS.filter(u => u.name.includes(search) || u.phone.includes(search)) : MOCK_USERS;
        setUsers(filtered);
        setTotalPages(1);
      }
    } catch {
      const filtered = search ? MOCK_USERS.filter(u => u.name.includes(search) || u.phone.includes(search)) : MOCK_USERS;
      setUsers(filtered);
      setTotalPages(1);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleBan = async (user: UserItem) => {
    const newStatus = user.status === 'active' ? 'banned' : 'active';
    setTogglingId(user.id);
    try {
      await request(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        data: { status: newStatus },
        auth: false
      });
      Taro.showToast({ title: newStatus === 'banned' ? `已封禁「${user.name}」` : `已解封「${user.name}」`, icon: 'success' });
      fetchUsers(searchQuery, page);
    } catch {
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' });
    }
    setTogglingId(null);
  };

  return (
    <View className='au-page'>

      {/* Search */}
      <View className='au-search-wrap'>
        <View className='au-search'>
          <Text className='au-search__icon'>🔍</Text>
          <Input
            className='au-search__input'
            placeholder='搜索用户名或手机号'
            value={searchQuery}
            onInput={e => setSearchQuery(e.detail.value)}
            onConfirm={() => fetchUsers(searchQuery, 1)}
          />
          {searchQuery.length > 0 && (
            <View className='au-search__clear' onClick={() => { setSearchQuery(''); fetchUsers('', 1); }}>
              <Text>✕</Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView scrollY className='au-scroll'>
        {loading ? (
          <View className='au-skeletons'>
            {[1, 2, 3, 4, 5].map(i => <View key={i} className='au-skeleton' />)}
          </View>
        ) : users.length === 0 ? (
          <View className='au-empty'>
            <Text className='au-empty__icon'>👤</Text>
            <Text className='au-empty__text'>暂无用户数据</Text>
          </View>
        ) : (
          <View className='au-list'>
            {users.map((user, index) => {
              const roleStyle = ROLE_STYLE[user.role] || ROLE_STYLE.user;
              const statusStyle = STATUS_STYLE[user.status] || STATUS_STYLE.active;
              const avatarBg = AVATAR_COLORS[index % AVATAR_COLORS.length];
              return (
                <View key={user.id} className='au-card'>
                  <View className='au-card__avatar' style={{ background: avatarBg }}>
                    <Text>{user.name.charAt(0)}</Text>
                  </View>
                  <View className='au-card__info'>
                    <View className='au-card__row1'>
                      <Text className='au-card__name'>{user.name}</Text>
                      <View className='au-badge' style={{ color: roleStyle.text, background: roleStyle.bg }}>
                        <Text>{roleStyle.label}</Text>
                      </View>
                    </View>
                    <View className='au-card__row2'>
                      <Text className='au-card__phone'>{maskPhone(user.phone)}</Text>
                      <View className='au-badge' style={{ color: statusStyle.text, background: statusStyle.bg }}>
                        <Text>{statusStyle.label}</Text>
                      </View>
                    </View>
                    <Text className='au-card__date'>{new Date(user.createdAt).toLocaleDateString('zh-CN')}</Text>
                  </View>
                  <View
                    className={`au-ban-btn ${user.status === 'active' ? 'au-ban-btn--ban' : 'au-ban-btn--unban'} ${togglingId === user.id ? 'au-ban-btn--loading' : ''}`}
                    onClick={() => togglingId !== user.id && handleToggleBan(user)}
                  >
                    <Text>{togglingId === user.id ? '…' : user.status === 'active' ? '封禁' : '解封'}</Text>
                  </View>
                </View>
              );
            })}

            {totalPages > 1 && (
              <View className='au-pager'>
                <View className={`au-pager__btn ${page <= 1 ? 'au-pager__btn--disabled' : ''}`} onClick={() => page > 1 && fetchUsers(searchQuery, page - 1)}>
                  <Text>‹ 上一页</Text>
                </View>
                <Text className='au-pager__info'>{page} / {totalPages}</Text>
                <View className={`au-pager__btn ${page >= totalPages ? 'au-pager__btn--disabled' : ''}`} onClick={() => page < totalPages && fetchUsers(searchQuery, page + 1)}>
                  <Text>下一页 ›</Text>
                </View>
              </View>
            )}
          </View>
        )}
        <View className='au-spacer' />
      </ScrollView>
    </View>
  );
}
