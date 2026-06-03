import React, { createContext, useContext, useState, useEffect } from 'react';
import { getDatabase } from '../db/database';
import type { Database } from 'sql.js';

interface DbContextType {
  db: Database | null;
  isReady: boolean;
  error: string | null;
}

const DbContext = createContext<DbContextType>({ db: null, isReady: false, error: null });

export function DbProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Database | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDatabase()
      .then(database => {
        setDb(database);
        setIsReady(true);
      })
      .catch(err => {
        setError(err.message ?? 'Failed to initialize database');
      });
  }, []);

  return (
    <DbContext.Provider value={{ db, isReady, error }}>
      {children}
    </DbContext.Provider>
  );
}

export function useDb() {
  return useContext(DbContext);
}
