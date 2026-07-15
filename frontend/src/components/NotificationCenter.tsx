import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCheck, Loader2, X, Info, AlertTriangle, AlertCircle, CheckCircle } from 'lucide-react';
import { Notification } from '../types';
import { api } from '../services/api';

const typeConfig: Record<string, { icon: React.ReactNode; bg: string }> = {
  info: { icon: <Info className="h-3.5 w-3.5 text-blue-400" />, bg: 'bg-blue-950/30 border-blue-800/20' },
  warning: { icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />, bg: 'bg-amber-950/30 border-amber-800/20' },
  error: { icon: <AlertCircle className="h-3.5 w-3.5 text-red-400" />, bg: 'bg-red-950/30 border-red-800/20' },
  success: { icon: <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />, bg: 'bg-emerald-950/30 border-emerald-800/20' },
};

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
    } catch { /* ignore */ }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const markAllRead = async () => {
    setLoading(true);
    try {
      await api.markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch { /* ignore */ }
    setLoading(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button onClick={() => setIsOpen(!isOpen)} aria-label="Notifications"
        className="relative p-2 rounded-lg hover:bg-zinc-800/60 transition-colors">
        <Bell className="h-5 w-5 text-zinc-400" />
        {unreadCount > 0 && (
          <motion.span key={unreadCount} initial={{ scale: 0 }} animate={{ scale: 1 }}
            className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-red-500 text-white text-[8px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }} transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-[380px] max-h-[500px] glass-panel-strong rounded-xl border border-zinc-700/40 shadow-2xl shadow-black/50 overflow-hidden z-50">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800/60">
              <h3 className="text-xs font-semibold text-zinc-200">Notifications</h3>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button onClick={markAllRead} disabled={loading}
                    className="text-[9px] text-primary hover:text-primary/80 font-mono transition-colors flex items-center gap-1">
                    {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCheck className="h-3 w-3" />}
                    Mark all read
                  </button>
                )}
                <button onClick={() => setIsOpen(false)} className="text-zinc-600 hover:text-zinc-400 transition-colors">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto max-h-[400px]">
              {notifications.length === 0 ? (
                <div className="text-center py-10">
                  <Bell className="h-6 w-6 text-zinc-700 mx-auto mb-2" />
                  <p className="text-[11px] text-zinc-500">No notifications yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/40">
                  {notifications.map((n, i) => {
                    const tc = typeConfig[n.notification_type] || typeConfig.info;
                    return (
                      <motion.div key={n.id || i} initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
                        className={`px-4 py-3 ${!n.is_read ? 'bg-zinc-800/20' : ''} hover:bg-zinc-800/10 transition-colors cursor-pointer`}>
                        <div className="flex gap-3">
                          <div className={`mt-0.5 h-7 w-7 rounded-lg ${tc.bg} border flex items-center justify-center shrink-0`}>
                            {tc.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-zinc-200 leading-snug line-clamp-2">{n.message}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[9px] text-zinc-600 font-mono">{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</span>
                              {!n.is_read && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationCenter;
