type Props = {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
};

const sizes = {
  sm: 44,
  md: 72,
  lg: 96,
  xl: 128,
};

/** Логотип из /logo/wintozo-logo.jpg — палитра тем подобрана под него */
export default function BrandLogo({ size = 'md', className = '' }: Props) {
  const px = sizes[size];
  return (
    <img
      src="/logo/wintozo-logo.jpg"
      width={px}
      height={px}
      alt="Wintozo"
      className={`brand-logo brand-logo--${size} ${className}`.trim()}
      draggable={false}
    />
  );
}
