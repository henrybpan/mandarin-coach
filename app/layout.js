import "./globals.css";
import "./dating.css";

export const metadata = { title: "老师: say it right or get left on read", description: "A Mandarin tone trainer where the wrong tone is the wrong word, and she heard it" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,400..900&family=Noto+Sans+SC:wght@500;700;900&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
