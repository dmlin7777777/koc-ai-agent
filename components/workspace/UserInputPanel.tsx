"use client";

import { useState, useCallback, Fragment } from "react";

export type UserInputItem = {
  label: string;
  value?: string | string[];
  emptyText?: string;
  /** 锁定字段 — 暂未开放的能力，编辑态显示为 disabled */
  locked?: boolean;
};

/** 统一渲染 value 内容，保证左侧边缘一致 */
function renderInputValue(value: UserInputItem["value"], emptyText?: string) {
  if (Array.isArray(value)) {
    return (
      <ul className="m-0 list-none space-y-1 p-0">
        {value.map((entry, index) => (
          <li key={`${String(entry)}-${index}`} className="min-w-0 break-words">
            {entry}
          </li>
        ))}
      </ul>
    );
  }

  if (value === undefined || value === null || value === "") {
    return <span className="text-zinc-400 dark:text-zinc-500">{emptyText || "未填写"}</span>;
  }

  return <span className="min-w-0 break-words">{value}</span>;
}

type UserInputPanelProps = {
  title?: string;
  description?: string;
  items: UserInputItem[];
  editable?: boolean;
  onEdit?: () => void;
  editLabel?: string;
  /** 保存编辑后的 items（必需以启用编辑模式） */
  onSave?: (items: UserInputItem[]) => void;
  /** 双栏 grid 布局（桌面端） */
  grid?: boolean;
  /** 在底部显示禁用态的"上传图片/视频占位"，仅模块有素材场景时开启 */
  showAssetUploadPlaceholder?: boolean;
  /** 显示"输入已更新"提示 badge */
  showDirtyBadge?: boolean;
  /** 数据来源 badge 文案（如 "示例数据" / "当前输入"），显示为彩色 pill 在右侧 */
  sourceBadge?: string;
  /** 数据来源说明小字（显示在 description 下方） */
  sourceNote?: string;
  /** 加载示例数据回调 */
  onLoadExample?: () => void;
  /** 示例数据是否已加载 — 控制按钮文案为"加载示例数据"/"重置数据" */
  sampleLoaded?: boolean;
};

