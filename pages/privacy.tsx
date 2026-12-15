import React from 'react';
import Link from 'next/link';

const PrivacyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
      <div className="max-w-2xl w-full bg-white rounded-xl shadow p-8">
        <h1 className="text-2xl font-bold text-gray-900">プライバシーポリシー</h1>
        <p className="mt-4 text-gray-700 text-sm">
          このページはプレースホルダーです。正式なプライバシーポリシーの内容は後日掲載されます。
        </p>
        <div className="mt-6">
          <Link href="/auth/signup" className="text-orange-600 hover:underline">サインアップに戻る</Link>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPage;