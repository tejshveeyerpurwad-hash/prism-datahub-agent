import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../services/AuthContext';
import { auth } from '../services/api';

export const SessionTimeoutWarning: React.FC = () => {
  const { user } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (!user) return;
    const checkSession = async () => {
      try {
        const session = await auth.validateSession();
        if (session.valid && session.expires_at) {
          const expires = new Date(session.expires_at).getTime();
          const now = Date.now();
          const remaining = Math.max(0, expires - now);
          if (remaining > 0 && remaining < 300000) {
            setShowWarning(true);
            setTimeLeft(Math.ceil(remaining / 60000));
          }
        }
      } catch {
        // ignore
      }
    };
    checkSession();
    const iv = setInterval(checkSession, 60000);
    return () => clearInterval(iv);
  }, [user]);

  const extendSession = useCallback(async () => {
    try {
      await auth.refreshToken();
      setShowWarning(false);
    } catch {
      // ignore
    }
  }, []);

  if (!showWarning) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className="fixed bottom-6 right-6 z-50">
      <div className="bg-amber-950/90 border border-amber-800/60 backdrop-blur-xl rounded-xl p-4 shadow-2xl max-w-xs">
        <p className="text-[11px] text-amber-300 font-medium mb-1">Session expiring soon</p>
        <p className="text-[10px] text-amber-400/80 font-mono mb-3">
          Your session will expire in about {timeLeft} minute{timeLeft !== 1 ? 's' : ''}. Extend to continue working.
        </p>
        <button
          onClick={extendSession}
          className="w-full bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-medium py-2 rounded-lg transition-colors"
        >
          Extend Session
        </button>
      </div>
    </motion.div>
  );
};

export default SessionTimeoutWarning;
