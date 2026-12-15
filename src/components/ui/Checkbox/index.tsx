import React from 'react';

interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({ className = '', ...props }) => {
  const baseClasses = [
    'h-4',
    'w-4',
    'rounded',
    'border-gray-300',
    'text-orange-600',
    'focus:ring-orange-500',
  ].join(' ');

  return (
    <input type="checkbox" {...props} className={`${baseClasses} ${className}`} />
  );
};

export default Checkbox;