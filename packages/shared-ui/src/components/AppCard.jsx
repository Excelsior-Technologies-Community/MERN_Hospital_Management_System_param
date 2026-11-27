import React from 'react';

export function AppCard({ title, subtitle, children, style = {}, className = '' }) {
  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl p-6 shadow-sm font-sans ${className}`}
      style={style}
    >
      {title && (
        <div className="mb-4">
          <h3 className="m-0 mb-1 text-lg font-semibold text-slate-900">
            {title}
          </h3>
          {subtitle && (
            <p className="m-0 text-sm text-slate-500">
              {subtitle}
            </p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
