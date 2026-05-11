interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const statusConfig: Record<string, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-yellow-100 text-yellow-700' },
  confirmed: { label: 'Confirmed', className: 'bg-blue-100 text-blue-700' },
  processing: { label: 'Processing', className: 'bg-blue-100 text-blue-700' },
  ordered_from_supplier: { label: 'Ordered', className: 'bg-purple-100 text-purple-700' },
  shipped: { label: 'Shipped', className: 'bg-indigo-100 text-indigo-700' },
  delivered: { label: 'Delivered', className: 'bg-green-100 text-green-700' },
  cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-600' },
  refunded: { label: 'Refunded', className: 'bg-orange-100 text-orange-700' },
  failed: { label: 'Failed', className: 'bg-red-100 text-red-600' },
  in_stock: { label: 'In Stock', className: 'bg-green-100 text-green-700' },
  low_stock: { label: 'Low Stock', className: 'bg-yellow-100 text-yellow-700' },
  out_of_stock: { label: 'Out of Stock', className: 'bg-red-100 text-red-600' },
  discontinued: { label: 'Discontinued', className: 'bg-gray-100 text-gray-600' },
  amazon: { label: 'Amazon', className: 'bg-orange-100 text-orange-700' },
  bestbuy: { label: 'Best Buy', className: 'bg-blue-100 text-blue-700' },
  walmart: { label: 'Walmart', className: 'bg-yellow-100 text-yellow-800' },
  ebay: { label: 'eBay', className: 'bg-red-100 text-red-700' },
  aliexpress: { label: 'AliExpress', className: 'bg-orange-100 text-orange-700' },
  custom: { label: 'Custom', className: 'bg-gray-100 text-gray-700' },
};

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const config = statusConfig[status] || { label: status, className: 'bg-gray-100 text-gray-600' };
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span className={`inline-flex items-center font-medium rounded-full ${sizeClass} ${config.className}`}>
      {config.label}
    </span>
  );
}
