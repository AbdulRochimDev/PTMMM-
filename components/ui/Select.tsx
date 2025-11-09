"use client";
import React from 'react';

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  helpText?: string;
  id?: string;
};

export function Select({ label, helpText, id, className = '', children, ...props }: SelectProps) {
  return (
    <div className="stack">
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <select id={id} className={`select ${className}`} {...props}>
        {children}
      </select>
      {helpText && <small className="help">{helpText}</small>}
    </div>
  );
}

export default Select;