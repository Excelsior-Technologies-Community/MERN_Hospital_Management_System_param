import React from 'react';

const STATUS_CLASSES = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-800 border-rose-200',
  error: 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatusBadge({ status = 'info', label, children, className = '', style = {} }) {
  const badgeClasses = STATUS_CLASSES[status.toLowerCase()] || STATUS_CLASSES.neutral;
  
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide border font-sans ${badgeClasses} ${className}`}
      style={style}
    >
      {label || children}
    </span>
  );
}
