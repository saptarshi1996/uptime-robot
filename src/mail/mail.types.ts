export const EMAIL_QUEUE = "emails";

export interface Email {
  to: string;
  subject: string;
  text: string;
}
