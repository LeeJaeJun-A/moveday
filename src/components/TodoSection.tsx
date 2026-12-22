"use client";

import React, { useState } from "react";
import { formatDateKo } from "@/lib/moving-calculator";
import type { MovingTimelineTask } from "@/lib/moving-calculator";
import { IconExternal } from "./Icons";

const INITIAL_COUNT = 4;

interface TodoSectionProps {
  tasks: MovingTimelineTask[];
  checked: Record<string, boolean>;
  todayYmd: string | null;
  onToggle: (id: string) => void;
}

export function TodoSection({ tasks, checked, todayYmd, onToggle }: TodoSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const doneCount = tasks.filter((t) => checked[t.id]).length;

  return (
    <section id="todo" className="block no-print">
      <div className="block-head">
        <h2>이사 할 일</h2>
        <span className="tabular">
          {tasks.length}개 중 {doneCount}개 끝
        </span>
      </div>
      <ul className="todo-list">
        {tasks.map((t, i) => {
          const done = Boolean(checked[t.id]);
          const isLate = !done && todayYmd !== null && t.dateStr !== null && t.dateStr < todayYmd;
          return (
            <li key={t.id} className={done ? "is-done" : undefined} hidden={!showAll && i >= INITIAL_COUNT}>
              <input
                id={`todo-${t.id}`}
                type="checkbox"
                checked={done}
                onChange={() => onToggle(t.id)}
              />
              <div>
                <label htmlFor={`todo-${t.id}`}>
                  <span className="todo-when tabular">
                    {t.whenLabel}
                    {t.dateStr ? `, ${formatDateKo(t.dateStr)}` : ""}
                    {isLate ? <strong> 지금 바로 하세요</strong> : null}
                  </span>
                  <span className="todo-title">{t.title}</span>
                </label>
                <p>{t.description}</p>
                {t.actionLinks ? (
                  <div className="link-row">
                    {t.actionLinks.map((l) => (
                      <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
                        {l.label}
                        <IconExternal size={12} />
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className="more-btn" onClick={() => setShowAll((v) => !v)}>
        {showAll ? "접기" : `할 일 ${tasks.length - INITIAL_COUNT}개 더 보기`}
      </button>
    </section>
  );
}
