import React from 'react';

interface LoadingMorphButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  status: 'idle' | 'loading' | 'done';
  label: string;
}

export const LoadingMorphButton: React.FC<LoadingMorphButtonProps> = ({
  status,
  label,
  className = '',
  disabled,
  ...rest
}) => {
  const statusCls =
    status === 'loading' ? 'is-l' : status === 'done' ? 'is-d' : '';

  return (
    <button
      type={rest.type || 'submit'}
      disabled={disabled || status === 'loading'}
      className={`btn b1 mag ldb ${statusCls} ${className}`.trim()}
      {...rest}
    >
      <span className="t">{label}</span>
      <span className="spn" aria-hidden="true" />
      <svg
        className="cks"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        aria-hidden="true"
      >
        <path d="M5 13l4 4L19 7" />
      </svg>
    </button>
  );
};
