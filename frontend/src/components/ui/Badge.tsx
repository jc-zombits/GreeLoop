import React from 'react';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background',
  {
    variants: {
      variant: {
        default:
          'bg-surface-muted text-text-secondary hover:bg-surface-hover',
        primary:
          'bg-primary-50 text-primary hover:bg-primary-light',
        secondary:
          'bg-info/15 text-info hover:bg-info/25',
        success:
          'bg-success/15 text-success hover:bg-success/25',
        warning:
          'bg-warning/15 text-warning hover:bg-warning/25',
        danger:
          'bg-danger/15 text-danger hover:bg-danger/25',
        info:
          'bg-primary/15 text-primary hover:bg-primary/25',
        outline:
          'border border-card-border text-text-secondary hover:bg-surface-hover',
      },
      size: {
        sm: 'px-2 py-0.5 text-xs',
        md: 'px-2.5 py-0.5 text-xs',
        lg: 'px-3 py-1 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  children: React.ReactNode;
}

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant, size, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(badgeVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Badge.displayName = 'Badge';

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({ 
  status, 
  className 
}) => {
  const getVariant = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
      case 'disponible':
      case 'completado':
        return 'success';
      case 'pending':
      case 'pendiente':
      case 'en proceso':
        return 'warning';
      case 'inactive':
      case 'inactivo':
      case 'cancelado':
        return 'danger';
      case 'draft':
      case 'borrador':
        return 'secondary';
      default:
        return 'default';
    }
  };

  return (
    <Badge variant={getVariant(status)} className={className}>
      {status}
    </Badge>
  );
};

export const CategoryBadge: React.FC<{ category: string; className?: string }> = ({ 
  category, 
  className 
}) => (
  <Badge variant="primary" className={className}>
    {category}
  </Badge>
);

export const PriorityBadge: React.FC<{ priority: 'low' | 'medium' | 'high'; className?: string }> = ({ 
  priority, 
  className 
}) => {
  const getVariant = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'danger';
      case 'medium':
        return 'warning';
      case 'low':
        return 'info';
      default:
        return 'default';
    }
  };

  const getLabel = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'Alta';
      case 'medium':
        return 'Media';
      case 'low':
        return 'Baja';
      default:
        return priority;
    }
  };

  return (
    <Badge variant={getVariant(priority)} className={className}>
      {getLabel(priority)}
    </Badge>
  );
};
