export interface SendMailOptionsDto {
  to: string | string[];
  subject: string;
  html: string;
  cc?: string | string[];
  bcc?: string | string[];
  attachments?: unknown[];
  from?: string;
}
