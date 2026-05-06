"use client";

import { useState, useEffect, useCallback, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  getStoredLLMConfig,
  saveLLMConfig,
  clearLLMConfig,
  type LLMProviderConfig,
} from "@/lib/llm/llmConfig";
import { callLLM } from "@/lib/llm/llmClient";

type LLMSettingsPanelProps = {
  onClose: () => void;
  onConfigChange?: () => void;
};

const DEFAULT_CONFIG: LLMProviderConfig = {
  providerName: "OpenAI Compatible",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  modelName: "gpt-4o-mini",
  temperature: 0.6,
};

export default function LLMSettingsPanel({ onClose, onConfigChange }: LLMSettingsPanelProps) {
  const [form, setForm] = useState<LLMProviderConfig>(
    () => getStoredLLMConfig() ?? { ...DEFAULT_CONFIG }
  );
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "success" | "fail">("idle");
  const [testMessage, setTestMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);

  // SSR-safe mount guard
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);

  // ====== 锁定 body 滚动 ======
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // ====== Escape 关闭 ======
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // ====== Form handlers ======
  const handleChange = (field: keyof LLMProviderConfig, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaveMessage("");
    setTestStatus("idle");
    setTestMessage("");
  };

  const handleSave = () => {
    saveLLMConfig(form);
    setSaveMessage("配置已保存。");
    onConfigChange?.();
  };

  const handleClear = () => {
    clearLLMConfig();
    setForm({ ...DEFAULT_CONFIG });
    setSaveMessage("");
    setTestStatus("idle");
    setTestMessage("");
    onConfigChange?.();
  };

  const handleTestConnection = async () => {
    if (!form.apiKey || form.apiKey.trim() === "") {
      setTestStatus("fail");
      setTestMessage("请输入 API 密钥");
      return;
    }
    setTestStatus("testing");
    setTestMessage("正在测试连接…");
    try {
      const result = await callLLM<{ ok: boolean }>({
        moduleName: "testConnection",
        systemPrompt: "You are a JSON API. Return valid JSON only.",
        userPrompt: 'Return exactly {"ok":true}.',
        temperature: 0,
        configOverride: {
          providerName: form.providerName,
          baseUrl: form.baseUrl,
          apiKey: form.apiKey,
          modelName: form.modelName,
          temperature: form.temperature,
        },
      });
      if (result.ok) {
        setTestStatus("success");
        setTestMessage("智能核心已连接");
      } else {
        setTestStatus("fail");
        setTestMessage("连接失败，请检查 API 配置后重试。");
      }
    } catch {
      setTestStatus("fail");
      setTestMessage("连接失败，请检查 API 配置后重试。");
    }
  };

  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose]
  );

  const connected = !!getStoredLLMConfig()?.apiKey;

  // ====== 共享输入框样式 ======
  const inputClass =
    "w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:border-slate-600 dark:bg-slate-800 dark:text-zinc-100 dark:placeholder:text-zinc-500";

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      {/* Overlay */}
      <div className="absolute inset-0 bg-zinc-950/45 backdrop-blur-sm" onClick={handleOverlayClick} />
      {/* Modal */}
      <div
        className="relative z-[1001] flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        style={{ maxHeight: "85vh" }}
      >
        {/* ====== Header ====== */}
        <div className="shrink-0 border-b border-zinc-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">
                智能核心配置
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                配置模型服务后，观复可以使用 AI生成模式完成内容推演。
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  connected
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                    : "bg-zinc-100 text-zinc-400 dark:bg-slate-800 dark:text-zinc-500"
                }`}
              >
                {connected ? "已连接" : "未连接"}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-zinc-400 transition-colors hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
                aria-label="关闭"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* ====== Body (scrollable) ====== */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5" style={{ maxHeight: "calc(85vh - 140px)" }}>
          {/* 服务提供方 */}
          <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            服务提供方
          </label>
          <input
            type="text"
            value={form.providerName}
            onChange={(e) => handleChange("providerName", e.target.value)}
            placeholder="例如：deepseek"
            className={`mb-4 ${inputClass}`}
          />

          {/* 接口地址 */}
          <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            接口地址
          </label>
          <input
            type="text"
            value={form.baseUrl}
            onChange={(e) => handleChange("baseUrl", e.target.value)}
            placeholder="例如：https://api.deepseek.com"
            className={`mb-4 ${inputClass}`}
          />

          {/* API 密钥 */}
          <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            API 密钥
          </label>
          <div className="mb-4 flex gap-2">
            <input
              type={showApiKey ? "text" : "password"}
              value={form.apiKey}
              onChange={(e) => handleChange("apiKey", e.target.value)}
              placeholder="请输入 API 密钥"
              className={`flex-1 ${inputClass}`}
            />
            <button
              type="button"
              onClick={() => setShowApiKey(!showApiKey)}
              className="shrink-0 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-slate-600 dark:text-zinc-400 dark:hover:bg-slate-800"
            >
              {showApiKey ? "隐藏" : "显示"}
            </button>
          </div>

          {/* 模型名称 */}
          <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            模型名称
          </label>
          <input
            type="text"
            value={form.modelName}
            onChange={(e) => handleChange("modelName", e.target.value)}
            placeholder="例如：deepseek-v4-flash"
            className={`mb-4 ${inputClass}`}
          />

          {/* 生成随机性 */}
          <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            生成随机性
          </label>
          <input
            type="number"
            min={0}
            max={2}
            step={0.1}
            value={form.temperature}
            onChange={(e) => handleChange("temperature", parseFloat(e.target.value) || 0)}
            className={`mb-1 ${inputClass}`}
          />
          <p className="mb-4 text-[11px] text-zinc-400 dark:text-zinc-500">
            数值越高，生成越发散；数值越低，输出越稳定。
          </p>

          {/* Status Messages */}
          {saveMessage && (
            <p className="mb-3 text-xs text-emerald-600 dark:text-emerald-400">✓ {saveMessage}</p>
          )}
          {testMessage && (
            <p
              className={`mb-3 text-xs ${
                testStatus === "success"
                  ? "text-emerald-600 dark:text-emerald-400"
                  :               testStatus === "testing"
                    ? "text-zinc-500 dark:text-zinc-400"
                    : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {testStatus === "testing" ? "⏳ " : testStatus === "success" ? "✓ " : "✗ "}
              {testMessage}
            </p>
          )}

          {/* 安全说明 */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              当前配置仅用于本地演示。API 密钥会保存在浏览器 localStorage 中，请勿在公共设备上保存正式密钥。生产环境应改为后端代理或服务端密钥托管。
            </p>
          </div>
        </div>

        {/* ====== Footer ====== */}
        <div className="shrink-0 border-t border-zinc-200 px-6 py-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleTestConnection}
              disabled={testStatus === "testing"}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-zinc-300 dark:hover:bg-slate-800"
            >
              {testStatus === "testing" ? "检测中…" : "测试连接"}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleClear}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-slate-600 dark:text-zinc-400 dark:hover:bg-slate-800"
            >
              清空配置
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-slate-600 dark:text-zinc-400 dark:hover:bg-slate-800"
            >
              关闭
            </button>
            <button
              onClick={handleSave}
              className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
