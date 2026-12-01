import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <section className="wrap section">
      <h1>Page not found</h1>
      <p className="lede">That page doesn’t exist. It may have moved.</p>
      <Link to="/" className="btn btn-primary">
        Back to the home page
      </Link>
    </section>
  );
}
