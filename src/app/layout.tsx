import "./globals.css";
export const metadata = { title: "KANTADO", description: "Software de restaurante open source" };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="es"><body><p style={{ background: "#7c2d12", color: "#fff", margin: 0, padding: "8px 16px", textAlign: "center", fontWeight: 600 }}>Demo KANTADO · restaurante ficticio · cobro simulado, sin dinero real</p>{children}</body></html>; }
