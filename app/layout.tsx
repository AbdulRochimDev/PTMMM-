import './globals.css';

export const metadata = {
  title: 'WMS Logistik PTM',
  description: 'Operasional WMS Logistik PTM',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#0b57d0" />
      </head>
      <body>
        <a href="#content" className="skip-link">Skip to content</a>
        <header className="app-header">
          <div className="app-header-inner container">
            <div className="brand">WMS_Logistik_PTM</div>
            <nav className="nav" aria-label="Primary">
              <a href="/dashboard">Dashboard</a>
              <a href="/driver/scanner">Scanner</a>
              <a href="/driver/gps">GPS</a>
            </nav>
          </div>
        </header>
        <main id="content" className="container">
          {children}
        </main>
      </body>
    </html>
  );
}