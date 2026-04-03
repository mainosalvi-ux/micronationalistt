export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
  createdAt: string;
}

export interface InternalEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
  read: boolean;
}

export interface HostedSite {
  domain: string;
  html: string;
  ownerUid: string;
  title: string;
  createdAt: string;
}

export interface Micronation {
  id: string;
  name: string;
  description: string;
  flagUrl?: string;
  websiteUrl?: string;
  tags?: string[];
}

export interface IndexInfo {
  id: string;
  title: string;
  content: string;
  order: number;
}
