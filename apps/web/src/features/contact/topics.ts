// The inquiry topics offered above the message field. Client-only: the choice only tunes
// the message placeholder and is never submitted (the action schema is name/email/message).
export const CONTACT_TOPICS = [
  { value: 'work', label: 'Web 開発・HP 制作', placeholder: '作りたいサイト・アプリの内容、ご予算感、希望時期など' },
  { value: 'booking', label: 'DJ・VJ ブッキング', placeholder: 'イベント名・日時・会場、DJ / VJ どちらか、ギャラ感など' },
  { value: 'other', label: 'その他のご相談', placeholder: 'ご相談内容をざっくりで大丈夫です' },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]['value'];

export const DEFAULT_MESSAGE_PLACEHOLDER = 'ご相談内容をお書きください';

export const parseTopic = (value: string | null | undefined): ContactTopic | undefined => CONTACT_TOPICS.find((topic) => topic.value === value)?.value;

export const placeholderFor = (topic: ContactTopic | undefined): string => CONTACT_TOPICS.find((entry) => entry.value === topic)?.placeholder ?? DEFAULT_MESSAGE_PLACEHOLDER;

// `?topic=work|booking|other` → topic; anything else (missing, unknown) → none selected.
export const readTopicFromSearch = (search: string): ContactTopic | undefined => parseTopic(new URLSearchParams(search).get('topic'));
