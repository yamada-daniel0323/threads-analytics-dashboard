import React from 'react';
import ProtectedRoute from '../../src/components/common/ProtectedRoute/index';
import UserDashboard from '../../src/components/features/user/UserDashboard/index';
import type { GetServerSideProps } from 'next';

interface UserTabPageProps {
  tab: string;
}

const VALID_TABS = new Set(['home', 'search', 'mylist', 'settings']);

const UserTabPage: React.FC<UserTabPageProps> = ({ tab }) => {
  const initialTab = VALID_TABS.has(tab) ? (tab as 'home' | 'search' | 'mylist' | 'settings') : 'home';
  return (
    <ProtectedRoute requiredRole="USER">
      <UserDashboard initialTab={initialTab} />
    </ProtectedRoute>
  );
};

export default UserTabPage;

export const getServerSideProps: GetServerSideProps<UserTabPageProps> = async (context) => {
  const tab = typeof context.params?.tab === 'string' ? context.params!.tab : 'home';
  return { props: { tab } };
};