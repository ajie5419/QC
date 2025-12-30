
import React from 'react';
import { User, Department } from '../types';
import { dbService, safeUUID } from '../services/db';
import { Building } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { SimpleResourceModal } from './common/SimpleResourceModal';

interface DeptManagerProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
}

export const DeptManager: React.FC<DeptManagerProps> = ({ isOpen, onClose, currentUser }) => {
  const { t } = useLanguage();

  return (
    <SimpleResourceModal<Department>
        isOpen={isOpen}
        onClose={onClose}
        title={t('modal.deptDB')}
        subtitle={t('modal.deptDBSub')}
        icon={<Building className="w-5 h-5 text-purple-600" />}
        currentUser={currentUser}
        permission="manage_master_data"
        fetcher={async () => {
            const data = await dbService.getAllDepartments();
            return data.sort((a, b) => a.bu.localeCompare(b.bu) || a.name.localeCompare(b.name));
        }}
        saver={(item) => dbService.saveDepartment(item)}
        deleter={(id) => dbService.deleteDepartment(id)}
        beforeSave={(data) => ({ id: safeUUID(), bu: data.bu, name: data.name })}
        fields={[
            { key: 'bu', label: t('form.bu'), required: true, placeholder: 'e.g. Manufacturing BU', list: 'bu_list_manager' },
            { key: 'name', label: t('form.deptName'), required: false, placeholder: 'e.g. Production' }
        ]}
        columns={[
            { header: t('form.bu'), render: (d) => <span className="font-medium">{d.bu}</span> },
            { header: t('form.deptName'), render: (d) => d.name || <span className="text-xs text-gray-400 italic">Linked BU</span> }
        ]}
    />
  );
};
