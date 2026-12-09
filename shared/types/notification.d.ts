// A notification as /api/notifications returns it (dates arrive as strings)
interface InboxNotification {
  id: string;

  title: string;
  body: string;
  type: string; // info | success | warning | error
  url: string;
  read: boolean;

  created: string;
  updated: string;
}
