import type { ParsedApiError } from '../../api/error';
import { ApiErrorAlert, Card, EmptyState, Loading } from '../../components/common';
import type { AlertNotificationItem } from '../../types/alerts';
import { formatDateTime } from '../../utils/format';
import { formatNotificationChannel, formatNotificationStatus } from './alertsPageUtils';
import { BellRing } from 'lucide-react';
import type React from 'react';

export interface AlertsPageNotificationsProps {
  notifications: AlertNotificationItem[];
  notificationsError: ParsedApiError | null;
  notificationsLoading: boolean;
  setNotificationsError: React.Dispatch<React.SetStateAction<ParsedApiError | null>>;
}

export const AlertsPageNotifications: React.FC<AlertsPageNotificationsProps> = ({
  notifications,
  notificationsError,
  notificationsLoading,
  setNotificationsError,
}) => (
  <>
  {notificationsError ? <ApiErrorAlert error={notificationsError} onDismiss={() => setNotificationsError(null)} /> : null}
  <Card title="通知尝试记录" subtitle="通知结果" variant="bordered" padding="md">
    {notificationsLoading ? <Loading label="正在加载通知尝试记录" /> : null}
    {!notificationsLoading && notifications.length === 0 ? (
      <EmptyState
        icon={<BellRing className="h-6 w-6" />}
        title="暂无通知尝试记录"
        description="当前没有可展示的通知尝试明细；告警触发仍会按已配置通知渠道发送。"
      />
    ) : null}
    {!notificationsLoading && notifications.length > 0 ? (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-border/60 text-xs uppercase text-muted-text">
            <tr>
              <th className="px-3 py-2 font-medium">渠道</th>
              <th className="px-3 py-2 font-medium">状态</th>
              <th className="px-3 py-2 font-medium">错误码</th>
              <th className="px-3 py-2 font-medium">耗时</th>
              <th className="px-3 py-2 font-medium">时间</th>
              <th className="px-3 py-2 font-medium">诊断</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {notifications.map((notification) => (
              <tr key={notification.id}>
                <td className="px-3 py-3">{formatNotificationChannel(notification.channel)}</td>
                <td className="px-3 py-3">{formatNotificationStatus(notification)}</td>
                <td className="px-3 py-3">{notification.errorCode ?? '--'}</td>
                <td className="px-3 py-3">{notification.latencyMs == null ? '--' : `${notification.latencyMs}ms`}</td>
                <td className="px-3 py-3">{formatDateTime(notification.createdAt)}</td>
                <td className="px-3 py-3">{notification.diagnostics ?? '--'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : null}
  </Card>
  </>
);
