import { describe, expect, it, vi } from 'vitest';

import { createGalleryToolHandlers } from '.';

import type { GalleryToolDeps } from '.';
import type { User } from '@payload-types';

const user = { id: 1, email: 'dev@napochaan.com' } as User;

const createDeps = () => {
  const payload = {
    find: vi.fn(),
    findByID: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const deps = { payload, user } as unknown as GalleryToolDeps;

  return { payload, deps };
};

const photo = (id: number, status: 'draft' | 'published', extra: Record<string, unknown> = {}) => ({ id, image: 100 + id, caption: `c${id}`, alt: null, _status: status, ...extra });

// media 実在確認(findByID collection: 'media')と gallery 取得を collection で振り分ける。
const mockFindByID = (payload: ReturnType<typeof createDeps>['payload'], opts: { media: unknown; gallery?: unknown }) =>
  payload.findByID.mockImplementation(async ({ collection }: { collection: string }) => (collection === 'media' ? opts.media : (opts.gallery ?? null)));

describe('listGallery', () => {
  it('_order 昇順・draft: true・access を効かせて全件を引く', async () => {
    const { payload, deps } = createDeps();
    payload.find.mockResolvedValue({ docs: [] });

    const result = await createGalleryToolHandlers(deps).listGallery({});

    expect(result.isError).toBeUndefined();
    expect(payload.find).toHaveBeenCalledWith(expect.objectContaining({ collection: 'gallery', draft: true, sort: '_order', limit: 0, overrideAccess: false, user, depth: 0 }));
  });

  it('position(全件中 1 始まり)・imageMediaID・status を返す', async () => {
    const { payload, deps } = createDeps();
    payload.find.mockResolvedValue({ docs: [photo(5, 'published'), photo(3, 'draft', { caption: null, alt: 'x' })] });

    const result = await createGalleryToolHandlers(deps).listGallery({});

    expect(JSON.parse(result.content[0]?.text ?? '')).toEqual([
      { id: 5, position: 1, caption: 'c5', alt: null, imageMediaID: 105, status: 'published', homeTop: true },
      { id: 3, position: 2, caption: null, alt: 'x', imageMediaID: 103, status: 'draft', homeTop: false },
    ]);
  });

  it('homeTop は published だけの並びで先頭 6 件(draft は枠を消費しない)', async () => {
    const { payload, deps } = createDeps();
    // order: d1(draft), p2..p8(published x7) → published の先頭 6 = p2..p7、p8 は枠外。
    const docs = [photo(1, 'draft'), ...[2, 3, 4, 5, 6, 7, 8].map((id) => photo(id, 'published'))];
    payload.find.mockResolvedValue({ docs });

    const result = await createGalleryToolHandlers(deps).listGallery({});

    const parsed: { id: number; position: number; homeTop: boolean }[] = JSON.parse(result.content[0]?.text ?? '');
    expect(parsed.filter((item) => item.homeTop).map((item) => item.id)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(parsed.find((item) => item.id === 8)).toEqual(expect.objectContaining({ position: 8, homeTop: false }));
  });

  it('status / limit で絞っても position と homeTop は全件基準', async () => {
    const { payload, deps } = createDeps();
    payload.find.mockResolvedValue({ docs: [photo(1, 'draft'), photo(2, 'published'), photo(3, 'published')] });

    const result = await createGalleryToolHandlers(deps).listGallery({ status: 'published', limit: 1 });

    expect(JSON.parse(result.content[0]?.text ?? '')).toEqual([expect.objectContaining({ id: 2, position: 2, homeTop: true, status: 'published' })]);
  });
});

describe('getGallery', () => {
  it('summary に画像情報(depth 1)を足して返す', async () => {
    const { payload, deps } = createDeps();
    const image = { id: 102, url: 'https://cdn/x.png', alt: 'media alt', width: 800, height: 600 };
    mockFindByID(payload, { media: null, gallery: photo(2, 'published', { image }) });
    payload.find.mockResolvedValue({ docs: [photo(1, 'draft'), photo(2, 'published', { image: 102 })] });

    const result = await createGalleryToolHandlers(deps).getGallery({ id: 2 });

    expect(payload.findByID).toHaveBeenCalledWith(expect.objectContaining({ collection: 'gallery', id: 2, depth: 1, draft: true, overrideAccess: false, user }));
    expect(JSON.parse(result.content[0]?.text ?? '')).toEqual({
      id: 2,
      position: 2,
      caption: 'c2',
      alt: null,
      imageMediaID: 102,
      status: 'published',
      homeTop: true,
      image: { id: 102, url: 'https://cdn/x.png', alt: 'media alt', width: 800, height: 600 },
    });
  });

  it('存在しない id は list_gallery を案内して reject する', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createGalleryToolHandlers(deps).getGallery({ id: 999 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('list_gallery');
  });
});

describe('createGallery', () => {
  it('draft として作成し、_order は渡さず Payload の orderable hook に末尾追加を任せる', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: { id: 42 } });
    payload.create.mockResolvedValue(photo(9, 'draft', { image: 42, caption: 'flyer / 05.23' }));

    const result = await createGalleryToolHandlers(deps).createGallery({ imageMediaID: 42, caption: 'flyer / 05.23' });

    expect(result.isError).toBeUndefined();
    expect(payload.create).toHaveBeenCalledWith({
      collection: 'gallery',
      draft: true,
      data: { image: 42, caption: 'flyer / 05.23', _status: 'draft' },
      overrideAccess: false,
      user,
    });
    const [[args]] = payload.create.mock.calls as [[{ data: Record<string, unknown> }]];
    expect(args.data).not.toHaveProperty('_order');
    const parsed = JSON.parse(result.content[0]?.text ?? '');
    expect(parsed).toEqual(expect.objectContaining({ id: 9, imageMediaID: 42, status: 'draft' }));
    expect(parsed.note).toContain('publish_gallery');
  });

  it('media が無ければ upload_media を案内して reject し、create しない', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: null });

    const result = await createGalleryToolHandlers(deps).createGallery({ imageMediaID: 404 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('upload_media');
    expect(result.content[0]?.text ?? '').toContain('404');
    expect(payload.create).not.toHaveBeenCalled();
  });
});

