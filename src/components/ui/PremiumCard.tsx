import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface PremiumCardProps extends HTMLMotionProps<"div"> {
  hoverEffect?: boolean;
  glass?: boolean;
  noPadding?: boolean;
}

export const PremiumCard = React.forwardRef<HTMLDivElement, PremiumCardProps>(
  ({ className, hoverEffect = true, glass = true, noPadding = false, children, ...props }, ref) => {
    return (
      <motion.div
        ref={ref}
        whileHover={hoverEffect ? { y: -2, boxShadow: "0 10px 40px -10px rgba(0,0,0,0.5)" } : undefined}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className={cn(
          "rounded-[22px] overflow-hidden relative",
          glass ? "bg-card border border-border" : "bg-card border border-border-2",
          !noPadding && "p-[18px]",
          className
        )}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);
PremiumCard.displayName = 'PremiumCard';
