import { Link } from "../components/Link";

export function NotFound() {
  return (
    <div class="admin-panel">
      <div class="empty-state">
        <strong>That admin page does not exist.</strong>
        <p><Link href="/" class="text-button">Return to the publishing desk →</Link></p>
      </div>
    </div>
  );
}
