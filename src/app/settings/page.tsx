"use client";
import React, { useState } from "react";
import Sidebar from "../../components/settings/Sidebar";
import ProfileForm from "../../components/settings/ProfileForm";
import CategoryForm from "../../components/settings/CategoryForm";
import SubscriptionForm from "../../components/settings/SubscriptionForm";
import AccountForm from "../../components/settings/AccountForm";

type TabKey = "profile" | "category" | "subscription" | "account";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("profile");

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
          <Sidebar activeTab={activeTab} onChange={setActiveTab} />

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            {activeTab === "profile" && <ProfileForm />}
            {activeTab === "category" && <CategoryForm />}
            {activeTab === "subscription" && <SubscriptionForm />}
            {activeTab === "account" && <AccountForm />}
          </div>
        </div>
      </div>
    </div>
  );
}