import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ESSPROUT Super Admin Portal',
  description: 'Platform-wide governance, company onboarding, plans, payments, and audit logs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#F7F8F6] text-[#151515] antialiased">{children}</body>
    </html>
  );
}
