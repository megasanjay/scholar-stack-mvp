// A page of the activity log, as the API returns it (dates arrive as strings)
interface ActivityPage {
  entries: {
    id: string;
    action: string;
    agentName: string | null;
    created: string;
    subjectName: string | null;
    summary: string;
    user: { id: string; name: string; imageUrl: string } | null;
  }[];
  nextCursor: string | null;
}
