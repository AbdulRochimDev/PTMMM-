"use client";
import React from 'react';

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  helpText?: string;
  id?: string;
};

export function Input({ label, helpText, id, className = '', ...props }: InputProps) {
  return (
    <div className="stack">
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <input id={id} className={`input ${className}`} {...props} />
      {helpText && <small className="help">{helpText}</small>}
    </div>
  );
}

export default Input;