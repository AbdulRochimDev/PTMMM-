"use client";
import React from 'react';

type ToastProps = {
  message: string;
  type?: 'success' | 'error';
};

export function Toast({ message, type = 'success' }: ToastProps) {
  const cls = `toast ${type === 'success' ? 'toast-success' : 'toast-error'}`;
  return (
    <div role={type === 'error' ? 'alert' : 'status'} aria-live="polite" className={cls}>
      {message}
    </div>
  );
}

export default Toast;