import { describe, expect, it } from 'vitest';

import { AI_SEARCH_CRAWLERS, AI_TRAINING_ALLOWED_CRAWLERS, AI_TRAINING_CRAWLERS, CONTENT_SIGNAL, CONTENT_SIGNAL_TRAINING_ALLOWED, DISALLOWED_PATHS, buildRobots } from './index';

import type { RobotsRule } from '../types';

const baseUrl = 'https://www.napochaan.com';

const rulesOf = (robots: ReturnType<typeof buildRobots>): readonly RobotsRule[] => (Array.isArray(robots.rules) ? robots.rules : [robots.rules]);

const ruleFor = (robots: ReturnType<typeof buildRobots>, agent: string): RobotsRule | undefined =>
  rulesOf(robots).find((rule) => (typeof rule.userAgent === 'string' ? rule.userAgent === agent : rule.userAgent.includes(agent)));

describe('buildRobots', () => {
  describe('non-production', () => {
    it('disallows everything for every agent, with no sitemap', () => {
      const robots = buildRobots({ baseUrl: 'http://localhost:3000', isProduction: false });
      expect(rulesOf(robots)).toEqual([{ userAgent: '*', disallow: '/' }]);
      expect(robots.sitemap).toBeUndefined();
    });
  });

  describe('production', () => {
    const robots = buildRobots({ baseUrl, isProduction: true });

    it('opens with the * group: content signal, allow the root, disallow private paths', () => {
      const [first] = rulesOf(robots);
      expect(first).toEqual({ userAgent: '*', contentSignal: CONTENT_SIGNAL, allow: '/', disallow: [...DISALLOWED_PATHS] });
    });

    it('keeps the private paths crawlers must never index', () => {
      expect(DISALLOWED_PATHS).toEqual(['/admin', '/api', '/next/', '/news/preview/', '/blog/preview/', '/works/preview/', '/gallery/preview', '/log/preview']);
    });

    it('signals search=yes, ai-train=no, use=reference', () => {
      expect(CONTENT_SIGNAL).toBe('search=yes,ai-train=no,use=reference');
    });

    it.each([...AI_SEARCH_CRAWLERS])('gives the AI search crawler %s its own group with the same signal and paths as *', (agent) => {
      expect(rulesOf(robots)).toContainEqual({ userAgent: agent, contentSignal: CONTENT_SIGNAL, allow: '/', disallow: [...DISALLOWED_PATHS] });
    });

    it('allows exactly the AI search crawlers OAI-SearchBot, Claude-SearchBot and PerplexityBot', () => {
      expect(AI_SEARCH_CRAWLERS).toEqual(['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']);
    });

    it('blocks every AI training crawler with Disallow: / and no content signal', () => {
      expect(rulesOf(robots)).toContainEqual({ userAgent: [...AI_TRAINING_CRAWLERS], disallow: '/' });
    });

    it('lists the 27 AI training crawlers once each', () => {
      expect(AI_TRAINING_CRAWLERS).toHaveLength(27);
      expect(new Set(AI_TRAINING_CRAWLERS).size).toBe(AI_TRAINING_CRAWLERS.length);
    });

    it('gives ClaudeBot, GPTBot, anthropic-ai and Claude-Web one allowed group with ai-train=yes and the same private paths', () => {
      expect(AI_TRAINING_ALLOWED_CRAWLERS).toEqual(['ClaudeBot', 'GPTBot', 'anthropic-ai', 'Claude-Web']);
      expect(CONTENT_SIGNAL_TRAINING_ALLOWED).toBe('search=yes,ai-train=yes,use=reference');
      expect(rulesOf(robots)).toContainEqual({
        userAgent: [...AI_TRAINING_ALLOWED_CRAWLERS],
        contentSignal: CONTENT_SIGNAL_TRAINING_ALLOWED,
        allow: '/',
        disallow: [...DISALLOWED_PATHS],
      });
    });

    it('removes the allowed crawlers from the blocked training list', () => {
      const training: readonly string[] = AI_TRAINING_CRAWLERS;
      for (const agent of AI_TRAINING_ALLOWED_CRAWLERS) {
        expect(training).not.toContain(agent);
      }
      expect(training).toEqual(expect.arrayContaining(['CCBot', 'Bytespider']));
    });

    it('leaves Google-Extended out of the training list and gives it no group of its own (falls under *)', () => {
      const training: readonly string[] = AI_TRAINING_CRAWLERS;
      expect(training).not.toContain('Google-Extended');
      const agents = rulesOf(robots).flatMap((rule) => rule.userAgent ?? []);
      expect(agents).not.toContain('Google-Extended');
    });

    it('never blocks an allowed AI search crawler as a training crawler', () => {
      const training: readonly string[] = AI_TRAINING_CRAWLERS;
      for (const agent of AI_SEARCH_CRAWLERS) {
        expect(training).not.toContain(agent);
      }
    });

    it('resolves each search crawler to its allowed group, not the training block', () => {
      for (const agent of AI_SEARCH_CRAWLERS) {
        expect(ruleFor(robots, agent)?.allow).toBe('/');
      }
      expect(ruleFor(robots, 'GPTBot')?.allow).toBe('/');
      expect(ruleFor(robots, 'ClaudeBot')?.allow).toBe('/');
      expect(ruleFor(robots, 'CCBot')?.disallow).toBe('/');
    });

    it('links the sitemap', () => {
      expect(robots.sitemap).toBe(`${baseUrl}/sitemap.xml`);
    });
  });
});
