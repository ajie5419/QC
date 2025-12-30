
import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';
import { User, Order, Department, Supplier } from '../types';
import { dbService } from '../services/db';

interface AppContextType {
  currentUser: User | null;
  orders: Order[];
  departments: Department[];
  suppliers: Supplier[];
  isLoading: boolean;
  order360Target: string | null;
  setOrder360Target: (target: string | null) => void;
  login: (user: User) => void;
  logout: () => void;
  refreshMetadata: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [order360Target, setOrder360Target] = useState<string | null>(null);

  const refreshMetadata = useCallback(async () => {
    try {
      const [o, d, s] = await Promise.all([
        dbService.getAllOrders(),
        dbService.getAllDepartments(),
        dbService.getAllSuppliers()
      ]);
      setOrders(o);
      setDepartments(d);
      setSuppliers(s);
    } catch (e) {
      console.error("Failed to load metadata", e);
    }
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem('quality_user_session');
    setOrders([]);
    setDepartments([]);
    setSuppliers([]);
    setOrder360Target(null);
  }, []);

  const login = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('quality_user_session', JSON.stringify(user));
    refreshMetadata();
  };

  // Listen for global auth:logout event (dispatched by ApiClient on 401)
  useEffect(() => {
    const handleGlobalLogout = () => logout();
    window.addEventListener('auth:logout', handleGlobalLogout);
    return () => window.removeEventListener('auth:logout', handleGlobalLogout);
  }, [logout]);

  useEffect(() => {
    const init = async () => {
      const savedUserStr = localStorage.getItem('quality_user_session');
      if (!savedUserStr) {
        setIsLoading(false);
        return;
      }

      try {
        const localUser: User = JSON.parse(savedUserStr);
        setCurrentUser(localUser);

        // Optimization: Launch metadata fetch and user validation in PARALLEL
        const [freshUser] = await Promise.all([
            dbService.getUser(localUser.username).catch(() => null),
            refreshMetadata()
        ]);

        if (freshUser) {
            setCurrentUser(freshUser);
            localStorage.setItem('quality_user_session', JSON.stringify(freshUser));
        } else {
            // If user no longer exists, silent logout
            logout();
        }
      } catch (e) {
        console.warn("Session restoration failed", e);
        logout();
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, [refreshMetadata, logout]);

  const contextValue = useMemo(() => ({
    currentUser,
    orders,
    departments,
    suppliers,
    isLoading,
    order360Target,
    setOrder360Target,
    login,
    logout,
    refreshMetadata
  }), [currentUser, orders, departments, suppliers, isLoading, order360Target, refreshMetadata, logout]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};
