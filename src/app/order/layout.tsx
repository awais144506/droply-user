import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;

  return {
    title: "Droply Customer",
    description: "Place your orders instantly",
    manifest: `/api/manifest/order/${token}`,
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Droply Customer",
    },
  };
}

export default function CustomerOrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}