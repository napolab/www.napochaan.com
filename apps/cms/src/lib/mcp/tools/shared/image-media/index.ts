import { errAsync, fromPromise, okAsync } from 'neverthrow';

import { InvalidInputError, MediaNotFoundError, PayloadOperationError } from '../../../errors';
import { isVideoMimetype } from '../../../upload-url';

import type { McpToolError } from '../../../errors';
import type { Media, User } from '@payload-types';
import type { ResultAsync } from 'neverthrow';
import type { Payload } from 'payload';

// thumbnail / gallery / image-row のセルなど「画像しか置けない枠」に渡された media id の検証。

export type FindMedia = (id: number) => ResultAsync<Pick<Media, 'mimeType'> | null, PayloadOperationError>;

export const createFindMedia =
  (payload: Payload, user: User): FindMedia =>
  (id) =>
    fromPromise(payload.findByID({ collection: 'media', id, disableErrors: true, overrideAccess: false, user }), (cause) => new PayloadOperationError('media 取得に失敗しました', { cause }));

// slot は「thumbnailMediaID=5」のように、どの入力のどの id かを呼び出し側の語彙で示す。
export type ImageSlot = { id: number; slot: string; notFoundHint: string };

const videoInImageSlotMessage = ({ id, slot }: ImageSlot, mimetype: string): string =>
  `${slot} は動画(${mimetype})です。thumbnail / gallery / image-row には画像しか使えません。list_media で mimeType が image/ の media を選ぶか、upload_media で画像を登録してその id を使ってください。動画は記事本文に ![media:${id}](alt) を単独行で書くと再生できます。`;

export const verifyImageMedia = (findMedia: FindMedia, target: ImageSlot): ResultAsync<void, McpToolError> =>
  findMedia(target.id).andThen((media) => {
    if (media === null) return errAsync(new MediaNotFoundError(`${target.slot} の media が存在しません。${target.notFoundHint}`));

    const mimetype = media.mimeType ?? '';
    return isVideoMimetype(mimetype) ? errAsync(new InvalidInputError(videoInImageSlotMessage(target, mimetype))) : okAsync(undefined);
  });
