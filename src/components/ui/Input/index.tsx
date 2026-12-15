import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

export const Input: React.FC<InputProps> = ({ className = '', ...props }) => {
  const baseClasses = [
    'flex',
    'h-10',
    'w-full',
    'rounded-md',
    'border',
    'border-gray-300',
    'bg-white',
    'px-3',
    'py-2',
    'text-sm',
    'placeholder:text-gray-400',
    'focus-visible:outline-none',
    'focus-visible:ring-2',
    'focus-visible:ring-orange-500',
    'focus-visible:ring-offset-2',
    'focus-visible:ring-offset-white',
    'disabled:cursor-not-allowed',
    'disabled:opacity-50',
  ].join(' ');

  return (
    <input
      {...props}
      className={`${baseClasses} ${className}`}
    />
  );
};

export default Input;