export default function UserInputPanel({
  title = "你提供的素材与要求",
  description = "这些信息会影响 Agent 当前模块的生成结果。",
  items,
  editable = false,
  onEdit,
  editLabel = "编辑信息",
  onSave,
  showAssetUploadPlaceholder = false,
  showDirtyBadge = false,
  sourceBadge,
  sourceNote,
  grid = false,
  onLoadExample,
  sampleLoaded = false,
}: UserInputPanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState<string[]>([]);
  /** 内部追踪：示例数据是否已加载。与外部 sampleLoaded prop OR 运算 */
  const [internalLoaded, setInternalLoaded] = useState(false);
  const isLoaded = sampleLoaded || internalLoaded;

  /** 进入编辑模式：复制当前 items 到编辑状态 */
  const handleStartEdit = useCallback(() => {
    setEditValues(items.map((item) => {
      if (Array.isArray(item.value)) {
        return item.value.join("、");
      }
      return item.value ?? "";
    }));
    setIsEditing(true);
  }, [items]);

  /** 取消编辑 */
  const handleCancel = useCallback(() => {
    setIsEditing(false);
  }, []);

  /** 保存编辑 */
  const handleSave = useCallback(() => {
    if (!onSave) return;
    const updatedItems = items.map((item, i) => {
      const raw = editValues[i] ?? "";
      // 如果原值是 string[]，保留数组形态
      if (Array.isArray(item.value)) {
        return {
          ...item,
          value: raw
            .split(/[、，,、\n]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        };
      }
      return { ...item, value: raw || undefined };
    });
    onSave(updatedItems.filter((item) => !item.locked));
    setIsEditing(false);
  }, [items, editValues, onSave]);

  /** 更新单个字段 */
  const handleFieldChange = useCallback(
    (index: number, value: string) => {
      setEditValues((prev) => {
        const next = [...prev];
        next[index] = value;
        return next;
      });
    },
    []
  );

  // ====== 渲染：编辑模式 ======
  if (isEditing && onSave) {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-800 dark:bg-blue-950/30">
        {/* Header */}
        <div className="mb-3 flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-600 dark:text-blue-400">
              修改{title.replace(/你提供的|素材与/gi, "")}
            </p>
            <p className="mt-0.5 text-[11px] text-blue-500 dark:text-blue-400">
              修改后保存，当前模块状态将回到就绪。
            </p>
          </div>
        </div>

        {/* Editable fields — 父级 dl grid */}
        <dl className="grid grid-cols-1 gap-y-5 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-x-8">
          {items.map((item, i) => (
            <Fragment key={item.label}>
              <dt className="whitespace-nowrap text-sm font-medium leading-7 text-blue-700 dark:text-blue-300">
                <label htmlFor={`edit-field-${i}`}>{item.label}</label>
              </dt>
              <dd className="min-w-0">
                {item.locked ? (
                  <div className="rounded-lg border border-dashed border-blue-200 bg-white/50 px-3 py-2 text-sm text-blue-400 dark:border-blue-700 dark:bg-zinc-800/50 dark:text-blue-500">
                    {item.emptyText || "即将开放"}
                  </div>
                ) : Array.isArray(item.value) ? (
                  <input
                    id={`edit-field-${i}`}
                    type="text"
                    value={editValues[i] ?? ""}
                    onChange={(e) => handleFieldChange(i, e.target.value)}
                    placeholder="用顿号分隔"
                    className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-zinc-700 placeholder-zinc-300 focus:border-blue-400 focus:outline-none dark:border-blue-700 dark:bg-zinc-800 dark:text-zinc-300 dark:placeholder-zinc-500"
                  />
                ) : (
                  <textarea
                    id={`edit-field-${i}`}
                    value={editValues[i] ?? ""}
                    onChange={(e) => handleFieldChange(i, e.target.value)}
                    rows={2}
                    placeholder={item.emptyText || "输入内容…"}
                    className="w-full resize-none rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-zinc-700 placeholder-zinc-300 focus:border-blue-400 focus:outline-none dark:border-blue-700 dark:bg-zinc-800 dark:text-zinc-300 dark:placeholder-zinc-500"
                  />
                )}
              </dd>
            </Fragment>
          ))}
        </dl>

        {/* Action buttons — 在 field grid 外部 */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700"
          >
            保存本次要求
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700"
          >
            取消
          </button>
        </div>
      </div>
    );
  }

  // ====== 渲染：查看模式 ======
  // 编辑按钮文案：editable + onSave 存在时才可编辑
  const canEdit = editable && !!onSave;

  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/40">
      {/* Header: left (title+description+sourceNote) + right (badge+button) */}
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500 dark:text-zinc-400">
              {title}
            </p>
            {showDirtyBadge && (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900 dark:text-amber-300">
                输入已更新
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
            {description}
          </p>
          {sourceNote && (
            <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
              {sourceNote}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {sourceBadge && (
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${
              sourceBadge === "示例数据"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
            }`}>
              {sourceBadge}
            </span>
          )}
          {canEdit || onEdit ? (
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                if (canEdit) {
                  handleStartEdit();
                } else {
                  onEdit?.();
                }
              }}
              className="shrink-0 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700"
            >
              {canEdit ? editLabel : `${editLabel}（即将开放）`}
            </button>
          ) : null}
          {onLoadExample && (
            <button
              type="button"
              onClick={() => {
                if (isLoaded) { setInternalLoaded(false); onLoadExample(); return; }
                const hasInput = items.some((it) => it.value !== undefined && it.value !== "" && (Array.isArray(it.value) ? it.value.length > 0 : true));
                if (hasInput && !window.confirm("加载示例数据会覆盖当前模块已填写的内容，但不会影响其他模块结果。继续？")) return;
                setInternalLoaded(true);
                onLoadExample();
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isLoaded
                  ? "border-zinc-300 bg-zinc-100 text-zinc-500 hover:bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
                  : "border-dashed border-zinc-300 text-zinc-400 hover:border-zinc-400 hover:text-zinc-600 dark:border-zinc-600 dark:text-zinc-500 dark:hover:border-zinc-500 dark:hover:text-zinc-300"
              }`}
            >
              {isLoaded ? "重置数据" : "加载示例数据"}
            </button>
          )}
        </div>
      </div>

      {/* Items */}
      <dl className={`grid gap-y-3 sm:gap-x-6 ${
        grid
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)]"
      }`}>
        {items.map((item) => (
          <Fragment key={item.label}>
            <dt className={`text-sm font-medium leading-7 text-zinc-400 dark:text-zinc-500 ${grid ? "" : "whitespace-nowrap"}`}>
              {item.label}
            </dt>
            <dd className="min-w-0 text-sm leading-7 text-zinc-700 dark:text-zinc-200">
              <div className="min-w-0 whitespace-pre-wrap break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                {renderInputValue(item.value, item.emptyText)}
              </div>
            </dd>
          </Fragment>
        ))}
      </dl>

      {/* Asset upload placeholder — 仅素材模块启用 */}
      {showAssetUploadPlaceholder && (
        <div className="mt-3 rounded-lg border border-dashed border-zinc-200 bg-white/50 p-3 text-center dark:border-zinc-700 dark:bg-zinc-800/30">
          <svg
            className="mx-auto mb-1 h-5 w-5 text-zinc-300 dark:text-zinc-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
            />
          </svg>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
            上传图片 / 视频（即将开放）
          </p>
        </div>
      )}
    </div>
  );
}
