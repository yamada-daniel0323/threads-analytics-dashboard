"use client";
import React from "react";
import { User, Star, CreditCard, Settings } from "lucide-react";

type TabKey = "profile" | "category" | "subscription" | "account";

interface SidebarProps {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}

const items: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: "profile", label: "プロフィール", icon: <User className="w-4 h-4" /> },
  { key: "category", label: "カテゴリ", icon: <Star className="w-4 h-4" /> },
  { key: "subscription", label: "サブスクリプション", icon: <CreditCard className="w-4 h-4" /> },
  { key: "account", label: "アカウント", icon: <Settings className="w-4 h-4" /> },
];

export default function Sidebar({ activeTab, onChange }: SidebarProps) {
  return (
    <aside className="w-60 bg-white border border-gray-100 rounded-lg p-4 space-y-2">
      {items.map(({ key, label, icon }) => {
        const isActive = activeTab === key;
        return (
          <button
            key={key}
            onClick={() => onChange(key)}
            className={`flex items-center w-full px-3 py-2 rounded-md transition-colors border ${
              isActive
                ? "bg-orange-500 text-white border-orange-500"
                : "bg-white text-gray-700 border-gray-100 hover:bg-orange-50"
            }`}
          >
            <span className={`mr-2 ${isActive ? "text-white" : "text-gray-600"}`}>{icon}</span>
            <span className="text-sm font-medium">{label}</span>
          </button>
        );
      })}
    </aside>
  );
}