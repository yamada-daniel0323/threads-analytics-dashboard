import React, { forwardRef } from 'react';
import AccountManagementDashboard, { AccountManagementDashboardRef } from './AccountManagementDashboard';

interface AccountManagementTabProps {
  onAccountDetailView: (isDetailView: boolean, title?: string, account?: any) => void;
  isEditingTags?: boolean;
}

const AccountManagementTab = forwardRef<AccountManagementDashboardRef, AccountManagementTabProps>(
  ({ onAccountDetailView, isEditingTags }, ref) => {
    return <AccountManagementDashboard ref={ref} onAccountDetailView={onAccountDetailView} isEditingTags={isEditingTags} />;
  }
);

AccountManagementTab.displayName = 'AccountManagementTab';

export default AccountManagementTab;