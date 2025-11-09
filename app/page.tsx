export default function HomePage() {
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h1>WMS_Logistik_PTM</h1>
      <p>Server siap. Gunakan navigasi di atas untuk mengakses Dashboard, Scanner, dan GPS.</p>
      <small className="help">Cek <a href="/api/health">/api/health</a> untuk status.</small>
    </div>
  );
}