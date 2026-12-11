'use client';

import { useMemo } from 'react';
import { Button, Dialog, DialogTrigger, Modal, ModalOverlay } from 'react-aria-components';

import { Image } from '@components/image';
import { formatBlurURL } from '@components/image/helper';

import * as styles from './styles.css';

import type { CSSProperties, ReactNode } from 'react';

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  // The layout-owned class for the trigger button (editorial vs masonry differ).
  triggerClassName: string;
  // The thumbnail rendered inside the trigger (each layout styles its own crop).
  children: ReactNode;
};

// Accessible name for the trigger / dialog when the photo has no alt text.
const FALLBACK_LABEL = 'プレビューを開く';

export const Lightbox = ({ src, alt, width, height, triggerClassName, children }: Props) => {
  const imageStyle = useMemo(() => ({ '--ar': `${width} / ${height}` }) as CSSProperties, [width, height]);

  return (
    <DialogTrigger>
      <Button className={triggerClassName} aria-label={alt || FALLBACK_LABEL}>
        {children}
      </Button>
      <ModalOverlay className={styles.overlay} isDismissable data-testid="gallery-overlay">
        <Modal className={styles.modal}>
          <Dialog className={styles.dialog} aria-label={alt || 'プレビュー'}>
            {({ close }) => (
              <>
                <Image
                  src={src}
                  alt={alt}
                  width={width}
                  height={height}
                  sizes="88vw"
                  className={styles.modalImage}
                  style={imageStyle}
                  placeholder="blur"
                  blurDataURL={formatBlurURL(src, { blur: 10, width: 32, quality: 30 })}
                />
                <Button onPress={close} className={styles.close}>
                  close
                </Button>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
};
