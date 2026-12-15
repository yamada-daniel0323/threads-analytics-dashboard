import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  iconColor?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-gray-500"
}) => {
  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      {/* タイトル行（アイコン + タイトル） */}
      <div className="flex items-center text-sm text-gray-500 gap-2">
        <Icon className={`h-4 w-4 ${iconColor}`} />
        <span>{title}</span>
      </div>
      
      {/* メイン数値 */}
      <div className="text-2xl font-bold text-gray-900 mt-1">
        {value}
      </div>
      
      {/* サブ情報 */}
      <div className="text-sm text-gray-500 mt-0.5">
        {subtitle}
      </div>
    </div>
  );
};

export default MetricCard;