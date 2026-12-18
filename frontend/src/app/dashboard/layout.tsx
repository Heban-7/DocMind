export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-paper text-ink overflow-hidden h-screen flex">
      {children}
    </div>
  );
}
