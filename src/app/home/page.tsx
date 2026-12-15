"use client";
import { useEffect, useState } from "react";

export default function Home() {
  const [accounts, setAccounts] = useState<any[]>([]);

  useEffect(() => {
    // あなたのユーザーIDに置き換え
    fetch("/api/recommendations?userId=USER_ID_HERE")
      .then((res) => res.json())
      .then((data) => setAccounts(data.recommendations));
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">おすすめアカウント（理想層20件）</h1>
      {accounts.length === 0 ? (
        <p className="text-gray-500">おすすめを取得中...</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => (
            <li
              key={acc.id}
              className="p-5 border border-gray-200 rounded-2xl shadow-sm hover:shadow-md transition-all bg-white"
            >
              <p className="text-lg font-semibold">{acc.username}</p>
              <p className="text-sm text-gray-600">
                フォロワー数: {acc.followers_count.toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                engagement: {(acc.engagement_rate * 100).toFixed(1)}% / active:{" "}
                {acc.active_days}日
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}