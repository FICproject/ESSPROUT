import React from 'react';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#F7F8F6] text-[#151515] antialiased">{children}</div>;
}
