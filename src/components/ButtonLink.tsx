import { Link, type LinkProps } from 'react-router';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonStyles';

export interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

/** A link that looks like a Button — for navigation, not actions. */
export function ButtonLink({ variant, size, fullWidth, className = '', ...props }: ButtonLinkProps) {
  return <Link className={`${buttonClasses(variant, size, fullWidth)} ${className}`} {...props} />;
}
