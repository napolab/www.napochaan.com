'use client';

import { Turnstile } from '@marsidev/react-turnstile';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { Form, Label, Radio, RadioGroup } from 'react-aria-components';

import { Button } from '@components/button';
import { TextArea } from '@components/text-area';
import { TextField } from '@components/text-field';

import { initialContactState } from '../../state';
import { CONTACT_TOPICS, parseTopic, placeholderFor, readTopicFromSearch } from '../../topics';
import { submitContactForm } from './submit';

import type { ContactTopic } from '../../topics';
import * as styles from './styles.css';

// 'auto' follows the visitor's color-scheme; 'flexible' lets the widget fill the form column.
const TURNSTILE_OPTIONS = { theme: 'auto', size: 'flexible' } as const;

type TurnstileFieldProps = {
  siteKey: string;
  isPending: boolean;
  // The widget (and its ~2MB script) mounts only once the visitor engages with the form.
  isEngaged: boolean;
};

// Owns the verification token and the submit control together so a remount
// (keyed on the action's attempt count) clears a spent token and disables submit
// until the fresh challenge is solved.
const TurnstileField = ({ siteKey, isPending, isEngaged }: TurnstileFieldProps) => {
  const [token, setToken] = useState<string>();
  const clearToken = useCallback(() => setToken(undefined), []);

  return (
    <>
      {isEngaged ? <Turnstile siteKey={siteKey} onSuccess={setToken} onError={clearToken} onExpire={clearToken} options={TURNSTILE_OPTIONS} className={styles.turnstile} /> : null}
      <div className={styles.actions}>
        <Button type="submit" isDisabled={isPending || token === undefined}>
          {isPending ? '送信中…' : '送信 →'}
        </Button>
      </div>
    </>
  );
};

type ContactFormProps = {
  turnstileSiteKey: string;
};

// Port of apps/web contact/_components/contact-form ('use client'): the same markup,
// submitting through the `submitContact` Astro Action instead of a Server Action.
export const ContactForm = ({ turnstileSiteKey }: ContactFormProps) => {
  const [state, formAction, isPending] = useActionState(submitContactForm, initialContactState);
  const [isEngaged, setIsEngaged] = useState(false);
  // Same first-touch moment the contact_form_start tracker listens for (focus / pointer
  // within the form). Submit stays disabled until a token exists, so a submit can never
  // go out without one; pressing it first just engages the form and mounts the widget.
  const engage = useCallback(() => setIsEngaged(true), []);
  const formRef = useRef<HTMLFormElement>(null);
  // Starts unselected on both server and first client render (no hydration mismatch), then
  // takes `?topic=` after mount. Only the placeholder depends on it, so nothing shifts.
  const [topic, setTopic] = useState<ContactTopic>();
  const handleTopicChange = useCallback((value: string) => setTopic(parseTopic(value)), []);

  useEffect(() => {
    setTopic(readTopicFromSearch(window.location.search));
  }, []);

  // RAC's <Form> takes no focus / pointer props, so listen on the element itself
  // (`focusin` bubbles, unlike `focus`). The form is absent after success; the effect
  // re-binds whenever it (re)appears.
  useEffect(() => {
    const form = formRef.current;
    if (form === null || isEngaged) return;
    form.addEventListener('focusin', engage);
    form.addEventListener('pointerdown', engage);

    return () => {
      form.removeEventListener('focusin', engage);
      form.removeEventListener('pointerdown', engage);
    };
  }, [engage, isEngaged, state.status]);

  if (state.status === 'success') {
    return (
      <div role="status" className={styles.success}>
        送信しました。お返事をお待ちください。
      </div>
    );
  }

  return (
    <Form action={formAction} data-form-name="contact" validationErrors={state.fieldErrors} className={styles.form} ref={formRef}>
      {state.status === 'error' && state.message !== undefined ? (
        <p role="alert" className={styles.formError}>
          {state.message}
        </p>
      ) : null}
      <TextField name="name" label="name / お名前" isRequired autoComplete="name" defaultValue={state.values?.name} />
      <TextField name="email" type="email" label="email / 返信先" isRequired autoComplete="email" defaultValue={state.values?.email} />
      <RadioGroup value={topic ?? ''} onChange={handleTopicChange} orientation="horizontal" className={styles.topics}>
        <Label className={styles.topicsLabel}>topic / ご相談の種類</Label>
        <div className={styles.topicList}>
          {CONTACT_TOPICS.map((entry) => (
            <Radio key={entry.value} value={entry.value} className={styles.topic}>
              {entry.label}
            </Radio>
          ))}
        </div>
      </RadioGroup>
      <TextArea name="message" rows={6} label="message / 本文" isRequired defaultValue={state.values?.message} placeholder={placeholderFor(topic)} />
      <TurnstileField key={state.attempt} siteKey={turnstileSiteKey} isPending={isPending} isEngaged={isEngaged} />
    </Form>
  );
};
