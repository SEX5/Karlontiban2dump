import React from 'react';
import { 
  ArrowLeft, 
  Shield, 
  History, 
  Calendar, 
  Lock, 
  Database, 
  RefreshCw,
  Clock,
  User,
  Info
} from 'lucide-react';
import { motion } from 'motion/react';

interface Account {
  username: string;
  password?: string;
  status: string;
  expiry_date: string;
  last_backup: string;
  created_at?: string;
  repair_count?: number;
}

interface Props {
  account: Account;
  onBack: () => void;
  onRepair: (username: string) => void;
}

export const AccountDetail: React.FC<Props> = ({ account, onBack, onRepair }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex-grow flex flex-col gap-6"
    >
      <div className="flex items-center gap-4 mb-2">
        <button 
          onClick={onBack}
          className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full transition-colors group"
        >
          <ArrowLeft className="w-5 h-5 text-gray-400 group-hover:text-white" />
        </button>
        <div>
          <h2 className="text-xl font-bold uppercase tracking-tight truncate max-w-[300px]">
            {account.username}
          </h2>
          <div className="flex items-center gap-2 mt-1">
             <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                account.status === 'active' 
                  ? 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20' 
                  : 'bg-red-500/10 text-red-500 border-red-500/20'
              }`}>
                {account.status}
              </span>
              <span className="text-[10px] text-gray-500 font-bold uppercase">Game Account Identifier</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Core Credentials */}
        <div className="bg-[#0F1115] border border-white/10 p-6 rounded-lg flex flex-col gap-4">
          <div className="flex items-center gap-3 text-blue-400 mb-2">
            <Shield className="w-5 h-5" />
            <h3 className="text-xs font-bold uppercase tracking-widest">Credentials</h3>
          </div>
          
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase">Login Email</span>
            <div className="bg-black/20 p-3 rounded border border-white/5 font-mono text-sm break-all">
              {account.username}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase">Password</span>
            <div className="bg-black/20 p-3 rounded border border-white/5 font-mono text-sm flex items-center justify-between">
              <span>{account.password || '••••••••'}</span>
              <Lock className="w-3 h-3 text-gray-600" />
            </div>
          </div>
        </div>

        {/* Sync Metadata */}
        <div className="bg-[#0F1115] border border-white/10 p-6 rounded-lg flex flex-col gap-4">
          <div className="flex items-center gap-3 text-purple-400 mb-2">
            <RefreshCw className="w-5 h-5" />
            <h3 className="text-xs font-bold uppercase tracking-widest">Maintenance Stats</h3>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-gray-500 font-bold uppercase">Repaired</span>
              <div className="text-2xl font-light text-blue-400">
                {account.repair_count || 0}<span className="text-xs ml-1 text-gray-500">times</span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-gray-500 font-bold uppercase">Health</span>
              <div className="text-2xl font-light text-[#10B981]">
                {account.status === 'active' ? '100%' : '0%'}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1 mt-2">
            <span className="text-[10px] text-gray-500 font-bold uppercase">Last Synchronization</span>
            <div className="flex items-center gap-2 text-xs text-gray-300">
              <Clock className="w-3 h-3 text-gray-500" />
              {account.last_backup ? new Date(account.last_backup).toLocaleString() : 'Never'}
            </div>
          </div>
        </div>

        {/* Subscription Info */}
        <div className="bg-[#0F1115] border border-white/10 p-6 rounded-lg flex flex-col gap-4">
          <div className="flex items-center gap-3 text-orange-400 mb-2">
            <Calendar className="w-5 h-5" />
            <h3 className="text-xs font-bold uppercase tracking-widest">Subscription</h3>
          </div>
          
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase">Added On</span>
            <div className="text-sm text-gray-300">
              {account.created_at ? new Date(account.created_at).toLocaleDateString() : '--'}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase">Expires In</span>
            <div className="text-lg font-medium text-white">
              {Math.max(0, Math.ceil((new Date(account.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} Days
            </div>
            <span className="text-[10px] text-gray-500 italic">
              Auto-deletion at {new Date(account.expiry_date).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="bg-[#0F1115] border border-white/10 p-6 rounded-lg">
        <h3 className="text-xs font-bold uppercase tracking-widest mb-4">Account Control</h3>
        <div className="flex flex-wrap gap-4">
          <button 
            onClick={() => onRepair(account.username)}
            className="px-6 py-3 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 rounded text-xs font-bold uppercase tracking-widest text-blue-100 transition-all flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Manual Force Repair
          </button>
          
          <button 
            className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded text-xs font-bold uppercase tracking-widest text-gray-400 transition-all flex items-center gap-2 cursor-not-allowed"
            disabled
          >
            <Database className="w-4 h-4" />
            Download Backup
          </button>
        </div>
      </div>

      <div className="mt-auto flex items-center gap-2 p-4 border border-white/5 rounded-lg bg-white/2">
        <Info className="w-4 h-4 text-gray-500" />
        <p className="text-[10px] text-gray-500 uppercase tracking-wide">
          Sensitive data like passwords are only visible in this detail view for security reasons.
        </p>
      </div>
    </motion.div>
  );
};
