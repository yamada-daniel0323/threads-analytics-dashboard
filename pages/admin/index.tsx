import React from 'react';
import ProtectedRoute from '../../src/components/common/ProtectedRoute/index';
import AdminDashboard from '../../src/components/features/admin/AdminDashboard/index';

const AdminPage: React.FC = () => {
  return (
    <ProtectedRoute requiredRole="ADMIN">
      <AdminDashboard />
    </ProtectedRoute>
  );
};

export default AdminPage;