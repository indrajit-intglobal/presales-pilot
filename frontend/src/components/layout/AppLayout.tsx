import { Outlet } from 'react-router-dom';
import { TopNav } from './TopNav';
import { Sidebar } from './Sidebar';
import { InternalChat } from '@/components/InternalChat';

export function AppLayout() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <TopNav />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-auto scroll-smooth [&:focus]:outline-none h-[calc(100vh-72px)]" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      <InternalChat />
    </div>
  );
}