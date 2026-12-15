"use client";
import React from "react";
import { Button } from "../ui/Button";

export default function SubscriptionForm() {
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">サブスクリプション管理</h2>

      <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-700">現在のプラン</p>
            <h3 className="text-base font-semibold">スタンダードプラン</h3>
          </div>
          <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs">有効</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div className="bg-white rounded-lg border border-gray-100 p-4">
            <p className="text-xs text-gray-500">月額料金</p>
            <p className="text-sm font-medium text-gray-800">¥980 / 月</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-100 p-4">
            <p className="text-xs text-gray-500">次回請求日</p>
            <p className="text-sm font-medium text-gray-800">2025-11-01</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-100 p-4">
            <p className="text-xs text-gray-500">支払い方法</p>
            <p className="text-sm font-medium text-gray-800">Visa **** 1234</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-4">
          <Button variant="outline" className="border border-gray-300 bg-white text-gray-800 hover:bg-gray-50">
            支払い方法を変更
          </Button>
          <Button variant="ghost" className="bg-red-100 text-red-600 hover:bg-red-200">
            プランを解約
          </Button>
        </div>
        <p className="text-xs text-gray-500 mt-2">プランの変更や解約はいつでも可能です。解約後も当月末までは利用できます。</p>
      </div>
    </div>
  );
}