import React from 'react';

export function LightButton({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  style = {},
  className = '',
  type = 'button',
  ...rest
}) {
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  
  let variantClasses = 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300 focus:ring-slate-300';
  if (isPrimary) {
    variantClasses = 'bg-primary hover:bg-primary-700 text-white border-primary focus:ring-primary/40';
  } else if (isDanger) {
    variantClasses = 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 focus:ring-rose-300';
  }

  const baseClasses = `inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-all duration-150 border focus:outline-none focus:ring-2 focus:ring-offset-1 font-sans ${variantClasses} ${
    disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
  } ${className}`;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={baseClasses}
      style={style}
      {...rest}
    >
      {children}
    </button>
  );
}
