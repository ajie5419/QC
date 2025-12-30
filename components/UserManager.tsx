
import React, { useState, useEffect, useRef } from 'react';
import { User, UserRole, Permission, AuditLog } from '../types';
import { dbService } from '../services/db';
import { X, Trash2, ShieldCheck, Save, User as UserIcon, CheckSquare, Square, Key, Server, RefreshCw, Zap, Bot, BrainCircuit, Database, Upload, AlertTriangle, Download, Clock, CalendarCheck, Loader2 } from 'lucide-react';
import { useToast } from './Toast';
import { useConfirm } from '../contexts/ConfirmContext';
import { Modal } from './common/Modal';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './common/Table';
import { useLanguage } from '../contexts/LanguageContext';
import { FormInput } from './common/FormFields';

interface UserManagerProps { isOpen: boolean; onClose: () => void; currentUser: User | null; }

const PERMISSION_GROUPS = [
    {
        label: 'Engineering (工程)',
        perms: [{ key: 'edit_engineering', label: 'Edit Issues (编辑问题)' }] as {key: Permission, label: string}[]
    },
    {
        label: 'After Sales (售后)',
        perms: [{ key: 'edit_aftersales', label: 'Edit Records (编辑反馈)' }] as {key: Permission, label: string}[]
    },
    {
        label: 'Inspection (检验)',
        perms: [{ key: 'edit_inspection', label: 'Edit Inspection (编辑报检)' }] as {key: Permission, label: string}[]
    },
    {
        label: 'Planning (策划)',
        perms: [{ key: 'edit_planning', label: 'Manage Plans/DFMEA (编辑策划)' }] as {key: Permission, label: string}[]
    },
    {
        label: 'System (系统)',
        perms: [
            { key: 'manage_master_data', label: 'Master Data (基础数据)' },
            { key: 'delete_records', label: 'Delete Records (删除数据)' },
            { key: 'export_data', label: 'Export Data (导出数据)' }
        ] as {key: Permission, label: string}[]
    }
];

