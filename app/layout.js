import "./globals.css";
import "./dating.css";
import "./night.css";

export const metadata = { title: "Mission to learn Chinese", description: "Learn to speak Mandarin from zero by talking your way through dates that nobody scripted" };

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
