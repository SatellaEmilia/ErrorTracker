import './globals.css'
export const metadata = {
  title: 'ErrorTracker',
  robots: { index: false, follow: false },
  icons: { icon: '/errortracker.svg' },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  )
}
