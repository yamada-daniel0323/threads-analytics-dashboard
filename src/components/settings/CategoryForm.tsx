"use client";
import React, { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { X } from "lucide-react";

const allCategories = [
  "ビジネス",
  "マーケティング",
  "テクノロジー",
  "デザイン",
  "スタートアップ",
  "ライフスタイル",
  "教育",
  "投資",
];

export default function CategoryForm() {
  const [selected, setSelected] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const SETTINGS_API = "/api/settings";

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(SETTINGS_API, { method: "GET" });
        if (res.ok) {
          const data = await res.json();
          const s = data?.settings;
          if (Array.isArray(s?.selectedCategories)) {
            setSelected(s.selectedCategories.slice(0, 3));
            return;
          }
        }
      } catch (e) {
        setError("カテゴリ設定の読み込みに失敗しました");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const toggleCategory = (cat: string) => {
    setSelected((prev) => {
      if (prev.includes(cat)) {
        return prev.filter((c) => c !== cat);
      }
      if (prev.length >= 3) return prev; // 最大3つ
      return [...prev, cat];
    });
  };

  const removeCategory = (cat: string) => {
    setSelected((prev) => prev.filter((c) => c !== cat));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch(SETTINGS_API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedCategories: selected }),
      });
      if (!res.ok) throw new Error("Failed to save categories");
    } catch (e) {
      setError("保存に失敗しました");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">興味のあるカテゴリ</h2>
      <p className="text-sm text-gray-600">カテゴリを選択（最大3つ）</p>

      <div className="flex flex-wrap gap-2">
        {allCategories.map((cat) => {
          const isSelected = selected.includes(cat);
          return (
            <button
              key={cat}
              onClick={() => toggleCategory(cat)}
              className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                isSelected
                  ? "bg-orange-50 text-orange-600 border border-orange-200"
                  : "bg-white text-gray-700 border border-gray-300 hover:bg-orange-50"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center bg-orange-50 text-orange-600 border border-orange-200 rounded-full px-3 py-1 text-sm"
            >
              {cat}
              <button
                onClick={() => removeCategory(cat)}
                className="ml-2 text-orange-600 hover:text-orange-700"
                aria-label="remove"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {isLoading && <p className="text-sm text-gray-500">読み込み中...</p>}

      <div>
        <Button variant="primary" className="bg-orange-500 text-white hover:bg-orange-600" onClick={handleSave} disabled={isSaving}>
          {isSaving ? "保存中..." : "変更を保存"}
        </Button>
      </div>
    </div>
  );
}