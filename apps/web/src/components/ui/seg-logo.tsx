import React from 'react';

interface LogoProps {
  size?: number;
  showText?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 32,
  className = '',
}: LogoProps) {
  return (
    <div className={`inline-flex items-center shrink-0 ${className}`}>
      <img
        src="/brand/seg-academy-logo.jpg"
        alt="SEG Academy"
        style={{ height: size, width: 'auto', objectFit: 'contain' }}
        className="rounded-sm"
      />
    </div>
  );
}

export function SegLogo(props: LogoProps) {
  return <BrandLogo {...props} />;
}
