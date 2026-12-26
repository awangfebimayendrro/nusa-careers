import "./globals.css";
export const metadata = {
  title: "Nusa · Studio Karier",
  description: "Latihan mandiri untuk wawancara kerja dengan AI.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }) {
  return (
    <html lang="id">
      <body>
        <nav>
          <div className="bar">
            <a className="brand" href="/">
              <i>✳</i> nusa
            </a>
            <a href="/">Lowongan</a>
            <small>Demo portofolio</small>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
