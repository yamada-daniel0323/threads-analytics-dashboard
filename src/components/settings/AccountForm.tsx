"use client";
import React, { useState } from "react";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { Mail, Lock, AlertTriangle } from "lucide-react";
import { useNextAuth } from "../../hooks/useNextAuth";

export default function AccountForm() {
  const { user } = useNextAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleChangePassword = async () => {
    setError(null);
    setSuccess(null);

    if (!currentPassword || !newPassword) {
      setError("現在のパスワードと新しいパスワードは必須です。");
      return;
    }
    if (newPassword.length < 8) {
      setError("新しいパスワードは8文字以上にしてください。");
      return;
    }
    if (confirmNewPassword && newPassword !== confirmNewPassword) {
      setError("新しいパスワードと確認用パスワードが一致しません。");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || "パスワード変更に失敗しました。");
        return;
      }

      setSuccess("パスワードを変更しました。");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (e) {
      setError("通信エラーが発生しました。時間をおいて再試行してください。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">アカウント設定</h2>

      <div className="space-y-4">
        {/* メールアドレス（読み取り専用） */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-center">
          <div className="relative">
            <Input
              placeholder="メールアドレス"
              value={user?.email || ""}
              readOnly
              className="bg-gray-50"
            />
            <Mail className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
          <span className="text-gray-400 text-sm font-medium">変更不可</span>
        </div>

        {/* パスワード変更 */}
        <div className="space-y-3">
          <div className="relative">
            <Input
              placeholder="現在のパスワード"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="pr-10"
            />
            <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
          <div className="relative">
            <Input
              placeholder="新しいパスワード（8文字以上）"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="pr-10"
            />
            <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
          <div className="relative">
            <Input
              placeholder="新しいパスワード（確認）"
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="pr-10"
            />
            <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-600">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md text-sm text-green-700">
              {success}
            </div>
          )}

          <div>
            <Button
              variant="primary"
              className="bg-orange-500 text-white hover:bg-orange-600"
              onClick={handleChangePassword}
              disabled={loading}
            >
              {loading ? "変更中..." : "パスワードを変更"}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center text-sm text-red-500">
        <AlertTriangle className="w-4 h-4 mr-2" />
        <p>メールアドレスの変更はサポートまでお問い合わせください。</p>
      </div>
    </div>
  );
}