import { Guard } from "../../../../components/shell";
import { CampaignForm } from "../../../../features/notifications/campaign-form";
export default function Page() {
  return (
    <Guard permission="notifications.create">
      <div className="stack">
        <div>
          <h1>Create notification</h1>
          <p className="muted">
            Prepare a campaign, preview it and save it for review.
          </p>
        </div>
        <CampaignForm />
      </div>
    </Guard>
  );
}
