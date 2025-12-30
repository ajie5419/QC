
import { useApp } from '../contexts/AppContext';
import { Permission, hasPermission } from '../types';

export function usePermission(permission: Permission) {
    const { currentUser } = useApp();
    return hasPermission(currentUser, permission);
}
