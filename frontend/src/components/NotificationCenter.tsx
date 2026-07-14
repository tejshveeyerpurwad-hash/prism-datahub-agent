import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, Loader2, X, Info, AlertTriangle, AlertCircle, CheckCircle } from 'lucide-react';
import { Notification } from '../types';
import { api } from '../services/api';

export const NotificationCenter: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const [notifs, count] = await Promise.all([
        api.listNotifications(true),
        api.getUnreadCount(),
      ]);
      setNotifications(notifs.data || []);
      setUnreadCount(count.unread_count || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkRead = async (id: string) => {
    await api.markNotificationRead(id);
    setNotifications(prev => prev.filter(n => n.id !== id));
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    await api.markAllNotificationsRead();
    setNotifications([]);
    setUnreadCount(0);
    setLoading(false);
  };

  const getIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <AlertCircle className="h-4 w-4 text-red-400" />;
      case 'high': return <AlertTriangle className="h-4 w-4 text-amber-400" />;
      case 'success': return <CheckCircle className="h-4 w-4 text-emerald-400" />;
      default: return <Info className="h-4 w-4 text-indigo-400" />;
    }
  };

  return (
    <div ref={dropdownRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-zinc-400 hover:text-zinc-200 transition-colors"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-mono font-bold h-4 w-4 rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 glass-panel rounded-xl shadow-2xl border border-zinc-800 z-50 max-h-[500px] flex flex-col">
          <div className="flex items-center justify-between p-4 border-b border-zinc-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                disabled={loading}
                className="text-[10px] text-primary hover:text-primary/80 flex items-center space-x-1"
              >
                {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCheck className="h-3 w-3" />}
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="overflow-y-auto flex-1">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-600">
                <Bell className="h-6 w-6 mx-auto mb-2 text-zinc-700" />
                <p>No unread notifications</p>
              </div>
            ) : (
              notifications.map(n => (
                <div key={n.id} className="p-4 border-b border-zinc-800/40 hover:bg-zinc-900/30 transition-colors group">
                  <div className="flex space-x-3">
                    <div className="flex-shrink-0 mt-0.5">{getIcon(n.severity)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-zinc-200">{n.title}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">{n.message}</p>
                      <p className="text-[9px] text-zinc-600 font-mono mt-1">
                        {new Date(n.created_at || '').toLocaleString()}
                      </p>
                    </div>
                    <button
                      onClick={() => handleMarkRead(n.id)}
                      className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-zinc-300 transition-all"
                      title="Mark as read"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationCenter;
