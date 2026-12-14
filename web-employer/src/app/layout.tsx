import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ESSPROUT Employer Portal',
  description: 'Company Owner and Employer HR recruitment management portal.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#F7F8F6] text-[#151515] antialiased">{children}</body>
    </html>
  );
}
