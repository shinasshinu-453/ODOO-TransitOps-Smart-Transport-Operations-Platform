import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const [dark, setDark] = useState(() => {
    return localStorage.getItem('transitops_theme') !== 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('transitops_theme', dark ? 'dark' : 'light');
  }, [dark]);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar dark={dark} onToggleDark={() => setDark(d => !d)} />
      <main className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-screen-2xl mx-auto animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