export const UserManager: React.FC<UserManagerProps> = ({ isOpen, onClose, currentUser }) => {
  const toast = useToast();
  const { confirm } = useConfirm();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'users' | 'logs' | 'system'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [tempPermissions, setTempPermissions] = useState<Permission[]>([]);
  
  // States for actions
  const [isSavingUser, setIsSavingUser] = useState(false);
  
  // System Config State
  const [provider, setProvider] = useState<string>('gemini');
  const [geminiKey, setGeminiKey] = useState('');
  const [deepseekKey, setDeepseekKey] = useState('');
  const [keyStatus, setKeyStatus] = useState<{provider: string, geminiConfigured: boolean, deepseekConfigured: boolean} | null>(null);
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [isProcessingBackup, setIsProcessingBackup] = useState(false);
  
  // Auto Backup State
  const [backupConfig, setBackupConfig] = useState({ enabled: false, time: '02:00', retentionDays: 30 });
  const [serverBackups, setServerBackups] = useState<{name: string, size: number, date: string}[]>([]);
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isAdmin = currentUser?.role === 'Admin';

  useEffect(() => { 
      if (isOpen) {
          loadUsers();
          if (isAdmin) {
              loadLogs();
              checkKeyStatus();
              loadBackupConfig();
              loadServerBackups();
          }
      }
  }, [isOpen, activeTab]);

  const loadUsers = async () => {
    try {
      const data = await dbService.getAllUsers();
      setUsers(data.sort((a, b) => a.role === 'Admin' ? -1 : 1));
    } catch { toast.error(t('msg.failed')); }
  };

  const loadLogs = async () => {
      try {
          const data = await dbService.getLogs();
          setLogs(data);
      } catch { toast.error(t('msg.failed')); }
  };

  const checkKeyStatus = async () => {
      try {
          const status = await dbService.getAISettings();
          setKeyStatus(status);
          setProvider(status.provider || 'gemini');
      } catch (e) { console.error(e); }
  };

  const loadBackupConfig = async () => {
      try {
          const config = await dbService.getBackupConfig();
          setBackupConfig(config);
      } catch (e) { console.error("Failed to load backup config", e); }
  };

  const loadServerBackups = async () => {
      try {
          const files = await dbService.getServerBackups();
          setServerBackups(files);
      } catch (e) { console.error("Failed to load server backups", e); }
  };

  const handleSaveAISettings = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsSavingKey(true);
      try {
          await dbService.saveAISettings({ 
              provider,
              geminiKey: geminiKey || undefined, 
              deepseekKey: deepseekKey || undefined 
          });
          toast.success("AI 配置已更新");
          setGeminiKey('');
          setDeepseekKey('');
          checkKeyStatus();
      } catch (e) { toast.error("配置保存失败"); }
      finally { setIsSavingKey(false); }
  };

  const handleSaveBackupConfig = async () => {
      setIsSavingConfig(true);
      try {
          await dbService.saveBackupConfig(backupConfig);
          toast.success("备份计划已更新");
      } catch (e) { toast.error("配置保存失败"); }
      finally { setIsSavingConfig(false); }
  };

  // --- Backup & Restore Handlers ---

  const handleBackup = async () => {
      setIsProcessingBackup(true);
      try {
          const blob = await dbService.backupDatabase();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `QualityGuard_Backup_${new Date().toISOString().split('T')[0]}.json`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
          toast.success("备份文件已下载");
      } catch (e) {
          toast.error("备份失败，请检查服务器日志");
      } finally {
          setIsProcessingBackup(false);
      }
  };

  const handleRestoreClick = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const confirmed = await confirm({
          title: "⚠️ 危险操作：系统还原",
          message: "此操作将【完全清空】当前所有数据并覆盖为备份文件内容。\n\n该操作不可撤销！确定要继续吗？",
          type: "danger",
          confirmText: "确认覆盖还原"
      });

      if (!confirmed) {
          e.target.value = ''; // Reset input
          return;
      }

      setIsProcessingBackup(true);
      try {
          await dbService.restoreDatabase(file);
          toast.success("系统还原成功！即将刷新页面...");
          setTimeout(() => window.location.reload(), 2000);
      } catch (err: any) {
          toast.error(`还原失败: ${err.message}`);
          setIsProcessingBackup(false);
      }
      e.target.value = ''; // Reset input
  };

  const handleDownloadServerBackup = async (filename: string) => {
      try {
          const blob = await dbService.downloadServerBackup(filename);
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
      } catch (e) { toast.error("下载失败"); }
  };

  const handleDeleteServerBackup = async (filename: string) => {
      if (await confirm({ message: "确定删除此备份文件？", confirmText: "删除", type: 'danger' })) {
          try {
              await dbService.deleteServerBackup(filename);
              loadServerBackups();
              toast.success("删除成功");
          } catch (e) { toast.error("删除失败"); }
      }
  };

  const savePermissions = async (user: User) => {
      if (isSavingUser) return;
      setIsSavingUser(true);
      try {
          await dbService.updateUser({ ...user, permissions: tempPermissions });
          await dbService.addLog({ user: currentUser?.username||'Sys', action: 'UPDATE', targetType: 'User', targetId: user.username, details: 'Perms Updated' });
          setEditingUser(null); 
          await loadUsers(); 
          toast.success(t('msg.updated'));
      } catch (err: any) {
          if (err.message?.includes('CONFLICT')) {
              toast.error("数据冲突，请刷新后重试");
              await loadUsers(); // Reload to get fresh version
          } else {
              toast.error(t('msg.failed'));
          }
      } finally {
          setIsSavingUser(false);
      }
  };

  const handleToggleRole = async (user: User) => {
      const newRole = user.role === 'Admin' ? 'User' : 'Admin';
      const ok = await confirm({
          message: `${t('action.switchRole')} ${user.username} -> ${newRole}?`,
          confirmText: t('common.confirm')
      });
      if (ok) {
          await dbService.updateUser({ ...user, role: newRole }); loadUsers();
      }
  };

  const handleDelete = async (username: string) => {
    const ok = await confirm({
        title: t('action.confirmDelete'),
        message: `${t('msg.confirmDeleteMsg')} (${username})`,
        type: 'danger',
        confirmText: t('action.delete')
    });
    if (ok) { await dbService.deleteUser(username); loadUsers(); }
  };

  const getActionColor = (action: string) => {
      switch(action) {
          case 'CREATE': return 'text-green-600 bg-green-50';
          case 'UPDATE': return 'text-blue-600 bg-blue-50';
          case 'DELETE': return 'text-red-600 bg-red-50';
          default: return 'text-gray-600 bg-gray-50';
      }
  };

  const toggleTempPerm = (key: Permission) => {
      setTempPermissions(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
  };

  return (
    <Modal
        isOpen={isOpen} onClose={onClose} title={t('modal.userDB')} subTitle={t('modal.userDBSub')}
        icon={<ShieldCheck className="w-5 h-5 text-indigo-600"/>} maxWidth="max-w-6xl"
    >
        <div className="flex gap-2 mb-4 border-b pb-2">
            <button onClick={() => setActiveTab('users')} className={`px-4 py-1.5 rounded-lg text-sm font-bold capitalize transition ${activeTab === 'users' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                {t('common.user')}
            </button>
            {isAdmin && (
                <>
                    <button onClick={() => setActiveTab('logs')} className={`px-4 py-1.5 rounded-lg text-sm font-bold capitalize transition ${activeTab === 'logs' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                        {t('common.logs')}
                    </button>
                    <button onClick={() => setActiveTab('system')} className={`px-4 py-1.5 rounded-lg text-sm font-bold capitalize transition ${activeTab === 'system' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                        系统设置
                    </button>
                </>
            )}
        </div>

        {activeTab === 'users' && (
            <div className="h-[500px]">
                <TableContainer>
                    <Table>
                        <Thead><tr><Th>{t('common.user')} / {t('common.role')}</Th><Th>{t('common.permissions')}</Th><Th className="text-right">{t('common.actions')}</Th></tr></Thead>
                        <Tbody>
                            {users.map(u => {
                                const isEditing = editingUser === u.username;
                                const isUserAdmin = u.role === 'Admin';
                                return (
                                    <Tr key={u.username}>
                                        <Td>
                                            <div className="font-bold">{u.username}</div>
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className={`text-[10px] px-2 rounded border ${isUserAdmin ? 'bg-indigo-50 text-indigo-700' : 'bg-gray-50'}`}>{u.role}</span>
                                                {isAdmin && u.username !== 'admin' && u.username !== currentUser?.username && <button onClick={() => handleToggleRole(u)} className="text-[10px] text-blue-500 underline">{t('action.switchRole')}</button>}
                                            </div>
                                        </Td>
                                        <Td>
                                            {isUserAdmin ? <span className="text-xs text-indigo-400 italic font-bold">Full System Access (Admin)</span> : (
                                                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                                                    {PERMISSION_GROUPS.map(group => (
                                                        <div key={group.label} className="bg-slate-50 p-2 rounded border border-slate-100">
                                                            <div className="text-[9px] font-bold text-slate-400 uppercase mb-1">{group.label}</div>
                                                            <div className="space-y-1">
                                                                {group.perms.map(p => {
                                                                    const has = isEditing ? tempPermissions.includes(p.key) : u.permissions?.includes(p.key);
                                                                    return (
                                                                        <div 
                                                                            key={p.key} 
                                                                            onClick={() => isEditing && toggleTempPerm(p.key)}
                                                                            className={`flex items-center gap-1.5 text-[10px] cursor-pointer ${!isEditing ? 'pointer-events-none' : ''}`}
                                                                        >
                                                                            {has ? <CheckSquare className="w-3 h-3 text-green-600"/> : <Square className="w-3 h-3 text-gray-300"/>}
                                                                            <span className={has ? 'text-slate-800 font-medium' : 'text-slate-400'}>{p.label}</span>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </Td>
                                        <Td className="text-right align-top">
                                            {isAdmin && !isUserAdmin && (isEditing ? 
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => savePermissions(u)} disabled={isSavingUser} className="p-1.5 bg-green-100 text-green-600 rounded hover:bg-green-200 disabled:opacity-50">
                                                        {isSavingUser ? <Loader2 className="w-4 h-4 animate-spin"/> : <Save className="w-4 h-4"/>}
                                                    </button>
                                                    <button onClick={() => setEditingUser(null)} disabled={isSavingUser} className="p-1.5 bg-gray-100 text-gray-500 rounded hover:bg-gray-200 disabled:opacity-50">
                                                        <X className="w-4 h-4"/>
                                                    </button>
                                                </div> : 
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => {setEditingUser(u.username); setTempPermissions(u.permissions||[]);}} className="text-blue-600 text-xs bg-blue-50 border border-blue-100 px-3 py-1.5 rounded hover:bg-blue-100 font-medium">
                                                        {t('action.edit')}
                                                    </button>
                                                    <button onClick={() => handleDelete(u.username)} className="text-red-400 p-1.5 hover:bg-red-50 rounded">
                                                        <Trash2 className="w-4 h-4"/>
                                                    </button>
                                                </div>
                                            )}
                                        </Td>
                                    </Tr>
                                )
                            })}
                        </Tbody>
                    </Table>
                </TableContainer>
            </div>
        )}

        {activeTab === 'logs' && isAdmin && (
            <div className="h-[500px]">
                <TableContainer>
                    <Table>
                        <Thead><tr><Th>Time</Th><Th>User</Th><Th>Action</Th><Th>Target</Th><Th>Details</Th></tr></Thead>
                        <Tbody>
                            {logs.length === 0 ? <TableEmpty colSpan={5} message={t('common.noNotifications')}/> : logs.map(log => (
                                <Tr key={log.id}>
                                    <Td className="text-slate-500 font-mono text-[10px]">{new Date(log.timestamp).toLocaleString()}</Td>
                                    <Td><div className="flex items-center gap-1"><UserIcon className="w-3 h-3 text-slate-400"/> {log.user}</div></Td>
                                    <Td><span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${getActionColor(log.action)}`}>{log.action}</span></Td>
                                    <Td className="text-xs text-slate-500">{log.targetType}</Td>
                                    <Td className="text-xs text-slate-600 truncate max-w-xs" title={log.details}>{log.details}</Td>
                                </Tr>
                            ))}
                        </Tbody>
                    </Table>
                </TableContainer>
            </div>
        )}

        {activeTab === 'system' && isAdmin && (
            <div className="h-[500px] bg-slate-50 p-6 rounded-xl border border-slate-200 overflow-y-auto">
                <div className="max-w-3xl mx-auto space-y-8">
                    
                    {/* 1. AI Configuration */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2"><Zap className="w-4 h-4 text-purple-600"/> AI 助手配置</h3>
                                <p className="text-xs text-slate-400 mt-1">选择并配置您的 AI 提供商</p>
                            </div>
                            <button onClick={checkKeyStatus} className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-50 rounded-full"><RefreshCw className="w-4 h-4"/></button>
                        </div>
                        
                        <form onSubmit={handleSaveAISettings} className="space-y-6">
                            {/* Provider Selection */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">选择 AI 模型</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <label className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${provider === 'gemini' ? 'border-purple-500 bg-purple-50' : 'border-slate-100 hover:bg-slate-50'}`}>
                                        <input type="radio" name="provider" value="gemini" checked={provider === 'gemini'} onChange={e => setProvider(e.target.value)} className="w-4 h-4 text-purple-600" />
                                        <div>
                                            <div className="text-sm font-bold text-slate-800 flex items-center gap-2"><Bot className="w-4 h-4 text-purple-600"/> Google Gemini</div>
                                            <div className="text-[10px] text-slate-500 mt-0.5">Flash/Pro 模型，支持多模态</div>
                                        </div>
                                    </label>
                                    
                                    <label className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${provider === 'deepseek' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 hover:bg-slate-50'}`}>
                                        <input type="radio" name="provider" value="deepseek" checked={provider === 'deepseek'} onChange={e => setProvider(e.target.value)} className="w-4 h-4 text-blue-600" />
                                        <div>
                                            <div className="text-sm font-bold text-slate-800 flex items-center gap-2"><BrainCircuit className="w-4 h-4 text-blue-600"/> DeepSeek V3</div>
                                            <div className="text-[10px] text-slate-500 mt-0.5">高性价比，中文优化优秀</div>
                                        </div>
                                    </label>
                                </div>
                            </div>

                            <hr className="border-slate-100" />

                            {/* API Keys */}
                            <div className="space-y-4">
                                <div>
                                    <label className="flex justify-between text-xs font-bold text-slate-500 mb-1.5">
                                        Google Gemini API Key
                                        {keyStatus?.geminiConfigured && <span className="text-green-600 flex items-center gap-1"><CheckSquare className="w-3 h-3"/> 已配置</span>}
                                    </label>
                                    <input 
                                        type="password" 
                                        value={geminiKey} 
                                        onChange={e => setGeminiKey(e.target.value)} 
                                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 outline-none"
                                        placeholder="输入新 Key 以更新..."
                                    />
                                </div>

                                <div>
                                    <label className="flex justify-between text-xs font-bold text-slate-500 mb-1.5">
                                        DeepSeek API Key
                                        {keyStatus?.deepseekConfigured && <span className="text-green-600 flex items-center gap-1"><CheckSquare className="w-3 h-3"/> 已配置</span>}
                                    </label>
                                    <input 
                                        type="password" 
                                        value={deepseekKey} 
                                        onChange={e => setDeepseekKey(e.target.value)} 
                                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none"
                                        placeholder="输入新 Key 以更新..."
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end pt-2">
                                <button type="submit" disabled={isSavingKey} className="px-5 py-2.5 bg-slate-900 text-white rounded-lg text-sm font-bold shadow-lg hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-2">
                                    <Save className="w-4 h-4" /> 保存配置
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* 2. System Maintenance (Backup & Restore) */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 relative overflow-hidden">
                        <div className="flex justify-between items-start mb-6 relative z-10">
                            <div>
                                <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2"><Database className="w-4 h-4 text-slate-500"/> 系统维护</h3>
                                <p className="text-xs text-slate-400 mt-1">数据库全量备份与灾难恢复</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10 mb-8">
                            {/* Backup Card */}
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 hover:border-blue-200 transition-colors group">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-blue-100 rounded-lg text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                        <Download className="w-5 h-5"/>
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-700">手动备份</h4>
                                        <p className="text-[10px] text-slate-400">下载 JSON 格式全量数据</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={handleBackup} 
                                    disabled={isProcessingBackup}
                                    className="w-full py-2 bg-white border border-blue-200 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                                >
                                    {isProcessingBackup ? <RefreshCw className="w-3 h-3 animate-spin"/> : <Download className="w-3 h-3"/>}
                                    立即下载
                                </button>
                            </div>

                            {/* Restore Card */}
                            <div className="p-4 bg-red-50/50 rounded-xl border border-red-100 hover:border-red-200 transition-colors group">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-red-100 rounded-lg text-red-600 group-hover:bg-red-600 group-hover:text-white transition-colors">
                                        <Upload className="w-5 h-5"/>
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-700">数据还原</h4>
                                        <p className="text-[10px] text-slate-400">从备份文件恢复 (危险)</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={handleRestoreClick}
                                    disabled={isProcessingBackup}
                                    className="w-full py-2 bg-white border border-red-200 text-red-600 rounded-lg text-xs font-bold hover:bg-red-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                                >
                                    {isProcessingBackup ? <RefreshCw className="w-3 h-3 animate-spin"/> : <AlertTriangle className="w-3 h-3"/>}
                                    选择文件还原
                                </button>
                                <input 
                                    type="file" 
                                    ref={fileInputRef} 
                                    className="hidden" 
                                    accept=".json"
                                    onChange={handleFileChange}
                                />
                            </div>
                        </div>

                        {/* Scheduled Backup Settings */}
                        <div className="border-t border-slate-100 pt-6">
                            <h4 className="text-xs font-bold text-slate-500 uppercase mb-4 flex items-center gap-2">
                                <Clock className="w-4 h-4"/> 自动备份计划 (Scheduled Backup)
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 items-end bg-slate-50 p-4 rounded-lg">
                                <div className="flex items-center gap-3 h-10">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={backupConfig.enabled} onChange={e => setBackupConfig({...backupConfig, enabled: e.target.checked})} className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500" />
                                        <span className="text-sm font-medium text-slate-700">启用自动备份</span>
                                    </label>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">执行时间 (每日)</label>
                                    <input type="time" value={backupConfig.time} onChange={e => setBackupConfig({...backupConfig, time: e.target.value})} className="block w-full border border-gray-300 rounded-md text-sm px-2 py-1.5 focus:ring-indigo-500 focus:border-indigo-500" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">保留天数</label>
                                    <div className="flex gap-2">
                                        <input type="number" min="1" max="365" value={backupConfig.retentionDays} onChange={e => setBackupConfig({...backupConfig, retentionDays: parseInt(e.target.value)})} className="block w-full border border-gray-300 rounded-md text-sm px-2 py-1.5 focus:ring-indigo-500 focus:border-indigo-500" />
                                        <button onClick={handleSaveBackupConfig} disabled={isSavingConfig} className="px-4 py-1.5 bg-slate-800 text-white rounded-md text-xs font-bold shadow-sm hover:bg-slate-900 disabled:opacity-50">保存</button>
                                    </div>
                                </div>
                            </div>

                            {/* Server Backups List */}
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <h5 className="text-xs font-bold text-slate-400 uppercase">服务端备份文件</h5>
                                    <button onClick={loadServerBackups} className="text-[10px] text-blue-500 hover:underline">刷新列表</button>
                                </div>
                                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                                    <table className="min-w-full divide-y divide-slate-100">
                                        <thead className="bg-slate-50">
                                            <tr>
                                                <th className="px-3 py-2 text-left text-[10px] font-bold text-slate-500 uppercase">文件名</th>
                                                <th className="px-3 py-2 text-left text-[10px] font-bold text-slate-500 uppercase">日期</th>
                                                <th className="px-3 py-2 text-right text-[10px] font-bold text-slate-500 uppercase">大小</th>
                                                <th className="px-3 py-2 text-right text-[10px] font-bold text-slate-500 uppercase">操作</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {serverBackups.length === 0 ? (
                                                <tr><td colSpan={4} className="px-3 py-4 text-center text-xs text-slate-400 italic">暂无自动备份文件</td></tr>
                                            ) : serverBackups.map(file => (
                                                <tr key={file.name}>
                                                    <td className="px-3 py-2 text-xs font-mono text-slate-600">{file.name}</td>
                                                    <td className="px-3 py-2 text-xs text-slate-500">{new Date(file.date).toLocaleString()}</td>
                                                    <td className="px-3 py-2 text-xs text-right text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</td>
                                                    <td className="px-3 py-2 text-right flex justify-end gap-2">
                                                        <button onClick={() => handleDownloadServerBackup(file.name)} className="text-blue-600 hover:bg-blue-50 p-1 rounded"><Download className="w-3.5 h-3.5"/></button>
                                                        <button onClick={() => handleDeleteServerBackup(file.name)} className="text-red-500 hover:bg-red-50 p-1 rounded"><Trash2 className="w-3.5 h-3.5"/></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}
    </Modal>
  );
};
