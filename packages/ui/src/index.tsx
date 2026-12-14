import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus:outline-none disabled:opacity-50';
  const variants = {
    primary: 'bg-[#079B55] text-white hover:bg-[#056B3C]',
    secondary: 'bg-[#F7F8F6] text-[#151515] hover:bg-[#E2E6E3]',
    outline: 'border border-[#E2E6E3] bg-white text-[#151515] hover:bg-[#F7F8F6]',
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};