describe('updateGallery', () => {
  it('指定したフィールドだけを draft として渡し、_order は触らない', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: { id: 50 }, gallery: photo(9, 'draft') });
    payload.update.mockResolvedValue(photo(9, 'draft', { image: 50 }));

    const result = await createGalleryToolHandlers(deps).updateGallery({ id: 9, imageMediaID: 50 });

    expect(result.isError).toBeUndefined();
    expect(payload.update).toHaveBeenCalledWith(expect.objectContaining({ collection: 'gallery', id: 9, draft: true, data: { image: 50 }, overrideAccess: false, user }));
    expect(JSON.parse(result.content[0]?.text ?? '').status).toBe('draft version saved');
  });

  it('caption / alt に null を渡すとクリアとして forward する', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: null, gallery: photo(9, 'draft', { alt: 'a' }) });
    payload.update.mockResolvedValue(photo(9, 'draft', { caption: null }));

    const result = await createGalleryToolHandlers(deps).updateGallery({ id: 9, caption: null, alt: null });

    expect(result.isError).toBeUndefined();
    expect(payload.update).toHaveBeenCalledWith(expect.objectContaining({ data: { caption: null, alt: null } }));
  });

  it('差し替え先の media が無ければ reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: null, gallery: photo(9, 'draft') });

    const result = await createGalleryToolHandlers(deps).updateGallery({ id: 9, imageMediaID: 404 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('upload_media');
    expect(payload.update).not.toHaveBeenCalled();
  });

  it('存在しない id は list_gallery を案内して reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createGalleryToolHandlers(deps).updateGallery({ id: 999, caption: 'x' });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('list_gallery');
    expect(payload.update).not.toHaveBeenCalled();
  });
});

describe('publishGallery', () => {
  it('最新 draft の全フィールド(image id 含む)を published で再送する', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: { id: 42 }, gallery: photo(9, 'draft', { image: 42, caption: '最新', alt: 'alt' }) });
    payload.update.mockResolvedValue(photo(9, 'published', { image: 42, caption: '最新', alt: 'alt' }));

    const result = await createGalleryToolHandlers(deps).publishGallery({ id: 9 });

    expect(result.isError).toBeUndefined();
    expect(payload.update).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'gallery', id: 9, data: { image: 42, caption: '最新', alt: 'alt', _status: 'published' }, overrideAccess: false, user }),
    );
    expect(JSON.parse(result.content[0]?.text ?? '').note).toContain('先頭 6 件');
  });

  it('画像が未設定なら回復ヒント付きで reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: null, gallery: { id: 9, image: null, _status: 'draft' } });

    const result = await createGalleryToolHandlers(deps).publishGallery({ id: 9 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('imageMediaID');
    expect(payload.update).not.toHaveBeenCalled();
  });

  it('画像の media が存在しなければ reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: null, gallery: photo(9, 'draft', { image: 42 }) });

    const result = await createGalleryToolHandlers(deps).publishGallery({ id: 9 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('upload_media');
    expect(payload.update).not.toHaveBeenCalled();
  });

  it('存在しない id は reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createGalleryToolHandlers(deps).publishGallery({ id: 999 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('list_gallery');
    expect(payload.update).not.toHaveBeenCalled();
  });
});

describe('動画の media', () => {
  const VIDEO = { id: 42, mimeType: 'video/mp4' };

  it.each([
    ['createGallery', (handlers: ReturnType<typeof createGalleryToolHandlers>) => handlers.createGallery({ imageMediaID: 42 })],
    ['updateGallery', (handlers: ReturnType<typeof createGalleryToolHandlers>) => handlers.updateGallery({ id: 9, imageMediaID: 42 })],
    ['publishGallery', (handlers: ReturnType<typeof createGalleryToolHandlers>) => handlers.publishGallery({ id: 9 })],
  ])('%s は動画を reject し、何も書き込まない', async (_name, call) => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: VIDEO, gallery: photo(9, 'draft', { image: 42 }) });

    const result = await call(createGalleryToolHandlers(deps));

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('imageMediaID=42 は動画(video/mp4)');
    expect(payload.create).not.toHaveBeenCalled();
    expect(payload.update).not.toHaveBeenCalled();
  });
});

describe('deleteGallery', () => {
  it('存在する id を access を効かせて削除し、何を消したかを返す', async () => {
    const { payload, deps } = createDeps();
    mockFindByID(payload, { media: null, gallery: photo(9, 'draft') });
    payload.delete.mockResolvedValue({ id: 9 });

    const result = await createGalleryToolHandlers(deps).deleteGallery({ id: 9 });

    expect(result.isError).toBeUndefined();
    expect(payload.delete).toHaveBeenCalledWith({ collection: 'gallery', id: 9, overrideAccess: false, user });
    expect(JSON.parse(result.content[0]?.text ?? '')).toEqual(expect.objectContaining({ id: 9, caption: 'c9' }));
  });

  it('存在しない id は list_gallery を案内して reject し、delete しない', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createGalleryToolHandlers(deps).deleteGallery({ id: 999 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('list_gallery');
    expect(payload.delete).not.toHaveBeenCalled();
  });
});
