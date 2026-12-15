"use client";
import React, { useEffect, useState } from "react";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { storage } from "../../utils/helpers";

const SETTINGS_API = "/api/settings";

const followerRanges = [
  "0〜100",
  "100〜500",
  "500〜1,000",
  "1,000〜3,000",
  "3,000〜10,000",
  "10,000以上",
  "その他",
];

const STORAGE_KEY = "user_profile_settings";

export default function ProfileForm() {
  const [displayName, setDisplayName] = useState("");
  const [threadsUsername, setThreadsUsername] = useState("");
  const [selectedRange, setSelectedRange] = useState<string | null>(null);
  const [customFollowers, setCustomFollowers] = useState<string>("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(SETTINGS_API, { method: "GET" });
        if (res.ok) {
          const data = await res.json();
          const s = data?.settings;
          if (s) {
            if (s.displayName) setDisplayName(s.displayName);
            if (s.threadsUsername) setThreadsUsername(s.threadsUsername);
            if (s.selectedRange) setSelectedRange(s.selectedRange);
            if (typeof s.customFollowers === "number") setCustomFollowers(String(s.customFollowers));
            setSavedAt(new Date().toLocaleString());
            return;
          }
        }
        // Fallback: ローカルストレージ
        const raw = storage.get(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.displayName) setDisplayName(parsed.displayName);
          if (parsed?.threadsUsername) setThreadsUsername(parsed.threadsUsername);
          if (parsed?.selectedRange) setSelectedRange(parsed.selectedRange);
          if (parsed?.customFollowers) setCustomFollowers(String(parsed.customFollowers));
          if (parsed?.savedAt) setSavedAt(parsed.savedAt);
        }
      } catch (e: any) {
        setError("設定の読み込みに失敗しました");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    const payload = {
      displayName,
      threadsUsername,
      selectedRange,
      customFollowers: selectedRange === "その他" ? Number(customFollowers) || null : null,
    };
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch(SETTINGS_API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error("Failed to save settings");
      }
      const now = new Date().toLocaleString();
      setSavedAt(now);

      // バックアップとしてローカルにも保存
      storage.set(STORAGE_KEY, JSON.stringify({ ...payload, savedAt: now }));

      // 設定変更イベントを発火（タブ内同期用）
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("profile-settings:changed", { detail: payload }));
      }
    } catch (e: any) {
      setError("保存に失敗しました。時間を置いて再度お試しください");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">プロフィール設定</h2>
        {savedAt && (
          <span className="text-xs text-gray-500">最終保存: {savedAt}</span>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm text-gray-700">表示名</label>
          <Input value={displayName} onChange={(e: any) => setDisplayName(e.target.value)} placeholder="表示名を入力" />
        </div>
        <div className="space-y-2">
          <label className="text-sm text-gray-700">Threadsユーザー名</label>
          <Input value={threadsUsername} onChange={(e: any) => setThreadsUsername(e.target.value)} placeholder="ユーザー名を入力" />
          <p className="text-xs text-gray-500">@は不要です</p>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {isLoading && <p className="text-sm text-gray-500">読み込み中...</p>}

      <div className="space-y-2">
        <label className="text-sm text-gray-700">現在のフォロワー数</label>
        <div className="flex flex-wrap gap-2">
          {followerRanges.map((range) => {
            const active = selectedRange === range;
            return (
              <button
                key={range}
                onClick={() => setSelectedRange(range)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                  active
                    ? "bg-orange-500 text-white border-orange-500"
                    : "bg-white text-gray-700 border-gray-300"
                }`}
              >
                {range}
              </button>
            );
          })}
        </div>
        {selectedRange === "その他" && (
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-gray-700">任意のフォロワー数</label>
              <Input
                type="number"
                min={0}
                placeholder="例: 2500"
                value={customFollowers}
                onChange={(e: any) => setCustomFollowers(e.target.value)}
              />
              <p className="text-xs text-gray-500">半角数値で入力してください</p>
            </div>
          </div>
        )}
        <p className="text-xs text-gray-500">最適な交流相手を提案するために使用します</p>
      </div>

      <div>
        <Button
          variant="primary"
          className="bg-orange-500 text-white hover:bg-orange-600"
          onClick={handleSave}
          disabled={isSaving}
        >
          {isSaving ? "保存中..." : "変更を保存"}
        </Button>
      </div>
    </div>
  );
}