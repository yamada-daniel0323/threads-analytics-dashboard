import React from 'react';
import ProtectedRoute from '../../src/components/common/ProtectedRoute/index';
import UserDashboard from '../../src/components/features/user/UserDashboard/index';
import type { GetServerSideProps } from 'next';

interface AccountItem {
  id: string | number;
  name: string;
  username: string; // includes leading '@'
  bio: string;
  followers: string; // formatted number string
  avatar?: string;
  category?: string;
}

interface UserPageProps {
  initialAccounts: AccountItem[];
  initialError?: string | null;
}

const UserPage: React.FC<UserPageProps> = ({ initialAccounts, initialError }) => {
  return (
    <ProtectedRoute requiredRole="USER">
      <UserDashboard initialAccounts={initialAccounts} initialError={initialError || null} />
    </ProtectedRoute>
  );
};

export default UserPage;

export const getServerSideProps: GetServerSideProps<UserPageProps> = async (context) => {
  try {
    const host = context.req.headers.host || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    const res = await fetch(`${baseUrl}/api/accounts?limit=8&sort=followers&status=PUBLISHED`);
    if (!res.ok) {
      return {
        props: {
          initialAccounts: [],
          initialError: `アカウント取得に失敗しました (${res.status})`,
        },
      };
    }

    const data = await res.json();
    const accounts: AccountItem[] = (data.accounts || []).map((acc: any) => ({
      id: acc.id,
      name: acc.name,
      username: acc.username ? `@${acc.username}` : '',
      bio: acc.bio || '',
      avatar: acc.avatar || '',
      category: acc.category || 'その他',
      followers: typeof acc.followers === 'number'
        ? new Intl.NumberFormat('ja-JP').format(acc.followers)
        : (acc.followers?.toString?.() || '0'),
    }));

    return {
      props: {
        initialAccounts: accounts,
        initialError: null,
      },
    };
  } catch (error: any) {
    return {
      props: {
        initialAccounts: [],
        initialError: 'サーバー側でアカウント取得時にエラーが発生しました',
      },
    };
  }
};