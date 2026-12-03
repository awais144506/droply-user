import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Droply Customer",
  description: "Place your orders instantly",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Droply Customer",
  },
};

export default async function CustomerOrderLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <>
      <link rel="manifest" href={`/api/manifest/order/${token}`} />
      {children}
    </>
  );
}