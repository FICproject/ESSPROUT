import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { clearSession, getStoredUser } from '../lib/api';
import DashboardPage from '../pages/DashboardPage';

export default function ProfileDropdown() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const user = getStoredUser();

  if (!user) return null;

  const avatar =
    (user as { avatarUrl?: string; profileImage?: string }).avatarUrl ||
    (user as { avatarUrl?: string; profileImage?: string }).profileImage;

  const handleLogout = () => {
    clearSession();
    setMenuOpen(false);
    setProfileOpen(false);
    navigate('/login');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="flex items-center gap-2.5 rounded-full border border-[#E2E6E3] bg-white py-1 pl-1 pr-3.5 text-sm font-semibold text-[#151515] transition hover:border-[#079B55]"
      >
        {avatar ? (
          <img src={avatar} alt={user.fullName} className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#079B55] text-xs font-bold text-white">
            {(user.fullName || 'U').slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="max-w-[140px] truncate">{user.fullName || 'Candidate'}</span>
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-12 z-50 w-44 rounded-xl border border-[#E2E6E3] bg-white py-1.5 shadow-lg">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              navigate('/dashboard');
            }}
            className="block w-full px-4 py-2 text-left text-xs font-medium text-[#151515] hover:bg-[#F7F8F6] hover:text-[#079B55]"
          >
            Profile
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="block w-full border-t border-[#E2E6E3] px-4 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
          >
            Logout
          </button>
        </div>
      )}

      {profileOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 p-4">
            <div className="relative max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-[#F7F8F6] shadow-2xl">
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                aria-label="Close profile popup"
                className="sticky right-4 top-4 z-10 float-right m-3 rounded-full border border-[#E2E6E3] bg-white p-2 text-[#5C6460] shadow-sm hover:text-[#151515]"
              >
                <X className="h-5 w-5" />
              </button>
              <DashboardPage />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
