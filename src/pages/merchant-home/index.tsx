import { useState } from 'react';
import { Text, View, Button } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { go } from '@/components/page-shell';
import './index.scss';

type GroupBuy = {
  id: string;
  title: string;
  productName?: string;
  groupPrice: number | string;
  currentSize: number;
  status: string;
  expireAt?: string;
};

type HomeData = {
  user?: { id: string; nickname?: string; avatar?: string };
  homepage?: { intro?: string; bannerImage?: string };
  activeGroupBuys: GroupBuy[];
  historyGroupBuys: GroupBuy[];
  totalGroups: number;
  followerCount: number;
  followed: boolean;
};

export default function MerchantHomePage() {
  const router = useRouter();
  const id = router.params.id || '';
  const [data, setData] = useState<HomeData | null>(null);

  const fetchHome = async () => {
    if (!id) return;
    const user = getCurrentUser();
    const viewer = user?.id ? `&viewerId=${user.id}` : '';
    try {
      const res = await request<{ success: boolean } & HomeData>(
        `/api/discovery/merchant/${id}?_${viewer}`,
        { auth: false }
      );
      if (res?.success) setData(res);
    } catch {
      setData(null);
    }
  };

  useDidShow(() => {
    fetchHome();
  });

  const onToggleFollow = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (!data) return;
    const path = data.followed
      ? `/api/discovery/merchant/${id}/unfollow`
      : `/api/discovery/merchant/${id}/follow`;
    try {
      await request(path, {
        method: 'POST',
        data: { followerUserId: user.id }
      });
      fetchHome();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '操作失败', icon: 'none' });
    }
  };

  if (!data || !data.user) {
    return (
      <View className='merchant-home'>
        <Text className='merchant-home__empty'>加载中...</Text>
      </View>
    );
  }

  const u = data.user;
  const intro = data.homepage?.intro || '专注好物分享，做大家身边的靠谱团长';
  const me = getCurrentUser();
  const isMe = me?.id === u.id;

  return (
    <View className='merchant-home'>
      <View className='merchant-home__hero'>
        <View className='merchant-home__avatar'>
          <Text>{(u.nickname || '团').slice(0, 1)}</Text>
        </View>
        <View className='merchant-home__main'>
          <Text className='merchant-home__name'>{u.nickname || '匿名团长'}</Text>
          <Text className='merchant-home__intro'>{intro}</Text>
        </View>
      </View>

      <View className='merchant-home__stats'>
        <View className='merchant-home__stat'>
          <Text className='merchant-home__stat-num'>{data.totalGroups}</Text>
          <Text className='merchant-home__stat-label'>累计开团</Text>
        </View>
        <View className='merchant-home__stat'>
          <Text className='merchant-home__stat-num'>{data.activeGroupBuys.length}</Text>
          <Text className='merchant-home__stat-label'>进行中</Text>
        </View>
        <View className='merchant-home__stat'>
          <Text className='merchant-home__stat-num'>{data.followerCount}</Text>
          <Text className='merchant-home__stat-label'>关注</Text>
        </View>
      </View>

      {!isMe && (
        <Button
          className={`merchant-home__follow ${
            data.followed ? 'merchant-home__follow--followed' : ''
          }`}
          onClick={onToggleFollow}
        >
          {data.followed ? '已关注' : '+ 关注团长'}
        </Button>
      )}

      <Text className='merchant-home__section-title'>进行中的团购</Text>
      {data.activeGroupBuys.length === 0 ? (
        <Text className='merchant-home__empty'>暂无进行中的团购</Text>
      ) : (
        data.activeGroupBuys.map((g) => (
          <View
            key={g.id}
            className='merchant-home__group'
            onClick={() => go(`/pages/group-detail/index?id=${g.id}`)}
          >
            <Text className='merchant-home__group-title'>
              {g.title || g.productName}
            </Text>
            <View className='merchant-home__group-meta'>
              <Text className='merchant-home__group-price'>
                ¥{Number(g.groupPrice).toFixed(2)}
              </Text>
              <Text className='merchant-home__group-meta-text'>
                已拼{g.currentSize}人 · {(g.expireAt || '').slice(5, 16)}截止
              </Text>
            </View>
          </View>
        ))
      )}

      {data.historyGroupBuys.length > 0 && (
        <>
          <Text className='merchant-home__section-title'>历史团购</Text>
          {data.historyGroupBuys.map((g) => (
            <View
              key={g.id}
              className='merchant-home__group'
              onClick={() => go(`/pages/group-detail/index?id=${g.id}`)}
            >
              <Text className='merchant-home__group-title'>
                {g.title || g.productName}
              </Text>
              <View className='merchant-home__group-meta'>
                <Text className='merchant-home__group-price'>
                  ¥{Number(g.groupPrice).toFixed(2)}
                </Text>
                <Text className='merchant-home__group-meta-text'>
                  {g.status} · 已拼{g.currentSize}人
                </Text>
              </View>
            </View>
          ))}
        </>
      )}

      <View className='merchant-home__action-bar'>
        <Button
          className='merchant-home__action merchant-home__action--ghost'
          onClick={() => go(`/pages/materials/index?ownerUserId=${id}`)}
        >
          素材库
        </Button>
        <Button
          className='merchant-home__action merchant-home__action--primary'
          onClick={() => {
            const user = getCurrentUser();
            if (!user || !user.id) {
              Taro.showToast({ title: '请先登录', icon: 'none' });
              return;
            }
            request<{ success: boolean; id?: string }>(
              `/api/community/cs/conversations`,
              {
                method: 'POST',
                data: { buyerUserId: user.id, sellerUserId: id }
              }
            ).then((res) => {
              if (res?.success && res.id) {
                go(`/pages/chat-room/index?type=cs&id=${res.id}`);
              }
            });
          }}
        >
          联系团长
        </Button>
      </View>
    </View>
  );
}
