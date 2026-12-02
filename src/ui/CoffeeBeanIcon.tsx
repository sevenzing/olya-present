import type { CSSProperties } from 'react';

type CoffeeBeanIconProps = {
  className?: string;
  style?: CSSProperties;
};

export function CoffeeBeanIcon({ className, style }: CoffeeBeanIconProps) {
  return (
    <img className={className} style={style} src="/coffee-bean.svg" alt="" aria-hidden="true" />
  );
}
