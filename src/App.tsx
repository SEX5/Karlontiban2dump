/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  UserPlus, 
  RefreshCw, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  History,
  Activity,
  LogOut,
  Settings,
  Eye,
  ArrowLeft,
  Calendar,
  Lock,
  Database,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AccountDetail } from './components/AccountDetail';

interface Account {
  username: string;
  password?: string;
  status: string;
  expiry_date: string;
  last_backup: string;
  created_at?: string;
  repair_count?: number;
}

export default function App() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState<{ lastWorkerRun: string | null, status: string } | null>(null);
  const [form, setForm] = useState({ email: '', password: '', days: 1000 });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [isViewingDetails, setIsViewingDetails] = useState(false);

  const fetchAccounts = async () => {
    try {
      const res = await fetch('/api/accounts');
      const data = await res.json();
      if (Array.isArray(data)) {
        setAccounts(data);
        setError(null);
      } else if (data.error) {
        setError(data.error);
        setAccounts([]);
      }
    } catch (err) {
      console.error('Failed to fetch accounts');
      setError('Failed to connect to monitoring service');
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSystemStatus = async () => {
    try {
      const res = await fetch('/api/system/status');
      const data = await res.json();
      setSystemStatus(data);
    } catch (err) {
      console.error('Failed to fetch system status');
    }
  };

  useEffect(() => {
    fetchAccounts();
    fetchSystemStatus();
    const interval = setInterval(() => {
      fetchAccounts();
      fetchSystemStatus();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add account');
      
      setForm({ email: '', password: '', days: 1000 });
      fetchAccounts();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const [confirmData, setConfirmData] = useState<{ type: 'remove' | 'wipe', username: string } | null>(null);

  const handleDelete = async (username: string) => {
    try {
      const res = await fetch(`/api/accounts/${username}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setSuccess(`Account ${username} removed from monitoring.`);
      fetchAccounts();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error('Failed to delete account');
      setError('Failed to remove account from monitoring');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleWipe = async (username: string) => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/accounts/${username}/wipe`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to wipe account');
      setSuccess(`Account ${username} has been permanently wiped.`);
      fetchAccounts();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err: any) {
      setError('Wipe operation failed');
      setTimeout(() => setError(null), 3000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRepair = async (username: string) => {
    setIsSubmitting(true);
    setSuccess(`Attempting to repair ${username}...`);
    try {
      const res = await fetch(`/api/accounts/${username}/repair`, { method: 'POST' });
      if (!res.ok) throw new Error('Repair failed');
      setSuccess(`Account ${username} successfully repaired.`);
      fetchAccounts();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(`Failed to repair ${username}`);
      setTimeout(() => setError(null), 3000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewDetails = async (username: string) => {
    try {
      const res = await fetch(`/api/accounts/${username}`);
      const data = await res.json();
      if (data.username) {
        setSelectedAccount(data);
        setIsViewingDetails(true);
      }
    } catch (err) {
      setError(`Failed to load details for ${username}`);
    }
  };

  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  const activeCount = safeAccounts.filter(a => a.status === 'active').length;
  const repairedCount = safeAccounts.length - activeCount;

  return (
    <div className="flex flex-col min-h-screen bg-[#0A0B0E] text-[#E2E8F0] font-sans">
      {/* Notifications */}
      <div className="fixed top-20 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-red-500/90 text-white px-4 py-3 rounded shadow-lg text-xs font-bold uppercase tracking-wider flex items-center gap-3 backdrop-blur-md"
            >
              <AlertTriangle className="w-4 h-4" />
              {error}
            </motion.div>
          )}
          {success && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-[#10B981]/90 text-white px-4 py-3 rounded shadow-lg text-xs font-bold uppercase tracking-wider flex items-center gap-3 backdrop-blur-md"
            >
              <div className="w-4 h-4 rounded-full border-2 border-white flex items-center justify-center text-[10px]">✓</div>
              {success}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmData && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0F1115] border border-white/10 p-6 rounded-lg max-w-sm w-full shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4 text-red-500">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="font-bold uppercase tracking-wider text-sm">Confirm Action</h3>
              </div>
              <p className="text-gray-400 text-xs leading-relaxed mb-6">
                {confirmData.type === 'remove' 
                  ? `Are you sure you want to stop monitoring ${confirmData.username}? This will only remove them from this dashboard.`
                  : `WARNING: This will permanently DELETE the CarX game account for ${confirmData.username}. This action CANNOT be undone.`
                }
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setConfirmData(null)}
                  className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 rounded text-[10px] uppercase font-bold tracking-widest transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    if (confirmData.type === 'remove') handleDelete(confirmData.username);
                    else handleWipe(confirmData.username);
                    setConfirmData(null);
                  }}
                  className={`flex-1 px-4 py-2 rounded text-[10px] uppercase font-bold tracking-widest transition-colors ${
                    confirmData.type === 'remove' ? 'bg-white text-black hover:bg-gray-200' : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Header */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-4 md:px-8 bg-[#0F1115] shrink-0 sticky top-0 z-20">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="w-8 h-8 bg-[#10B981] rounded flex items-center justify-center font-bold text-black shrink-0">CX</div>
          <h1 className="text-sm md:text-lg font-bold tracking-tight uppercase truncate">
            CarX <span className="text-[#10B981]">Auto-Sync</span> <span className="hidden sm:inline">v1.0</span>
          </h1>
        </div>
        <div className="flex items-center gap-4 md:gap-6 text-[10px] md:text-xs">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-gray-500 uppercase font-semibold">Background Worker</span>
            <span className={`${systemStatus?.lastWorkerRun ? 'text-[#10B981]' : 'text-yellow-500'} font-bold uppercase`}>
              {systemStatus?.lastWorkerRun ? 'Operational' : 'Initializing...'}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-gray-500 uppercase font-semibold">Last Heartbeat</span>
            <span className="text-[#3B82F6] font-bold uppercase">
              {systemStatus?.lastWorkerRun 
                ? new Date(systemStatus.lastWorkerRun).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                : '--:--:--'
              }
            </span>
          </div>
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
            <Activity className={`w-4 h-4 md:w-5 md:h-5 ${systemStatus?.lastWorkerRun ? 'text-[#10B981] animate-pulse' : 'text-gray-400'}`} />
          </div>
        </div>
      </header>

      <main className="flex-grow flex flex-col lg:flex-row p-4 md:p-6 gap-6 overflow-hidden">
        <AnimatePresence mode="wait">
          {isViewingDetails && selectedAccount ? (
            <AccountDetail 
              key="details"
              account={selectedAccount} 
              onBack={() => {
                setIsViewingDetails(false);
                setSelectedAccount(null);
                fetchAccounts();
              }}
              onRepair={handleRepair}
            />
          ) : (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-grow flex flex-col lg:flex-row gap-6 w-full overflow-hidden"
            >
              {/* Sidebar */}
              <section className="w-full lg:w-80 flex flex-col gap-6 shrink-0">
          {/* Quick Stats */}
          <div className="bg-[#0F1115] border border-white/10 p-5 rounded-lg">
            <h2 className="text-[10px] font-bold text-gray-400 uppercase mb-4 tracking-[0.2em]">Quick Stats</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col">
                <span className="text-2xl font-light">{safeAccounts.length.toString().padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-500 uppercase font-bold">Monitored</span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-light text-[#10B981]">{activeCount.toString().padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-500 uppercase font-bold">Healthy</span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-light text-red-500">{repairedCount.toString().padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-500 uppercase font-bold">Repaired</span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-light text-blue-400">100<span className="text-xs">%</span></span>
                <span className="text-[10px] text-gray-500 uppercase font-bold">Auto-Rate</span>
              </div>
            </div>
          </div>

          {/* Provision Account Form */}
          <div className="bg-[#0F1115] border border-white/10 p-5 rounded-lg">
            <h2 className="text-[10px] font-bold text-gray-400 uppercase mb-4 tracking-[0.2em]">Provision Account</h2>
            <form onSubmit={handleAddAccount} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase text-gray-500 font-bold tracking-wider px-1">Email Address</label>
                <input 
                  type="email" 
                  required
                  className="bg-black/40 border border-white/10 rounded p-2.5 text-sm focus:border-[#10B981] outline-none transition-colors"
                  placeholder="user@example.com"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase text-gray-500 font-bold tracking-wider px-1">Password</label>
                <input 
                  type="password" 
                  required
                  className="bg-black/40 border border-white/10 rounded p-2.5 text-sm focus:border-[#10B981] outline-none transition-colors"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase text-gray-500 font-bold tracking-wider px-1">Retention (Days)</label>
                <input 
                  type="number" 
                  required
                  min="1"
                  className="bg-black/40 border border-white/10 rounded p-2.5 text-sm focus:border-[#10B981] outline-none transition-colors"
                  value={form.days}
                  onChange={e => setForm({ ...form, days: parseInt(e.target.value) })}
                />
              </div>
              
              {error && (
                <div className="text-[10px] text-red-400 bg-red-400/5 border border-red-400/20 p-2.5 rounded flex items-center gap-2">
                  <AlertTriangle className="w-3 h-3" />
                  {error}
                </div>
              )}

              <button 
                disabled={isSubmitting}
                className="w-full bg-[#10B981] hover:bg-[#10B981]/90 text-black font-black py-3.5 rounded text-[10px] uppercase tracking-widest mt-2 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  'Register & Start Loop'
                )}
              </button>
            </form>
          </div>
        </section>

        {/* Data Grid Section */}
        <section className="flex-grow flex flex-col bg-[#0F1115] border border-white/10 rounded-lg overflow-hidden min-h-[400px]">
          <div className="flex-grow overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-[#14171C] border-b border-white/5 sticky top-0 z-10">
                  <th className="px-5 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Account Identifier</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Network Status</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-widest text-right">Last Backup</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-widest text-right">Expiry</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-widest text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {safeAccounts.map((account) => (
                  <tr 
                    key={account.username}
                    className="hover:bg-white/5 transition-colors group"
                  >
                    <td className="px-5 py-4 flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${account.status === 'active' ? 'bg-[#10B981]' : 'bg-red-500 animate-pulse'}`} />
                      <span className="font-mono text-xs text-gray-300 truncate max-w-[120px] sm:max-w-[200px] md:max-w-none">{account.username}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        account.status === 'active' 
                          ? 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20' 
                          : 'bg-red-500/10 text-red-500 border-red-500/20'
                      }`}>
                        {account.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right text-[11px] text-gray-400 font-medium">
                      {account.last_backup ? `${Math.floor((Date.now() - new Date(account.last_backup).getTime()) / 60000)}m ago` : '-- : --'}
                    </td>
                    <td className="px-5 py-4 text-right text-[11px] text-gray-400 font-medium whitespace-nowrap">
                      {Math.max(0, Math.ceil((new Date(account.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} Days
                    </td>
                    <td className="px-5 py-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleViewDetails(account.username);
                          }}
                          className="text-[9px] uppercase border border-white/20 px-3 py-1.5 rounded bg-white/5 hover:bg-white/20 text-white transition-all cursor-pointer relative z-10 flex items-center gap-1.5"
                        >
                          <Eye className="w-3 h-3" />
                          Details
                        </button>
                        <button 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setConfirmData({ type: 'remove', username: account.username });
                          }}
                          className="text-[9px] uppercase border border-white/20 px-3 py-1.5 rounded bg-white/10 hover:bg-white/30 text-white transition-all cursor-pointer relative z-10"
                        >
                          Remove
                        </button>
                        <button 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRepair(account.username);
                          }}
                          className="text-[9px] uppercase border border-blue-500/30 px-3 py-1.5 rounded bg-blue-500/20 hover:bg-blue-500/40 text-blue-100 transition-all cursor-pointer relative z-10"
                        >
                          Repair
                        </button>
                        <button 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setConfirmData({ type: 'wipe', username: account.username });
                          }}
                          className="text-[9px] uppercase border border-red-500/30 px-3 py-1.5 rounded bg-red-500/20 hover:bg-red-500/40 text-red-100 transition-all cursor-pointer relative z-10"
                        >
                          Wipe
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {safeAccounts.length === 0 && !loading && (
                  <tr>
                    <td colSpan={5} className="px-8 py-20 text-center text-gray-600 text-[10px] uppercase tracking-widest font-bold">
                      No active identifiers detected.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Console Log Area */}
          <div className="mt-auto border-t border-white/10 p-4 bg-black/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-4 text-[9px] md:text-[10px] text-gray-500 uppercase tracking-tighter font-bold">
              <span className="text-gray-400">Log:</span>
              <span className="text-white truncate">[{new Date().toLocaleTimeString()}] Monitoring active accounts...</span>
              <span className="text-[#10B981] shrink-0">Healthy</span>
            </div>
            <div className="text-[10px] text-[#10B981] font-bold uppercase tracking-widest animate-pulse shrink-0">
              Active • Loop Running
            </div>
          </div>
        </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="h-auto md:h-8 bg-[#0F1115] border-t border-white/5 flex flex-col md:flex-row items-center px-8 py-2 md:py-0 justify-between text-[10px] text-gray-600 uppercase font-medium shrink-0 gap-2">
        <div className="flex gap-4 md:gap-6">
          <span>Latency: 42ms</span>
          <span>Supabase DB: Connected</span>
        </div>
        <span className="text-center">© 2024 CarX Managed Systems</span>
      </footer>
    </div>
  );
}

