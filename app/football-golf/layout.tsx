// Football Golf uses the logo red as its accent instead of the site's lime (see .golf-theme in tokens.css).
// display:contents keeps the page layout as it was; the custom properties still inherit.
export default function FootballGolfLayout({ children }: { children: React.ReactNode }) {
  return <div className="golf-theme">{children}</div>
}
