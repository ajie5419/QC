
import React, { useState, useEffect } from 'react';
import { dbService } from '../services/db';
import { User } from '../types';
import { Modal } from './common/Modal';
import { FormInput, FormSelect } from './common/FormFields';
import { LogIn, UserPlus, AlertCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from './Toast';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLoginSuccess }) => {
  const { t } = useLanguage();
  const toast = useToast();
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [departmentOptions, setDepartmentOptions] = useState<{value: string, label: string}[]>([]);

  useEffect(() => {
      if (isOpen) {
          const loadDepts = async () => {
              try {
                  // Use public endpoint for registration
                  const depts = await dbService.getRegistrationDepartments();
                  if (depts && depts.length > 0) {
                      setDepartmentOptions(depts.map(d => ({ value: d.name, label: d.name })));
                  } else {
                      setDepartmentOptions([
                          { value: 'Quality', label: 'Quality' },
                          { value: 'Production', label: 'Production' },
                          { value: 'Engineering', label: 'Engineering' }
                      ]);
                  }
              } catch (e) {
                  console.error("Public meta load fail, using defaults");
                  setDepartmentOptions([
                      { value: 'Quality', label: 'Quality' },
                      { value: 'Production', label: 'Production' }
                  ]);
              }
          };
          loadDepts();
      }
  }, [isOpen]);

  const handleAction = async () => {
    if (!username || !password) return setError(t('msg.fillRequired'));
    if (isRegistering && !department) return setError(t('auth.selectDept'));

    setError(''); 
    setLoading(true);
    
    try {
      if (isRegistering) {
        if (username.length < 2) throw new Error("Username too short (min 2 chars)");
        if (password.length < 6) throw new Error("Password too short (min 6 chars)");
        
        await dbService.registerUser({ 
            username, 
            password, 
            department,
            role: 'User', 
            createdAt: Date.now() 
        });
        
        // Auto login after registration
        const user = await dbService.loginUser(username, password);
        onLoginSuccess(user);
        toast.success(t('msg.loginSuccess'));
      } else {
        const user = await dbService.loginUser(username, password);
        onLoginSuccess(user);
      }
      
      onClose();
      setUsername('');
      setPassword('');
    } catch (err: any) { 
        const msg = err.message || err.toString();
        if (msg.includes('USER_NOT_FOUND')) setError(t('msg.userNotFound'));
        else if (msg.includes('INCORRECT_PASSWORD')) setError(t('msg.wrongPassword'));
        else if (msg.includes('User exists')) setError(t('auth.userExists'));
        else setError(msg || t('msg.failed')); 
    } finally { setLoading(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleAction();
  };

  return (
    <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isRegistering ? t('auth.registerTitle') : t('auth.loginTitle')}
        icon={isRegistering ? <UserPlus className="w-5 h-5 text-blue-600"/> : <LogIn className="w-5 h-5 text-blue-600"/>}
        maxWidth="max-w-sm"
    >
        {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg flex items-center gap-2 animate-in slide-in-from-top-1 font-bold"><AlertCircle className="w-4 h-4"/> {error}</div>}
        
        <div className="space-y-4" onKeyDown={handleKeyDown}>
            <FormInput 
                label={t('common.user')} 
                value={username} 
                onChange={e => setUsername(e.target.value)} 
                required 
                placeholder={t('auth.usernamePlaceholder')}
            />
            <FormInput 
                label={t('auth.passwordLabel')} 
                type="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                required 
                placeholder={t('auth.passwordPlaceholder')}
            />
            
            {isRegistering && (
                <FormSelect 
                    label={t('common.dept')}
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    required
                    options={[{value: '', label: t('common.select')}, ...departmentOptions]}
                />
            )}

            <button 
                type="button"
                onClick={handleAction}
                disabled={loading}
                className="w-full py-3 bg-blue-600 text-white font-black rounded-xl hover:bg-blue-700 transition shadow-lg shadow-blue-100 disabled:opacity-70 flex justify-center mt-6 active:scale-95"
            >
                {loading ? t('auth.processing') : (isRegistering ? t('action.register') : t('action.login'))}
            </button>
        </div>

        <div className="mt-6 flex flex-col gap-3 items-center text-center border-t border-slate-50 pt-4">
            <button onClick={() => { setIsRegistering(!isRegistering); setError(''); }} className="text-sm font-bold text-blue-600 hover:underline">
                {isRegistering ? t('auth.haveAccount') : t('auth.noAccount')}
            </button>
        </div>
    </Modal>
  );
};
