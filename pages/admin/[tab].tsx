import React from 'react';
import ProtectedRoute from '../../src/components/common/ProtectedRoute/index';
import AdminDashboard from '../../src/components/features/admin/AdminDashboard/index';
import type { GetServerSideProps } from 'next';

interface AdminTabPageProps {
  tab: string;
}

const VALID_TABS = new Set(['dashboard', 'data', 'accounts', 'users', 'settings']);

const AdminTabPage: React.FC<AdminTabPageProps> = ({ tab }) => {
  const initialTab = VALID_TABS.has(tab) ? tab : 'dashboard';
  return (
    <ProtectedRoute requiredRole="ADMIN">
      <AdminDashboard initialTab={initialTab} />
    </ProtectedRoute>
  );
};

export default AdminTabPage;

export const getServerSideProps: GetServerSideProps<AdminTabPageProps> = async (context) => {
  const tab = typeof context.params?.tab === 'string' ? context.params!.tab : 'dashboard';
  return { props: { tab } };
};