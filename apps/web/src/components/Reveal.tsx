import { motion, type Variants, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { fadeUp } from '@/lib/animations';

/**
 * Scroll-reveal wrapper: animates its children into view once, when scrolled to.
 */
export function Reveal({
  children,
  variants = fadeUp,
  className,
  once = true,
  amount = 0.3,
  ...rest
}: {
  children: ReactNode;
  variants?: Variants;
  className?: string;
  once?: boolean;
  amount?: number;
} & HTMLMotionProps<'div'>) {
  return (
    <motion.div
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="show"
      viewport={{ once, amount }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
