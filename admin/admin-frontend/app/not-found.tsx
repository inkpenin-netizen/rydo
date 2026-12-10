import Link from "next/link";
export default function NotFound() {
  return (
    <div className="page-error card stack">
      <h1>Page not found</h1>
      <p className="muted">This address does not match an available module.</p>
      <Link className="btn" href="/">
        Return to dashboard
      </Link>
    </div>
  );
}
