import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface InteractiveButtonProps extends HTMLMotionProps<"button"> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  children?: React.ReactNode;
}

export const InteractiveButton = React.forwardRef<HTMLButtonElement, InteractiveButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, children, ...props }, ref) => {
    
    const baseStyles = "relative inline-flex items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green disabled:opacity-50 disabled:pointer-events-none overflow-hidden select-none active:scale-[0.98]";
    
    const variants = {
      primary: "bg-green text-black font-bold tracking-[0.02em]",
      secondary: "bg-card border border-border text-white hover:bg-bg-3 font-medium",
      outline: "border border-green/30 text-green hover:bg-green-glow bg-transparent font-semibold",
      ghost: "bg-transparent border border-border-2 text-white hover:border-white/30 font-medium"
    };

    const sizes = {
      sm: "h-9 px-4 text-xs rounded-xl",
      md: "py-[14px] px-4 text-sm rounded-2xl",
      lg: "p-4 text-[15px] rounded-2xl",
      icon: "h-11 w-11 rounded-xl flex items-center justify-center p-0"
    };

    return (
      <motion.button
        ref={ref}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={isLoading || props.disabled}
        {...props}
      >
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-inherit">
            <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
        )}
        <span className={cn(isLoading && "opacity-0 invisible", "flex items-center gap-2")}>{children}</span>
        
        {variant === 'primary' && !isLoading && (
          <div className="absolute top-0 left-0 w-1/2 h-full -skew-x-12 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent hover:animate-[shimmer_1.5s_infinite]" />
        )}
      </motion.button>
    );
  }
);
InteractiveButton.displayName = 'InteractiveButton';
