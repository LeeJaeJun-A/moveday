"use client";

import React, { useEffect, useRef } from "react";
import { IconClose } from "./Icons";

interface DialogProps {
  title: string;
  variant: "drawer" | "finder";
  onClose: () => void;
  children: React.ReactNode;
}

export function Dialog({ title, variant, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog dialog-${variant} no-print`}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            <IconClose size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
