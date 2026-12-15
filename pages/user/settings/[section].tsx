import React from 'react';
import ProtectedRoute from '../../../src/components/common/ProtectedRoute/index';
import UserDashboard from '../../../src/components/features/user/UserDashboard/index';
import type { GetServerSideProps } from 'next';

type SettingsTabKey = 'profile' | 'category' | 'subscription' | 'account';

interface SettingsSectionPageProps {
  section: SettingsTabKey;
}

const VALID_SECTIONS = new Set<SettingsTabKey>(['profile', 'category', 'subscription', 'account']);

const SettingsSectionPage: React.FC<SettingsSectionPageProps> = ({ section }) => {
  const initialSection = VALID_SECTIONS.has(section) ? section : 'profile';
  return (
    <ProtectedRoute requiredRole="USER">
      <UserDashboard initialTab="settings" initialSettingsTab={initialSection} />
    </ProtectedRoute>
  );
};

export default SettingsSectionPage;

export const getServerSideProps: GetServerSideProps<SettingsSectionPageProps> = async (context) => {
  const raw = typeof context.params?.section === 'string' ? context.params!.section : 'profile';
  const section = (VALID_SECTIONS.has(raw as SettingsTabKey) ? raw : 'profile') as SettingsTabKey;
  return { props: { section } };
};